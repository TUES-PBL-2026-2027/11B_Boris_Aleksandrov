package bg.callnine.logic;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * The appointment book. The website, the phone assistant and the staff all write in it through this class,
 * so everyone follows the same rules.
 */
@Service
public class BookingService {
    private static final int MAX_NAME_LENGTH = 100;

    private final AppointmentRepository appointments;
    private final PatientRepository patients;
    private final ClinicRepository clinic;
    private final AvailabilityService availability;
    private final ReferenceGenerator references;

    public BookingService(
            AppointmentRepository appointments,
            PatientRepository patients,
            ClinicRepository clinic,
            AvailabilityService availability,
            ReferenceGenerator references) {
        this.appointments = appointments;
        this.patients = patients;
        this.clinic = clinic;
        this.availability = availability;
        this.references = references;
    }

    /** All or nothing (@Transactional): if one step fails, it is as if none of them happened. */
    @Transactional
    public Receipt book(BookingRequest request) {
        // 1. Clean what was typed, or refuse it.
        String name = Input.text(request.name(), MAX_NAME_LENGTH);
        String phone = Input.phone(request.phone());
        // 2. Close the door, so only one person books at a time. It opens when the method ends.
        clinic.lock();
        // 3. Is the time still free? If not, this line stops everything and offers other times.
        TimeRange time =
                availability.requireFree(request.doctorId(), request.treatmentId(), request.start());
        // 4. A patient is known by phone number; a new number becomes a new patient.
        int patientId = patients.findByPhone(phone).orElseGet(() -> patients.add(name, phone));
        // 5. Some clinics want to say "yes" by hand first. Then the visit waits.
        AppointmentStatus status =
                clinic.requiresConfirmation() ? AppointmentStatus.PENDING : AppointmentStatus.CONFIRMED;
        // 6. Write it in the book under a new code.
        String reference = references.next();
        appointments.add(
                new NewAppointment(
                        reference, patientId, request.doctorId(), request.treatmentId(), time, status, null, null));
        return new Receipt(reference, request.start(), status);
    }

    /** The patient proves the visit is theirs with the code and the phone number. */
    public Appointment findForPatient(String reference, String phone) {
        Appointment appointment = findUpcoming(reference);
        // The same answer for a wrong code and a wrong phone, so nobody can guess codes.
        if (!Input.phone(phone).equals(appointment.patientPhone())) throw new NotFoundException();
        return appointment;
    }

    @Transactional
    public Receipt moveForPatient(String reference, String phone, LocalDateTime start) {
        clinic.lock();
        Appointment old = findForPatient(reference, phone);
        // The clinic wanted to approve visits, so it approves the new time again.
        if (clinic.requiresConfirmation()) return move(old, start, AppointmentStatus.PENDING, null);
        return move(old, start, old.status(), old.confirmedBy());
    }

    @Transactional
    public Receipt moveForStaff(String reference, LocalDateTime start) {
        clinic.lock();
        Appointment old = findUpcoming(reference);
        return move(old, start, old.status(), old.confirmedBy());
    }

    @Transactional
    public Receipt cancelForPatient(String reference, String phone) {
        clinic.lock();
        return cancel(findForPatient(reference, phone));
    }

    @Transactional
    public Receipt cancelForStaff(String reference) {
        clinic.lock();
        return cancel(findUpcoming(reference));
    }

    public void confirm(String reference, int employeeId) {
        if (!appointments.confirm(reference, employeeId)) throw new NotFoundException();
    }

    public void complete(String reference) {
        if (!appointments.complete(reference)) throw new NotFoundException();
    }

    private Appointment findUpcoming(String reference) {
        return appointments.findUpcoming(reference).orElseThrow(NotFoundException::new);
    }

    /** The old row stays as history. The new one takes over the code and points back to it. */
    private Receipt move(
            Appointment old, LocalDateTime start, AppointmentStatus status, Integer confirmedBy) {
        // Freed first, so the visit may move to a time that overlaps its old one.
        // If the new time is taken, the transaction puts the old status back.
        appointments.markRescheduled(old.id());
        TimeRange time = availability.requireFree(old.doctorId(), old.treatmentId(), start);
        appointments.add(
                new NewAppointment(
                        old.reference(), old.patientId(), old.doctorId(), old.treatmentId(),
                        time, status, confirmedBy, old.id()));
        return new Receipt(old.reference(), start, status);
    }

    private Receipt cancel(Appointment appointment) {
        appointments.cancel(appointment.id());
        return new Receipt(appointment.reference(), appointment.start(), AppointmentStatus.CANCELLED);
    }
}
