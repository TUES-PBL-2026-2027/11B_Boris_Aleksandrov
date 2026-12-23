import { CSSProperties, useState } from "react";
import {
  addDays,
  Catalog,
  clock,
  colorOf,
  dayName,
  dayNumber,
  labels,
  longDate,
  minutes,
  monday,
  months,
  shortDate,
  sofiaDate,
  Visit,
  weekday,
  weekTitle,
} from "../data";
import { Icon } from "./ui";

const PX = 1.4; // pixels per minute: an hour is 84 px, a 15-minute row 21 px
const ONE_LINE = 36; // a lower box has room for one line only
const NO_SERVICE_LINE = 56; // a lower box (about 40 minutes) has no room for the service
export type View = "day" | "week";
// Where a new booking starts: a day, maybe a time and doctor, maybe a known patient.
export type Slot = {
  day: string;
  time?: string;
  doctor?: number;
  patient?: { name: string; phone: string };
};
export type Column = { key: string; day: string; doctors: number[]; title: string };
type Now = { day: string; time: string };

// Time-grid calendar: a week of days, or one day split into doctor columns.
export default function Calendar({
  catalog,
  visits,
  day,
  view,
  now,
  fresh,
  filter,
  setFilter,
  setDay,
  setView,
  onSlot,
  onOpen,
}: {
  catalog: Catalog;
  visits: Visit[] | null;
  day: string;
  view: View;
  now: { day: string; time: string };
  fresh: Set<string>;
  filter: number[];
  setFilter: (ids: number[]) => void;
  setDay: (day: string) => void;
  setView: (view: View) => void;
  onSlot: (slot: Slot) => void;
  onOpen: (visit: Visit) => void;
}) {
  const [picker, setPicker] = useState(false);
  const shown = filter.length
    ? catalog.doctors.filter((d) => filter.includes(d.id))
    : catalog.doctors;
  const ids = shown.map((d) => d.id);
  const names = shown.map((d) => d.name);
  const live = (visits ?? []).filter(
    (v) => v.status !== "cancelled" && names.includes(v.doctor),
  );

  const start = monday(day);
  const week = [0, 1, 2, 3, 4, 5, 6]
    .map((i) => addDays(start, i))
    // Weekends show only when someone works then or something is booked.
    .filter(
      (d) =>
        weekday(d) < 6 ||
        catalog.hours.some((h) => h.weekday === weekday(d)) ||
        live.some((v) => v.date === d),
    );
  const columns: Column[] =
    view === "week"
      ? week.map((d) => ({ key: d, day: d, doctors: ids, title: d }))
      : shown.map((d) => ({
          key: String(d.id),
          day,
          doctors: [d.id],
          title: d.name,
        }));
  const title =
    view === "week"
      ? weekTitle(week[0] ?? start, week[week.length - 1] ?? start)
      : longDate(day);

  return (
    <div className="calendar">
      <div className={"rail" + (picker ? " open" : "")}>
        <MiniMonth
          day={day}
          pick={(d) => {
            setDay(d);
            setPicker(false);
          }}
        />
      </div>
      <div className="calMain">
        <CalendarBar
          day={day}
          view={view}
          title={title}
          picker={picker}
          setDay={setDay}
          setView={setView}
          setPicker={setPicker}
        />
        {catalog.doctors.length > 1 && (
          <DoctorFilter catalog={catalog} filter={filter} setFilter={setFilter} />
        )}

        {/* A new key per range replays the entrance animation: a soft slide between weeks and days. */}
        <div key={view + title} className="viewSwap">
          <DayGrid
            catalog={catalog}
            visits={visits === null ? null : live}
            columns={columns}
            view={view}
            now={now}
            fresh={fresh}
            onSlot={onSlot}
            onOpen={onOpen}
            openDay={(d) => {
              setDay(d);
              setView("day");
            }}
          />
        </div>
        <Legend />
        {visits !== null && !live.length && (
          <p className="hint">
            {view === "week"
              ? "Няма записани часове тази седмица."
              : "Няма записани часове за деня."}{" "}
            Щракнете върху свободно място, за да запишете час.
          </p>
        )}
        {!shown.length && (
          <p className="hint">Добавете лекар от „Управление“.</p>
        )}
      </div>
    </div>
  );
}

type BarProps = {
  day: string;
  view: View;
  title: string;
  picker: boolean;
  setDay: (day: string) => void;
  setView: (view: View) => void;
  setPicker: (open: boolean) => void;
};

// The row on top: today, back, forward, the date, and "day or week".
function CalendarBar({ day, view, title, picker, setDay, setView, setPicker }: BarProps) {
  const step = view === "week" ? 7 : 1; // how many days one arrow jumps
  return (
    <div className="calBar">
      <button className="secondary" onClick={() => setDay(sofiaDate())}>
        Днес
      </button>
      <div className="arrows">
        <button
          className="iconButton"
          aria-label={view === "week" ? "Предишна седмица" : "Предишен ден"}
          onClick={() => setDay(addDays(day, -step))}
        >
          <Icon name="left" />
        </button>
        <button
          className="iconButton"
          aria-label={view === "week" ? "Следваща седмица" : "Следващ ден"}
          onClick={() => setDay(addDays(day, step))}
        >
          <Icon name="right" />
        </button>
      </div>
      <button
        className="calTitle"
        aria-expanded={picker}
        aria-label={title + ". Избери дата"}
        onClick={() => setPicker(!picker)}
      >
        {title}
        <Icon name="calendar" size={18} />
      </button>
      <div className="segmented" role="group" aria-label="Изглед">
        <button className="seg" aria-pressed={view === "day"} onClick={() => setView("day")}>
          Ден
        </button>
        <button
          className="seg"
          aria-pressed={view === "week"}
          onClick={() => setView("week")}
        >
          Седмица
        </button>
      </div>
    </div>
  );
}

type FilterProps = { catalog: Catalog; filter: number[]; setFilter: (ids: number[]) => void };

// Buttons with the doctors' names. An empty filter means "show everyone".
function DoctorFilter({ catalog, filter, setFilter }: FilterProps) {
  function toggle(id: number) {
    setFilter(filter.includes(id) ? filter.filter((x) => x !== id) : [...filter, id]);
  }
  return (
    <div className="chips" role="group" aria-label="Лекари">
      <button
        className="chip"
        aria-pressed={!filter.length}
        onClick={() => setFilter([])}
      >
        Всички
      </button>
      {catalog.doctors.map((d) => (
        <button
          key={d.id}
          className="chip"
          aria-pressed={filter.includes(d.id)}
          style={{ "--c": colorOf(catalog, d.id) } as CSSProperties}
          onClick={() => toggle(d.id)}
        >
          <span className="dot" aria-hidden="true" />
          {d.name}
        </button>
      ))}
    </div>
  );
}

// Status colours, explained once under the grid.
export function Legend() {
  return (
    <ul className="legend" aria-label="Легенда">
      {["confirmed", "pending", "completed"].map((s) => (
        <li key={s}>
          <span className={"swatch " + s} aria-hidden="true" />
          {labels[s]}
        </li>
      ))}
      <li>
        <span className="swatch break" aria-hidden="true" />
        Почивка
      </li>
      <li>
        <span className="swatch closed" aria-hidden="true" />
        Извън работно време
      </li>
    </ul>
  );
}

// The time grid itself: one column per day (week) or per doctor (day). Also used on „Днес“.
export function DayGrid({
  catalog,
  visits,
  columns,
  view,
  now,
  fresh,
  onSlot,
  onOpen,
  openDay,
}: {
  catalog: Catalog;
  visits: Visit[] | null;
  columns: Column[];
  view: View;
  now: Now;
  fresh: Set<string>;
  onSlot: (slot: Slot) => void;
  onOpen: (visit: Visit) => void;
  openDay?: (day: string) => void;
}) {
  // The grid spans at least 8:00–19:00 and stretches to fit any working hours.
  const opens = catalog.hours.map((h) => minutes(h.opens));
  const closes = catalog.hours.map((h) => minutes(h.closes));
  const first = Math.floor(Math.min(8 * 60, ...opens) / 60) * 60;
  const last = Math.ceil(Math.max(19 * 60, ...closes) / 60) * 60;
  return (
    <div
      className={"grid " + view}
      aria-busy={visits === null}
      style={{ "--cols": columns.length } as CSSProperties}
    >
      <div className="gridHead">
        <span />
        {columns.map((c) =>
          view === "week" ? (
            <button
              key={c.key}
              className="colHead"
              aria-current={c.day === now.day ? "date" : undefined}
              aria-label={"Отвори " + longDate(c.day)}
              onClick={() => openDay?.(c.day)}
            >
              <small>{dayName(c.day)}</small>
              <b>{dayNumber(c.day)}</b>
            </button>
          ) : (
            <div
              key={c.key}
              className="colHead doctorHead"
              style={{ "--c": colorOf(catalog, c.doctors[0] ?? 0) } as CSSProperties}
            >
              <span className="dot" aria-hidden="true" />
              <span className="ellipsis">{c.title}</span>
            </div>
          ),
        )}
      </div>
      <div className="gridBody" style={{ height: (last - first) * PX }}>
        <div className="hours" aria-hidden="true">
          {Array.from({ length: (last - first) / 60 }, (_, i) => (
            <span key={i} style={{ top: i * 60 * PX }}>
              {clock(first + i * 60)}
            </span>
          ))}
        </div>
        {columns.map((c) => (
          <DayColumn
            key={c.key}
            catalog={catalog}
            column={c}
            visits={(visits ?? []).filter(
              (v) => v.date === c.day && (view === "week" || v.doctor === c.title),
            )}
            first={first}
            last={last}
            now={now}
            fresh={fresh}
            onSlot={onSlot}
            onOpen={onOpen}
          />
        ))}
      </div>
    </div>
  );
}

// One column of the grid. A click on an empty place starts a new visit at that time.
function DayColumn({
  catalog,
  column,
  visits,
  first,
  last,
  now,
  fresh,
  onSlot,
  onOpen,
}: {
  catalog: Catalog;
  column: Column;
  visits: Visit[];
  first: number;
  last: number;
  now: Now;
  fresh: Set<string>;
  onSlot: (slot: Slot) => void;
  onOpen: (visit: Visit) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const bands = shading(catalog, column, first, last);
  const lanes = layout(visits);
  // How far down the mouse is tells the time, rounded down to 15 minutes.
  const at = (y: number) =>
    first + Math.max(0, Math.floor(y / PX / 15) * 15);
  const nowLine = column.day === now.day ? minutes(now.time) : -1;
  return (
    <div
      className="column"
      onMouseMove={(e) => {
        const m = at(e.clientY - e.currentTarget.getBoundingClientRect().top);
        if (m !== hover) setHover(m);
      }}
      onMouseLeave={() => setHover(null)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest(".event")) return;
        onSlot({
          day: column.day,
          time: clock(at(e.clientY - e.currentTarget.getBoundingClientRect().top)),
          doctor: column.doctors.length === 1 ? column.doctors[0] : undefined,
        });
      }}
    >
      {bands.map((b) => (
        <div
          key={b.from}
          className={"band " + b.kind}
          style={{ top: (b.from - first) * PX, height: (b.to - b.from) * PX }}
          aria-hidden="true"
        >
          {b.kind === "break" && b.to - b.from >= 30 && "Почивка"}
        </div>
      ))}
      {hover !== null && (
        <div className="hoverSlot" style={{ top: (hover - first) * PX }} aria-hidden="true">
          + {clock(hover)}
        </div>
      )}
      {nowLine >= first && nowLine <= last && (
        <div className="now" style={{ top: (nowLine - first) * PX }} aria-hidden="true" />
      )}
      {visits.map((v) => (
        <VisitBox
          key={v.reference}
          visit={v}
          place={lanes.get(v.reference) ?? { lane: 0, count: 1 }}
          first={first}
          color={colorOf(catalog, v.doctor)}
          fresh={fresh.has(v.reference)}
          open={onOpen}
        />
      ))}
    </div>
  );
}

type BoxProps = {
  visit: Visit;
  place: { lane: number; count: number }; // visits at the same time share the width
  first: number;
  color?: string;
  fresh: boolean; // just came from a phone call
  open: (visit: Visit) => void;
};

// One visit as a coloured box. The later it starts, the lower it is. The longer it takes, the taller it is.
function VisitBox({ visit: v, place: { lane, count }, first, color, fresh, open }: BoxProps) {
  const top = (minutes(v.start) - first) * PX;
  const height = (minutes(v.finish) - minutes(v.start)) * PX;
  const short = height < ONE_LINE;
  return (
    <button
      className={
        "event " + v.status + (fresh ? " fresh" : "") + (short ? " short" : "") +
        (height < NO_SERVICE_LINE ? " compact" : "") +
        (count > 1 ? " narrow" : "")
      }
      style={
        {
          top: top + 1,
          height: Math.max(height - 2, 16),
          left: `calc(${(lane / count) * 100}% + 2px)`,
          width: `calc(${100 / count}% - 4px)`,
          "--c": color,
        } as CSSProperties
      }
      aria-label={`${v.start}–${v.finish}, ${v.patient}, ${v.service}, ${v.doctor}, ${labels[v.status]}${v.by_phone ? ", записан по телефона" : ""}`}
      onClick={() => open(v)}
    >
      <span className="evTime">
        {v.start}
        {v.status === "completed" && " ✓"}
        {v.by_phone && <Icon name="phone" size={11} />}
      </span>
      <span className="evName">{v.patient}</span>
      <span className="evMeta">{v.service}</span>
    </button>
  );
}

// Greys out time when none of the column's doctors works; stripes their breaks.
function shading(catalog: Catalog, c: Column, first: number, last: number) {
  const w = weekday(c.day);
  const within = (list: typeof catalog.hours, doctor: number, t: number) =>
    list.some(
      (h) =>
        h.practitioner_id === doctor &&
        h.weekday === w &&
        minutes(h.opens) <= t &&
        t < minutes(h.closes),
    );
  const bands: { from: number; to: number; kind: string }[] = [];
  for (let t = first; t < last; t += 15) {
    const working = c.doctors.filter((d) => within(catalog.hours, d, t));
    const kind = working.some((d) => !within(catalog.breaks, d, t))
      ? "open"
      : working.length
        ? "break"
        : "closed";
    const prev = bands[bands.length - 1];
    if (prev && prev.kind === kind) prev.to = t + 15;
    else bands.push({ from: t, to: t + 15, kind });
  }
  return bands.filter((b) => b.kind !== "open");
}

// Overlapping visits sit side by side: each gets a lane within its overlap group.
// Like cars on a road: a car takes the first free lane, and a new lane opens only when all are full.
function layout(visits: Visit[]) {
  const out = new Map<string, { lane: number; count: number }>();
  let group: string[] = [],
    ends: number[] = [],
    groupEnd = -1;
  const flush = () => {
    for (const ref of group) out.get(ref)!.count = ends.length;
    group = [];
    ends = [];
  };
  for (const v of [...visits].sort((a, b) => a.start.localeCompare(b.start))) {
    const s = minutes(v.start),
      e = minutes(v.finish);
    if (s >= groupEnd) flush();
    let lane = ends.findIndex((end) => end <= s);
    if (lane < 0) lane = ends.push(e) - 1;
    else ends[lane] = e;
    out.set(v.reference, { lane, count: 1 });
    group.push(v.reference);
    groupEnd = Math.max(groupEnd, e);
  }
  flush();
  return out;
}

// The small month on the side, for jumping to a day.
function MiniMonth({ day, pick }: { day: string; pick: (day: string) => void }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [shownFor, setShownFor] = useState(day);
  // Follow the calendar when it moves to another month.
  if (shownFor !== day) {
    setShownFor(day);
    setMonth(day.slice(0, 7));
  }
  const firstDay = month + "-01";
  const start = monday(firstDay);
  const today = sofiaDate();
  const [y, m] = month.split("-").map(Number) as [number, number];
  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(d.toISOString().slice(0, 7));
  };
  return (
    <div className="mini">
      <div className="miniHead">
        <strong>
          {months[m - 1]} {y}
        </strong>
        <button className="iconButton" aria-label="Предишен месец" onClick={() => shift(-1)}>
          <Icon name="left" size={18} />
        </button>
        <button className="iconButton" aria-label="Следващ месец" onClick={() => shift(1)}>
          <Icon name="right" size={18} />
        </button>
      </div>
      <div className="miniGrid">
        {["п", "в", "с", "ч", "п", "с", "н"].map((d, i) => (
          <span key={i} aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: 42 }, (_, i) => addDays(start, i)).map((d) => (
          <button
            key={d}
            className={d.startsWith(month) ? "" : "other"}
            aria-pressed={d === day}
            aria-current={d === today ? "date" : undefined}
            aria-label={shortDate(d)}
            onClick={() => pick(d)}
          >
            {dayNumber(d)}
          </button>
        ))}
      </div>
    </div>
  );
}
