package bg.callnine;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Component
@Transactional(propagation = Propagation.MANDATORY)
class Access {
    private final JdbcTemplate db;
    private final String voiceKey;
    private final int clinic;

    Access(JdbcTemplate db, @Value("${CN_TOOLS_KEY}") String voiceKey, @Value("${CN_CLINIC:1}") int clinic) {
        this.db = db;
        this.voiceKey = voiceKey;
        this.clinic = clinic;
    }

    record Staff(int id, boolean admin) {}

    void scope() {
        db.queryForObject("select set_config('app.clinic_id', ?, true)", String.class, String.valueOf(clinic));
    }

    void voice(String auth) {
        if (voiceKey.length() < 32 || !MessageDigest.isEqual(("Bearer " + voiceKey).getBytes(StandardCharsets.UTF_8),
                auth.getBytes(StandardCharsets.UTF_8))) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        scope();
    }

    Staff staff(String auth) {
        var denied = new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        if (!auth.startsWith("Basic ")) throw denied;
        String[] login;
        try {
            login = new String(Base64.getDecoder().decode(auth.substring(6)), StandardCharsets.UTF_8).split(":", 2);
        } catch (IllegalArgumentException ex) {
            throw denied;
        }
        if (login.length != 2 || login[1].isBlank() || login[1].getBytes(StandardCharsets.UTF_8).length > 72) throw denied;
        scope();
        return db.query("""
            select employee_id, role from employees where is_active and email=lower(?)
            and password_hash=crypt(?,password_hash)
            """, (rs,i) -> new Staff(rs.getInt(1), rs.getString(2).equals("admin")), login[0], login[1])
            .stream().findFirst().orElseThrow(() -> denied);
    }
}
