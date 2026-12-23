package bg.callnine.logic;

/** Stores the clinic's own settings. */
public interface ClinicRepository {
    /** Makes other bookings wait until this transaction ends. */
    void lock();

    boolean requiresConfirmation();

    void setRequiresConfirmation(boolean required);

    void rename(String name);

    /** The setup wizard shows until this is true. */
    void setOnboarded(boolean onboarded);

    /** Gives new doctors default hours, breaks and treatments, so they can be booked at once. */
    void fillMissingSchedules();
}
