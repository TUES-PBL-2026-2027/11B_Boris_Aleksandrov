import { CSSProperties, FormEvent, useState } from "react";
import { Catalog, colorOf, Doctor, Hours, Mutate, weekdays } from "./data";
import { Icon } from "./staff/ui";

const DAYS = [1, 2, 3, 4, 5, 6, 7]; // 1 is Monday
const short = (time: string) => time.slice(0, 5); // "09:00:00" becomes "09:00"

// A doctor's week: one row for each day. Everything is saved the moment it changes.
export default function Week({ catalog, doctor, mutate }: { catalog: Catalog; doctor: Doctor; mutate: Mutate }) {
  const [adding, setAdding] = useState(0); // the day that is getting a new break, 0 for none
  const mine = (h: Hours, day: number) => h.practitioner_id === doctor.id && h.weekday === day;
  return (
    <section className="card" style={{ "--c": colorOf(catalog, doctor.id) } as CSSProperties}>
      <h2>
        <span className="dot" aria-hidden="true" /> {doctor.name}
      </h2>
      <ul className="week">
        {DAYS.map((day) => (
          <Day
            key={day}
            doctor={doctor}
            day={day}
            hours={catalog.hours.find((h) => mine(h, day))}
            breaks={catalog.breaks.filter((b) => mine(b, day))}
            adding={adding === day}
            setAdding={(on) => setAdding(on ? day : 0)}
            mutate={mutate}
          />
        ))}
      </ul>
    </section>
  );
}

type DayProps = {
  doctor: Doctor;
  day: number;
  hours?: Hours; // missing = a day off
  breaks: Hours[];
  adding: boolean;
  setAdding: (on: boolean) => void;
  mutate: Mutate;
};

// One day: a switch "works or not", then from, to and the breaks.
function Day({ doctor, day, hours, breaks, adding, setAdding, mutate }: DayProps) {
  const name = weekdays[day];
  function setWorks(works: boolean) {
    if (works) mutate("hours", { practitioner: doctor.id, weekday: day, opens: "09:00", closes: "17:00" });
    else mutate(`hours/${doctor.id}/${day}`, undefined, "DELETE");
  }
  function save(old: Hours, opens: string, closes: string) {
    const possible = opens && closes && opens < closes;
    const changed = opens !== short(old.opens) || closes !== short(old.closes);
    if (possible && changed) mutate("hours", { practitioner: doctor.id, weekday: day, opens, closes });
  }
  return (
    <li className={hours ? "" : "off"}>
      <label className="switch compact">
        <input
          type="checkbox"
          role="switch"
          checked={!!hours}
          aria-label={`${doctor.name} работи в ${name}`}
          onChange={(e) => setWorks(e.target.checked)}
        />
        <strong>{name}</strong>
      </label>
      {hours ? (
        <div className="dayHours" key={hours.opens + hours.closes}>
          <input
            type="time"
            aria-label={`${name} от`}
            defaultValue={short(hours.opens)}
            onBlur={(e) => save(hours, e.target.value, short(hours.closes))}
          />
          <span aria-hidden="true">–</span>
          <input
            type="time"
            aria-label={`${name} до`}
            defaultValue={short(hours.closes)}
            onBlur={(e) => save(hours, short(hours.opens), e.target.value)}
          />
          {breaks.map((b) => (
            <span key={b.opens} className="chip static">
              Почивка {short(b.opens)}–{short(b.closes)}
              <button
                className="iconButton tiny"
                aria-label={`Премахни почивката в ${name} ${short(b.opens)}`}
                onClick={() => mutate(`breaks/${doctor.id}/${day}/${short(b.opens)}`, undefined, "DELETE")}
              >
                <Icon name="close" size={14} />
              </button>
            </span>
          ))}
          {adding ? (
            <BreakForm
              add={(opens, closes) => mutate("breaks", { practitioner: doctor.id, weekday: day, opens, closes })}
              close={() => setAdding(false)}
            />
          ) : (
            <button className="ghost small" onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} /> Почивка
            </button>
          )}
        </div>
      ) : (
        <span className="muted">Почива</span>
      )}
    </li>
  );
}

type BreakProps = { add: (opens: string, closes: string) => Promise<boolean>; close: () => void };

// "From when to when is the break?" It closes only if the server agreed.
function BreakForm({ add, close }: BreakProps) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (await add(String(form.get("opens")), String(form.get("closes")))) close();
  }
  return (
    <form className="breakForm" onSubmit={submit}>
      <input type="time" name="opens" required defaultValue="12:00" aria-label="Почивка от" />
      <span aria-hidden="true">–</span>
      <input type="time" name="closes" required defaultValue="13:00" aria-label="Почивка до" />
      <button className="primary small">Добави</button>
      <button type="button" className="ghost small" onClick={close}>
        Отказ
      </button>
    </form>
  );
}
