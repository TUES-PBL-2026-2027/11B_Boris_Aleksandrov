package bg.callnine.logic;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;

/** What the public booking page sends. doctorId is null for "any doctor". */
public record OnlineBookingRequest(
        @JsonProperty("service") Integer treatmentId,
        @JsonProperty("practitioner") Integer doctorId,
        LocalDateTime start,
        String name,
        String phone) {}
