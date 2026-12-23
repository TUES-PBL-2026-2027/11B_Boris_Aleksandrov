package bg.callnine.web;

import bg.callnine.logic.CallService;
import bg.callnine.logic.FinishedCall;
import bg.callnine.logic.InvalidInputException;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.time.Instant;

/** The letterbox. After each phone call ElevenLabs drops a letter here that says how it went. */
@RestController
class CallWebhook {
    private static final String CALL_FINISHED = "post_call_transcription";
    private static final int MISSING = -1;

    private final CallService calls;
    private final WebhookSignature signature;
    private final ObjectMapper json;
    private final String agentId;

    CallWebhook(
            CallService calls,
            WebhookSignature signature,
            ObjectMapper json,
            @Value("${ELEVENLABS_AGENT_ID:}") String agentId) {
        this.calls = calls;
        this.signature = signature;
        this.json = json;
        this.agentId = agentId;
    }

    /** Takes the raw bytes, because the signature is made over them. */
    @PostMapping("/api/voice/post-call")
    ResponseEntity<Void> receive(
            @RequestHeader(name = "ElevenLabs-Signature", required = false) String header, @RequestBody byte[] body) {
        if (!signature.isValid(header, body)) return answer(HttpStatus.UNAUTHORIZED);
        JsonNode event = parse(body);
        if (!event.path("type").asText().equals(CALL_FINISHED)) return answer(HttpStatus.NO_CONTENT);
        JsonNode data = event.path("data");
        if (agentId.isBlank() || !agentId.equals(data.path("agent_id").asText())) return answer(HttpStatus.FORBIDDEN);
        calls.save(finishedCall(data));
        return answer(HttpStatus.NO_CONTENT);
    }

    private JsonNode parse(byte[] body) {
        try {
            return json.readTree(body);
        } catch (IOException e) {
            throw new InvalidInputException("Not JSON");
        }
    }

    private static FinishedCall finishedCall(JsonNode data) {
        JsonNode metadata = data.path("metadata");
        return new FinishedCall(
                data.path("conversation_id").asText(),
                metadata.path("phone_call").path("external_number").asText(""),
                Instant.ofEpochSecond(metadata.path("start_time_unix_secs").asLong(MISSING)),
                metadata.path("call_duration_secs").asInt(MISSING),
                data.path("analysis").path("transcript_summary").asText(""));
    }

    private static ResponseEntity<Void> answer(HttpStatus status) {
        return ResponseEntity.status(status).build();
    }
}
