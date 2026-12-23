package bg.callnine.sms;

import bg.callnine.logic.SmsSender;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/** Sends through Twilio. */
class TwilioSender implements SmsSender {
    private static final String URL = "https://api.twilio.com/2010-04-01/Accounts/%s/Messages.json";

    private final SmsHttp http;
    private final String account;
    private final String from;

    TwilioSender(SmsHttp http, String account, String from) {
        this.http = http;
        this.account = account;
        this.from = from;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }

    @Override
    public void send(String phone, String text) {
        String form = "To=" + encode(phone) + "&From=" + encode(from) + "&Body=" + encode(text);
        http.post(URL.formatted(encode(account)), "application/x-www-form-urlencoded", form);
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
