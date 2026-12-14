package bg.callnine;

import com.fasterxml.jackson.databind.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

@RestController
class CallWebhook {
    private final ClinicRepository repo;
    private final ObjectMapper json;
    private final String secret;
    private final String agentId;

    CallWebhook(
            ClinicRepository repo,
            ObjectMapper json,
            @Value("${ELEVENLABS_WEBHOOK_SECRET:}") String secret,
            @Value("${ELEVENLABS_AGENT_ID:}") String agentId) {
        this.repo = repo;
        this.json = json;
        this.secret = secret;
        this.agentId = agentId;
    }

    boolean signed(String header, byte[] body) throws GeneralSecurityException {
        if (secret.isBlank() || header == null) return false;
        String timestamp = "", signature = "";
        for (String part : header.split(",")) {
            if (part.strip().startsWith("t=")) timestamp = part.strip().substring(2);
            if (part.strip().startsWith("v0=")) signature = part.strip().substring(3);
        }
        if (!timestamp.matches("[0-9]{1,11}") || !signature.matches("[0-9a-f]{64}")) return false;
        if (Math.abs(Instant.now().getEpochSecond() - Long.parseLong(timestamp)) > 1800)
            return false;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        mac.update((timestamp + ".").getBytes(StandardCharsets.US_ASCII));
        return MessageDigest.isEqual(mac.doFinal(body), HexFormat.of().parseHex(signature));
    }

    @PostMapping("/api/voice/post-call")
    ResponseEntity<Void> receive(
            @RequestHeader(value = "ElevenLabs-Signature", required = false) String signature,
            @RequestBody byte[] body)
            throws GeneralSecurityException {
        if (!signed(signature, body)) return ResponseEntity.status(401).build();
        JsonNode event;
        try {
            event = json.readTree(body);
        } catch (java.io.IOException e) {
            throw new IllegalArgumentException();
        }
        if (event == null || !event.isObject()) throw new IllegalArgumentException();
        JsonNode data = event.path("data");
        if (!event.path("type").asText().equals("post_call_transcription"))
            return ResponseEntity.noContent().build();
        if (agentId.isBlank() || !agentId.equals(data.path("agent_id").asText()))
            return ResponseEntity.status(403).build();
        String conversation = Input.text(data.path("conversation_id").asText(), 200);
        JsonNode metadata = data.path("metadata");
        long start = metadata.path("start_time_unix_secs").asLong(-1);
        int seconds = metadata.path("call_duration_secs").asInt(-1);
        if (start < 0 || start > Instant.now().getEpochSecond() + 300 || seconds < 0)
            throw new IllegalArgumentException();
        String caller = metadata.path("phone_call").path("external_number").asText("");
        String summary = data.path("analysis").path("transcript_summary").asText("");
        repo.change(
                """
                insert into calls(clinic_id,conversation_id,caller_phone,started_at,ended_at,summary)
                values (?,?,nullif(?,''),to_timestamp(?),to_timestamp(?),nullif(?,''))
                on conflict(clinic_id,conversation_id) do nothing
                """,
                conversation,
                caller.length() > 30 ? "" : caller,
                start,
                start + seconds,
                summary.length() > 2000 ? summary.substring(0, 2000) : summary);
        return ResponseEntity.noContent().build();
    }
}
