package bg.callnine.logic;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;
import java.util.List;

/** The free times of one doctor on one day, for their shortest treatment. */
public record DoctorOpenings(
        @JsonProperty("practitioner_id") int doctorId,
        String doctor,
        @JsonProperty("service_id") int treatmentId,
        int minutes,
        List<LocalDateTime> slots) {}
