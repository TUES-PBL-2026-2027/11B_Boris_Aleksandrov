package bg.callnine.logic;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Two doctors who work every day from 9 to 12, with a break from 10 to 10:30. */
class FixedSchedule implements ScheduleRepository {
    static final int FIRST_DOCTOR = 1;
    static final int SECOND_DOCTOR = 2;
    static final int CHECKUP = 10;
    static final int UNKNOWN_TREATMENT = 99;
    private static final int CHECKUP_MINUTES = 30;

    @Override
    public Optional<Integer> treatmentMinutes(int doctorId, int treatmentId) {
        return treatmentId == CHECKUP ? Optional.of(CHECKUP_MINUTES) : Optional.empty();
    }

    @Override
    public List<Integer> doctorsFor(int treatmentId) {
        return treatmentId == CHECKUP ? List.of(FIRST_DOCTOR, SECOND_DOCTOR) : List.of();
    }

    @Override
    public List<ShortestTreatment> shortestTreatments() {
        return List.of(new ShortestTreatment(FIRST_DOCTOR, "Doctor", CHECKUP, CHECKUP_MINUTES));
    }

    @Override
    public List<TimeRange> workingHours(int doctorId, LocalDate day) {
        return List.of(new TimeRange(day.atTime(9, 0), day.atTime(12, 0)));
    }

    @Override
    public List<TimeRange> breaks(int doctorId, LocalDate day) {
        return List.of(new TimeRange(day.atTime(10, 0), day.atTime(10, 30)));
    }
}
