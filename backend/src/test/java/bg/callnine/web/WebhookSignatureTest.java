package bg.callnine.web;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

/** Do we open only letters with a real and fresh seal? */
class WebhookSignatureTest {
    private static final long SIGNED_AT = 1_700_000_000;
    private static final byte[] BODY = "{\"a\":1}".getBytes(StandardCharsets.UTF_8);
    // printf '1700000000.{"a":1}' | openssl dgst -sha256 -hmac secret
    private static final String HEADER = "t=1700000000,v0=49f24e537407743fa4a0242bb63b94b9a47ee99cbbe071ccd8a22550ae411686";

    private static WebhookSignature signature(String secret, long now) {
        return new WebhookSignature(secret, Clock.fixed(Instant.ofEpochSecond(now), ZoneOffset.UTC));
    }

    @Test
    void messageSignedWithTheSharedSecretIsAccepted() {
        assertTrue(signature("secret", SIGNED_AT).isValid(HEADER, BODY));
    }

    @Test
    void changedMessageIsRefused() {
        byte[] changed = "{\"a\":2}".getBytes(StandardCharsets.UTF_8);
        assertFalse(signature("secret", SIGNED_AT).isValid(HEADER, changed));
    }

    @Test
    void otherSecretIsRefused() {
        assertFalse(signature("other", SIGNED_AT).isValid(HEADER, BODY));
        assertFalse(signature("", SIGNED_AT).isValid(HEADER, BODY));
    }

    @Test
    void messageOlderThan30MinutesIsRefused() {
        assertTrue(signature("secret", SIGNED_AT + 1800).isValid(HEADER, BODY));
        assertFalse(signature("secret", SIGNED_AT + 1801).isValid(HEADER, BODY));
    }

    @Test
    void missingOrBrokenHeaderIsRefused() {
        assertFalse(signature("secret", SIGNED_AT).isValid(null, BODY));
        assertFalse(signature("secret", SIGNED_AT).isValid("t=abc,v0=1", BODY));
    }
}
