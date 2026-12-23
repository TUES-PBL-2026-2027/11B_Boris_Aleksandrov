package bg.callnine.logic;

import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/** Answers one question: when is a doctor free? */
@Service
public class AvailabilityService {
    private static final int SPOKEN_SUGGESTIONS = 3;

    private final ScheduleRepository schedule;
    private final AppointmentRepository appointments;
    private final SlotCalculator calculator;
    private final Clock clock;

    public AvailabilityService(
            ScheduleRepository schedule,
            AppointmentRepository appointments,
            SlotCalculator calculator,
            Clock clock) {
        this.schedule = schedule;
        this.appointments = appointments;
        this.calculator = calculator;
        this.clock = clock;
    }

    public List<LocalDateTime> freeSlots(int doctorId, int treatmentId, LocalDate day) {
        return freeSlots(doctorId, day, minutes(doctorId, treatmentId));
    }

    /** A few times to say on the phone, optionally not before a given hour. */
    public List<LocalDateTime> suggest(int doctorId, int treatmentId, LocalDate day, LocalTime after) {
        return freeSlots(doctorId, treatmentId, day).stream()
                .filter(slot -> after == null || !slot.toLocalTime().isBefore(after))
                .limit(SPOKEN_SUGGESTIONS)
                .toList();
    }

    /** The time the visit will take, or SlotTakenException when it does not fit. */
    TimeRange requireFree(int doctorId, int treatmentId, LocalDateTime start) {
        if (start == null) throw new InvalidInputException("The start time is missing");
        int minutes = minutes(doctorId, treatmentId);
        List<LocalDateTime> free = freeSlots(doctorId, start.toLocalDate(), minutes);
        if (!free.contains(start)) throw new SlotTakenException(free);
        return TimeRange.startingAt(start, minutes);
    }

    /** Each doctor's free times on a day. Doctors with none are left out. */
    public List<DoctorOpenings> openings(LocalDate day) {
        List<DoctorOpenings> openings = new ArrayList<>();
        for (ShortestTreatment t : schedule.shortestTreatments()) {
            List<LocalDateTime> slots = freeSlots(t.doctorId(), day, t.minutes());
            if (!slots.isEmpty())
                openings.add(new DoctorOpenings(t.doctorId(), t.doctor(), t.treatmentId(), t.minutes(), slots));
        }
        return openings;
    }

    private List<LocalDateTime> freeSlots(int doctorId, LocalDate day, int minutes) {
        // A break is busy time, just like a visit.
        List<TimeRange> busy = new ArrayList<>(schedule.breaks(doctorId, day));
        busy.addAll(appointments.busyTimes(doctorId, day));
        return calculator.freeSlots(
                schedule.workingHours(doctorId, day), busy, minutes, LocalDateTime.now(clock));
    }

    /** How long the treatment takes. Not found when this doctor does not do it. */
    private int minutes(int doctorId, int treatmentId) {
        return schedule.treatmentMinutes(doctorId, treatmentId).orElseThrow(NotFoundException::new);
    }
}
