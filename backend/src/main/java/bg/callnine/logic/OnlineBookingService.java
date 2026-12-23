package bg.callnine.logic;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Extra rules for patients on the website. We do not know who they are, so we check more.
 * The booking itself is still done by BookingService.
 */
@Service
public class OnlineBookingService {
    private static final int MAX_DAYS_AHEAD = 90;
    private static final int MIN_NAME_LENGTH = 2;
    private static final int MAX_NAME_LENGTH = 80;
    private static final String BULGARIAN_PHONE = "\\+359[0-9]{9}";
    private static final String REFERENCE = "[0-9]{10}";

    private final ScheduleRepository schedule;
    private final AppointmentRepository appointments;
    private final ClinicRepository clinic;
    private final AvailabilityService availability;
    private final BookingService bookings;
    private final Clock clock;

    public OnlineBookingService(
            ScheduleRepository schedule,
            AppointmentRepository appointments,
            ClinicRepository clinic,
            AvailabilityService availability,
            BookingService bookings,
            Clock clock) {
        this.schedule = schedule;
        this.appointments = appointments;
        this.clinic = clinic;
        this.availability = availability;
        this.bookings = bookings;
        this.clock = clock;
    }

    /** Free times of one doctor, or of all who do the treatment when doctorId is null. */
    public List<LocalDateTime> freeSlots(int treatmentId, Integer doctorId, LocalDate day) {
        LocalDate today = LocalDate.now(clock);
        if (day.isBefore(today) || day.isAfter(today.plusDays(MAX_DAYS_AHEAD)))
            throw new InvalidInputException("The day is outside the booking period");
        return freeSlots(doctors(treatmentId, doctorId), treatmentId, day);
    }

    @Transactional
    public VisitDetails book(OnlineBookingRequest request) {
        if (request.treatmentId() == null) throw new InvalidInputException("Choose a treatment");
        String name = checkName(request.name());
        String phone = checkPhone(request.phone());
        checkStart(request.start());
        clinic.lock();
        int doctorId = freeDoctor(request);
        Receipt receipt =
                bookings.book(
                        new BookingRequest(doctorId, request.treatmentId(), request.start(), name, phone));
        return details(receipt.reference());
    }

    public VisitDetails find(String reference, String phone) {
        return details(bookings.findForPatient(checkReference(reference), phone).reference());
    }

    public Receipt move(String reference, String phone, LocalDateTime start) {
        if (start == null) throw new InvalidInputException("The new time is missing");
        return bookings.moveForPatient(checkReference(reference), phone, start);
    }

    public Receipt cancel(String reference, String phone) {
        return bookings.cancelForPatient(checkReference(reference), phone);
    }

    /** The first doctor who is free then. If nobody is, offers the other free times of that day. */
    private int freeDoctor(OnlineBookingRequest request) {
        LocalDate day = request.start().toLocalDate();
        List<Integer> doctors = doctors(request.treatmentId(), request.doctorId());
        return doctors.stream()
                .filter(id -> availability.freeSlots(id, request.treatmentId(), day).contains(request.start()))
                .findFirst()
                .orElseThrow(() -> new SlotTakenException(freeSlots(doctors, request.treatmentId(), day)));
    }

    private List<LocalDateTime> freeSlots(List<Integer> doctors, int treatmentId, LocalDate day) {
        return doctors.stream()
                .flatMap(id -> availability.freeSlots(id, treatmentId, day).stream())
                .distinct()
                .sorted()
                .toList();
    }

    /** The chosen doctor, or everyone who does this treatment when nobody is chosen. */
    private List<Integer> doctors(int treatmentId, Integer chosen) {
        List<Integer> doctors = schedule.doctorsFor(treatmentId);
        if (chosen == null) return doctors;
        if (!doctors.contains(chosen)) throw new NotFoundException();
        return List.of(chosen);
    }

    private VisitDetails details(String reference) {
        return appointments.findDetails(reference).orElseThrow(NotFoundException::new);
    }

    private static String checkName(String value) {
        String name = Input.text(value, MAX_NAME_LENGTH);
        if (name.length() < MIN_NAME_LENGTH) throw new InvalidInputException("The name is too short");
        return name;
    }

    private static String checkPhone(String value) {
        String phone = Input.phone(value);
        if (!phone.matches(BULGARIAN_PHONE)) throw new InvalidInputException("Not a Bulgarian number");
        return phone;
    }

    private void checkStart(LocalDateTime start) {
        LocalDateTime now = LocalDateTime.now(clock);
        if (start == null || !start.isAfter(now) || start.isAfter(now.plusDays(MAX_DAYS_AHEAD)))
            throw new InvalidInputException("The time is outside the booking period");
    }

    private static String checkReference(String value) {
        if (value == null || !value.strip().matches(REFERENCE))
            throw new InvalidInputException("The code has 10 digits");
        return value.strip();
    }
}
