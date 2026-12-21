package bg.callnine;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.*;
import java.util.*;

/** Self-booking for patients. No login, no patient data out; booking reuses SchedulingService. */
@RestController
class PublicController {
    private final SchedulingService schedule;
    private final ClinicRepository repo;

    PublicController(SchedulingService schedule, ClinicRepository repo) {
        this.schedule = schedule;
        this.repo = repo;
    }

    @GetMapping("/api/public/catalog")
    Map<String, Object> catalog() {
        return Map.of(
                "clinic",
                        repo.rows("select name,requires_confirmation as approval_required from clinics where clinic_id=?")
                                .getFirst(),
                "doctors",
                        repo.rows(
                                "select practitioner_id as id,full_name as name from practitioners"
                                    + " where clinic_id=? order by full_name"),
                "services",
                        repo.rows(
                                "select service_id as id,name,duration_minutes as minutes from"
                                    + " services where clinic_id=? order by name"),
                "links",
                        repo.rows(
                                "select practitioner_id,service_id from service_practitioners where"
                                    + " clinic_id=?"));
    }

    // Doctors who do this service; a chosen doctor must be one of them.
    private List<Integer> doctors(int service, Integer practitioner) {
        var ids =
                repo.rows(
                                "select practitioner_id from service_practitioners where clinic_id=?"
                                    + " and service_id=? order by practitioner_id",
                                service)
                        .stream()
                        .map(r -> (Integer) r.get("practitioner_id"))
                        .toList();
        if (practitioner == null || practitioner == 0) return ids;
        if (!ids.contains(practitioner)) throw new Input.Missing();
        return List.of(practitioner);
    }

    private List<LocalDateTime> union(List<Integer> doctors, int service, LocalDate day) {
        return doctors.stream()
                .flatMap(d -> schedule.slots(d, service, day, 0).stream())
                .distinct()
                .sorted()
                .toList();
    }

    @GetMapping("/api/public/slots")
    List<LocalDateTime> slots(
            @RequestParam int service,
            @RequestParam LocalDate day,
            @RequestParam(required = false) Integer practitioner) {
        LocalDate today = LocalDate.now(SchedulingService.SOFIA);
        if (day.isBefore(today) || day.isAfter(today.plusDays(90))) throw new IllegalArgumentException();
        return union(doctors(service, practitioner), service, day);
    }

    record Request(Integer service, Integer practitioner, LocalDateTime start, String name, String phone) {}

    /** Returns {name, phone} cleaned, or throws IllegalArgumentException. */
    static String[] check(String name, String phone, LocalDateTime start, LocalDateTime now) {
        String cleanName = Input.text(name, 80);
        if (cleanName.length() < 2 || start == null || !start.isAfter(now) || start.isAfter(now.plusDays(90)))
            throw new IllegalArgumentException();
        String cleanPhone = Input.phone(phone);
        if (!cleanPhone.matches("\\+359[0-9]{9}")) throw new IllegalArgumentException();
        return new String[] {cleanName, cleanPhone};
    }

    @PostMapping("/api/public/book")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Object> book(@RequestBody Request r) {
        if (r == null || r.service() == null) throw new IllegalArgumentException();
        var clean = check(r.name(), r.phone(), r.start(), LocalDateTime.now(SchedulingService.SOFIA));
        var doctors = doctors(r.service(), r.practitioner());
        // "Any doctor" takes the first doctor who is free at that time.
        Integer doctor = null;
        for (int d : doctors)
            if (schedule.slots(d, r.service(), r.start().toLocalDate(), 0).contains(r.start())) {
                doctor = d;
                break;
            }
        if (doctor == null)
            throw new SchedulingService.Taken(
                    union(doctors, r.service(), r.start().toLocalDate()).stream().limit(3).toList());
        var receipt =
                schedule.book(
                        new SchedulingService.Booking(doctor, r.service(), r.start(), clean[0], clean[1]));
        return Map.of(
                "reference", receipt.reference(),
                "status", receipt.status(),
                "start", receipt.start(),
                "doctor", repo.rows("select full_name from practitioners where clinic_id=? and practitioner_id=?", doctor).getFirst().get("full_name"),
                "service", repo.rows("select name from services where clinic_id=? and service_id=?", r.service()).getFirst().get("name"));
    }

    record Visit(String reference, String phone, LocalDateTime start) {}

    /** Code and phone as the patient typed them; wrong format is 400, anything else unknown is 404. */
    static String[] visitKey(Visit v) {
        if (v == null || v.reference() == null || !v.reference().strip().matches("[0-9]{10}"))
            throw new IllegalArgumentException();
        return new String[] {v.reference().strip(), Input.phone(v.phone())};
    }

    // Same answer for an unknown code and a wrong phone, so codes cannot be probed.
    @PostMapping("/api/public/visit")
    Map<String, Object> visit(@RequestBody Visit v) {
        var key = visitKey(v);
        var rows =
                repo.rows(
                        """
                        select a.reference,to_char(a.starts_at::timestamp,'YYYY-MM-DD"T"HH24:MI:SS') as start,a.status,
                               a.practitioner_id,a.service_id,pr.full_name as doctor,s.name as service,
                               s.duration_minutes as minutes,c.name as clinic,p.phone
                        from appointments a
                        join patients p on p.clinic_id=a.clinic_id and p.patient_id=a.patient_id
                        join practitioners pr on pr.clinic_id=a.clinic_id and pr.practitioner_id=a.practitioner_id
                        join services s on s.clinic_id=a.clinic_id and s.service_id=a.service_id
                        join clinics c on c.clinic_id=a.clinic_id
                        where a.clinic_id=? and a.reference=? and a.status in ('pending','confirmed')
                          and a.starts_at>now()
                        """,
                        key[0]);
        if (rows.isEmpty() || !key[1].equals(rows.getFirst().get("phone"))) throw new Input.Missing();
        var row = new LinkedHashMap<>(rows.getFirst());
        row.remove("phone");
        return row;
    }

    @PostMapping("/api/public/move")
    SchedulingService.Receipt move(@RequestBody Visit v) {
        var key = visitKey(v);
        if (v.start() == null) throw new IllegalArgumentException();
        return schedule.change(new SchedulingService.Change(key[0], key[1], v.start()), false, false);
    }

    @PostMapping("/api/public/cancel")
    SchedulingService.Receipt cancel(@RequestBody Visit v) {
        var key = visitKey(v);
        return schedule.change(new SchedulingService.Change(key[0], key[1], null), true, false);
    }
}
