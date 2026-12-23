package bg.callnine.data;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;
import org.springframework.stereotype.Component;

/** The only door to the database. It fills in the clinic's number as :clinic in every SQL statement. */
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
