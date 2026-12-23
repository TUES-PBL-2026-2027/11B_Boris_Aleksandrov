package bg.callnine.data;

import bg.callnine.logic.Reminder;
import bg.callnine.logic.ReminderRepository;

import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

/** Finds the visits that still wait for an SMS and ticks them off, so nobody gets two. */
@Repository
class JdbcReminderRepository implements ReminderRepository {
    private static final int BATCH_SIZE = 50;

    private final ClinicDatabase db;

    JdbcReminderRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public List<Reminder> findDue(LocalDateTime from, LocalDateTime to) {
        return db.sql(
                        """
                        select a.appointment_id,a.reference,a.starts_at::timestamp as starts,p.phone,c.name as clinic
                        from appointments a
                        join patients p on p.clinic_id=a.clinic_id and p.patient_id=a.patient_id
                        join clinics c on c.clinic_id=a.clinic_id
                        where a.clinic_id=:clinic and a.status='confirmed' and a.reminded_at is null
                          and a.starts_at>:from and a.starts_at<=:to
                        order by a.starts_at limit :batch
                        """)
                .param("from", from)
                .param("to", to)
                .param("batch", BATCH_SIZE)
                .query(
                        (rs, row) ->
                                new Reminder(
                                        rs.getInt("appointment_id"),
                                        rs.getString("phone"),
                                        rs.getString("clinic"),
                                        rs.getObject("starts", LocalDateTime.class),
                                        rs.getString("reference")))
                .list();
    }

    @Override
    public void markSent(int appointmentId) {
        db.sql("update appointments set reminded_at=now() where clinic_id=:clinic and appointment_id=:id")
                .param("id", appointmentId)
                .update();
    }
}
