package bg.callnine;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AvailabilityTest {
    @Test void intervalsAreHalfOpen() {
        var start = Instant.parse("2027-01-08T10:00:00Z");
        var end = start.plusSeconds(1800);
        var visit = new AvailabilityService.Window(start,end);
        assertFalse(visit.overlaps(start.minusSeconds(900),start));
        assertFalse(visit.overlaps(end,end.plusSeconds(900)));
        assertTrue(visit.overlaps(start.minusSeconds(60),start.plusSeconds(1)));
        assertTrue(visit.overlaps(start,end));
        var busy = java.util.List.of(visit);
        assertTrue(AvailabilityService.isFree(busy, end, end.plusSeconds(900)));
        assertFalse(AvailabilityService.isFree(busy, start, end));
    }
}
