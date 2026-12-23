package bg.callnine.logic;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.LocalTime;

/** Are impossible hours refused, such as an end before the start? */
class WeeklyHoursTest {
    private static final LocalTime NINE = LocalTime.of(9, 0);
    private static final LocalTime FIVE = LocalTime.of(17, 0);

    @ParameterizedTest
    @ValueSource(ints = {1, 7})
    void mondayAndSundayAreAllowed(int weekday) {
        assertDoesNotThrow(() -> new WeeklyHours(1, weekday, NINE, FIVE));
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 8})
    void otherWeekdaysAreRefused(int weekday) {
        assertThrows(InvalidInputException.class, () -> new WeeklyHours(1, weekday, NINE, FIVE));
    }

    @Test
    void endMustBeAfterTheStart() {
        assertThrows(InvalidInputException.class, () -> new WeeklyHours(1, 1, NINE, NINE));
        assertThrows(InvalidInputException.class, () -> new WeeklyHours(1, 1, FIVE, NINE));
        assertThrows(InvalidInputException.class, () -> new WeeklyHours(1, 1, null, FIVE));
    }

    @Test
    void secondsAreRefused() {
        assertThrows(InvalidInputException.class, () -> new WeeklyHours(1, 1, NINE.plusSeconds(1), FIVE));
    }
}
