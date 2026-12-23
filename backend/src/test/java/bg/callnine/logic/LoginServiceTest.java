package bg.callnine.logic;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

/** Can only the right email with the right password come in? */
class LoginServiceTest {
    private static final int FASTEST = 4;
    private static final String PASSWORD = "correct horse";

    private final FakeEmployees employees = new FakeEmployees();
    private final LoginService logins = new LoginService(employees, new BCryptPasswordEncoder(FASTEST));

    @BeforeEach
    void saveAdmin() {
        logins.saveAdmin("Boss@Clinic.bg", PASSWORD);
    }

    @Test
    void rightPasswordSignsInWhateverTheLetterCase() {
        assertEquals(Optional.of(1), logins.signIn(" BOSS@clinic.bg ", PASSWORD));
    }

    @Test
    void wrongPasswordAndUnknownEmailGetTheSameAnswer() {
        assertEquals(Optional.empty(), logins.signIn("boss@clinic.bg", "wrong"));
        assertEquals(Optional.empty(), logins.signIn("nobody@clinic.bg", PASSWORD));
    }

    @Test
    void passwordItselfIsNeverStored() {
        assertNotEquals(PASSWORD, employees.hash);
    }

    @Test
    void blankAdminPasswordStopsTheStart() {
        assertThrows(InvalidInputException.class, () -> logins.saveAdmin("boss@clinic.bg", " "));
    }

    private static class FakeEmployees implements EmployeeRepository {
        private String email;
        private String hash;

        @Override
        public Optional<Employee> findActive(String wanted) {
            return wanted.equals(email) ? Optional.of(new Employee(1, hash)) : Optional.empty();
        }

        @Override
        public void saveAdmin(String newEmail, String passwordHash) {
            email = newEmail;
            hash = passwordHash;
        }
    }
}
