import { useEffect, useRef } from "react";
import {
  Activity,
  Catalog,
  clock,
  Free,
  longDate,
  minutes,
  Mutate,
  sofia,
  until,
  Visit,
  weekday,
} from "../data";
import { Column, DayGrid, Legend, Slot } from "./Calendar";
import { CountUp, Icon } from "./ui";
import { CallFeed, FreeToday, TaskList, Unconfirmed } from "./Widgets";

type Now = { day: string; time: string };

// „Днес“: the front desk's mission control. Numbers on top, the day's schedule by doctor on
// the left, and on the right everything that needs a person: confirmations, callbacks, calls
// and the gaps still free today. It all refreshes every 5 seconds with the rest of the app.
export default function Today({
  catalog,
  activity,
  upcoming,
  free,
  now,
  fresh,
  mutate,
  confirmMany,
  open,
  openPatient,
  book,
  go,
}: {
  catalog: Catalog;
  activity: Activity;
  upcoming: Visit[];
  free: Free[] | null;
  now: Now;
  fresh: Set<string>;
  mutate: Mutate;
  confirmMany: (refs: string[]) => Promise<void>;
  open: (v: Visit) => void;
  openPatient: (id: number) => void;
  book: (slot: Slot) => void;
  go: (tab: string) => void;
}) {
  const live = upcoming.filter((v) => v.status !== "cancelled");
  const today = live.filter((v) => v.date === now.day);
  const nowAt = minutes(now.time);
  const next = today.find((v) => v.status !== "completed" && minutes(v.start) >= nowAt);
  // Only future visits can be confirmed (the API refuses past ones).
  const pending = live.filter(
    (v) => v.status === "pending" && (v.date > now.day || v.start > now.time),
  );
  const confirmed = today.filter((v) => v.status !== "pending").length;
  const callsToday = activity.calls.filter((c) => sofia(new Date(c.received_at)).day === now.day);
  const gaps = free ? windows(free) : [];
  const hour = Number(now.time.slice(0, 2));

  // Doctors who work today or have a visit today get a column.
  const w = weekday(now.day);
  const columns: Column[] = catalog.doctors
    .filter(
      (d) =>
        catalog.hours.some((h) => h.practitioner_id === d.id && h.weekday === w) ||
        today.some((v) => v.doctor === d.name),
    )
    .map((d) => ({ key: String(d.id), day: now.day, doctors: [d.id], title: d.name }));

  return (
    <div className="mission">
      <header className="hello">
        <div>
          <p className="eyebrow">
            <span className="liveDot" aria-hidden="true" /> {longDate(now.day)} · {now.time}
          </p>
          <h1>
            {hour < 11 ? "Добро утро" : hour < 18 ? "Добър ден" : "Добър вечер"}
          </h1>
          <p className="muted">
            {next ? (
              <>
                Следващ: <strong>{next.patient}</strong> в {next.start} при {next.doctor}
                {" · "}след {until(nowAt, minutes(next.start))}
              </>
            ) : today.length ? (
              "Днешните часове приключиха."
            ) : (
              "Днес няма записани часове."
            )}
          </p>
        </div>
      </header>

      <div className="kpis">
        <Kpi icon="calendar" label="Часове днес" value={today.length} onClick={() => go("Календар")} />
        <Kpi
          icon="check"
          label="Потвърдени"
          value={confirmed}
          of={today.length}
          tone="success"
        />
        <Kpi
          icon="bell"
          label="Непотвърдени"
          value={pending.length}
          tone={pending.length ? "warning" : undefined}
        />
        <Kpi
          icon="clock"
          label="Свободни места днес"
          value={gaps.length}
          tone="info"
        />
        <Kpi
          icon="phone"
          label="Обаждания днес"
          value={callsToday.length}
          onClick={() => go("Обаждания")}
        />
      </div>

      <div className="missionGrid">
        <section className="card schedule" aria-labelledby="schedule-title">
          <div className="cardHead">
            <h2 id="schedule-title">График по лекари</h2>
            <button className="link" onClick={() => go("Календар")}>
              Календар <Icon name="arrow" size={16} />
            </button>
          </div>
          {columns.length ? (
            <TodayGrid>
              <DayGrid
                catalog={catalog}
                visits={today}
                columns={columns}
                view="day"
                now={now}
                fresh={fresh}
                onSlot={book}
                onOpen={open}
              />
            </TodayGrid>
          ) : (
            <p className="muted pad">Днес никой лекар не работи.</p>
          )}
          <Legend />
        </section>
        <div className="stack">
          <Unconfirmed
            visits={pending}
            now={now}
            fresh={fresh}
            mutate={mutate}
            confirmMany={confirmMany}
            open={open}
          />
          <TaskList tasks={activity.tasks} mutate={mutate} go={go} />
          <CallFeed calls={activity.calls} now={now} openPatient={openPatient} go={go} />
          <FreeToday gaps={gaps} loading={free === null} book={book} day={now.day} catalog={catalog} />
        </div>
      </div>
    </div>
  );
}

// One big number with a label.
function Kpi({
  icon,
  label,
  value,
  of,
  tone,
  onClick,
}: {
  icon: string;
  label: string;
  value: number;
  of?: number;
  tone?: "success" | "warning" | "info";
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className={"kpiIcon " + (tone ?? "")}>
        <Icon name={icon} size={18} />
      </span>
      <span className="kpiLabel">{label}</span>
      <strong>
        <CountUp value={value} />
        {of !== undefined && <small> / {of}</small>}
      </strong>
      {of !== undefined && (
        <span className="meter" aria-hidden="true">
          <span style={{ transform: `scaleX(${of ? value / of : 0})` }} />
        </span>
      )}
    </>
  );
  return onClick ? (
    <button className="kpi" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="kpi">{body}</div>
  );
}

const SPACE_ABOVE_NOW = 120; // pixels
// The schedule card scrolls on its own and opens at the current time.
function TodayGrid({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current,
      line = box?.querySelector<HTMLElement>(".now");
    if (box && line) box.scrollTop = Math.max(line.offsetTop - SPACE_ABOVE_NOW, 0);
    // Only on first show: later refreshes must not yank the view while someone scrolls.
  }, []);
  return (
    <div ref={ref} className="todayGrid">
      {children}
    </div>
  );
}

export type Gap = { doctor: number; name: string; from: string; to: string; minutes: number };

// Free start times come every 15 minutes; a run of them is one free window.
export function windows(free: Free[]): Gap[] {
  const out: Gap[] = [];
  for (const f of free) {
    let open: Gap | null = null;
    for (const slot of f.slots) {
      const t = minutes(slot.slice(11, 16));
      const end = t + f.minutes;
      if (open && t <= minutes(open.to)) {
        open.to = clock(Math.max(end, minutes(open.to)));
      } else {
        if (open) out.push(open);
        open = {
          doctor: f.practitioner_id,
          name: f.doctor,
          from: slot.slice(11, 16),
          to: clock(end),
          minutes: 0,
        };
      }
    }
    if (open) out.push(open);
  }
  for (const g of out) g.minutes = minutes(g.to) - minutes(g.from);
  return out.sort((a, b) => a.from.localeCompare(b.from));
}
