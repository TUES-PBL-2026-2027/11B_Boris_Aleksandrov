package bg.callnine.logic;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;

/** What the phone assistant or an employee sends to book a visit. */
public record BookingRequest(
        @JsonProperty("practitioner") int doctorId,
        @JsonProperty("service") int treatmentId,
        LocalDateTime start,
        String name,
        String phone) {}
