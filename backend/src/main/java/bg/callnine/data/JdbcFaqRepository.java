package bg.callnine.data;

import bg.callnine.logic.FaqRepository;

import org.springframework.stereotype.Repository;

/** The storekeeper of questions and answers for the phone assistant. They are in PostgreSQL. */
@Repository
class JdbcFaqRepository implements FaqRepository {
    private final ClinicDatabase db;

    JdbcFaqRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public void add(String question, String answer) {
        db.sql("insert into faq_items(clinic_id,question,answer) values (:clinic,:question,:answer)")
                .param("question", question)
                .param("answer", answer)
                .update();
    }

    @Override
    public boolean update(int id, String question, String answer) {
        return db.sql(
                                """
                                update faq_items set question=:question,answer=:answer
                                where clinic_id=:clinic and faq_id=:id
                                """)
                        .param("question", question)
                        .param("answer", answer)
                        .param("id", id)
                        .update()
                > 0;
    }

    @Override
    public boolean delete(int id) {
        return db.sql("delete from faq_items where clinic_id=:clinic and faq_id=:id").param("id", id).update() > 0;
    }
}
