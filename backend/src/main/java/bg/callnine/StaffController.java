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
                select a.reference,to_char(a.starts_at,'YYYY-MM-DD') as date,
                       to_char(a.starts_at,'HH24:MI') as start,to_char(a.ends_at,'HH24:MI') as finish,
                       a.status,p.full_name as patient,p.phone,d.full_name as doctor,s.name as service
                from appointments a
                join patients p on p.clinic_id=a.clinic_id and p.patient_id=a.patient_id
                join practitioners d on d.clinic_id=a.clinic_id and d.practitioner_id=a.practitioner_id
                join services s on s.clinic_id=a.clinic_id and s.service_id=a.service_id
                where a.clinic_id=? and a.starts_at>=? and a.starts_at<? and a.status<>'rescheduled'
                order by a.starts_at,d.full_name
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
                        select call_id as id,started_at as received_at,summary,
                               extract(epoch from ended_at-started_at)::int as seconds
                        from calls where clinic_id=? order by started_at desc limit 100
                        """),
                "tasks",
                repo.rows(
                        """
                        select task_id as id,description as note,callback_phone as phone,
                               completed_at is not null as done
                        from tasks where clinic_id=? order by done,task_id desc
                        """),
                "patients",
                repo.rows(
                        "select patient_id as id,full_name as name,phone from patients where"
                            + " clinic_id=? order by full_name"),
                "appointments",
                repo.number(
                        "select count(*) from appointments where clinic_id=? and"
                            + " status in ('pending','confirmed','completed')"),
                "pending",
                repo.number(
                        "select count(*) from appointments where clinic_id=? and status='pending'"),
                "callCount",
                repo.number("select count(*) from calls where clinic_id=?"));
    }

    // AccessFilter puts the signed-in employee's id on the request.
    @PostMapping("/confirm/{reference}")
    void confirm(@PathVariable String reference, @RequestAttribute int employee) {
        Input.found(
                repo.jdbc()
                        .update(
                                "update appointments set status='confirmed',confirmed_by=? where"
                                    + " clinic_id=? and reference=? and status='pending' and"
                                    + " starts_at>now()",
                                employee,
                                repo.clinicId(),
                                reference));
    }

    // The patient came: a confirmed visit becomes history.
    @PostMapping("/complete/{reference}")
    void complete(@PathVariable String reference) {
        Input.found(
                repo.change(
                        "update appointments set status='completed' where clinic_id=? and"
                            + " reference=? and status='confirmed'",
                        reference));
    }

    @PostMapping("/done/{id}")
    void done(@PathVariable int id) {
        Input.found(
                repo.change(
                        "update tasks set completed_at=coalesce(completed_at,now()) where"
                            + " clinic_id=? and task_id=?",
                        id));
    }

    record Mode(boolean approval) {}

    @PostMapping("/mode")
    void mode(@RequestBody Mode mode) {
        repo.jdbc()
                .update(
                        "update clinics set requires_confirmation=? where clinic_id=?",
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
                        "update clinics set name=?,onboarded=coalesce(?,onboarded) where"
                            + " clinic_id=?",
                        Input.text(setup.name(), 100),
                        setup.onboarded(),
                        repo.clinicId());
        if (!Boolean.TRUE.equals(setup.onboarded())) return;
        repo.change(
                """
                insert into working_hours(clinic_id,practitioner_id,day_of_week,start_time,end_time)
                select p.clinic_id,p.practitioner_id,d,'09:00','17:00' from practitioners p
                cross join generate_series(1,5) d
                where p.clinic_id=? and not exists
                  (select 1 from working_hours w where w.clinic_id=p.clinic_id and w.practitioner_id=p.practitioner_id)
                """);
        repo.change(
                """
                insert into breaks(clinic_id,practitioner_id,day_of_week,start_time,end_time)
                select w.clinic_id,w.practitioner_id,w.day_of_week,'12:00','13:00' from working_hours w
                where w.clinic_id=? and w.start_time<'12:00' and w.end_time>'13:00' and not exists
                  (select 1 from breaks b where b.clinic_id=w.clinic_id and b.practitioner_id=w.practitioner_id)
                """);
        repo.change(
                """
                insert into service_practitioners
                select p.clinic_id,p.practitioner_id,s.service_id from practitioners p
                join services s on s.clinic_id=p.clinic_id
                where p.clinic_id=?
                  and (not exists (select 1 from service_practitioners l
                                   where l.clinic_id=p.clinic_id and l.practitioner_id=p.practitioner_id)
                    or not exists (select 1 from service_practitioners l
                                   where l.clinic_id=p.clinic_id and l.service_id=s.service_id))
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
                                            "insert into practitioners(clinic_id,full_name) values"
                                                + " (?,?)",
                                            Input.text(e.name(), 100))
                                    : repo.jdbc()
                                            .update(
                                                    "update practitioners set full_name=? where"
                                                        + " clinic_id=? and practitioner_id=?",
                                                    Input.text(e.name(), 100),
                                                    repo.clinicId(),
                                                    e.id());
                    case "patients" ->
                            add
                                    ? repo.change(
                                            "insert into patients(clinic_id,full_name,phone) values"
                                                + " (?,?,?)",
                                            Input.text(e.name(), 100),
                                            Input.phone(e.phone()))
                                    : repo.jdbc()
                                            .update(
                                                    "update patients set full_name=?,phone=? where"
                                                        + " clinic_id=? and patient_id=?",
                                                    Input.text(e.name(), 100),
                                                    Input.phone(e.phone()),
                                                    repo.clinicId(),
                                                    e.id());
                    case "services" ->
                            add
                                    ? repo.change(
                                            "insert into services(clinic_id,name,duration_minutes)"
                                                + " values"
                                                + " (?,?,?)",
                                            Input.text(e.name(), 100),
                                            e.minutes())
                                    : repo.jdbc()
                                            .update(
                                                    "update services set name=?,duration_minutes=?"
                                                        + " where clinic_id=? and service_id=?",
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
                                                        + " clinic_id=? and faq_id=?",
                                                    Input.text(e.question(), 200),
                                                    Input.text(e.answer(), 1000),
                                                    repo.clinicId(),
                                                    e.id());
                    default -> throw new Input.Missing();
                };
        Input.found(n);
    }

    // Foreign keys are ON DELETE RESTRICT, so a doctor's links, hours and breaks go first. A
    // record that visits still point to is not deleted: the database answers 409.
    @DeleteMapping("/records/{kind}/{id}")
    @Transactional
    void delete(@PathVariable String kind, @PathVariable int id) {
        repo.lockClinic();
        String sql =
                switch (kind) {
                    case "doctors" -> {
                        for (String table :
                                List.of("breaks", "working_hours", "service_practitioners"))
                            repo.change(
                                    "delete from " + table + " where clinic_id=? and practitioner_id=?",
                                    id);
                        yield "delete from practitioners where clinic_id=? and practitioner_id=?";
                    }
                    case "services" -> {
                        repo.change(
                                "delete from service_practitioners where clinic_id=? and service_id=?",
                                id);
                        yield "delete from services where clinic_id=? and service_id=?";
                    }
                    case "patients" -> "delete from patients where clinic_id=? and patient_id=?";
                    case "faq" -> "delete from faq_items where clinic_id=? and faq_id=?";
                    default -> throw new Input.Missing();
                };
        Input.found(repo.change(sql, id));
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

    record Hours(int practitioner, int weekday, LocalTime opens, LocalTime closes) {
        Hours {
            if (weekday < 1
                    || weekday > 7
                    || opens == null
                    || closes == null
                    || !opens.isBefore(closes)
                    || opens.getSecond() != 0
                    || closes.getSecond() != 0
                    || opens.getNano() != 0
                    || closes.getNano() != 0) throw new IllegalArgumentException();
        }
    }

    // One working interval per doctor and weekday: saving again replaces it.
    @PostMapping("/hours")
    @Transactional
    void hours(@RequestBody Hours h) {
        repo.lockClinic();
        repo.change(
                """
                insert into working_hours(clinic_id,practitioner_id,day_of_week,start_time,end_time)
                values (?,?,?,?,?) on conflict (clinic_id,practitioner_id,day_of_week)
                do update set start_time=excluded.start_time,end_time=excluded.end_time
                """,
                h.practitioner(),
                h.weekday(),
                h.opens(),
                h.closes());
    }

    @DeleteMapping("/hours/{practitioner}/{weekday}")
    @Transactional
    void deleteHours(@PathVariable int practitioner, @PathVariable int weekday) {
        repo.lockClinic();
        repo.change(
                "delete from breaks where clinic_id=? and practitioner_id=? and day_of_week=?",
                practitioner,
                weekday);
        Input.found(
                repo.change(
                        "delete from working_hours where clinic_id=? and practitioner_id=? and"
                            + " day_of_week=?",
                        practitioner,
                        weekday));
    }

    // A break needs working hours that day (foreign key); overlapping breaks are refused by the
    // database's exclusion constraint (409).
    @PostMapping("/breaks")
    void addBreak(@RequestBody Hours b) {
        repo.change(
                "insert into breaks(clinic_id,practitioner_id,day_of_week,start_time,end_time)"
                    + " values (?,?,?,?,?)",
                b.practitioner(),
                b.weekday(),
                b.opens(),
                b.closes());
    }

    @DeleteMapping("/breaks/{practitioner}/{weekday}/{start}")
    void deleteBreak(
            @PathVariable int practitioner,
            @PathVariable int weekday,
            @PathVariable LocalTime start) {
        Input.found(
                repo.change(
                        "delete from breaks where clinic_id=? and practitioner_id=? and"
                            + " day_of_week=? and start_time=?",
                        practitioner,
                        weekday,
                        start));
    }
}
