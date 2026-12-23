package bg.callnine.logic;

import java.time.LocalDateTime;

/** A piece of time: working hours, a break or a visit. The end itself is not included. */
public record TimeRange(LocalDateTime start, LocalDateTime end) {
    static TimeRange startingAt(LocalDateTime start, int minutes) {
        return new TimeRange(start, start.plusMinutes(minutes));
    }

    /** Two ranges overlap when each one starts before the other ends. */
    boolean overlaps(TimeRange other) {
        return start.isBefore(other.end) && other.start.isBefore(end);
    }
}
