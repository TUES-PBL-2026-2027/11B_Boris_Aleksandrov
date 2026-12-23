package bg.callnine.logic;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

/** The real services, connected to repositories in memory. The time is always 08:00 on 7 January 2030. */
class TestClinic {
    static final LocalDate TODAY = LocalDate.of(2030, 1, 7);
    static final String PHONE = "0888123456";

    final InMemoryPatients patients = new InMemoryPatients();
    final InMemoryAppointments appointments = new InMemoryAppointments(patients);
    final InMemoryClinic clinic = new InMemoryClinic();
    final BookingService bookings;
    final OnlineBookingService online;

    TestClinic() {
        FixedSchedule schedule = new FixedSchedule();
        Clock clock = clockAt(at(8, 0));
        AvailabilityService availability =
                new AvailabilityService(schedule, appointments, new SlotCalculator(), clock);
        bookings =
                new BookingService(
                        appointments, patients, clinic, availability, new ReferenceGenerator(appointments));
        online = new OnlineBookingService(schedule, appointments, clinic, availability, bookings, clock);
    }

    static LocalDateTime at(int hour, int minute) {
        return TODAY.atTime(hour, minute);
    }

    static Clock clockAt(LocalDateTime time) {
        return Clock.fixed(time.toInstant(ZoneOffset.UTC), ZoneOffset.UTC);
    }

    Receipt book(LocalDateTime start) {
        return bookings.book(request(start, PHONE));
    }

    static BookingRequest request(LocalDateTime start, String phone) {
        return new BookingRequest(FixedSchedule.FIRST_DOCTOR, FixedSchedule.CHECKUP, start, "Ана", phone);
    }
}
