package bg.callnine.logic;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;

/** An upcoming visit as the patient sees it. Holds no name or phone number. */
public record VisitDetails(
        String reference,
        LocalDateTime start,
        AppointmentStatus status,
        @JsonProperty("practitioner_id") int doctorId,
        @JsonProperty("service_id") int treatmentId,
        String doctor,
        @JsonProperty("service") String treatment,
        int minutes,
        String clinic) {}
