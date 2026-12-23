package bg.callnine.data;

import bg.callnine.logic.ClinicRepository;

import org.springframework.stereotype.Repository;

/** The storekeeper of the clinic's own settings, such as its name. They are in PostgreSQL. */
@Repository
class JdbcClinicRepository implements ClinicRepository {
    private final ClinicDatabase db;

    JdbcClinicRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public void lock() {
        db.sql("select clinic_id from clinics where clinic_id=:clinic for update").query(Integer.class).single();
    }

    @Override
    public boolean requiresConfirmation() {
        return db.sql("select requires_confirmation from clinics where clinic_id=:clinic")
                .query(Boolean.class)
                .single();
    }

    @Override
    public void setRequiresConfirmation(boolean required) {
        db.sql("update clinics set requires_confirmation=:required where clinic_id=:clinic")
                .param("required", required)
                .update();
    }

    @Override
    public void rename(String name) {
        db.sql("update clinics set name=:name where clinic_id=:clinic").param("name", name).update();
    }

    @Override
    public void setOnboarded(boolean onboarded) {
        db.sql("update clinics set onboarded=:onboarded where clinic_id=:clinic")
                .param("onboarded", onboarded)
                .update();
    }

    @Override
    public void fillMissingSchedules() {
        addDefaultHours();
        addDefaultBreaks();
        linkUnusedTreatments();
    }

    /** Monday to Friday, 9:00 to 17:00, for doctors who have no hours yet. */
    private void addDefaultHours() {
        db.sql(
                        """
                        insert into working_hours(clinic_id,practitioner_id,day_of_week,start_time,end_time)
                        select p.clinic_id,p.practitioner_id,weekday,'09:00','17:00'
                        from practitioners p cross join generate_series(1,5) weekday
                        where p.clinic_id=:clinic and not exists
                          (select 1 from working_hours w
                           where w.clinic_id=p.clinic_id and w.practitioner_id=p.practitioner_id)
                        """)
                .update();
    }

    /** Lunch from 12:00 to 13:00 for doctors who have no breaks yet. */
    private void addDefaultBreaks() {
        db.sql(
                        """
                        insert into breaks(clinic_id,practitioner_id,day_of_week,start_time,end_time)
                        select w.clinic_id,w.practitioner_id,w.day_of_week,'12:00','13:00' from working_hours w
                        where w.clinic_id=:clinic and w.start_time<'12:00' and w.end_time>'13:00' and not exists
                          (select 1 from breaks b
                           where b.clinic_id=w.clinic_id and b.practitioner_id=w.practitioner_id)
                        """)
                .update();
    }

    /** A doctor without treatments gets all of them; a treatment without doctors goes to everyone. */
    private void linkUnusedTreatments() {
        db.sql(
                        """
                        insert into service_practitioners(clinic_id,practitioner_id,service_id)
                        select p.clinic_id,p.practitioner_id,s.service_id
                        from practitioners p join services s on s.clinic_id=p.clinic_id
                        where p.clinic_id=:clinic
                          and (not exists (select 1 from service_practitioners l
                                           where l.clinic_id=p.clinic_id and l.practitioner_id=p.practitioner_id)
                            or not exists (select 1 from service_practitioners l
                                           where l.clinic_id=p.clinic_id and l.service_id=s.service_id))
                        on conflict do nothing
                        """)
                .update();
    }
}
