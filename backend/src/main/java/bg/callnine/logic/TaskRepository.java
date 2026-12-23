package bg.callnine.logic;

/** Stores the to-do list of the staff. */
public interface TaskRepository {
    void addCallback(String phone, String note);

    void addAdministrative(String note);

    boolean markDone(int id);
}
