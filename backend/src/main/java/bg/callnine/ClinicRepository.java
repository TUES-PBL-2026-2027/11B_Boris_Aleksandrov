package bg.callnine;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
class ClinicRepository {
    private final JdbcTemplate db;
    private final int clinic;

    ClinicRepository(JdbcTemplate db, @Value("${CLINIC_ID:1}") int clinic) {
        this.db = db;
        this.clinic = clinic;
    }

    JdbcTemplate jdbc() {
        return db;
    }

    int clinicId() {
        return clinic;
    }

    // Each query takes the server's clinic ID as its first parameter.
    private Object[] parameters(Object[] rest) {
        List<Object> values = new ArrayList<>();
        values.add(clinic);
        Collections.addAll(values, rest);
        return values.toArray();
    }

    List<Map<String, Object>> rows(String sql, Object... rest) {
        return db.queryForList(sql, parameters(rest));
    }

    int change(String sql, Object... rest) {
        return db.update(sql, parameters(rest));
    }

    int number(String sql, Object... rest) {
        return db.queryForObject(sql, Integer.class, parameters(rest));
    }

    void lockClinic() {
        number("select clinic_id from clinics where clinic_id=? for update");
    }
}
