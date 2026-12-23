package bg.callnine.logic;

/** An appointment that is about to be saved. movedFromId is null unless it replaces an older one. */
public record NewAppointment(
        String reference,
        int patientId,
        int doctorId,
        int treatmentId,
        TimeRange time,
        AppointmentStatus status,
        Integer confirmedBy,
        Integer movedFromId) {}
