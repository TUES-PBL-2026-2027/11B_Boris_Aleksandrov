package bg.callnine.logic;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;

/** Working hours or a break that repeats every week. Weekday 1 is Monday. */
public record WeeklyHours(
        @JsonProperty("practitioner") int doctorId, int weekday, LocalTime opens, LocalTime closes) {
    public WeeklyHours {
        checkWeekday(weekday);
        if (opens == null || closes == null || !opens.isBefore(closes))
            throw new InvalidInputException("The start must be before the end");
        if (!isWholeMinute(opens) || !isWholeMinute(closes))
            throw new InvalidInputException("Use whole minutes");
    }

    private static void checkWeekday(int weekday) {
        try {
            DayOfWeek.of(weekday);
        } catch (DateTimeException e) {
            throw new InvalidInputException("No such weekday");
        }
    }

    private static boolean isWholeMinute(LocalTime time) {
        return time.equals(time.truncatedTo(ChronoUnit.MINUTES));
    }
}
