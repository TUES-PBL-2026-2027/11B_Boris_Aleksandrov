package bg.callnine.logic;

/** Stores the questions the phone assistant can answer. */
public interface FaqRepository {
    void add(String question, String answer);

    boolean update(int id, String question, String answer);

    boolean delete(int id);
}
