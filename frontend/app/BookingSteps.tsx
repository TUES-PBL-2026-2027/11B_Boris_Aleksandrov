import { CSSProperties } from "react";
import { addDays, Catalog, colorOf, Doctor, Patient, Service, shortDate, sofiaDate } from "./data";
import { Icon } from "./staff/ui";

// The questions of the "new visit" window, one small component for each.
// They remember nothing. They show what they are given and shout when something is clicked.

export type Person = { name: string; phone: string };
const MAX_MATCHES = 4;
const MIN_NAME = 2; // letters typed before we start guessing the patient
const MIN_PHONE = 3; // the same for digits

// Free times as chips, split into morning and afternoon. Also used to move a visit.
export function Times({
  slots,
  value,
  pick,
}: {
  slots: string[] | null;
  value: string;
  pick: (slot: string) => void;
}) {
  if (slots === null)
    return <div className="skeleton chipsLoading" aria-busy="true" aria-label="Зареждане на свободните часове"><span /><span /><span /></div>;
  if (!slots.length) return <p className="muted">Няма свободни часове в този ден.</p>;
  const groups = [
    ["Сутрин", slots.filter((s) => s.slice(11, 13) < "12")],
    ["След обед", slots.filter((s) => s.slice(11, 13) >= "12")],
  ] as const;
  return (
    <>
      {groups.map(
        ([name, list]) =>
          list.length > 0 && (
            <fieldset className="times" key={name}>
              <legend>{name}</legend>
              {list.map((s) => (
                <label key={s} className="timeChip">
                  <input
                    type="radio"
                    name="slot"
                    value={s}
                    checked={value === s}
                    onChange={() => pick(s)}
                  />
                  {s.slice(11, 16)}
                </label>
              ))}
            </fieldset>
          ),
      )}
    </>
  );
}

// Question 1: what do you need?
export function ServiceStep({ services, value, pick }: { services: Service[]; value: number; pick: (id: number) => void }) {
  return (
    <fieldset className="step">
      <legend>
        <span className="num">1</span> Услуга
      </legend>
      <div className="choices">
        {services.map((s) => (
          <label key={s.id} className="choice">
            <input
              type="radio"
              name="service"
              checked={value === s.id}
              onChange={() => pick(s.id)}
            />
            <span>
              {s.name}
              <small>{s.minutes} мин</small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type DoctorProps = { catalog: Catalog; doctors: Doctor[]; value?: number; pick: (id: number) => void };

// Question 2: which doctor? Only those who do the chosen service are shown.
export function DoctorStep({ catalog, doctors, value, pick }: DoctorProps) {
  return (
    <fieldset className="step">
      <legend>
        <span className="num">2</span> Лекар
      </legend>
      {!doctors.length && <p className="muted">Никой лекар не предлага тази услуга.</p>}
      <div className="choices">
        {doctors.map((d) => (
          <label
            key={d.id}
            className="choice"
            style={{ "--c": colorOf(catalog, d.id) } as CSSProperties}
          >
            <input
              type="radio"
              name="doctor"
              checked={value === d.id}
              onChange={() => pick(d.id)}
            />
            <span>
              <span className="dot" aria-hidden="true" /> {d.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type TimeProps = {
  day: string;
  pickDay: (day: string) => void;
  slots: string[] | null; // null = still loading
  slot: string;
  pickSlot: (slot: string) => void;
};

// Question 3: when? Arrows go one day back or forward.
export function TimeStep({ day, pickDay, slots, slot, pickSlot }: TimeProps) {
  return (
    <fieldset className="step">
      <legend>
        <span className="num">3</span> Ден и час
      </legend>
      <div className="dayPick">
        <button
          type="button"
          className="iconButton"
          aria-label="Предишен ден"
          disabled={day <= sofiaDate()}
          onClick={() => pickDay(addDays(day, -1))}
        >
          <Icon name="left" />
        </button>
        <input
          type="date"
          aria-label="Дата"
          min={sofiaDate()}
          value={day}
          onChange={(e) => e.target.value && pickDay(e.target.value)}
        />
        <button
          type="button"
          className="iconButton"
          aria-label="Следващ ден"
          onClick={() => pickDay(addDays(day, 1))}
        >
          <Icon name="right" />
        </button>
        <strong>{shortDate(day)}</strong>
      </div>
      <Times slots={slots} value={slot} pick={pickSlot} />
    </fieldset>
  );
}

// Patients who look like what is typed, so someone who has been here before is one click away.
function findMatches(patients: Patient[], { name, phone }: Person) {
  const typed = (name.length >= MIN_NAME ? name : phone.length >= MIN_PHONE ? phone : "").toLowerCase();
  if (!typed) return [];
  const looksLike = (p: Patient) =>
    p.name.toLowerCase().includes(typed) || p.phone.replace("+359", "0").includes(typed.replace(/\s/g, ""));
  const alreadyChosen = (p: Patient) => p.name === name && p.phone === phone;
  return patients.filter((p) => looksLike(p) && !alreadyChosen(p)).slice(0, MAX_MATCHES);
}

type PatientProps = { patients: Patient[]; person: Person; change: (person: Person) => void };

// Question 4: who is coming?
export function PatientStep({ patients, person, change }: PatientProps) {
  const { name, phone } = person;
  const matches = findMatches(patients, person);
  return (
    <fieldset className="step">
      <legend>
        <span className="num">4</span> Пациент
      </legend>
      <div className="fields">
        <label>
          Име на пациента
          <input
            name="name"
            required
            maxLength={100}
            autoComplete="off"
            value={name}
            onChange={(e) => change({ name: e.target.value, phone })}
          />
        </label>
        <label>
          Телефон
          <input
            type="tel"
            name="phone"
            required
            autoComplete="off"
            placeholder="0888 123 456"
            value={phone}
            onChange={(e) => change({ name, phone: e.target.value })}
          />
        </label>
      </div>
      {matches.length > 0 && (
        <div className="matches" role="group" aria-label="Съществуващи пациенти">
          <small className="muted">Съществуващ пациент?</small>
          {matches.map((p) => (
            <button
              type="button"
              key={p.id}
              className="chip"
              onClick={() => change({ name: p.name, phone: p.phone })}
            >
              <Icon name="user" size={16} />
              {p.name} · {p.phone}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}

type ProblemProps = { text: string; alternatives: string[]; choose: (slot: string) => void };

// Something went wrong. If the time was just taken, it offers other times close to it.
export function Problem({ text, alternatives, choose }: ProblemProps) {
  return (
    <div className="error" role="alert">
      {text}
      {alternatives.length > 0 && (
        <div className="alts">
          Свободни наблизо:
          {alternatives.map((a) => (
            <button
              type="button"
              key={a}
              className="chip"
              onClick={() => choose(a)}
            >
              {shortDate(a.slice(0, 10))}, {a.slice(11, 16)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
