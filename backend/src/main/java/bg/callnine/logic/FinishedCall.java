package bg.callnine.logic;

import java.time.Instant;

/** A phone call that has ended. */
public record FinishedCall(
        String conversationId, String callerPhone, Instant startedAt, int seconds, String summary) {}
