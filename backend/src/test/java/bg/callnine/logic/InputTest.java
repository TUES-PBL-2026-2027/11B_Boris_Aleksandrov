package bg.callnine.logic;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Does the doormat work? Good text comes in clean and bad text stays out. */
class InputTest {
    @ParameterizedTest
    @ValueSource(strings = {"0888 000 123", "00359 888 000 123", "+359888000123", " (0888) 000-123 "})
    void everyWayToWriteAPhoneGivesTheSameNumber(String phone) {
        assertEquals("+359888000123", Input.phone(phone));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "none", "+123", "+0888000123", "+1234567890123456"})
    void badPhoneIsRefused(String phone) {
        assertThrows(InvalidInputException.class, () -> Input.phone(phone));
    }

    @Test
    void goodEmailIsTrimmed() {
        assertEquals("a@b.bg", Input.email(" a@b.bg "));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {" ", "a@b", "a b@c.bg", "@b.bg"})
    void badEmailIsRefused(String email) {
        assertThrows(InvalidInputException.class, () -> Input.email(email));
    }

    @Test
    void textMayReachTheLimitButNotPassIt() {
        assertEquals("abc", Input.text(" abc ", 3));
        assertThrows(InvalidInputException.class, () -> Input.text("abcd", 3));
    }
}
