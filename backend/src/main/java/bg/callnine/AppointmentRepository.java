package bg.callnine;

import java.sql.Timestamp;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Repository
class AppointmentRepository {
    private final JdbcTemplate db;
    AppointmentRepository(JdbcTemplate db) { this.db = db; }

    record Appointment(int patient, int practitioner, int service) {}

    Appointment active(int id, String name, String phone, boolean voice) {
        return db.query("""
            select patient_id, practitioner_id, service_id from appointments join patients using(clinic_id,patient_id)
            where appointment_id=? and status in ('pending','confirmed') and starts_at>now()
            and (? or (lower(full_name)=lower(?) and phone=?)) for update of appointments
            """, (rs,i) -> new Appointment(rs.getInt(1),rs.getInt(2),rs.getInt(3)),id,!voice,name,phone)
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    int patient(String name, String phone) {
        return db.queryForObject("""
            with existing as (select patient_id from patients where phone=? and lower(full_name)=lower(?) limit 1),
            added as (insert into patients(clinic_id,full_name,phone)
                select clinic_id,?,? from clinics where not exists(select from existing) returning patient_id)
            select * from existing union all select * from added
            """, Integer.class,phone,name,name,phone);
    }

    void retire(int id, String status) {
        db.update("update appointments set status=? where appointment_id=?",status,id);
    }

    Map<String,Object> save(int patient, int service, AvailabilityService.Slot slot, Integer previous, boolean voice) {
        return db.queryForMap("""
            insert into appointments(clinic_id,patient_id,practitioner_id,service_id,starts_at,ends_at,status,rescheduled_from_id,by_ai)
            select clinic_id,?,?,?,?,?,case when requires_confirmation then 'pending' else 'confirmed' end,?,?
            from clinics returning appointment_id as booking_id,status,starts_at as start,ends_at as end
            """,patient,slot.practitionerId(),service,Timestamp.from(slot.start()),Timestamp.from(slot.end()),previous,voice);
    }
}
