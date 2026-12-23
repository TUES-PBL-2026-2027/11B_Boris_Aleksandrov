package bg.callnine.data;

import bg.callnine.logic.ScheduleRepository;
import bg.callnine.logic.ShortestTreatment;
import bg.callnine.logic.TimeRange;

import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

/** Reads the timetable on the wall: who works when, who has a break and who treats what. */
@Repository
class JdbcScheduleRepository implements ScheduleRepository {
    private final ClinicDatabase db;

    JdbcScheduleRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public Optional<Integer> treatmentMinutes(int doctorId, int treatmentId) {
        return db.sql(
                        """
                        select s.duration_minutes from services s
                        join service_practitioners sp on sp.clinic_id=s.clinic_id and sp.service_id=s.service_id
                        where s.clinic_id=:clinic and sp.practitioner_id=:doctor and s.service_id=:treatment
                        """)
                .param("doctor", doctorId)
                .param("treatment", treatmentId)
                .query(Integer.class)
                .optional();
    }

    @Override
    public List<Integer> doctorsFor(int treatmentId) {
        return db.sql(
                        """
                        select practitioner_id from service_practitioners
                        where clinic_id=:clinic and service_id=:treatment order by practitioner_id
                        """)
                .param("treatment", treatmentId)
                .query(Integer.class)
                .list();
    }

    @Override
    public List<ShortestTreatment> shortestTreatments() {
        return db.sql(
                        """
                        select distinct on (d.practitioner_id) d.practitioner_id,d.full_name,
                               s.service_id,s.duration_minutes
                        from practitioners d
                        join service_practitioners l on l.clinic_id=d.clinic_id
                             and l.practitioner_id=d.practitioner_id
                        join services s on s.clinic_id=l.clinic_id and s.service_id=l.service_id
                        where d.clinic_id=:clinic order by d.practitioner_id,s.duration_minutes,s.service_id
                        """)
                .query(
                        (rs, row) ->
                                new ShortestTreatment(
                                        rs.getInt("practitioner_id"),
                                        rs.getString("full_name"),
                                        rs.getInt("service_id"),
                                        rs.getInt("duration_minutes")))
                .list();
    }

    @Override
    public List<TimeRange> workingHours(int doctorId, LocalDate day) {
        return weekly("select start_time,end_time from working_hours", doctorId, day);
    }

    @Override
    public List<TimeRange> breaks(int doctorId, LocalDate day) {
        return weekly("select start_time,end_time from breaks", doctorId, day);
    }

    /** Hours repeat every week, so they are placed on the requested day. */
    private List<TimeRange> weekly(String select, int doctorId, LocalDate day) {
        return db.sql(select + " where clinic_id=:clinic and practitioner_id=:doctor and day_of_week=:weekday")
                .param("doctor", doctorId)
                .param("weekday", day.getDayOfWeek().getValue())
                .query(
                        (rs, row) ->
                                new TimeRange(
                                        day.atTime(rs.getObject("start_time", LocalTime.class)),
                                        day.atTime(rs.getObject("end_time", LocalTime.class))))
                .list();
    }
}
