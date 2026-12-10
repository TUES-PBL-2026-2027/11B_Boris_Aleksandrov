package bg.callnine;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

import java.time.*;
import java.util.*;

class SchedulingTest {
    LocalDateTime at(int hour, int minute) {
        return LocalDate.of(2030, 1, 7).atTime(hour, minute);
    }

    SchedulingService.Window block(int a, int b, int c, int d) {
        return new SchedulingService.Window(at(a, b), at(c, d));
    }

    @Test
    void slotsRespectBreaksDurationPastTimesAndTouchingAppointments() {
        var hours = List.of(block(9, 0, 10, 30), block(11, 0, 12, 0));
        var busy = List.of(block(9, 45, 10, 0));
        assertEquals(
                List.of(at(9, 15), at(10, 0), at(11, 0), at(11, 15), at(11, 30)),
                SchedulingService.free(hours, busy, 30, at(9, 1)));
        assertEquals(List.of(at(11, 0)), SchedulingService.free(hours, busy, 60, at(9, 1)));
    }

    @Test
    void normalizeBulgarianNumbers() {
        assertEquals("+359888000123", Input.phone("0888 000 123"));
        assertEquals("+359888000123", Input.phone("00359 888 000 123"));
        assertThrows(IllegalArgumentException.class, () -> Input.phone("none"));
    }
}
