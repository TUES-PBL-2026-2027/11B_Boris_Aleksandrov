package bg.callnine;

import java.time.LocalTime;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@Transactional
class ClinicController {
    private final Access access;
    private final JdbcTemplate db;

    ClinicController(Access access, JdbcTemplate db) {
        this.access = access;
        this.db = db;
    }

    record DemoRequest(String name, String clinic, String email) {}

    private boolean validField(String value, int limit) {
        return value != null && !value.isBlank() && value.length() <= limit
            && value.chars().noneMatch(Character::isISOControl);
    }

    @PostMapping("/api/demo")
    @ResponseStatus(CREATED)
    void requestDemo(@RequestBody DemoRequest request) {
        if (!validField(request.name, 80) || !validField(request.clinic, 120)
                || !validField(request.email, 254) || !request.email.matches("[^@\\s]+@[^@\\s]+[.][^@\\s]+"))
            throw new ResponseStatusException(BAD_REQUEST);

        // Always use the configured clinic. The submitted clinic name is only contact information.
        access.scope();
        String description = "Заявка за демо · " + request.name.strip() + " · "
            + request.clinic.strip() + " · " + request.email.strip();
        int saved = db.update("""
            insert into tasks(clinic_id, kind, description)
            select clinic_id, 'administrative', ? from clinics
            """, description);
        if (saved != 1) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
    }

    @GetMapping("/api/clinic")
    Map<String,Object> dashboard(@RequestHeader(defaultValue="") String authorization) {
        var staff = access.staff(authorization);
        var data = db.queryForMap("select name,requires_confirmation from clinics");
        data.put("admin",staff.admin());
        data.put("patients",db.queryForList("select patient_id,full_name,phone from patients order by full_name"));
        data.put("doctors",db.queryForList("select practitioner_id,full_name from practitioners order by full_name"));
        data.put("services",db.queryForList("select service_id,name,duration_minutes from services order by name"));
        data.put("assignments",db.queryForList("select practitioner_id,service_id from service_practitioners"));
        data.put("hours",db.queryForList("""
            select practitioner_id,day_of_week,w.start_time,w.end_time,b.start_time as pause,b.end_time as resume
            from working_hours w left join breaks b using(clinic_id,practitioner_id,day_of_week)
            order by practitioner_id,day_of_week,b.start_time
            """));
        data.put("calls",db.queryForList("select started_at,caller_phone,summary from calls order by started_at desc limit 100"));
        data.put("tasks",db.queryForList("select task_id,description,callback_phone from tasks where completed_at is null order by created_at"));
        data.put("stats",db.queryForMap("""
            select count(*) filter(where status='confirmed') as confirmed,count(*) filter(where status='pending') as pending,
                (select count(*) from calls) as calls from appointments
            """));
        data.put("visits",db.queryForList("""
            select appointment_id,full_name,name,starts_at,status,practitioner_id,service_id from appointments
            join patients using(clinic_id,patient_id) join services using(clinic_id,service_id)
            where status in ('pending','confirmed') and starts_at>now() order by starts_at
            """));
        return data;
    }

    record Edit(Integer id, String name, String phone, Integer duration, Integer doctor, Integer service,
                Integer day, LocalTime start, LocalTime end, Boolean confirmation) {}

    @PostMapping("/api/manage/{kind}")
    void edit(@RequestHeader(defaultValue="") String authorization,@PathVariable String kind,@RequestBody Edit e) {
        var staff = access.staff(authorization);
        if (!staff.admin() && !Set.of("patient","done").contains(kind)) throw new ResponseStatusException(FORBIDDEN);
        if (Set.of("patient","doctor","service").contains(kind)
                && (e.name == null || e.name.isBlank() || e.name.length()>120)) throw new ResponseStatusException(BAD_REQUEST);
        if (kind.equals("patient")) AppointmentService.validatePatient(e.name,e.phone);
        if (kind.equals("service") && (e.duration == null || e.duration<1 || e.duration>1440))
            throw new ResponseStatusException(BAD_REQUEST);
        if (Set.of("hours","break").contains(kind) && (e.start == null || e.end == null || !e.start.isBefore(e.end)))
            throw new ResponseStatusException(BAD_REQUEST);
        // Serialize schedule edits, including validation of existing breaks.
        if (Set.of("hours","break","clear").contains(kind))
            db.queryForList("select practitioner_id from practitioners where practitioner_id=? for update",e.doctor);
        int changed = switch (kind) {
            case "done" -> db.update("update tasks set completed_at=now() where task_id=? and completed_at is null",e.id);
            case "mode" -> db.update("update clinics set requires_confirmation=?",e.confirmation);
            case "patient" -> e.id == null
                ? db.update("insert into patients(clinic_id,full_name,phone) select clinic_id,?,? from clinics",e.name,e.phone)
                : db.update("update patients set full_name=?, phone=? where patient_id=?",e.name,e.phone,e.id);
            case "doctor" -> e.id == null
                ? db.update("insert into practitioners(clinic_id,full_name) select clinic_id,? from clinics",e.name)
                : db.update("update practitioners set full_name=? where practitioner_id=?",e.name,e.id);
            case "service" -> e.id == null
                ? db.update("insert into services(clinic_id,name,duration_minutes) select clinic_id,?,? from clinics",e.name,e.duration)
                : db.update("update services set name=?,duration_minutes=? where service_id=?",e.name,e.duration,e.id);
            case "assign" -> db.update("insert into service_practitioners select clinic_id,?,? from clinics",e.doctor,e.service);
            case "hours" -> db.update("""
                insert into working_hours select clinic_id,?,?,?,? from clinics
                where not exists(select from breaks where practitioner_id=? and day_of_week=? and (start_time<? or end_time>?))
                on conflict(clinic_id,practitioner_id,day_of_week) do update set start_time=excluded.start_time,end_time=excluded.end_time
                """,e.doctor,e.day,e.start,e.end,e.doctor,e.day,e.start,e.end);
            case "break" -> db.update("""
                insert into breaks select clinic_id,practitioner_id,day_of_week,?,? from working_hours
                where practitioner_id=? and day_of_week=? and start_time<=? and end_time>=?
                """,e.start,e.end,e.doctor,e.day,e.start,e.end);
            case "clear" -> db.update("delete from breaks where practitioner_id=? and day_of_week=?",e.doctor,e.day);
            case "closed" -> db.update("delete from working_hours where practitioner_id=? and day_of_week=?",e.doctor,e.day);
            default -> throw new ResponseStatusException(NOT_FOUND);
        };
        if (changed == 0) throw new ResponseStatusException(CONFLICT);
    }
}
