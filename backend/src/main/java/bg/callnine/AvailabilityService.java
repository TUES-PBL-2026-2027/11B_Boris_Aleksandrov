package bg.callnine;

import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
class AvailabilityService {
    static final ZoneId SOFIA = ZoneId.of("Europe/Sofia");
    private final JdbcTemplate db;
    AvailabilityService(JdbcTemplate db) { this.db = db; }

    record Slot(int practitionerId, String practitionerName, Instant start, Instant end) {}
    record Window(Instant start, Instant end) {
        boolean overlaps(Instant from, Instant to) { return start.isBefore(to) && end.isAfter(from); }
    }
    record Search(int serviceId, Integer practitionerId, LocalDate dateFrom, LocalDate dateTo,
                  LocalTime timeFrom, LocalTime timeTo) {}

    record Shift(int doctor, String name, LocalTime open, LocalTime close, int minutes) {}

    List<Slot> findAvailableSlots(Search search, Integer previous, Instant exact) {
        LocalDate first = Objects.requireNonNullElse(search.dateFrom, LocalDate.now(SOFIA));
        LocalDate last = Objects.requireNonNullElse(search.dateTo, first.plusDays(14));
        if (search.serviceId <= 0 || last.isBefore(first) || last.isAfter(first.plusDays(62)))
            throw new ResponseStatusException(BAD_REQUEST);
        if (search.timeFrom != null && search.timeTo != null && !search.timeFrom.isBefore(search.timeTo))
            throw new ResponseStatusException(BAD_REQUEST);

        var slots = new ArrayList<Slot>();
        for (LocalDate day = first; !day.isAfter(last); day = day.plusDays(1)) {
            for (Shift shift : shiftsFor(day, search)) {
                var open = day.atTime(shift.open).atZone(SOFIA);
                var close = day.atTime(shift.close).atZone(SOFIA);
                var busy = busyTimes(shift.doctor, open, close, previous);

                for (var start = open; start.isBefore(close); start = start.plusMinutes(15)) {
                    var end = start.plusMinutes(shift.minutes);
                    if (end.isAfter(close)) break;
                    if (!start.toInstant().isAfter(Instant.now())) continue;
                    if (exact != null && !start.toInstant().equals(exact)) continue;
                    if (search.timeFrom != null && start.toLocalTime().isBefore(search.timeFrom)) continue;
                    if (search.timeTo != null && end.toLocalTime().isAfter(search.timeTo)) continue;
                    if (isFree(busy, start.toInstant(), end.toInstant()))
                        slots.add(new Slot(shift.doctor, shift.name, start.toInstant(), end.toInstant()));
                }
            }
            // Compare all doctors on this day before choosing the earliest three.
            if (slots.size() >= 3) break;
        }
        slots.sort(Comparator.comparing(Slot::start));
        return slots.subList(0, Math.min(3, slots.size()));
    }

    static boolean isFree(List<Window> busy, Instant start, Instant end) {
        for (Window window : busy) {
            if (window.overlaps(start, end)) return false;
        }
        return true;
    }

    private List<Shift> shiftsFor(LocalDate date, Search search) {
        return db.query("""
            select practitioner_id, full_name, start_time, end_time, duration_minutes
            from working_hours join practitioners using(clinic_id, practitioner_id)
            join service_practitioners using(clinic_id, practitioner_id)
            join services using(clinic_id, service_id)
            where service_id=? and day_of_week=? and practitioner_id=coalesce(?, practitioner_id)
            order by practitioner_id
            """, (row, i) -> new Shift(row.getInt("practitioner_id"), row.getString("full_name"),
                row.getObject("start_time", LocalTime.class), row.getObject("end_time", LocalTime.class),
                row.getInt("duration_minutes")),
            search.serviceId, date.getDayOfWeek().getValue(), search.practitionerId);
    }

    private List<Window> busyTimes(int doctor, ZonedDateTime open, ZonedDateTime close, Integer previous) {
        // A visit being moved may overlap its own original time.
        var busy = db.query("""
            select starts_at, ends_at from appointments
            where practitioner_id=? and status in ('pending','confirmed')
            and starts_at < ? and ends_at > ? and appointment_id <> coalesce(?,0)
            """, (row, i) -> new Window(row.getTimestamp(1).toInstant(), row.getTimestamp(2).toInstant()),
            doctor, close.toOffsetDateTime(), open.toOffsetDateTime(), previous);

        LocalDate date = open.toLocalDate();
        var breaks = db.query("""
            select start_time, end_time from breaks where practitioner_id=? and day_of_week=?
            """, (row, i) -> new Window(
                date.atTime(row.getObject("start_time", LocalTime.class)).atZone(SOFIA).toInstant(),
                date.atTime(row.getObject("end_time", LocalTime.class)).atZone(SOFIA).toInstant()),
            doctor, date.getDayOfWeek().getValue());
        busy.addAll(breaks);
        return busy;
    }
}
