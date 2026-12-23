package bg.callnine.data;

import bg.callnine.logic.Employee;
import bg.callnine.logic.EmployeeRepository;

import org.springframework.stereotype.Repository;

import java.util.Optional;

/** The storekeeper of the people who can sign in. PostgreSQL has no passwords, only their fingerprints. */
@Repository
class JdbcEmployeeRepository implements EmployeeRepository {
    private final ClinicDatabase db;

    JdbcEmployeeRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public Optional<Employee> findActive(String email) {
        return db.sql(
                        """
                        select employee_id,password_hash from employees
                        where clinic_id=:clinic and email=:email and is_active
                        """)
                .param("email", email)
                .query((rs, row) -> new Employee(rs.getInt("employee_id"), rs.getString("password_hash")))
                .optional();
    }

    @Override
    public void saveAdmin(String email, String passwordHash) {
        db.sql(
                        """
                        insert into employees(clinic_id,full_name,email,password_hash,role)
                        values (:clinic,'Clinic admin',:email,:hash,'admin')
                        on conflict (clinic_id,email) do update set password_hash=excluded.password_hash
                        """)
                .param("email", email)
                .param("hash", passwordHash)
                .update();
    }
}
