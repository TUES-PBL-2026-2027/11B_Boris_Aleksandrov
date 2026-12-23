package bg.callnine.data;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;
import org.springframework.stereotype.Component;

/**
 * The only door to the storeroom (the database). It writes the clinic's number, :clinic, on every request,
 * so nobody can forget it and see the shelves of another clinic.
 */
@Component
class ClinicDatabase {
    private final JdbcClient jdbc;
    private final int clinicId;

    ClinicDatabase(JdbcClient jdbc, @Value("${CLINIC_ID:1}") int clinicId) {
        this.jdbc = jdbc;
        this.clinicId = clinicId;
    }

    StatementSpec sql(String sql) {
        return jdbc.sql(sql).param("clinic", clinicId);
    }
}
