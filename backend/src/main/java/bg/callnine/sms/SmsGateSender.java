package bg.callnine.sms;

import bg.callnine.logic.SmsException;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;

/** The free postman: an Android phone with the app SMS Gateway sends the SMS from its own SIM card. */
class SmsGateSender extends HttpSmsSender {
    private final ObjectMapper json;

    SmsGateSender(SmsHttp http, ObjectMapper json, String url) {
        super(http, url, "application/json");
        this.json = json;
    }

    @Override
    protected String body(String phone, String text) {
        try {
            return json.writeValueAsString(
                    Map.of("textMessage", Map.of("text", text), "phoneNumbers", List.of(phone)));
        } catch (JsonProcessingException e) {
            throw new SmsException("The message cannot be written as JSON", e);
        }
    }
}
