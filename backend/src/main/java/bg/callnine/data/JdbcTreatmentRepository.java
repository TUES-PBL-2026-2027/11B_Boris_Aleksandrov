package bg.callnine.data;

import bg.callnine.logic.TreatmentRepository;

import org.springframework.stereotype.Repository;

/** The storekeeper of treatments. In PostgreSQL their table is called services. */
@Repository
class JdbcTreatmentRepository implements TreatmentRepository {
    private final ClinicDatabase db;

    JdbcTreatmentRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public void add(String name, int minutes) {
        db.sql("insert into services(clinic_id,name,duration_minutes) values (:clinic,:name,:minutes)")
                .param("name", name)
                .param("minutes", minutes)
                .update();
    }

    @Override
    public boolean update(int id, String name, int minutes) {
        return db.sql(
                                """
                                update services set name=:name,duration_minutes=:minutes
                                where clinic_id=:clinic and service_id=:id
                                """)
                        .param("name", name)
                        .param("minutes", minutes)
                        .param("id", id)
                        .update()
                > 0;
    }

    /** The links to doctors go first, because a foreign key points at the treatment. */
    @Override
    public boolean delete(int id) {
        db.sql("delete from service_practitioners where clinic_id=:clinic and service_id=:id")
                .param("id", id)
                .update();
        return db.sql("delete from services where clinic_id=:clinic and service_id=:id").param("id", id).update() > 0;
    }
}
