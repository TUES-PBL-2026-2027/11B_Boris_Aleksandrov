package bg.callnine.logic;

import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Finds the free start times in a doctor's day, like looking for empty seats in a row.
 * It knows nothing about databases or the web, so it is easy to test.
 */
@Component
public class SlotCalculator {
    private static final int STEP_MINUTES = 15;

    public List<LocalDateTime> freeSlots(
            List<TimeRange> workingHours, List<TimeRange> busy, int minutes, LocalDateTime now) {
        List<LocalDateTime> free = new ArrayList<>();
        for (TimeRange shift : workingHours) {
            // Put the visit at the very start of the shift.
            TimeRange visit = TimeRange.startingAt(shift.start(), minutes);
            // Slide it 15 minutes at a time until it no longer fits.
            while (!visit.end().isAfter(shift.end())) {
                // Good if it has not passed and touches nothing busy.
                if (!visit.start().isBefore(now) && isFree(visit, busy)) free.add(visit.start());
                visit = TimeRange.startingAt(visit.start().plusMinutes(STEP_MINUTES), minutes);
            }
        }
        return free;
    }

    private boolean isFree(TimeRange visit, List<TimeRange> busy) {
        return busy.stream().noneMatch(visit::overlaps);
    }
}
