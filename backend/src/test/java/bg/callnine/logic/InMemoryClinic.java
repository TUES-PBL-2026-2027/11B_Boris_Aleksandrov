package bg.callnine.logic;

/** Remembers the clinic's settings in fields. */
class InMemoryClinic implements ClinicRepository {
    private boolean requiresConfirmation;

    @Override
    public void lock() {
        // One test runs in one thread, so there is nobody to wait for.
    }

    @Override
    public boolean requiresConfirmation() {
        return requiresConfirmation;
    }

    @Override
    public void setRequiresConfirmation(boolean required) {
        requiresConfirmation = required;
    }

    @Override
    public void rename(String name) {
        throw new UnsupportedOperationException("Not needed by the booking tests");
    }

    @Override
    public void setOnboarded(boolean onboarded) {
        throw new UnsupportedOperationException("Not needed by the booking tests");
    }

    @Override
    public void fillMissingSchedules() {
        throw new UnsupportedOperationException("Not needed by the booking tests");
    }
}
