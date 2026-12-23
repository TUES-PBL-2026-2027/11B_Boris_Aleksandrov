package bg.callnine.logic;

import java.time.LocalDateTime;

/** A saved appointment. confirmedBy is the employee's id, or null when nobody confirmed it by hand. */
public record Appointment(
        int id,
        String reference,
        int patientId,
        String patientPhone,
        int doctorId,
        int treatmentId,
        LocalDateTime start,
        AppointmentStatus status,
        Integer confirmedBy) {}
