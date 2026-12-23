package bg.callnine.data;

import bg.callnine.logic.TaskRepository;

import org.springframework.stereotype.Repository;

/** The storekeeper of the to-do list, for example "call this patient back". It is in PostgreSQL. */
@Repository
class JdbcTaskRepository implements TaskRepository {
    private final ClinicDatabase db;

    JdbcTaskRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public void addCallback(String phone, String note) {
        db.sql(
                        """
                        insert into tasks(clinic_id,kind,callback_phone,description)
                        values (:clinic,'callback',:phone,:note)
                        """)
                .param("phone", phone)
                .param("note", note)
                .update();
    }

    @Override
    public void addAdministrative(String note) {
        db.sql("insert into tasks(clinic_id,kind,description) values (:clinic,'administrative',:note)")
                .param("note", note)
                .update();
    }

    /** Marking a task twice keeps the first time. */
    @Override
    public boolean markDone(int id) {
        return db.sql(
                                """
                                update tasks set completed_at=coalesce(completed_at,now())
                                where clinic_id=:clinic and task_id=:id
                                """)
                        .param("id", id)
                        .update()
                > 0;
    }
}
