package bg.callnine.sms;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import bg.callnine.logic.SmsException;
import bg.callnine.logic.SmsSender;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

/** Sends to a small web server on this computer that plays the SMS provider. */
class SmsGateSenderTest {
    private HttpServer provider;
    private int answer = 202;
    private String login;
    private String body;

    @BeforeEach
    void startProvider() throws IOException {
        provider = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        provider.createContext(
                "/",
                request -> {
                    login = request.getRequestHeaders().getFirst("Authorization");
                    body = new String(request.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                    request.sendResponseHeaders(answer, -1);
                    request.close();
                });
        provider.start();
    }

    @AfterEach
    void stopProvider() {
        provider.stop(0);
    }

    private SmsSender sender() {
        String url = "http://localhost:" + provider.getAddress().getPort() + "/message";
        return new SmsConfig().smsSender(new ObjectMapper(), "smsgate", "user", "password", url, "");
    }

    @Test
    void sendsTheTextThePhoneAndTheLogin() {
        sender().send("+359888123456", "Здравейте");
        assertEquals("Basic dXNlcjpwYXNzd29yZA==", login);
        assertTrue(body.contains("\"text\":\"Здравейте\""));
        assertTrue(body.contains("\"phoneNumbers\":[\"+359888123456\"]"));
    }

    @Test
    void refusedMessageIsAnError() {
        answer = 401;
        assertThrows(SmsException.class, () -> sender().send("+359888123456", "Здравейте"));
    }

    @Test
    void unreachableProviderIsAnError() {
        SmsSender sender = sender();
        provider.stop(0);
        assertThrows(SmsException.class, () -> sender.send("+359888123456", "Здравейте"));
    }

    @Test
    void unknownProviderStopsTheStart() {
        assertThrows(
                IllegalArgumentException.class,
                () -> new SmsConfig().smsSender(new ObjectMapper(), "pigeon", "", "", "", ""));
    }
}
