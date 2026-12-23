package bg.callnine.sms;

import bg.callnine.logic.SmsSender;

/** What every provider on the internet shares. A subclass only writes the message in its own format. */
abstract class HttpSmsSender implements SmsSender {
    private final SmsHttp http;
    private final String url;
    private final String contentType;

    protected HttpSmsSender(SmsHttp http, String url, String contentType) {
        this.http = http;
        this.url = url;
        this.contentType = contentType;
    }

    @Override
    public final boolean isEnabled() {
        return true;
    }

    @Override
    public final void send(String phone, String text) {
        http.post(url, contentType, body(phone, text));
    }

    /** The message the way this provider expects it. */
    protected abstract String body(String phone, String text);
}
