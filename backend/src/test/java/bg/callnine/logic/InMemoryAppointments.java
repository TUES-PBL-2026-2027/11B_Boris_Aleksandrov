package bg.callnine.logic;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Keeps appointments in a list, so the rules can be tested without a database. */
class InMemoryAppointments implements AppointmentRepository {
    private static final List<AppointmentStatus> ACTIVE =
            List.of(AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED);

    private final List<NewAppointment> rows = new ArrayList<>();
    private final InMemoryPatients patients;

    InMemoryAppointments(InMemoryPatients patients) {
        this.patients = patients;
    }

    /** The status of every row, oldest first. */
    List<AppointmentStatus> statuses() {
        return rows.stream().map(NewAppointment::status).toList();
    }

    /** The code of every row, oldest first. Null for a visit that was moved. */
    List<String> references() {
        return rows.stream().map(NewAppointment::reference).toList();
    }

    NewAppointment last() {
        return rows.getLast();
    }

    @Override
    public List<TimeRange> busyTimes(int doctorId, LocalDate day) {
        return rows.stream()
                .filter(row -> row.doctorId() == doctorId && ACTIVE.contains(row.status()))
                .map(NewAppointment::time)
                .filter(time -> time.start().toLocalDate().equals(day))
                .toList();
    }

    @Override
    public boolean referenceExists(String reference) {
        return rows.stream().anyMatch(row -> reference.equals(row.reference()));
    }

    @Override
    public void add(NewAppointment appointment) {
        rows.add(appointment);
    }

    @Override
    public Optional<Appointment> findUpcoming(String reference) {
        for (int id = 0; id < rows.size(); id++) {
            NewAppointment row = rows.get(id);
            if (reference.equals(row.reference()) && ACTIVE.contains(row.status()))
                return Optional.of(
                        new Appointment(
                                id, reference, row.patientId(), patients.phone(row.patientId()), row.doctorId(),
                                row.treatmentId(), row.time().start(), row.status(), row.confirmedBy()));
        }
        return Optional.empty();
    }

    @Override
    public Optional<VisitDetails> findDetails(String reference) {
        return findUpcoming(reference)
                .map(
                        a -> new VisitDetails(
                                reference, a.start(), a.status(), a.doctorId(), a.treatmentId(),
                                "Doctor", "Treatment", 30, "Clinic"));
    }

    @Override
    public void cancel(int id) {
        replace(id, rows.get(id).reference(), AppointmentStatus.CANCELLED, rows.get(id).confirmedBy());
    }

    @Override
    public void markRescheduled(int id) {
        replace(id, null, AppointmentStatus.RESCHEDULED, rows.get(id).confirmedBy());
    }

    @Override
    public boolean confirm(String reference, int employeeId) {
        Optional<Appointment> pending =
                findUpcoming(reference).filter(a -> a.status() == AppointmentStatus.PENDING);
        pending.ifPresent(a -> replace(a.id(), reference, AppointmentStatus.CONFIRMED, employeeId));
        return pending.isPresent();
    }

    @Override
    public boolean complete(String reference) {
        Optional<Appointment> confirmed =
                findUpcoming(reference).filter(a -> a.status() == AppointmentStatus.CONFIRMED);
        confirmed.ifPresent(a -> replace(a.id(), reference, AppointmentStatus.COMPLETED, a.confirmedBy()));
        return confirmed.isPresent();
    }

    private void replace(int id, String reference, AppointmentStatus status, Integer confirmedBy) {
        NewAppointment old = rows.get(id);
        rows.set(
                id,
                new NewAppointment(
                        reference, old.patientId(), old.doctorId(), old.treatmentId(),
                        old.time(), status, confirmedBy, old.movedFromId()));
    }
}
