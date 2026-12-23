package bg.callnine.logic;

import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/** Keeps the history of phone calls. */
@Service
public class CallService {
    private static final int MAX_ID_LENGTH = 200;
    private static final int MAX_PHONE_LENGTH = 30;
    private static final int MAX_SUMMARY_LENGTH = 2000;
    private static final Duration CLOCK_DIFFERENCE = Duration.ofMinutes(5);

    private final CallRepository calls;
    private final Clock clock;

    public CallService(CallRepository calls, Clock clock) {
        this.calls = calls;
        this.clock = clock;
    }

    public void save(FinishedCall call) {
        Instant latestStart = clock.instant().plus(CLOCK_DIFFERENCE);
        if (call.startedAt().isBefore(Instant.EPOCH) || call.startedAt().isAfter(latestStart))
            throw new InvalidInputException("The call has an impossible start");
        if (call.seconds() < 0) throw new InvalidInputException("The call has a negative length");
        String summary = call.summary();
        // A long summary is cut and an odd phone number is dropped, so the call itself is never lost.
        calls.save(
                new FinishedCall(
                        Input.text(call.conversationId(), MAX_ID_LENGTH),
                        call.callerPhone().length() > MAX_PHONE_LENGTH ? "" : call.callerPhone(),
                        call.startedAt(),
                        call.seconds(),
                        summary.substring(0, Math.min(summary.length(), MAX_SUMMARY_LENGTH))));
    }
}
