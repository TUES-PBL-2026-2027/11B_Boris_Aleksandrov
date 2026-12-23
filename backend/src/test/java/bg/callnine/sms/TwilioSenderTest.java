package bg.callnine.sms;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** Is the form for Twilio filled in correctly? */
class TwilioSenderTest {
    @Test
    void writesTheMessageAsAnEncodedForm() {
        TwilioSender sender = new TwilioSender(new SmsHttp("AC1", "password"), "AC1", "+15550001111");
        assertEquals(
                "To=%2B359888123456&From=%2B15550001111&Body=%D0%A7%D0%B0%D1%81+%26+10%3A00",
                sender.body("+359888123456", "Час & 10:00"));
    }
}
