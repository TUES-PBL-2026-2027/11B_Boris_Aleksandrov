package bg.callnine.sms;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/** The postman from the company Twilio. It wants the message as a filled-in form, not as JSON. */
class TwilioSender extends HttpSmsSender {
    private static final String URL = "https://api.twilio.com/2010-04-01/Accounts/%s/Messages.json";

    private final String from;

    TwilioSender(SmsHttp http, String account, String from) {
        super(http, URL.formatted(encode(account)), "application/x-www-form-urlencoded");
        this.from = from;
    }

    @Override
    protected String body(String phone, String text) {
        return "To=" + encode(phone) + "&From=" + encode(from) + "&Body=" + encode(text);
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
