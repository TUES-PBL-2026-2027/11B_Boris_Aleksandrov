package bg.callnine.web;

import bg.callnine.logic.AvailabilityService;
import bg.callnine.logic.BookingRequest;
import bg.callnine.logic.BookingService;
import bg.callnine.logic.CatalogService;
import bg.callnine.logic.Receipt;
import bg.callnine.logic.TaskService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

/**
 * The waiter for the phone assistant: one address for each tool in voice/tools.json.
 *
 * A controller is a waiter: it takes the order, gives it to the kitchen (a service) and
 * brings the plate back.
 */
@RestController
@RequestMapping("/api/voice")
class VoiceController {
    private final CatalogService catalog;
    private final AvailabilityService availability;
    private final BookingService bookings;
    private final TaskService tasks;

    VoiceController(
            CatalogService catalog,
            AvailabilityService availability,
            BookingService bookings,
            TaskService tasks) {
        this.catalog = catalog;
        this.availability = availability;
        this.bookings = bookings;
        this.tasks = tasks;
    }

    @GetMapping("/catalog")
    Map<String, Object> catalog() {
        return catalog.catalog();
    }

    @GetMapping("/slots")
    List<LocalDateTime> slots(
            @RequestParam("practitioner") int doctorId,
            @RequestParam("service") int treatmentId,
            @RequestParam LocalDate day,
            @RequestParam(required = false) LocalTime after) {
        return availability.suggest(doctorId, treatmentId, day, after);
    }

    @PostMapping("/book")
    Receipt book(@RequestBody BookingRequest request) {
        return bookings.book(request);
    }

    @PostMapping("/move")
    Receipt move(@RequestBody VisitChange visit) {
        return bookings.moveForPatient(visit.reference(), visit.phone(), visit.start());
    }

    @PostMapping("/cancel")
    Receipt cancel(@RequestBody VisitChange visit) {
        return bookings.cancelForPatient(visit.reference(), visit.phone());
    }

    @PostMapping("/callback")
    void callback(@RequestBody CallbackRequest request) {
        tasks.requestCallback(request.phone(), request.note());
    }
}
