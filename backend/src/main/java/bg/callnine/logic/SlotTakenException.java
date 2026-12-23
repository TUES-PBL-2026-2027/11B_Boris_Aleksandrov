package bg.callnine.logic;

import java.time.LocalDateTime;
import java.util.List;

/** The chosen time is not free. Carries a few other times to offer. The web layer answers 409. */
public class SlotTakenException extends RuntimeException {
    private static final int MAX_ALTERNATIVES = 3;
    private final List<LocalDateTime> alternatives;

    public SlotTakenException(List<LocalDateTime> freeSlots) {
        alternatives = freeSlots.stream().limit(MAX_ALTERNATIVES).toList();
    }

    public List<LocalDateTime> alternatives() {
        return alternatives;
    }
}
