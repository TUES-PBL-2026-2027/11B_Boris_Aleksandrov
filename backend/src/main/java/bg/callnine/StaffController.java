package bg.callnine;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/staff")
class StaffController {
    private final ClinicRepository repo;

    StaffController(ClinicRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/day")
    List<Map<String, Object>> day(
            @RequestParam LocalDate day, @RequestParam(defaultValue = "1") int days) {
        if (days < 1 || days > 31) throw new IllegalArgumentException();
        return repo.rows(
                """
                select a.reference,to_char(a.starts,'YYYY-MM-DD') as date,
                       to_char(a.starts,'HH24:MI') as start,to_char(a.ends,'HH24:MI') as finish,
                       a.status,p.name as patient,p.phone,d.name as doctor,s.name as service
                from appointments a join patients p on a.patient_id=p.id
                join practitioners d on a.practitioner_id=d.id join services s on a.service_id=s.id
                where a.clinic_id=? and a.starts>=? and a.starts<? order by a.starts,d.name
                """,
                day.atStartOfDay(),
                day.plusDays(days).atStartOfDay());
    }

    @GetMapping("/activity")
    Map<String, Object> activity() {
        return Map.of(
                "calls",
                repo.rows(
                        """
                        select id,received_at,seconds from calls where clinic_id=? order by received_at desc limit 100
                        """),
                "tasks",
                repo.rows(
                        "select id,note,phone,done from tasks where clinic_id=? order by done,id"
                            + " desc"),
                "patients",
                repo.rows("select id,name,phone from patients where clinic_id=? order by name"),
                "appointments",
                repo.number(
                        "select count(*) from appointments where clinic_id=? and"
                            + " status<>'cancelled'"),
                "pending",
                repo.number(
                        "select count(*) from appointments where clinic_id=? and status='pending'"),
                "callCount",
                repo.number("select count(*) from calls where clinic_id=?"));
    }

    @PostMapping("/confirm/{reference}")
    void confirm(@PathVariable String reference) {
        Input.found(
                repo.change(
                        "update appointments set status='confirmed' where clinic_id=? and"
                            + " reference=? and status='pending' and starts>?",
                        reference,
                        LocalDateTime.now(SchedulingService.SOFIA)));
    }

    @PostMapping("/done/{id}")
    void done(@PathVariable int id) {
        Input.found(repo.change("update tasks set done=true where clinic_id=? and id=?", id));
    }

    record Mode(boolean approval) {}

    @PostMapping("/mode")
    void mode(@RequestBody Mode mode) {
        repo.jdbc()
                .update(
                        "update clinics set approval_required=? where id=?",
                        mode.approval(),
                        repo.clinicId());
    }

    record Setup(String name, Boolean onboarded) {}

    // Renames the clinic. Finishing the setup wizard also gives new doctors default hours and
    // services, so they can be booked at once. Staff can change both later.
    @PostMapping("/clinic")
    @Transactional
    void clinic(@RequestBody Setup setup) {
        repo.lockClinic();
        repo.jdbc()
                .update(
                        "update clinics set name=?,onboarded=coalesce(?,onboarded) where id=?",
                        Input.text(setup.name(), 100),
                        setup.onboarded(),
                        repo.clinicId());
        if (!Boolean.TRUE.equals(setup.onboarded())) return;
        repo.change(
                """
                insert into working_hours(clinic_id,practitioner_id,weekday,opens,closes)
                select p.clinic_id,p.id,d,h.opens,h.closes from practitioners p
                cross join generate_series(1,5) d
                cross join (values (time '09:00',time '12:00'),(time '13:00',time '17:00')) h(opens,closes)
                where p.clinic_id=? and not exists (select 1 from working_hours w where w.practitioner_id=p.id)
                """);
        repo.change(
                """
                insert into service_practitioners
                select p.clinic_id,p.id,s.id from practitioners p join services s on s.clinic_id=p.clinic_id
                where p.clinic_id=?
                  and (not exists (select 1 from service_practitioners l where l.practitioner_id=p.id)
                    or not exists (select 1 from service_practitioners l where l.service_id=s.id))
                on conflict do nothing
                """);
    }

    record Entry(
            Integer id, String name, String phone, int minutes, String question, String answer) {}

    @PostMapping("/records/{kind}")
    @Transactional
    void save(@PathVariable String kind, @RequestBody Entry e) {
        repo.lockClinic();
        boolean add = e.id() == null;
        int n =
                switch (kind) {
                    case "doctors" ->
                            add
                                    ? repo.change(
                                            "insert into practitioners(clinic_id,name) values"
                                                + " (?,?)",
                                            Input.text(e.name(), 100))
                                    : repo.jdbc()
                                            .update(
                                                    "update practitioners set name=? where"
                                                        + " clinic_id=? and id=?",
                                                    Input.text(e.name(), 100),
                                                    repo.clinicId(),
                                                    e.id());
                    case "patients" ->
                            add
                                    ? repo.change(
                                            "insert into patients(clinic_id,name,phone) values"
                                                + " (?,?,?)",
                                            Input.text(e.name(), 100),
                                            Input.phone(e.phone()))
                                    : repo.jdbc()
                                            .update(
                                                    "update patients set name=?,phone=? where"
                                                        + " clinic_id=? and id=?",
                                                    Input.text(e.name(), 100),
                                                    Input.phone(e.phone()),
                                                    repo.clinicId(),
                                                    e.id());
                    case "services" ->
                            add
                                    ? repo.change(
                                            "insert into services(clinic_id,name,minutes) values"
                                                + " (?,?,?)",
                                            Input.text(e.name(), 100),
                                            e.minutes())
                                    : repo.jdbc()
                                            .update(
                                                    "update services set name=?,minutes=? where"
                                                        + " clinic_id=? and id=?",
                                                    Input.text(e.name(), 100),
                                                    e.minutes(),
                                                    repo.clinicId(),
                                                    e.id());
                    case "faq" ->
                            add
                                    ? repo.change(
                                            "insert into faq_items(clinic_id,question,answer)"
                                                + " values (?,?,?)",
                                            Input.text(e.question(), 200),
                                            Input.text(e.answer(), 1000))
                                    : repo.jdbc()
                                            .update(
                                                    "update faq_items set question=?,answer=? where"
                                                        + " clinic_id=? and id=?",
                                                    Input.text(e.question(), 200),
                                                    Input.text(e.answer(), 1000),
                                                    repo.clinicId(),
                                                    e.id());
                    default -> throw new Input.Missing();
                };
        Input.found(n);
    }

    @DeleteMapping("/records/{kind}/{id}")
    @Transactional
    void delete(@PathVariable String kind, @PathVariable int id) {
        String table =
                switch (kind) {
                    case "doctors" -> "practitioners";
                    case "patients", "services" -> kind;
                    case "faq" -> "faq_items";
                    case "hours" -> "working_hours";
                    default -> throw new Input.Missing();
                };
        repo.lockClinic();
        Input.found(repo.change("delete from " + table + " where clinic_id=? and id=?", id));
    }

    record Link(int practitioner, int service, boolean enabled) {}

    @PostMapping("/link")
    @Transactional
    void link(@RequestBody Link link) {
        repo.lockClinic();
        if (link.enabled())
            repo.change(
                    "insert into service_practitioners values (?,?,?) on conflict do nothing",
                    link.practitioner(),
                    link.service());
        else
            repo.change(
                    "delete from service_practitioners where clinic_id=? and practitioner_id=? and"
                        + " service_id=?",
                    link.practitioner(),
                    link.service());
    }

    record Hours(int practitioner, int weekday, LocalTime opens, LocalTime closes) {}

    @PostMapping("/hours")
    @Transactional
    void hours(@RequestBody Hours h) {
        repo.lockClinic();
        if (h.opens() == null
                || h.closes() == null
                || !h.opens().isBefore(h.closes())
                || h.opens().getSecond() != 0
                || h.closes().getSecond() != 0
                || h.opens().getNano() != 0
                || h.closes().getNano() != 0) throw new IllegalArgumentException();
        if (repo.number(
                        "select count(*) from working_hours where clinic_id=? and practitioner_id=?"
                            + " and weekday=? and opens<? and closes>?",
                        h.practitioner(),
                        h.weekday(),
                        h.closes(),
                        h.opens())
                > 0) throw new IllegalArgumentException();
        repo.change(
                "insert into working_hours(clinic_id,practitioner_id,weekday,opens,closes) values"
                    + " (?,?,?,?,?)",
                h.practitioner(),
                h.weekday(),
                h.opens(),
                h.closes());
    }
}
