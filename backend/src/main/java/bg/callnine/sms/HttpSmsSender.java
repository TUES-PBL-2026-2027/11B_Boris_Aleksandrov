package bg.callnine.sms;

import bg.callnine.logic.SmsSender;

/**
 * What all postmen do the same way: carry the letter to the provider's address.
 * Each one below it (a subclass) only writes the letter in the form his provider wants.
 */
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
