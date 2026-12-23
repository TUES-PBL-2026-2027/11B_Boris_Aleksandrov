package bg.callnine.web;

import bg.callnine.logic.AvailabilityService;
import bg.callnine.logic.BookingRequest;
import bg.callnine.logic.BookingService;
import bg.callnine.logic.CatalogService;
import bg.callnine.logic.DoctorOpenings;
import bg.callnine.logic.InvalidInputException;
import bg.callnine.logic.Receipt;
import bg.callnine.logic.ScreenQueries;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * The waiter for the staff calendar.
 *
 * A controller is a waiter: it takes the order, gives it to the kitchen (a service) and
 * brings the plate back.
 */
@RestController
@RequestMapping("/api/staff")
class CalendarController {
    private static final int MAX_DAYS = 31;

    private final CatalogService catalog;
    private final AvailabilityService availability;
    private final BookingService bookings;
    private final ScreenQueries queries;

    CalendarController(
            CatalogService catalog,
            AvailabilityService availability,
            BookingService bookings,
            ScreenQueries queries) {
        this.catalog = catalog;
        this.availability = availability;
        this.bookings = bookings;
        this.queries = queries;
    }

    @GetMapping("/catalog")
    Map<String, Object> catalog() {
        return catalog.catalog();
    }

    @GetMapping("/day")
    List<Map<String, Object>> visits(@RequestParam LocalDate day, @RequestParam(defaultValue = "1") int days) {
        if (days < 1 || days > MAX_DAYS) throw new InvalidInputException("Ask for 1 to 31 days");
        return queries.visits(day, days);
    }

    @GetMapping("/slots")
    List<LocalDateTime> slots(
            @RequestParam("practitioner") int doctorId,
            @RequestParam("service") int treatmentId,
            @RequestParam LocalDate day) {
        return availability.freeSlots(doctorId, treatmentId, day);
    }

    @GetMapping("/free")
    List<DoctorOpenings> openings(@RequestParam LocalDate day) {
        return availability.openings(day);
    }

    @PostMapping("/book")
    Receipt book(@RequestBody BookingRequest request) {
        return bookings.book(request);
    }

    @PostMapping("/move")
    Receipt move(@RequestBody VisitChange visit) {
        return bookings.moveForStaff(visit.reference(), visit.start());
    }

    @PostMapping("/cancel")
    Receipt cancel(@RequestBody VisitChange visit) {
        return bookings.cancelForStaff(visit.reference());
    }

    @PostMapping("/confirm/{reference}")
    void confirm(@PathVariable String reference, @RequestAttribute(AccessFilter.EMPLOYEE) int employeeId) {
        bookings.confirm(reference, employeeId);
    }

    @PostMapping("/complete/{reference}")
    void complete(@PathVariable String reference) {
        bookings.complete(reference);
    }
}
