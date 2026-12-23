package bg.callnine.logic;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Stores appointments. The logic does not know whether that is PostgreSQL or a list in memory. */
public interface AppointmentRepository {
    /** The time taken by active visits. */
    List<TimeRange> busyTimes(int doctorId, LocalDate day);

    boolean referenceExists(String reference);

    void add(NewAppointment appointment);

    /** An active appointment that has not started yet. */
    Optional<Appointment> findUpcoming(String reference);

    Optional<VisitDetails> findDetails(String reference);

    void changeStatus(int appointmentId, AppointmentStatus status);

    /** False when there is no such pending visit. */
    boolean confirm(String reference, int employeeId);

    /** False when there is no such confirmed visit. */
    boolean complete(String reference);
}
