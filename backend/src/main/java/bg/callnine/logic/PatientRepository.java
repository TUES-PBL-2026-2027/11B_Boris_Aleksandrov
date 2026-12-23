package bg.callnine.logic;

import java.util.Optional;

/** Stores patients. */
public interface PatientRepository {
    Optional<Integer> findByPhone(String phone);

    int add(String name, String phone);

    boolean update(int id, String name, String phone);

    boolean delete(int id);
}
