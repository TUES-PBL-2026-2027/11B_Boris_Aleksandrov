package bg.callnine.web;

import bg.callnine.logic.OnlineBookingRequest;
import bg.callnine.logic.OnlineBookingService;
import bg.callnine.logic.Receipt;
import bg.callnine.logic.ScreenQueries;
import bg.callnine.logic.VisitDetails;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * The waiter for patients on the website. They do not sign in.
 *
 * A controller is a waiter: it takes the order, gives it to the kitchen (a service) and
 * brings the plate back.
 */
@RestController
@RequestMapping("/api/public")
class PublicController {
    private final OnlineBookingService bookings;
    private final ScreenQueries queries;

    PublicController(OnlineBookingService bookings, ScreenQueries queries) {
        this.bookings = bookings;
        this.queries = queries;
    }

    @GetMapping("/catalog")
    Map<String, Object> catalog() {
        return queries.publicCatalog();
    }

    @GetMapping("/slots")
    List<LocalDateTime> slots(
            @RequestParam("service") int treatmentId,
            @RequestParam(name = "practitioner", required = false) Integer doctorId,
            @RequestParam LocalDate day) {
        return bookings.freeSlots(treatmentId, doctorId, day);
    }

    @PostMapping("/book")
    @ResponseStatus(HttpStatus.CREATED)
    VisitDetails book(@RequestBody OnlineBookingRequest request) {
        return bookings.book(request);
    }

    @PostMapping("/visit")
    VisitDetails visit(@RequestBody VisitChange visit) {
        return bookings.find(visit.reference(), visit.phone());
    }

    @PostMapping("/move")
    Receipt move(@RequestBody VisitChange visit) {
        return bookings.move(visit.reference(), visit.phone(), visit.start());
    }

    @PostMapping("/cancel")
    Receipt cancel(@RequestBody VisitChange visit) {
        return bookings.cancel(visit.reference(), visit.phone());
    }
}
