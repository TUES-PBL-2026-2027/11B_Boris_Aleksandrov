package bg.callnine.sms;

import bg.callnine.logic.SmsSender;

import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Hires one postman, the one named in SMS_PROVIDER. The only place that knows them all. */
@Configuration
class SmsConfig {
    @Bean
    SmsSender smsSender(
            ObjectMapper json,
            @Value("${SMS_PROVIDER:}") String provider,
            @Value("${SMS_USER:}") String user,
            @Value("${SMS_PASSWORD:}") String password,
            @Value("${SMS_URL:https://api.sms-gate.app/3rdparty/v1/messages}") String url,
            @Value("${SMS_FROM:}") String from) {
        SmsHttp http = new SmsHttp(user, password);
        return switch (provider.strip().toLowerCase()) {
            case "" -> new DisabledSmsSender();
            case "smsgate" -> new SmsGateSender(http, json, url);
            case "twilio" -> new TwilioSender(http, user, from);
            default -> throw new IllegalArgumentException("Unknown SMS_PROVIDER " + provider);
        };
    }
}
