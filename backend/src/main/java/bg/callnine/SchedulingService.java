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
                        select minutes from services s join service_practitioners sp
                        on sp.clinic_id=s.clinic_id and sp.service_id=s.id
                        where s.clinic_id=? and sp.practitioner_id=? and s.id=?
                        """,
                        doctor,
                        service);
        Input.found(durations.size());
        return (int) durations.getFirst().get("minutes");
    }

    List<LocalDateTime> slots(int doctor, int service, LocalDate day, int exclude) {
        if (day == null) throw new IllegalArgumentException();
        int minutes = duration(doctor, service);
        var hours =
                repo.jdbc()
                        .query(
                                """
                                select opens, closes from working_hours where clinic_id=? and practitioner_id=? and weekday=?
                                """,
                                (rs, i) ->
                                        new Window(
                                                day.atTime(rs.getObject(1, LocalTime.class)),
                                                day.atTime(rs.getObject(2, LocalTime.class))),
                                repo.clinicId(),
                                doctor,
                                day.getDayOfWeek().getValue());
        var busy =
                repo.jdbc()
                        .query(
                                """
                                select starts, ends from appointments where clinic_id=? and practitioner_id=? and id<>?
                                and status <> 'cancelled' and starts < ? and ends > ?
                                """,
                                (rs, i) ->
                                        new Window(
                                                rs.getObject(1, LocalDateTime.class),
                                                rs.getObject(2, LocalDateTime.class)),
                                repo.clinicId(),
                                doctor,
                                exclude,
                                day.plusDays(1).atStartOfDay(),
                                day.atStartOfDay());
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
        repo.change(
                "insert into patients(clinic_id,name,phone) values (?,?,?) on"
                    + " conflict(clinic_id,phone) do nothing",
                name,
                phone);
        int patient = repo.number("select id from patients where clinic_id=? and phone=?", phone);
        String ref;
        do {
            ref = Long.toString(random.nextLong(1_000_000_000L, 10_000_000_000L));
        } while (repo.number(
                        "select count(*) from appointments where clinic_id=? and reference=?", ref)
                > 0);
        String status =
                repo.jdbc()
                        .queryForObject(
                                "select case when approval_required then 'pending' else 'confirmed'"
                                    + " end from clinics where id=?",
                                String.class,
                                repo.clinicId());
        repo.change(
                """
                insert into appointments(clinic_id,reference,patient_id,practitioner_id,service_id,starts,ends,status)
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

    @Transactional
    public Receipt change(Change c, boolean cancel, boolean staff) {
        repo.lockClinic();
        var rows =
                repo.rows(
                        """
                        select a.id,a.practitioner_id,a.service_id,a.starts,a.status,p.phone from appointments a
                        join patients p on p.clinic_id=a.clinic_id and p.id=a.patient_id
                        where a.clinic_id=? and reference=? and status<>'cancelled' and starts>?
                        """,
                        c.reference(),
                        LocalDateTime.now(SOFIA));
        Input.found(rows.size());
        var a = rows.getFirst();
        if (!staff && !Input.phone(c.phone()).equals(a.get("phone"))) throw new Input.Missing();
        int id = (int) a.get("id");
        if (cancel) {
            repo.change(
                    "update appointments set status='cancelled' where clinic_id=? and id=?", id);
            return new Receipt(
                    c.reference(),
                    ((java.sql.Timestamp) a.get("starts")).toLocalDateTime(),
                    "cancelled");
        }
        var end = end((int) a.get("practitioner_id"), (int) a.get("service_id"), c.start(), id);
        // Moving by phone goes through the clinic's current approval policy again.
        String status = (String) a.get("status");
        if (!staff && repo.number("select approval_required::int from clinics where id=?") == 1)
            status = "pending";
        repo.jdbc()
                .update(
                        "update appointments set starts=?,ends=?,status=? where clinic_id=? and"
                            + " id=?",
                        c.start(),
                        end,
                        status,
                        repo.clinicId(),
                        id);
        return new Receipt(c.reference(), c.start(), status);
    }
}
