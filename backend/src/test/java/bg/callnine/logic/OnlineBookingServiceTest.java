package bg.callnine.logic;

import static bg.callnine.logic.FixedSchedule.CHECKUP;
import static bg.callnine.logic.FixedSchedule.FIRST_DOCTOR;
import static bg.callnine.logic.FixedSchedule.SECOND_DOCTOR;
import static bg.callnine.logic.FixedSchedule.UNKNOWN_TREATMENT;
import static bg.callnine.logic.TestClinic.PHONE;
import static bg.callnine.logic.TestClinic.TODAY;
import static bg.callnine.logic.TestClinic.at;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.LocalDateTime;

/** Do the extra rules for strangers on the website work? */
class OnlineBookingServiceTest {
    private static final Integer ANY_DOCTOR = null;

    private final TestClinic test = new TestClinic();

    private VisitDetails book(Integer doctorId, LocalDateTime start, String name, String phone) {
        return test.online.book(new OnlineBookingRequest(CHECKUP, doctorId, start, name, phone));
    }

    @Test
    void anyDoctorMeansTheFirstOneWhoIsFree() {
        assertEquals(FIRST_DOCTOR, book(ANY_DOCTOR, at(9, 0), "Ана", PHONE).doctorId());
        assertEquals(SECOND_DOCTOR, book(ANY_DOCTOR, at(9, 0), "Иво", "0899999999").doctorId());
    }

    @Test
    void chosenDoctorIsNotReplacedByAnother() {
        book(FIRST_DOCTOR, at(9, 0), "Ана", PHONE);
        assertThrows(SlotTakenException.class, () -> book(FIRST_DOCTOR, at(9, 0), "Иво", PHONE));
    }

    @Test
    void doctorWhoDoesNotExistIsNotFound() {
        assertThrows(NotFoundException.class, () -> book(3, at(9, 0), "Ана", PHONE));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "  ", "А"})
    void missingOrTooShortNameIsRefused(String name) {
        assertThrows(InvalidInputException.class, () -> book(ANY_DOCTOR, at(9, 0), name, PHONE));
    }

    @Test
    void nameMayHave80LettersButNot81() {
        assertThrows(
                InvalidInputException.class, () -> book(ANY_DOCTOR, at(9, 0), "а".repeat(81), PHONE));
        assertEquals(at(9, 0), book(ANY_DOCTOR, at(9, 0), "а".repeat(80), PHONE).start());
    }

    @Test
    void foreignPhoneIsRefused() {
        assertThrows(
                InvalidInputException.class, () -> book(ANY_DOCTOR, at(9, 0), "Ана", "+44 20 7946 0958"));
    }

    @Test
    void timeOutsideTheNext90DaysIsRefused() {
        assertThrows(InvalidInputException.class, () -> book(ANY_DOCTOR, null, "Ана", PHONE));
        assertThrows(InvalidInputException.class, () -> book(ANY_DOCTOR, at(7, 59), "Ана", PHONE));
        assertThrows(
                InvalidInputException.class, () -> book(ANY_DOCTOR, at(9, 0).plusDays(90), "Ана", PHONE));
    }

    @Test
    void freeTimesAreShownForTodayUntilDay90() {
        assertFalse(test.online.freeSlots(CHECKUP, ANY_DOCTOR, TODAY.plusDays(90)).isEmpty());
        assertThrows(
                InvalidInputException.class,
                () -> test.online.freeSlots(CHECKUP, ANY_DOCTOR, TODAY.plusDays(91)));
        assertThrows(
                InvalidInputException.class,
                () -> test.online.freeSlots(CHECKUP, ANY_DOCTOR, TODAY.minusDays(1)));
    }

    @Test
    void treatmentNobodyOffersHasNoFreeTimes() {
        assertEquals(0, test.online.freeSlots(UNKNOWN_TREATMENT, ANY_DOCTOR, TODAY).size());
    }

    @Test
    void patientFindsTheVisitWithCodeAndPhone() {
        String reference = book(ANY_DOCTOR, at(9, 0), "Ана", PHONE).reference();
        assertEquals(at(9, 0), test.online.find(" " + reference + " ", "+359 888 123 456").start());
        assertThrows(NotFoundException.class, () -> test.online.find(reference, "0899999999"));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "12345", "12345678901", "123456789a"})
    void codeWithout10DigitsIsRefused(String code) {
        assertThrows(InvalidInputException.class, () -> test.online.find(code, PHONE));
    }

    @Test
    void movingNeedsANewTime() {
        String reference = book(ANY_DOCTOR, at(9, 0), "Ана", PHONE).reference();
        assertThrows(InvalidInputException.class, () -> test.online.move(reference, PHONE, null));
    }
}
