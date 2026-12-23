package bg.callnine.data;

import bg.callnine.logic.Appointment;
import bg.callnine.logic.AppointmentRepository;
import bg.callnine.logic.AppointmentStatus;
import bg.callnine.logic.NewAppointment;
import bg.callnine.logic.TimeRange;
import bg.callnine.logic.VisitDetails;

import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * The storekeeper of visits: puts them in PostgreSQL and finds them again. Here is only SQL and no rules.
 * A visit is never deleted. It only gets a new status, like a line crossed out in a notebook.
 */
@Repository
class JdbcAppointmentRepository implements AppointmentRepository {
    private final ClinicDatabase db;

    JdbcAppointmentRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public List<TimeRange> busyTimes(int doctorId, LocalDate day) {
        return db.sql(
                        """
                        select starts_at::timestamp as starts,ends_at::timestamp as ends from appointments
                        where clinic_id=:clinic and practitioner_id=:doctor
                          and status in ('pending','confirmed') and starts_at<:nextDay and ends_at>:day
                        """)
                .param("doctor", doctorId)
                .param("day", day.atStartOfDay())
                .param("nextDay", day.plusDays(1).atStartOfDay())
                .query(
                        (rs, row) ->
                                new TimeRange(
                                        rs.getObject("starts", LocalDateTime.class),
                                        rs.getObject("ends", LocalDateTime.class)))
                .list();
    }

    @Override
    public boolean referenceExists(String reference) {
        return db.sql(
                        """
                        select exists (select 1 from appointments
                                       where clinic_id=:clinic and reference=:reference)
                        """)
                .param("reference", reference)
                .query(Boolean.class)
                .single();
    }

    @Override
    public void add(NewAppointment appointment) {
        db.sql(
                        """
                        insert into appointments(clinic_id,reference,patient_id,practitioner_id,service_id,
                            starts_at,ends_at,status,confirmed_by,rescheduled_from_id)
                        values (:clinic,:reference,:patient,:doctor,:treatment,
                            :start,:end,:status,:confirmedBy,:movedFrom)
                        """)
                .param("reference", appointment.reference())
                .param("patient", appointment.patientId())
                .param("doctor", appointment.doctorId())
                .param("treatment", appointment.treatmentId())
                .param("start", appointment.time().start())
                .param("end", appointment.time().end())
                .param("status", appointment.status().code())
                .param("confirmedBy", appointment.confirmedBy())
                .param("movedFrom", appointment.movedFromId())
                .update();
    }

    @Override
    public Optional<Appointment> findUpcoming(String reference) {
        return db.sql(
                        """
                        select a.appointment_id,a.reference,a.patient_id,p.phone,a.practitioner_id,a.service_id,
                               a.starts_at::timestamp as starts,a.status,a.confirmed_by
                        from appointments a
                        join patients p on p.clinic_id=a.clinic_id and p.patient_id=a.patient_id
                        where a.clinic_id=:clinic and a.reference=:reference
                          and a.status in ('pending','confirmed') and a.starts_at>now()
                        """)
                .param("reference", reference)
                .query(
                        (rs, row) ->
                                new Appointment(
                                        rs.getInt("appointment_id"),
                                        rs.getString("reference"),
                                        rs.getInt("patient_id"),
                                        rs.getString("phone"),
                                        rs.getInt("practitioner_id"),
                                        rs.getInt("service_id"),
                                        rs.getObject("starts", LocalDateTime.class),
                                        AppointmentStatus.fromCode(rs.getString("status")),
                                        rs.getObject("confirmed_by", Integer.class)))
                .optional();
    }

    @Override
    public Optional<VisitDetails> findDetails(String reference) {
        return db.sql(
                        """
                        select a.reference,a.starts_at::timestamp as starts,a.status,a.practitioner_id,a.service_id,
                               d.full_name as doctor,s.name as treatment,s.duration_minutes,c.name as clinic
                        from appointments a
                        join practitioners d on d.clinic_id=a.clinic_id and d.practitioner_id=a.practitioner_id
                        join services s on s.clinic_id=a.clinic_id and s.service_id=a.service_id
                        join clinics c on c.clinic_id=a.clinic_id
                        where a.clinic_id=:clinic and a.reference=:reference
                          and a.status in ('pending','confirmed')
                        """)
                .param("reference", reference)
                .query(
                        (rs, row) ->
                                new VisitDetails(
                                        rs.getString("reference"),
                                        rs.getObject("starts", LocalDateTime.class),
                                        AppointmentStatus.fromCode(rs.getString("status")),
                                        rs.getInt("practitioner_id"),
                                        rs.getInt("service_id"),
                                        rs.getString("doctor"),
                                        rs.getString("treatment"),
                                        rs.getInt("duration_minutes"),
                                        rs.getString("clinic")))
                .optional();
    }

    @Override
    public void cancel(int appointmentId) {
        db.sql("update appointments set status='cancelled' where clinic_id=:clinic and appointment_id=:id")
                .param("id", appointmentId)
                .update();
    }

    @Override
    public void markRescheduled(int appointmentId) {
        db.sql(
                        """
                        update appointments set status='rescheduled',reference=null
                        where clinic_id=:clinic and appointment_id=:id
                        """)
                .param("id", appointmentId)
                .update();
    }

    @Override
    public boolean confirm(String reference, int employeeId) {
        return db.sql(
                                """
                                update appointments set status='confirmed',confirmed_by=:employee
                                where clinic_id=:clinic and reference=:reference
                                  and status='pending' and starts_at>now()
                                """)
                        .param("employee", employeeId)
                        .param("reference", reference)
                        .update()
                > 0;
    }

    @Override
    public boolean complete(String reference) {
        return db.sql(
                                """
                                update appointments set status='completed'
                                where clinic_id=:clinic and reference=:reference and status='confirmed'
                                """)
                        .param("reference", reference)
                        .update()
                > 0;
    }
}
