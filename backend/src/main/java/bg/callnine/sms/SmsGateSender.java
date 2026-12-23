package bg.callnine.sms;

import bg.callnine.logic.SmsException;
import bg.callnine.logic.SmsSender;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;

/** Sends through the SIM card of an Android phone with the free app SMS Gateway. */
class SmsGateSender implements SmsSender {
    private final SmsHttp http;
    private final ObjectMapper json;
    private final String url;

    SmsGateSender(SmsHttp http, ObjectMapper json, String url) {
        this.http = http;
        this.json = json;
        this.url = url;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }

    @Override
    public void send(String phone, String text) {
        http.post(url, "application/json", body(phone, text));
    }

    private String body(String phone, String text) {
        try {
            return json.writeValueAsString(
                    Map.of("textMessage", Map.of("text", text), "phoneNumbers", List.of(phone)));
        } catch (JsonProcessingException e) {
            throw new SmsException("The message cannot be written as JSON", e);
        }
    }
}
