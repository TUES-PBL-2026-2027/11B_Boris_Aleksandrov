package bg.callnine.logic;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Optional;

/** Checks who is signing in. We never keep the password, only its fingerprint (a hash). */
@Service
public class LoginService {
    private final EmployeeRepository employees;
    private final PasswordEncoder passwords;
    // Compared when the e-mail is unknown, so a wrong e-mail takes as long as a wrong password.
    private final String unknownEmployeeHash;

    public LoginService(EmployeeRepository employees, PasswordEncoder passwords) {
        this.employees = employees;
        this.passwords = passwords;
        unknownEmployeeHash = passwords.encode("no-such-employee");
    }

    /** The employee's id, or empty when the e-mail or the password is wrong. */
    public Optional<Integer> signIn(String email, String password) {
        Optional<Employee> employee = employees.findActive(normalize(email));
        String hash = employee.map(Employee::passwordHash).orElse(unknownEmployeeHash);
        return passwords.matches(password, hash) ? employee.map(Employee::id) : Optional.empty();
    }

    /** Creates the first administrator, or changes their password. Only the hash is stored. */
    public void saveAdmin(String email, String password) {
        if (password.isBlank()) throw new InvalidInputException("Set STAFF_PASSWORD");
        employees.saveAdmin(normalize(email), passwords.encode(password));
    }

    private static String normalize(String email) {
        return email.strip().toLowerCase();
    }
}
