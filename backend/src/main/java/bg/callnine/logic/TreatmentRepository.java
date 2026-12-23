package bg.callnine.logic;

/** Stores the treatments a clinic offers. */
public interface TreatmentRepository {
    void add(String name, int minutes);

    boolean update(int id, String name, int minutes);

    boolean delete(int id);
}
