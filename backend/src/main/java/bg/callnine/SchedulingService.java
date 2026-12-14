package bg.callnine;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.*;
import java.util.*;

@Service
class SchedulingService {
    private final ClinicRepository repo;
    private final SecureRandom random = new SecureRandom();
    static final ZoneId SOFIA = ZoneId.of("Europe/Sofia");

    SchedulingService(ClinicRepository repo) {
        this.repo = repo;
    }

    record Booking(int practitioner, int service, LocalDateTime start, String name, String phone) {}

    record Change(String reference, String phone, LocalDateTime start) {}

    record Window(LocalDateTime start, LocalDateTime end) {}

    record Receipt(String reference, LocalDateTime start, String status) {}

    static class Taken extends RuntimeException {
        final List<LocalDateTime> alternatives;

        Taken(List<LocalDateTime> alternatives) {
            this.alternatives = alternatives;
        }
    }

    static List<LocalDateTime> free(
            List<Window> hours, List<Window> busy, int minutes, LocalDateTime now) {
        SortedSet<LocalDateTime> slots = new TreeSet<>();
        for (Window block : hours) {
            for (LocalDateTime t = block.start();
                    !t.plusMinutes(minutes).isAfter(block.end());
                    t = t.plusMinutes(15)) {
                if (t.isBefore(now)) continue;
                boolean available = true;
                for (Window occupied : busy) {
                    if (t.isBefore(occupied.end())
                            && occupied.start().isBefore(t.plusMinutes(minutes))) {
                        available = false;
                        break;
                    }
                }
                if (available) slots.add(t);
            }
        }
        return List.copyOf(slots);
    }

    private int duration(int doctor, int service) {
        var durations =
                repo.rows(
                        """
                        select duration_minutes from services s join service_practitioners sp
                        on sp.clinic_id=s.clinic_id and sp.service_id=s.service_id
                        where s.clinic_id=? and sp.practitioner_id=? and s.service_id=?
                        """,
                        doctor,
                        service);
        Input.found(durations.size());
        return ((Number) durations.getFirst().get("duration_minutes")).intValue();
    }

    // Times of day (working hours or breaks) for one doctor on one weekday, placed on that day.
    private List<Window> times(String table, int doctor, LocalDate day) {
        return repo.jdbc()
                .query(
                        "select start_time,end_time from "
                                + table
                                + " where clinic_id=? and practitioner_id=? and day_of_week=?",
                        (rs, i) ->
                                new Window(
                                        day.atTime(rs.getObject(1, LocalTime.class)),
                                        day.atTime(rs.getObject(2, LocalTime.class))),
                        repo.clinicId(),
                        doctor,
                        day.getDayOfWeek().getValue());
    }

    List<LocalDateTime> slots(int doctor, int service, LocalDate day, int exclude) {
        if (day == null) throw new IllegalArgumentException();
        int minutes = duration(doctor, service);
        var hours = times("working_hours", doctor, day);
        // A break is busy time, just like a visit.
        var busy = new ArrayList<>(times("breaks", doctor, day));
        busy.addAll(
                repo.jdbc()
                        .query(
                                """
                                select starts_at::timestamp,ends_at::timestamp from appointments
                                where clinic_id=? and practitioner_id=? and appointment_id<>?
                                and status in ('pending','confirmed') and starts_at < ? and ends_at > ?
                                """,
                                (rs, i) ->
                                        new Window(
                                                rs.getObject(1, LocalDateTime.class),
                                                rs.getObject(2, LocalDateTime.class)),
                                repo.clinicId(),
                                doctor,
                                exclude,
                                day.plusDays(1).atStartOfDay(),
                                day.atStartOfDay()));
        return free(hours, busy, minutes, LocalDateTime.now(SOFIA));
    }

    private LocalDateTime end(int doctor, int service, LocalDateTime start, int exclude) {
        if (start == null) throw new IllegalArgumentException();
        var available = slots(doctor, service, start.toLocalDate(), exclude);
        if (!available.contains(start)) throw new Taken(available.stream().limit(3).toList());
        return start.plusMinutes(duration(doctor, service));
    }

    @Transactional
    public Receipt book(Booking b) {
        repo.lockClinic();
        String phone = Input.phone(b.phone());
        String name = Input.text(b.name(), 100);
        var end = end(b.practitioner(), b.service(), b.start(), 0);
        // A caller is known by phone number; a new number becomes a new patient.
        var known =
                repo.rows(
                        "select patient_id from patients where clinic_id=? and phone=? order by"
                            + " patient_id limit 1",
                        phone);
        int patient =
                known.isEmpty()
                        ? repo.number(
                                "insert into patients(clinic_id,full_name,phone) values (?,?,?)"
                                    + " returning patient_id",
                                name,
                                phone)
                        : (int) known.getFirst().get("patient_id");
        String ref;
        do {
            ref = Long.toString(random.nextLong(1_000_000_000L, 10_000_000_000L));
        } while (repo.number(
                        "select count(*) from appointments where clinic_id=? and reference=?", ref)
                > 0);
        String status = repo.number(confirmation) == 1 ? "pending" : "confirmed";
        repo.change(
                """
                insert into appointments(clinic_id,reference,patient_id,practitioner_id,service_id,starts_at,ends_at,status)
                values (?,?,?,?,?,?,?,?)
                """,
                ref,
                patient,
                b.practitioner(),
                b.service(),
                b.start(),
                end,
                status);
        return new Receipt(ref, b.start(), status);
    }

    private static final String confirmation =
            "select requires_confirmation::int from clinics where clinic_id=?";

    @Transactional
    public Receipt change(Change c, boolean cancel, boolean staff) {
        repo.lockClinic();
        var rows =
                repo.rows(
                        """
                        select a.appointment_id,a.patient_id,a.practitioner_id,a.service_id,
                               a.starts_at::timestamp as starts,a.status,a.confirmed_by,p.phone
                        from appointments a
                        join patients p on p.clinic_id=a.clinic_id and p.patient_id=a.patient_id
                        where a.clinic_id=? and a.reference=? and a.status in ('pending','confirmed')
                          and a.starts_at>now()
                        """,
                        c.reference());
        Input.found(rows.size());
        var a = rows.getFirst();
        if (!staff && !Input.phone(c.phone()).equals(a.get("phone"))) throw new Input.Missing();
        int id = (int) a.get("appointment_id");
        if (cancel) {
            repo.change(
                    "update appointments set status='cancelled' where clinic_id=? and"
                        + " appointment_id=?",
                    id);
            return new Receipt(
                    c.reference(),
                    ((java.sql.Timestamp) a.get("starts")).toLocalDateTime(),
                    "cancelled");
        }
        var end = end((int) a.get("practitioner_id"), (int) a.get("service_id"), c.start(), id);
        // Moving by phone goes through the clinic's current approval policy again.
        String status = (String) a.get("status");
        Object confirmedBy = a.get("confirmed_by");
        if (!staff && repo.number(confirmation) == 1) {
            status = "pending";
            confirmedBy = null;
        }
        // The old row stays as history ('rescheduled'); the new row points back to it and keeps
        // the reference, so the patient still uses the same code.
        repo.change(
                "update appointments set status='rescheduled' where clinic_id=? and"
                    + " appointment_id=?",
                id);
        repo.change(
                """
                insert into appointments(clinic_id,reference,patient_id,practitioner_id,service_id,
                    starts_at,ends_at,status,confirmed_by,rescheduled_from_id)
                values (?,?,?,?,?,?,?,?,?,?)
                """,
                c.reference(),
                a.get("patient_id"),
                a.get("practitioner_id"),
                a.get("service_id"),
                c.start(),
                end,
                status,
                confirmedBy,
                id);
        return new Receipt(c.reference(), c.start(), status);
    }
}
