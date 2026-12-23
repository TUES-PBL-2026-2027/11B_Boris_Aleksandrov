package bg.callnine.data;

import bg.callnine.logic.PatientRepository;

import org.springframework.stereotype.Repository;

import java.util.Optional;

/** The storekeeper of patients: finds them in PostgreSQL by phone number and adds the new ones. */
@Repository
class JdbcPatientRepository implements PatientRepository {
    private final ClinicDatabase db;

    JdbcPatientRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public Optional<Integer> findByPhone(String phone) {
        return db.sql(
                        """
                        select patient_id from patients where clinic_id=:clinic and phone=:phone
                        order by patient_id limit 1
                        """)
                .param("phone", phone)
                .query(Integer.class)
                .optional();
    }

    @Override
    public int add(String name, String phone) {
        return db.sql(
                        """
                        insert into patients(clinic_id,full_name,phone) values (:clinic,:name,:phone)
                        returning patient_id
                        """)
                .param("name", name)
                .param("phone", phone)
                .query(Integer.class)
                .single();
    }

    @Override
    public boolean update(int id, String name, String phone) {
        return db.sql(
                                """
                                update patients set full_name=:name,phone=:phone
                                where clinic_id=:clinic and patient_id=:id
                                """)
                        .param("name", name)
                        .param("phone", phone)
                        .param("id", id)
                        .update()
                > 0;
    }

    @Override
    public boolean delete(int id) {
        return db.sql("delete from patients where clinic_id=:clinic and patient_id=:id").param("id", id).update() > 0;
    }
}
