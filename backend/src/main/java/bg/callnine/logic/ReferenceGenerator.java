package bg.callnine.logic;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;

/** Makes the 10-digit code of a visit. It is like a cloakroom ticket: whoever has it gets the coat. */
@Component
public class ReferenceGenerator {
    private static final long SMALLEST = 1_000_000_000L;
    private static final long LIMIT = 10_000_000_000L;

    private final AppointmentRepository appointments;
    // SecureRandom, because a predictable code would let strangers change visits.
    private final SecureRandom random = new SecureRandom();

    public ReferenceGenerator(AppointmentRepository appointments) {
        this.appointments = appointments;
    }

    String next() {
        String reference;
        do {
            reference = Long.toString(random.nextLong(SMALLEST, LIMIT));
        } while (appointments.referenceExists(reference));
        return reference;
    }
}
