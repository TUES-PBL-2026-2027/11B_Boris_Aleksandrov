package bg.callnine.logic;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/** The alarm clock. Every 5 minutes it looks for confirmed visits in the next 24 hours and sends one SMS. */
@Service
public class ReminderService {
    private static final Logger log = LoggerFactory.getLogger(ReminderService.class);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd.MM");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");
    private static final int FIRST_HOUR = 9;
    private static final int LAST_HOUR = 20;
    private static final int HOURS_AHEAD = 24;
    private static final long FIRST_RUN_MS = 60_000;
    private static final long PAUSE_MS = 300_000;

    private final ReminderRepository reminders;
    private final SmsSender sms;
    private final Clock clock;

    public ReminderService(ReminderRepository reminders, SmsSender sms, Clock clock) {
        this.reminders = reminders;
        this.sms = sms;
        this.clock = clock;
    }

    @Scheduled(initialDelay = FIRST_RUN_MS, fixedDelay = PAUSE_MS)
    public void sendDue() {
        LocalDateTime now = LocalDateTime.now(clock);
        if (!sms.isEnabled() || isQuietTime(now)) return;
        reminders.findDue(now, now.plusHours(HOURS_AHEAD)).forEach(this::send);
    }

    private void send(Reminder reminder) {
        try {
            sms.send(reminder.phone(), text(reminder));
            reminders.markSent(reminder.appointmentId());
        } catch (SmsException e) {
            // Not marked as sent, so the next run tries again. No phone number in the log.
            log.warn("SMS reminder for appointment {} failed: {}", reminder.appointmentId(), e.getMessage());
        }
    }

    private static boolean isQuietTime(LocalDateTime now) {
        return now.getHour() < FIRST_HOUR || now.getHour() >= LAST_HOUR;
    }

    private static String text(Reminder r) {
        return "Напомняне: час в %s на %s в %s. Код %s. За промяна се обадете на клиниката."
                .formatted(r.clinic(), r.start().format(DAY), r.start().format(TIME), r.reference());
    }
}
