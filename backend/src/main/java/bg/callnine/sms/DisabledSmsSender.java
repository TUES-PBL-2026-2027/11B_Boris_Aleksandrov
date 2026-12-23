package bg.callnine.sms;

import bg.callnine.logic.SmsException;
import bg.callnine.logic.SmsSender;

/** The postman on holiday: used when no SMS provider is set up. He says so and sends nothing. */
class DisabledSmsSender implements SmsSender {
    @Override
    public boolean isEnabled() {
        return false;
    }

    @Override
    public void send(String phone, String text) {
        throw new SmsException("SMS is not set up");
    }
}
