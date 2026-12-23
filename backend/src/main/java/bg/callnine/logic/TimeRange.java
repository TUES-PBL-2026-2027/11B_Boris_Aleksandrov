package bg.callnine.logic;

import java.time.LocalDateTime;

/**
 * A piece of time with a start and an end: working hours, a break or a visit. The end is not included,
 * so a visit until 10:00 and one from 10:00 do not touch.
 */
public record TimeRange(LocalDateTime start, LocalDateTime end) {
    static TimeRange startingAt(LocalDateTime start, int minutes) {
        return new TimeRange(start, start.plusMinutes(minutes));
    }

    /** Two ranges overlap when each one starts before the other ends. */
    boolean overlaps(TimeRange other) {
        return start.isBefore(other.end) && other.start.isBefore(end);
    }
}
