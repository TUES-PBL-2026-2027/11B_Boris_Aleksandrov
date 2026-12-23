package bg.callnine.logic;

import com.fasterxml.jackson.annotation.JsonValue;

/** The life of an appointment. The database and the API use the lower-case name. */
public enum AppointmentStatus {
    PENDING,
    CONFIRMED,
    CANCELLED,
    RESCHEDULED,
    COMPLETED;

    @JsonValue
    public String code() {
        return name().toLowerCase();
    }

    public static AppointmentStatus fromCode(String code) {
        return valueOf(code.toUpperCase());
    }
}
