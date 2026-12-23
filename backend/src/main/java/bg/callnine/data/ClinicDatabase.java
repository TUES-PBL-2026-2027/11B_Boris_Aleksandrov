package bg.callnine.data;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;
import org.springframework.stereotype.Component;

/** Starts every SQL statement with the clinic's id already filled in as :clinic. */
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
