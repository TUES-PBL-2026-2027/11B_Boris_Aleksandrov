package bg.callnine.logic;

/** Stores finished phone calls. */
public interface CallRepository {
    /** Saving the same conversation twice keeps one record. */
    void save(FinishedCall call);
}
