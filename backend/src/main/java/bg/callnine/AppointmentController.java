package bg.callnine;

import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.time.*;
import java.util.*;

@RestController
class AppointmentController {
    private final SchedulingService schedule;
    private final ClinicRepository repo;

    AppointmentController(SchedulingService schedule, ClinicRepository repo) {
        this.schedule = schedule;
        this.repo = repo;
    }

    @GetMapping("/health")
    Map<String, String> health() {
        repo.number("select clinic_id from clinics where clinic_id=?");
        return Map.of("status", "ok");
    }

    @GetMapping({"/api/voice/catalog", "/api/staff/catalog"})
    Map<String, Object> catalog() {
        return Map.of(
                "clinic",
                        repo.rows(
                                        "select name,requires_confirmation as approval_required,onboarded"
                                            + " from clinics where clinic_id=?")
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
                                    + " clinic_id=?"),
                "hours",
                        repo.rows(
                                "select practitioner_id,day_of_week as weekday,start_time::text as"
                                    + " opens,end_time::text as closes from working_hours where"
                                    + " clinic_id=? order by day_of_week"),
                "breaks",
                        repo.rows(
                                "select practitioner_id,day_of_week as weekday,start_time::text as"
                                    + " opens,end_time::text as closes from breaks where"
                                    + " clinic_id=? order by day_of_week,start_time"),
                "faq",
                        repo.rows(
                                "select faq_id as id,question,answer from faq_items where"
                                    + " clinic_id=? order by faq_id"),
                "today", LocalDate.now(SchedulingService.SOFIA));
    }

    @GetMapping("/api/voice/slots")
    List<LocalDateTime> voiceSlots(
            @RequestParam int practitioner,
            @RequestParam int service,
            @RequestParam LocalDate day,
            @RequestParam(required = false) LocalTime after) {
        return schedule.slots(practitioner, service, day, 0).stream()
                .filter(slot -> after == null || !slot.toLocalTime().isBefore(after))
                .limit(3)
                .toList();
    }

    @GetMapping("/api/staff/slots")
    List<LocalDateTime> staffSlots(
            @RequestParam int practitioner,
            @RequestParam int service,
            @RequestParam LocalDate day) {
        return schedule.slots(practitioner, service, day, 0);
    }

    @PostMapping({"/api/voice/book", "/api/staff/book"})
    SchedulingService.Receipt book(@RequestBody SchedulingService.Booking booking) {
        return schedule.book(booking);
    }

    @PostMapping("/api/voice/move")
    SchedulingService.Receipt move(@RequestBody SchedulingService.Change change) {
        return schedule.change(change, false, false);
    }

    @PostMapping("/api/voice/cancel")
    SchedulingService.Receipt cancel(@RequestBody SchedulingService.Change change) {
        return schedule.change(change, true, false);
    }

    @PostMapping("/api/staff/move")
    SchedulingService.Receipt staffMove(@RequestBody SchedulingService.Change change) {
        return schedule.change(change, false, true);
    }

    @PostMapping("/api/staff/cancel")
    SchedulingService.Receipt staffCancel(@RequestBody SchedulingService.Change change) {
        return schedule.change(change, true, true);
    }

    record Callback(String phone, String note) {}

    @PostMapping({"/api/voice/callback", "/api/staff/callback"})
    void callback(@RequestBody Callback task) {
        repo.change(
                "insert into tasks(clinic_id,kind,callback_phone,description) values"
                    + " (?,'callback',?,?)",
                Input.phone(task.phone()),
                Input.text(task.note(), 300));
    }

    record DemoRequest(String name, String clinic, String email) {}

    // Public landing-page form: saved as an administrative task for the clinic.
    @PostMapping("/api/demo")
    @ResponseStatus(HttpStatus.CREATED)
    void demo(@RequestBody DemoRequest request) {
        repo.change(
                "insert into tasks(clinic_id,kind,description) values (?,'administrative',?)",
                "Заявка за демо · "
                        + Input.text(request.name(), 80)
                        + " · "
                        + Input.text(request.clinic(), 120)
                        + " · "
                        + Input.email(request.email()));
    }
}
