package bg.callnine.logic;

import java.time.LocalDateTime;

/** The answer after booking, moving or cancelling. */
public record Receipt(String reference, LocalDateTime start, AppointmentStatus status) {}
