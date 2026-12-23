package bg.callnine.logic;

import java.util.Optional;

/** Stores the people who can sign in. */
public interface EmployeeRepository {
    Optional<Employee> findActive(String email);

    void saveAdmin(String email, String passwordHash);
}
