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
        repo.number("select id from clinics where id=?");
        return Map.of("status", "ok");
    }

    @GetMapping({"/api/voice/catalog", "/api/staff/catalog"})
    Map<String, Object> catalog() {
        return Map.of(
                "clinic",
                        repo.rows("select name,approval_required,onboarded from clinics where id=?")
                                .getFirst(),
                "doctors",
                        repo.rows(
                                "select id,name from practitioners where clinic_id=? order by"
                                    + " name"),
                "services",
                        repo.rows(
                                "select id,name,minutes from services where clinic_id=? order by"
                                    + " name"),
                "links",
                        repo.rows(
                                "select practitioner_id,service_id from service_practitioners where"
                                    + " clinic_id=?"),
                "hours",
                        repo.rows(
                                "select id,practitioner_id,weekday,opens::text,closes::text from"
                                    + " working_hours where clinic_id=? order by weekday,opens"),
                "faq",
                        repo.rows(
                                "select id,question,answer from faq_items where clinic_id=? order"
                                    + " by id"),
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

    @ExceptionHandler(SchedulingService.Taken.class)
    ResponseEntity<?> taken(SchedulingService.Taken e) {
        return ResponseEntity.status(409)
                .body(Map.of("error", "This time is no longer free.", "alternatives", e.alternatives));
    }

    record Callback(String phone, String note) {}

    @PostMapping({"/api/voice/callback", "/api/staff/callback"})
    void callback(@RequestBody Callback task) {
        repo.change(
                "insert into tasks(clinic_id,phone,note) values (?,?,?)",
                Input.phone(task.phone()),
                Input.text(task.note(), 300));
    }
}
