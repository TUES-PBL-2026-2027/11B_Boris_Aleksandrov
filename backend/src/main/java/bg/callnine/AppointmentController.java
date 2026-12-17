package bg.callnine;

import java.time.*;
import java.util.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@Transactional
class AppointmentController {
    private final Access access;
    private final JdbcTemplate db;
    private final AppointmentService service;
    private final AvailabilityService availability;

    AppointmentController(Access access, JdbcTemplate db, AppointmentService service, AvailabilityService availability) {
        this.access = access;
        this.db = db;
        this.service = service;
        this.availability = availability;
    }

    private boolean authorize(String channel, String auth) {
        if (channel.equals("tools")) {
            access.voice(auth);
            return true;
        }
        access.staff(auth);
        return false;
    }

    @PostMapping("/{channel:api|tools}/find_slots")
    Map<String,?> slots(@RequestHeader(defaultValue="") String authorization, @PathVariable String channel,
                        @RequestBody AvailabilityService.Search search) {
        authorize(channel,authorization);
        return Map.of("slots",availability.findAvailableSlots(search,null,null));
    }

    @PostMapping("/{channel:api|tools}/{action:book|reschedule|cancel}")
    Map<String,?> change(@RequestHeader(defaultValue="") String authorization, @PathVariable String channel,
                         @PathVariable String action, @RequestBody AppointmentService.Request request) {
        return service.change(action,request,authorize(channel,authorization));
    }

    @PostMapping("/api/confirm/{id}")
    void confirm(@RequestHeader(defaultValue="") String authorization, @PathVariable int id) {
        var staff = access.staff(authorization);
        if (db.update("""
            update appointments set status='confirmed',confirmed_by=?
            where appointment_id=? and status='pending' and starts_at>now()
            """,staff.id(),id) != 1) throw new ResponseStatusException(CONFLICT);
    }

    @GetMapping("/api/calendar")
    Map<String,Object> calendar(@RequestHeader(defaultValue="") String authorization) {
        access.staff(authorization);
        var today = LocalDate.now(AvailabilityService.SOFIA);
        var result = db.queryForMap("select name as clinic_name from clinics");
        result.put("timezone","Europe/Sofia");
        result.put("today",today);
        result.put("practitioners",db.queryForList("select practitioner_id::text as id,full_name as name from practitioners order by practitioner_id"));
        var visits = db.queryForList("""
            select appointment_id::text as id,practitioner_id::text as practitioner_id,name as service,
                split_part(full_name,' ',1) as first_name,starts_at as start,ends_at as end,status,by_ai,created_at
            from appointments join patients using(clinic_id,patient_id) join services using(clinic_id,service_id)
            where status in ('pending','confirmed') and starts_at>=? and starts_at<? order by created_at desc
            """, today.atStartOfDay(AvailabilityService.SOFIA).toOffsetDateTime(),
            today.plusDays(15).atStartOfDay(AvailabilityService.SOFIA).toOffsetDateTime());
        result.put("appointments",visits);
        result.put("newest_id",visits.stream().filter(v -> Boolean.TRUE.equals(v.get("by_ai"))).map(v -> v.get("id")).findFirst().orElse(null));
        return result;
    }

    @PostMapping("/tools/context")
    Map<String,?> context(@RequestHeader(defaultValue="") String authorization) {
        access.voice(authorization);
        return Map.of("today",LocalDate.now(AvailabilityService.SOFIA),"timezone","Europe/Sofia",
            "services",db.queryForList("select service_id,name,duration_minutes from services"),
            "faq",db.queryForList("select question,answer from faq_items"),
            "clinic",db.queryForMap("select name,requires_confirmation from clinics"));
    }

    record Caller(String name,String phone) {}
    @PostMapping("/tools/find_booking")
    Map<String,?> find(@RequestHeader(defaultValue="") String authorization,@RequestBody Caller caller) {
        access.voice(authorization);
        AppointmentService.validatePatient(caller.name,caller.phone);
        return Map.of("bookings",db.queryForList("""
            select appointment_id as booking_id, starts_at as start, service_id, practitioner_id from appointments
            join patients using(clinic_id,patient_id) where lower(full_name)=lower(?) and phone=?
            and starts_at>now() and status in ('pending','confirmed') order by starts_at limit 3
            """,caller.name,caller.phone));
    }

    record Call(String phone,String summary,boolean callback) {}
    @PostMapping("/tools/call")
    Map<String,?> call(@RequestHeader(defaultValue="") String authorization,@RequestBody Call call) {
        access.voice(authorization);
        AppointmentService.validatePatient("caller",call.phone);
        if (call.summary == null || call.summary.isBlank() || call.summary.length()>500)
            throw new ResponseStatusException(BAD_REQUEST);
        int id = db.queryForObject("""
            insert into calls(clinic_id,caller_phone,summary,ended_at)
            select clinic_id,?,?,now() from clinics returning call_id
            """,Integer.class,call.phone,call.summary);
        if (call.callback) db.update("""
            insert into tasks(clinic_id,kind,description,callback_phone,call_id)
            select clinic_id,'callback',?,?,? from clinics
            """,call.summary,call.phone,id);
        return Map.of("call_id",id);
    }

    @GetMapping("/health")
    boolean health() { return db.queryForObject("select true",Boolean.class); }
}

@RestControllerAdvice
class DatabaseErrors {
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(CONFLICT)
    Map<String,String> conflict() { return Map.of("error","conflict"); }
}
