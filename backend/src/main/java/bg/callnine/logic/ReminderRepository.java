package bg.callnine.logic;

import java.time.LocalDateTime;
import java.util.List;

/** Knows which visits still need an SMS reminder. */
public interface ReminderRepository {
    List<Reminder> findDue(LocalDateTime from, LocalDateTime to);

    void markSent(int appointmentId);
}
