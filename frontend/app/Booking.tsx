import { CSSProperties, useEffect, useState } from "react";
import {
  addDays,
  api,
  ApiError,
  Catalog,
  colorOf,
  Patient,
  Receipt,
  shortDate,
  sofiaDate,
} from "./data";
import { Dialog, Icon } from "./staff/ui";
import type { Slot } from "./staff/Calendar";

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

// New appointment: service, doctor, a free time, then the patient.
export default function Booking({
  token,
  catalog,
  patients,
  start,
  close,
  booked,
}: {
  token: string;
  catalog: Catalog;
  patients: Patient[];
  start: Slot;
  close: () => void;
  booked: (receipt: Receipt) => void;
}) {
  const offers = (doctor: number, service: number) =>
    catalog.links.some((l) => l.practitioner_id === doctor && l.service_id === service);
  const [service, setService] = useState(
    () =>
      catalog.services.find((s) => !start.doctor || offers(start.doctor, s.id))?.id ??
      catalog.services[0]?.id ??
      0,
  );
  const doctors = catalog.doctors.filter((d) => offers(d.id, service));
  const [choice, setChoice] = useState(start.doctor ?? 0);
  const doctor = doctors.find((d) => d.id === choice)?.id ?? doctors[0]?.id;
  const [day, setDay] = useState(start.day < sofiaDate() ? sofiaDate() : start.day);
  const [slot, setSlot] = useState(""),
    [version, reload] = useState(0);
  // Free times are kept with the request they answer; until it matches, they are loading.
  const request = `slots?day=${day}&service=${service}&practitioner=${doctor}#${version}`;
  const [loaded, setLoaded] = useState({ request: "", list: [] as string[] });
  const slots = !doctor ? [] : loaded.request === request ? loaded.list : null;
  // "Нов час" from a patient profile arrives with the patient filled in.
  const [name, setName] = useState(start.patient?.name ?? ""),
    [phone, setPhone] = useState(start.patient?.phone ?? ""),
    [error, setError] = useState(""),
    [alternatives, setAlternatives] = useState<string[]>([]),
    [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    if (!doctor) return;
    api<string[]>(token, request.split("#")[0]!)
      .then((list) => {
        if (!live) return;
        setLoaded({ request, list });
        // Keep the chosen time if it is still free; else take the clicked calendar time.
        setSlot((old) =>
          list.includes(old)
            ? old
            : day === start.day && start.time
              ? (list.find((s) => s.slice(11, 16) >= start.time!) ?? "")
              : "",
        );
      })
      .catch((e: ApiError) => {
        if (live) {
          setLoaded({ request, list: [] });
          setError(e.message);
        }
      });
    return () => {
      live = false;
    };
  }, [token, request, doctor, day, start]);

  // Existing patients matching what is typed, so a returning patient is one click.
  const query = (name.length >= 2 ? name : phone.length >= 3 ? phone : "").toLowerCase();
  const matches = query
    ? patients
        .filter(
          (p) =>
            (p.name.toLowerCase().includes(query) || p.phone.replace("+359", "0").includes(query.replace(/\s/g, ""))) &&
            !(p.name === name && p.phone === phone),
        )
        .slice(0, 4)
    : [];
  const chosen = catalog.services.find((s) => s.id === service);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) return setError("Изберете свободен час.");
    setBusy(true);
    setError("");
    setAlternatives([]);
    try {
      const receipt = (await api(
        token,
        "book",
        { practitioner: doctor, service, start: slot, name, phone },
        "POST",
      )) as Receipt;
      booked(receipt);
    } catch (err) {
      const e = err as ApiError;
      setError(e.message);
      setAlternatives(e.alternatives ?? []);
      reload((v) => v + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Нов час"
      onClose={close}
      footer={
        <>
          <p className="summary">
            {chosen?.name ?? "—"}
            {slot && ` · ${shortDate(slot.slice(0, 10))}, ${slot.slice(11, 16)}`}
          </p>
          <button type="button" className="secondary" onClick={close}>
            Отказ
          </button>
          <button form="booking" disabled={busy}>
            {busy ? "Записване…" : "Запази часа"}
          </button>
        </>
      }
    >
      <form id="booking" className="booking" onSubmit={submit}>
        <fieldset className="step">
          <legend>
            <span className="num">1</span> Услуга
          </legend>
          <div className="choices">
            {catalog.services.map((s) => (
              <label key={s.id} className="choice">
                <input
                  type="radio"
                  name="service"
                  checked={service === s.id}
                  onChange={() => setService(s.id)}
                />
                <span>
                  {s.name}
                  <small>{s.minutes} мин</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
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
                  checked={doctor === d.id}
                  onChange={() => setChoice(d.id)}
                />
                <span>
                  <span className="dot" aria-hidden="true" /> {d.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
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
              onClick={() => setDay(addDays(day, -1))}
            >
              <Icon name="left" />
            </button>
            <input
              type="date"
              aria-label="Дата"
              min={sofiaDate()}
              value={day}
              onChange={(e) => e.target.value && setDay(e.target.value)}
            />
            <button
              type="button"
              className="iconButton"
              aria-label="Следващ ден"
              onClick={() => setDay(addDays(day, 1))}
            >
              <Icon name="right" />
            </button>
            <strong>{shortDate(day)}</strong>
          </div>
          <Times slots={slots} value={slot} pick={setSlot} />
        </fieldset>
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
                onChange={(e) => setName(e.target.value)}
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
                onChange={(e) => setPhone(e.target.value)}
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
                  onClick={() => {
                    setName(p.name);
                    setPhone(p.phone);
                  }}
                >
                  <Icon name="user" size={16} />
                  {p.name} · {p.phone}
                </button>
              ))}
            </div>
          )}
        </fieldset>
        {error && (
          <div className="error" role="alert">
            {error}
            {alternatives.length > 0 && (
              <div className="alts">
                Свободни наблизо:
                {alternatives.map((a) => (
                  <button
                    type="button"
                    key={a}
                    className="chip"
                    onClick={() => {
                      setDay(a.slice(0, 10));
                      setSlot(a);
                      setError("");
                      setAlternatives([]);
                    }}
                  >
                    {shortDate(a.slice(0, 10))}, {a.slice(11, 16)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </Dialog>
  );
}
