package bg.callnine.logic;

import static bg.callnine.logic.TestClinic.PHONE;
import static bg.callnine.logic.TestClinic.at;
import static bg.callnine.logic.TestClinic.request;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

/** Do booking, moving and cancelling follow the rules? The visits are in a list, not in a database. */
class BookingServiceTest {
    private static final int EMPLOYEE = 7;
    private static final String OTHER_PHONE = "0899999999";

    private final TestClinic test = new TestClinic();

    @Test
    void newVisitIsConfirmedAtOnce() {
        Receipt receipt = test.book(at(9, 0));
        assertEquals(AppointmentStatus.CONFIRMED, receipt.status());
        assertTrue(receipt.reference().matches("[0-9]{10}"));
    }

    @Test
    void newVisitWaitsWhenTheClinicConfirmsByHand() {
        test.clinic.setRequiresConfirmation(true);
        assertEquals(AppointmentStatus.PENDING, test.book(at(9, 0)).status());
    }

    @Test
    void takenTimeIsRefusedWithOtherTimes() {
        test.book(at(9, 0));
        SlotTakenException e = assertThrows(SlotTakenException.class, () -> test.book(at(9, 15)));
        assertEquals(List.of(at(9, 30), at(10, 30), at(10, 45)), e.alternatives());
    }

    @Test
    void timeDuringABreakIsRefused() {
        assertThrows(SlotTakenException.class, () -> test.book(at(10, 0)));
    }

    @Test
    void timeInThePastIsRefused() {
        assertThrows(SlotTakenException.class, () -> test.book(at(9, 0).minusDays(1)));
    }

    @Test
    void missingTimeIsRefused() {
        assertThrows(InvalidInputException.class, () -> test.book(null));
    }

    @Test
    void refusedBookingSavesNothing() {
        assertThrows(InvalidInputException.class, () -> test.bookings.book(request(at(9, 0), "none")));
        assertEquals(0, test.patients.count());
        assertEquals(List.of(), test.appointments.statuses());
    }

    @Test
    void samePhoneWrittenDifferentlyIsTheSamePatient() {
        test.book(at(9, 0));
        test.bookings.book(request(at(9, 30), "+359 888 123 456"));
        assertEquals(1, test.patients.count());
    }

    @Test
    void movingKeepsTheOldVisitAsHistory() {
        Receipt receipt = test.book(at(9, 0));
        Receipt moved = test.bookings.moveForPatient(receipt.reference(), PHONE, at(11, 0));
        assertEquals(receipt.reference(), moved.reference());
        assertEquals(at(11, 0), moved.start());
        assertEquals(
                List.of(AppointmentStatus.RESCHEDULED, AppointmentStatus.CONFIRMED),
                test.appointments.statuses());
        assertEquals(0, test.appointments.last().movedFromId());
        assertEquals(Arrays.asList(null, receipt.reference()), test.appointments.references());
    }

    @Test
    void visitMayMoveToATimeThatOverlapsItsOldOne() {
        Receipt receipt = test.book(at(9, 0));
        assertEquals(at(9, 15), test.bookings.moveForStaff(receipt.reference(), at(9, 15)).start());
    }

    @Test
    void movingAConfirmedVisitNeedsANewConfirmation() {
        test.clinic.setRequiresConfirmation(true);
        String reference = test.book(at(9, 0)).reference();
        test.bookings.confirm(reference, EMPLOYEE);
        Receipt moved = test.bookings.moveForPatient(reference, PHONE, at(11, 0));
        assertEquals(AppointmentStatus.PENDING, moved.status());
    }

    @Test
    void strangerCannotMoveOrCancelAVisit() {
        String reference = test.book(at(9, 0)).reference();
        assertThrows(
                NotFoundException.class,
                () -> test.bookings.moveForPatient(reference, OTHER_PHONE, at(11, 0)));
        assertThrows(
                NotFoundException.class, () -> test.bookings.cancelForPatient(reference, OTHER_PHONE));
        assertEquals(List.of(AppointmentStatus.CONFIRMED), test.appointments.statuses());
    }

    @Test
    void cancelledVisitFreesItsTime() {
        String reference = test.book(at(9, 0)).reference();
        test.bookings.cancelForPatient(reference, PHONE);
        assertEquals(at(9, 0), test.book(at(9, 0)).start());
    }

    @Test
    void visitCannotBeCancelledTwice() {
        String reference = test.book(at(9, 0)).reference();
        test.bookings.cancelForStaff(reference);
        assertThrows(NotFoundException.class, () -> test.bookings.cancelForStaff(reference));
    }

    @Test
    void visitCannotBeCompletedBeforeItIsConfirmed() {
        test.clinic.setRequiresConfirmation(true);
        String reference = test.book(at(9, 0)).reference();
        assertThrows(NotFoundException.class, () -> test.bookings.complete(reference));
    }
}
