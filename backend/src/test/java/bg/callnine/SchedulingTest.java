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

    @Test
    void demoEmailValidation() {
        assertEquals("a@b.bg", Input.email(" a@b.bg "));
        assertThrows(IllegalArgumentException.class, () -> Input.email("a@b"));
        assertThrows(IllegalArgumentException.class, () -> Input.email("a b@c.bg"));
        assertThrows(IllegalArgumentException.class, () -> Input.email(" "));
    }

    @Test
    void smsReminderTextAndQuietHours() {
        assertEquals("Напомняне: час в Усмивка на 07.01 в 09:15. Код 1234567890. За промяна се обадете на клиниката.",
                SmsReminders.text("Усмивка", at(9, 15), "1234567890"));
        assertTrue(SmsReminders.quietHours(at(8, 59)));
        assertFalse(SmsReminders.quietHours(at(9, 0)));
        assertTrue(SmsReminders.quietHours(at(20, 0)));
    }

    @Test
    void publicBookingValidation() {
        var now = at(9, 0);
        assertArrayEquals(
                new String[] {"Ана", "+359888000123"},
                PublicController.check(" Ана ", "0888 000 123", at(10, 0), now));
        assertThrows(IllegalArgumentException.class, () -> PublicController.check("А", "0888000123", at(10, 0), now));
        assertThrows(IllegalArgumentException.class, () -> PublicController.check("Ана", "+44 20 7946 0958", at(10, 0), now));
        assertThrows(IllegalArgumentException.class, () -> PublicController.check("Ана", "0888000123", at(8, 0), now));
        assertThrows(IllegalArgumentException.class, () -> PublicController.check("Ана", "0888000123", now.plusDays(91), now));
        assertThrows(IllegalArgumentException.class, () -> PublicController.check("x".repeat(81), "0888000123", at(10, 0), now));
    }

    @Test
    void visitKeyValidation() {
        var key = PublicController.visitKey(new PublicController.Visit(" 1234567890 ", "0888 000 123", null));
        assertArrayEquals(new String[] {"1234567890", "+359888000123"}, key);
        assertThrows(IllegalArgumentException.class, () -> PublicController.visitKey(new PublicController.Visit("12345", "0888000123", null)));
        assertThrows(IllegalArgumentException.class, () -> PublicController.visitKey(new PublicController.Visit("1234567890", "x", null)));
        assertThrows(IllegalArgumentException.class, () -> PublicController.visitKey(null));
    }
}
