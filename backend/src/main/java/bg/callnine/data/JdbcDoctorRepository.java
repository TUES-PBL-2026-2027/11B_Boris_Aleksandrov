package bg.callnine.data;

import bg.callnine.logic.DoctorRepository;
import bg.callnine.logic.WeeklyHours;

import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;
import org.springframework.stereotype.Repository;

import java.time.LocalTime;

/** The storekeeper of doctors: who they are, when they work and what they treat. It is all in PostgreSQL. */
@Repository
class JdbcDoctorRepository implements DoctorRepository {
    private final ClinicDatabase db;

    JdbcDoctorRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public void add(String name) {
        db.sql("insert into practitioners(clinic_id,full_name) values (:clinic,:name)")
                .param("name", name)
                .update();
    }

    @Override
    public boolean rename(int id, String name) {
        return forDoctor(
                                "update practitioners set full_name=:name"
                                        + " where clinic_id=:clinic and practitioner_id=:doctor",
                                id)
                        .param("name", name)
                        .update()
                > 0;
    }

    /** Foreign keys refuse to leave orphans, so the schedule goes first and the doctor last. */
    @Override
    public boolean delete(int id) {
        forDoctor("delete from breaks where clinic_id=:clinic and practitioner_id=:doctor", id).update();
        forDoctor("delete from working_hours where clinic_id=:clinic and practitioner_id=:doctor", id).update();
        forDoctor("delete from service_practitioners where clinic_id=:clinic and practitioner_id=:doctor", id)
                .update();
        return forDoctor("delete from practitioners where clinic_id=:clinic and practitioner_id=:doctor", id)
                        .update()
                > 0;
    }

    @Override
    public void allowTreatment(int doctorId, int treatmentId) {
        forDoctor(
                        """
                        insert into service_practitioners(clinic_id,practitioner_id,service_id)
                        values (:clinic,:doctor,:treatment) on conflict do nothing
                        """,
                        doctorId)
                .param("treatment", treatmentId)
                .update();
    }

    @Override
    public void removeTreatment(int doctorId, int treatmentId) {
        forDoctor(
                        """
                        delete from service_practitioners
                        where clinic_id=:clinic and practitioner_id=:doctor and service_id=:treatment
                        """,
                        doctorId)
                .param("treatment", treatmentId)
                .update();
    }

    /** One working interval per doctor and weekday: saving again replaces it. */
    @Override
    public void saveHours(WeeklyHours hours) {
        saveWeekly(
                """
                insert into working_hours(clinic_id,practitioner_id,day_of_week,start_time,end_time)
                values (:clinic,:doctor,:weekday,:opens,:closes)
                on conflict (clinic_id,practitioner_id,day_of_week)
                do update set start_time=excluded.start_time,end_time=excluded.end_time
                """,
                hours);
    }

    /** The database itself refuses overlapping breaks and breaks on a day off. */
    @Override
    public void addBreak(WeeklyHours pause) {
        saveWeekly(
                """
                insert into breaks(clinic_id,practitioner_id,day_of_week,start_time,end_time)
                values (:clinic,:doctor,:weekday,:opens,:closes)
                """,
                pause);
    }

    @Override
    public boolean deleteHours(int doctorId, int weekday) {
        forDoctor(
                        "delete from breaks"
                                + " where clinic_id=:clinic and practitioner_id=:doctor and day_of_week=:weekday",
                        doctorId)
                .param("weekday", weekday)
                .update();
        return forDoctor(
                                "delete from working_hours"
                                        + " where clinic_id=:clinic and practitioner_id=:doctor"
                                        + " and day_of_week=:weekday",
                                doctorId)
                        .param("weekday", weekday)
                        .update()
                > 0;
    }

    @Override
    public boolean deleteBreak(int doctorId, int weekday, LocalTime start) {
        return forDoctor(
                                """
                                delete from breaks where clinic_id=:clinic and practitioner_id=:doctor
                                  and day_of_week=:weekday and start_time=:start
                                """,
                                doctorId)
                        .param("weekday", weekday)
                        .param("start", start)
                        .update()
                > 0;
    }

    private StatementSpec forDoctor(String sql, int doctorId) {
        return db.sql(sql).param("doctor", doctorId);
    }

    private void saveWeekly(String sql, WeeklyHours hours) {
        forDoctor(sql, hours.doctorId())
                .param("weekday", hours.weekday())
                .param("opens", hours.opens())
                .param("closes", hours.closes())
                .update();
    }
}
