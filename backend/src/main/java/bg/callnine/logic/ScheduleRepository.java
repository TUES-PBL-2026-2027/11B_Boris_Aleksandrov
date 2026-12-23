package bg.callnine.logic;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Reads who works when and what they do. */
public interface ScheduleRepository {
    /** Empty when this doctor does not do this treatment. */
    Optional<Integer> treatmentMinutes(int doctorId, int treatmentId);

    List<Integer> doctorsFor(int treatmentId);

    List<ShortestTreatment> shortestTreatments();

    List<TimeRange> workingHours(int doctorId, LocalDate day);

    List<TimeRange> breaks(int doctorId, LocalDate day);
}
