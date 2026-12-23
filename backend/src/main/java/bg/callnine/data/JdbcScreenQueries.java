package bg.callnine.data;

import bg.callnine.logic.NotFoundException;
import bg.callnine.logic.ScreenQueries;

import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Brings ready-made lists for the screens. It only reads and changes nothing. */
@Repository
class JdbcScreenQueries implements ScreenQueries {
    private static final int LATEST_CALLS = 100;
    private static final int PATIENT_VISITS = 200;
    private static final int PATIENT_CALLS = 50;

    /** by_phone: the assistant booked it. reminded: the SMS has gone out. */
    private static final String VISITS =
            """
            select a.reference,to_char(a.starts_at,'YYYY-MM-DD') as date,
                   to_char(a.starts_at,'HH24:MI') as start,to_char(a.ends_at,'HH24:MI') as finish,
                   a.status,p.patient_id,p.full_name as patient,p.phone,d.full_name as doctor,
                   s.name as service,a.reminded_at is not null as reminded,
                   exists (select 1 from calls c where c.clinic_id=a.clinic_id
                           and c.appointment_id=a.appointment_id) as by_phone
            from appointments a
            join patients p on p.clinic_id=a.clinic_id and p.patient_id=a.patient_id
            join practitioners d on d.clinic_id=a.clinic_id and d.practitioner_id=a.practitioner_id
            join services s on s.clinic_id=a.clinic_id and s.service_id=a.service_id
            where a.clinic_id=:clinic and a.status<>'rescheduled'
            """;

    /** Who rang, if known, and what came of it: a booking or a callback task. */
    private static final String CALLS =
            """
            select c.call_id as id,c.started_at as received_at,c.summary,
                   extract(epoch from c.ended_at-c.started_at)::int as seconds,
                   c.caller_phone as phone,p.patient_id,p.full_name as patient,
                   c.appointment_id is not null as booked,
                   exists (select 1 from tasks t where t.clinic_id=c.clinic_id
                           and t.call_id=c.call_id) as callback
            from calls c
            left join patients p on p.clinic_id=c.clinic_id and p.patient_id=c.caller_patient_id
            where c.clinic_id=:clinic
            """;

    private final ClinicDatabase db;

    JdbcScreenQueries(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public Map<String, Object> publicCatalog() {
        return Map.of(
                "clinic",
                clinic("name,requires_confirmation as approval_required"),
                "doctors",
                rows(
                        """
                        select practitioner_id as id,full_name as name from practitioners
                        where clinic_id=:clinic order by full_name
                        """),
                "services",
                rows(
                        """
                        select service_id as id,name,duration_minutes as minutes from services
                        where clinic_id=:clinic order by name
                        """),
                "links",
                rows("select practitioner_id,service_id from service_practitioners where clinic_id=:clinic"));
    }

    @Override
    public Map<String, Object> fullCatalog() {
        Map<String, Object> catalog = new HashMap<>(publicCatalog());
        catalog.put("clinic", clinic("name,requires_confirmation as approval_required,onboarded"));
        catalog.put("hours", weekly("working_hours"));
        catalog.put("breaks", weekly("breaks"));
        catalog.put(
                "faq",
                rows("select faq_id as id,question,answer from faq_items where clinic_id=:clinic order by faq_id"));
        return catalog;
    }

    @Override
    public List<Map<String, Object>> visits(LocalDate firstDay, int days) {
        return db.sql(VISITS + " and a.starts_at>=:from and a.starts_at<:to order by a.starts_at,d.full_name")
                .param("from", firstDay.atStartOfDay())
                .param("to", firstDay.plusDays(days).atStartOfDay())
                .query()
                .listOfRows();
    }

    @Override
    public Map<String, Object> activity() {
        return Map.of(
                "calls",
                db.sql(CALLS + " order by c.started_at desc limit :latest")
                        .param("latest", LATEST_CALLS)
                        .query()
                        .listOfRows(),
                "tasks",
                rows(
                        """
                        select task_id as id,description as note,callback_phone as phone,
                               completed_at is not null as done,kind,created_at
                        from tasks where clinic_id=:clinic order by done,task_id desc
                        """),
                "patients",
                rows(
                        """
                        select patient_id as id,full_name as name,phone from patients
                        where clinic_id=:clinic order by full_name
                        """),
                "appointments",
                count("appointments where clinic_id=:clinic and status in ('pending','confirmed','completed')"),
                "pending",
                count("appointments where clinic_id=:clinic and status='pending'"),
                "callCount",
                count("calls where clinic_id=:clinic"));
    }

    @Override
    public Map<String, Object> patientProfile(int patientId) {
        Map<String, Object> patient =
                db
                        .sql(
                                """
                                select patient_id as id,full_name as name,phone from patients
                                where clinic_id=:clinic and patient_id=:patient
                                """)
                        .param("patient", patientId)
                        .query()
                        .listOfRows()
                        .stream()
                        .findFirst()
                        .orElseThrow(NotFoundException::new);
        return Map.of(
                "patient", patient,
                "visits", visitsOf(patientId),
                "calls", callsOf(patientId, patient.get("phone")));
    }

    private List<Map<String, Object>> visitsOf(int patientId) {
        return db.sql(VISITS + " and a.patient_id=:patient order by a.starts_at desc limit :latest")
                .param("patient", patientId)
                .param("latest", PATIENT_VISITS)
                .query()
                .listOfRows();
    }

    private List<Map<String, Object>> callsOf(int patientId, Object phone) {
        return db.sql(
                        CALLS
                                + " and (c.caller_patient_id=:patient or c.caller_phone=:phone)"
                                + " order by c.started_at desc limit :latest")
                .param("patient", patientId)
                .param("phone", phone)
                .param("latest", PATIENT_CALLS)
                .query()
                .listOfRows();
    }

    private Map<String, Object> clinic(String columns) {
        return db.sql("select " + columns + " from clinics where clinic_id=:clinic").query().singleRow();
    }

    private List<Map<String, Object>> weekly(String table) {
        return rows(
                "select practitioner_id,day_of_week as weekday,start_time::text as opens,end_time::text as closes from "
                        + table
                        + " where clinic_id=:clinic order by day_of_week,start_time");
    }

    private List<Map<String, Object>> rows(String sql) {
        return db.sql(sql).query().listOfRows();
    }

    private int count(String fromWhere) {
        return db.sql("select count(*) from " + fromWhere).query(Integer.class).single();
    }
}
