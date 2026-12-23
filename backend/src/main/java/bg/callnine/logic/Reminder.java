package bg.callnine.logic;

import java.time.LocalDateTime;

/** One SMS reminder to send. */
public record Reminder(
        int appointmentId, String phone, String clinic, LocalDateTime start, String reference) {}
