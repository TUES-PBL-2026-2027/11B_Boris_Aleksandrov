package bg.callnine.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Checks the wax seal on a letter. Only ElevenLabs and we know the secret, so only ElevenLabs can make
 * the right seal. A changed letter or a wrong seal goes in the bin.
 */
@Component
class WebhookSignature {
    private static final String ALGORITHM = "HmacSHA256";
    private static final Duration MAX_AGE = Duration.ofMinutes(30);
    /** The header looks like "t=1700000000,v0=9f86d0...": the time, then the signature. */
    private static final Pattern HEADER = Pattern.compile("t=([0-9]{1,11}),\\s*v0=([0-9a-f]{64})");

    private final String secret;
    private final Clock clock;

    WebhookSignature(@Value("${ELEVENLABS_WEBHOOK_SECRET:}") String secret, Clock clock) {
        this.secret = secret;
        this.clock = clock;
    }

    boolean isValid(String header, byte[] body) {
        if (secret.isBlank() || header == null) return false;
        Matcher parts = HEADER.matcher(header.strip());
        if (!parts.matches()) return false;
        String time = parts.group(1);
        // An old message could be a recorded one, sent again by someone else.
        Duration age = Duration.between(Instant.ofEpochSecond(Long.parseLong(time)), clock.instant()).abs();
        if (age.compareTo(MAX_AGE) > 0) return false;
        return MessageDigest.isEqual(sign(time, body), HexFormat.of().parseHex(parts.group(2)));
    }

    /** Makes the seal from the secret, the time and the letter. Change one character and it is different. */
    private byte[] sign(String time, byte[] body) {
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), ALGORITHM));
            mac.update((time + ".").getBytes(StandardCharsets.UTF_8));
            return mac.doFinal(body);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Every Java has " + ALGORITHM, e);
        }
    }
}
