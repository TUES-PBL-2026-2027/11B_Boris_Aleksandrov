package bg.callnine;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

/**
 * Staff sign in with HTTP Basic: an employee's e-mail and password, checked against the bcrypt
 * hash in the employees table. ElevenLabs tools send a Bearer secret instead.
 */
@Component
class AccessFilter extends OncePerRequestFilter {
    private final ClinicRepository repo;
    private final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder();
    // Compared when the e-mail is unknown, so a wrong e-mail takes as long as a wrong password.
    private final String dummy = bcrypt.encode("no-such-employee");
    private final String email, password, voice;

    AccessFilter(
            ClinicRepository repo,
            @Value("${STAFF_USER:staff@callnine.local}") String email,
            @Value("${STAFF_PASSWORD}") String password,
            @Value("${TOOLS_SHARED_SECRET:}") String secret) {
        if (password.isBlank()) throw new IllegalArgumentException("Set STAFF_PASSWORD");
        this.repo = repo;
        this.email = email.strip().toLowerCase();
        this.password = password;
        voice = secret.isBlank() ? "" : "Bearer " + secret;
    }

    // The first admin comes from STAFF_USER and STAFF_PASSWORD; restarting with a new password
    // updates the hash. Only the hash is stored, never the password.
    @EventListener(ApplicationReadyEvent.class)
    void firstAdmin() {
        repo.change(
                """
                insert into employees(clinic_id,full_name,email,password_hash,role)
                values (?,'Clinic admin',?,?,'admin')
                on conflict (clinic_id,email) do update set password_hash=excluded.password_hash
                """,
                email,
                bcrypt.encode(password));
    }

    // Returns the employee id for a valid "Basic base64(email:password)" header, or null.
    Integer employee(String header) {
        if (header == null || !header.startsWith("Basic ")) return null;
        String pair;
        try {
            pair = new String(Base64.getDecoder().decode(header.substring(6)), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return null;
        }
        int colon = pair.indexOf(':');
        if (colon < 1 || pair.length() > 300) return null;
        var rows =
                repo.rows(
                        "select employee_id,password_hash from employees where clinic_id=? and"
                            + " email=? and is_active",
                        pair.substring(0, colon).strip().toLowerCase());
        String hash = rows.isEmpty() ? dummy : (String) rows.getFirst().get("password_hash");
        boolean ok = bcrypt.matches(pair.substring(colon + 1), hash);
        return ok && !rows.isEmpty() ? (Integer) rows.getFirst().get("employee_id") : null;
    }

    // Patient self-booking: exact paths and methods only, no login.
    private static boolean isPublic(String path, String method) {
        return method.equals("GET") && (path.equals("/api/public/catalog") || path.equals("/api/public/slots"))
                || method.equals("POST")
                        && (path.equals("/api/public/book")
                                || path.equals("/api/public/visit")
                                || path.equals("/api/public/move")
                                || path.equals("/api/public/cancel"));
    }

    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        String path = request.getRequestURI();
        response.setHeader("Cache-Control", "no-store");
        if (!path.matches("/[A-Za-z0-9/:-]+") || path.contains("//")) {
            response.setStatus(400);
            return;
        }
        if (path.equals("/health")
                || isPublic(path, request.getMethod())
                || path.equals("/api/voice/post-call")
                || (path.equals("/api/demo") && request.getMethod().equals("POST"))) {
            chain.doFilter(request, response);
            return;
        }
        String actual = request.getHeader("Authorization");
        if (path.startsWith("/api/staff/")) {
            Integer employee = employee(actual);
            if (employee == null) {
                response.setStatus(401);
                return;
            }
            if (!request.getMethod().equals("GET")
                    && !"1".equals(request.getHeader("X-Staff-Action"))) {
                response.setStatus(403);
                return;
            }
            request.setAttribute("employee", employee);
        } else if (!path.startsWith("/api/voice/")
                || voice.isEmpty()
                || actual == null
                || !MessageDigest.isEqual(
                        voice.getBytes(StandardCharsets.UTF_8),
                        actual.getBytes(StandardCharsets.UTF_8))) {
            response.setStatus(401);
            return;
        }
        chain.doFilter(request, response);
    }
}
