package bg.callnine.logic;

import static bg.callnine.logic.TestClinic.at;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

import java.util.List;

/** Does it find the empty seats? Checks the edges too: closing time, days off and the past. */
class SlotCalculatorTest {
    private static final TimeRange NINE_TO_TEN = new TimeRange(at(9, 0), at(10, 0));

    private final SlotCalculator calculator = new SlotCalculator();

    @Test
    void offersAStartEvery15MinutesUntilTheVisitNoLongerFits() {
        assertEquals(
                List.of(at(9, 0), at(9, 15), at(9, 30)),
                calculator.freeSlots(List.of(NINE_TO_TEN), List.of(), 30, at(8, 0)));
    }

    @Test
    void visitMayStartExactlyWhenAnotherOneEnds() {
        TimeRange busy = new TimeRange(at(9, 0), at(9, 30));
        assertEquals(
                List.of(at(9, 30)), calculator.freeSlots(List.of(NINE_TO_TEN), List.of(busy), 30, at(8, 0)));
    }

    @Test
    void skipsTimesInThePast() {
        assertEquals(
                List.of(at(9, 30)), calculator.freeSlots(List.of(NINE_TO_TEN), List.of(), 30, at(9, 16)));
    }

    @Test
    void visitDoesNotContinueIntoTheNextShift() {
        TimeRange secondShift = new TimeRange(at(11, 0), at(12, 0));
        assertEquals(
                List.of(at(9, 0), at(11, 0)),
                calculator.freeSlots(List.of(NINE_TO_TEN, secondShift), List.of(), 60, at(8, 0)));
    }

    @Test
    void dayOffHasNoFreeTimes() {
        assertEquals(List.of(), calculator.freeSlots(List.of(), List.of(), 30, at(8, 0)));
    }

    @Test
    void visitLongerThanTheShiftHasNoFreeTimes() {
        assertEquals(List.of(), calculator.freeSlots(List.of(NINE_TO_TEN), List.of(), 61, at(8, 0)));
    }
}
