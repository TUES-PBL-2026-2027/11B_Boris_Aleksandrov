package bg.callnine.logic;

import static bg.callnine.logic.TestClinic.at;
import static bg.callnine.logic.TestClinic.clockAt;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Does the alarm clock send one SMS, on time, and never at night? */
class ReminderServiceTest {
    private static final Reminder FIRST = new Reminder(1, "+359888000001", "Усмивка", at(9, 15), "1234567890");
    private static final Reminder SECOND = new Reminder(2, "+359888000002", "Усмивка", at(10, 0), "2345678901");

    private final FakeReminders reminders = new FakeReminders();
    private final FakeSms sms = new FakeSms();

    private void runAt(LocalDateTime time) {
        new ReminderService(reminders, sms, clockAt(time)).sendDue();
    }

    @Test
    void messageSaysWhereWhenAndTheCode() {
        runAt(at(12, 0));
        assertEquals(
                "Напомняне: час в Усмивка на 07.01 в 09:15. Код 1234567890. За промяна се обадете на клиниката.",
                sms.texts.getFirst());
        assertEquals(List.of(1, 2), reminders.sent);
    }

    @Test
    void nothingIsSentAtNight() {
        runAt(at(8, 59));
        runAt(at(20, 0));
        assertEquals(List.of(), sms.texts);
    }

    @Test
    void sendingStartsAt9AndEndsBefore20() {
        runAt(at(9, 0));
        runAt(at(19, 59));
        assertEquals(4, sms.texts.size());
    }

    @Test
    void failedMessageIsTriedAgainAndDoesNotStopTheNextOne() {
        sms.brokenPhone = FIRST.phone();
        runAt(at(12, 0));
        assertEquals(List.of(2), reminders.sent);
    }

    @Test
    void nothingIsMarkedAsSentWithoutAProvider() {
        sms.enabled = false;
        runAt(at(12, 0));
        assertEquals(List.of(), reminders.sent);
    }

    private static class FakeReminders implements ReminderRepository {
        private final List<Integer> sent = new ArrayList<>();

        @Override
        public List<Reminder> findDue(LocalDateTime from, LocalDateTime to) {
            return List.of(FIRST, SECOND);
        }

        @Override
        public void markSent(int appointmentId) {
            sent.add(appointmentId);
        }
    }

    private static class FakeSms implements SmsSender {
        private final List<String> texts = new ArrayList<>();
        private boolean enabled = true;
        private String brokenPhone = "";

        @Override
        public boolean isEnabled() {
            return enabled;
        }

        @Override
        public void send(String phone, String text) {
            if (phone.equals(brokenPhone)) throw new SmsException("No signal");
            texts.add(text);
        }
    }
}
