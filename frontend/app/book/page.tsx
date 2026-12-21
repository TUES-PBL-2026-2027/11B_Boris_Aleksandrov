"use client";
import { useEffect, useRef, useState } from "react";
import Reveal from "../Reveal";
import { book, getCatalog, Taken, type Catalog, type Receipt } from "./api";
import { calendarFile, longDate, time } from "./dates";
import { formatPhone, validPhone } from "./phone";
import SlotPicker from "./SlotPicker";
import "./book.css";

// Where the patient is: kept in the URL (?service=&doctor=&day=) so a refresh keeps the place.
type Pick = { service: number | null; doctor: number | "any" | null; day: string | null };

function fromUrl(): Pick {
  const q = new URLSearchParams(location.search);
  const service = Number(q.get("service")) || null;
  const d = q.get("doctor");
  const day = q.get("day");
  return {
    service,
    doctor: !service ? null : d === "any" ? "any" : Number(d) || null,
    day: service && d && day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null,
  };
}

const TITLES = ["", "Какво ви е необходимо?", "При кой лекар?", "Кога ви е удобно?", "Още малко: вашите данни", "Часът е запазен"];

export default function BookPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [pick, setPick] = useState<Pick>({ service: null, doctor: null, day: null });
  const [ready, setReady] = useState(false);
  const [start, setStart] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(1);
  const first = useRef(true);

  const load = () => getCatalog().then(setCatalog).catch(() => setFailed(true));
  useEffect(() => {
    load();
    setPick(fromUrl());
    setReady(true);
    const back = () => { setPick(fromUrl()); setStart(null); setError(""); };
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  function go(next: Pick) {
    const q = new URLSearchParams();
    if (next.service) q.set("service", String(next.service));
    if (next.doctor) q.set("doctor", String(next.doctor));
    if (next.day) q.set("day", next.day);
    history.pushState(null, "", q.toString() ? "?" + q : location.pathname);
    setPick(next);
    setStart(null);
    setError("");
    setAlternatives([]);
  }

  const service = catalog?.services.find((s) => s.id === pick.service);
  const doctors = catalog && service ? catalog.doctors.filter((d) => catalog.links.some((l) => l.service_id === service.id && l.practitioner_id === d.id)) : [];
  // A single doctor needs no question.
  const doctorId = pick.doctor ?? (doctors.length === 1 ? doctors[0]!.id : null);
  const doctor = typeof doctorId === "number" ? doctors.find((d) => d.id === doctorId) : undefined;
  const practitioner = doctor ? doctor.id : null;
  const step = receipt ? 5 : !service ? 1 : doctorId === null ? 2 : !start ? 3 : 4;
  const forward = step >= previous.current;
  previous.current = step;

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }, [step]);

  function choose(at: string) {
    go({ service: pick.service, doctor: pick.doctor ?? doctorId, day: at.slice(0, 10) });
    setStart(at);
  }

  const nameOk = name.trim().length >= 2;
  const phoneOk = validPhone(phone);
  async function submit(at: string) {
    if (!service) return;
    setTouched(true);
    if (!nameOk || !phoneOk) return;
    setBusy(true);
    setError("");
    setAlternatives([]);
    try {
      setReceipt(await book({ service: service.id, practitioner, start: at, name: name.trim(), phone: phone.trim() }));
      history.replaceState(null, "", location.pathname);
    } catch (e) {
      if (e instanceof Taken) {
        setError("Този час току-що беше зает. Изберете друг:");
        setAlternatives(e.alternatives);
      } else if (e instanceof Error && e.message === "400") setError("Проверете името и телефона. Пример: 0888 123 456.");
      else setError("Нещо се обърка. Опитайте отново или се обадете в клиниката.");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!receipt || !service) return;
    const file = calendarFile(receipt.start, service.minutes, `${service.name} - ${catalog!.clinic.name}`, catalog!.clinic.name);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
    link.download = "chas.ics";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  // Back goes one question up. With a single doctor that question is skipped.
  const toService = () => go({ service: null, doctor: null, day: null });
  const toDoctor = () => (doctors.length > 1 ? go({ service: pick.service, doctor: null, day: null }) : toService());
  const toTime = () => go({ service: pick.service, doctor: pick.doctor ?? doctorId, day: pick.day });
  const back = step === 2 ? toService : step === 3 ? toDoctor : toTime;
  function again() {
    setReceipt(null); setName(""); setPhone(""); setTouched(false);
    toService();
  }

  const doctorText = doctor ? doctor.name : pick.doctor === "any" ? "Първият свободен" : "";
  const rows = [
    { label: "Услуга", value: service ? `${service.name} · ${service.minutes} мин` : "", edit: toService },
    { label: "Лекар", value: doctorText, edit: toDoctor },
    { label: "Дата и час", value: start ? `${longDate(start)}, ${time(start)} ч.` : "", edit: toTime },
  ];

  return (
    <div className="book">
      <Reveal className="shell">
        <aside className="side" aria-label="Вашият час">
          <div className="brand">
            <img src="/mark.svg" alt="" width={26} height={35} />
            <p className="clinic">{catalog?.clinic.name ?? "CallNine"}</p>
          </div>
          <h1>Запишете час онлайн</h1>
          <dl className="sum">
            {rows.map((r) => (
              <div key={r.label} className={r.value ? "row filled" : "row"}>
                <dt>{r.label}</dt>
                <dd>{r.value || "Предстои"}</dd>
                {r.value && step < 5 && <button type="button" className="link" onClick={r.edit}>Промени<span className="sr">: {r.label}</span></button>}
              </div>
            ))}
          </dl>
          <p className="note">Часовете са по българско време. Без регистрация.</p>
        </aside>

        <main className="main">
          <p className="sr" aria-live="polite">{step < 5 ? `Стъпка ${step} от 4: ${TITLES[step]}` : TITLES[5]}</p>
          {step < 5 && (
            <div className="progress" role="img" aria-label={`Стъпка ${step} от 4`}>
              {[1, 2, 3, 4].map((n) => <i key={n} className={n <= step ? "on" : ""} />)}
            </div>
          )}
          {step > 1 && step < 5 && <button type="button" className="link back" onClick={back}>‹ Назад</button>}

          <div key={step} className={`step ${forward ? "fwd" : "bwd"}`}>
            <h2 ref={heading} tabIndex={-1}>{TITLES[step]}</h2>

            {failed && (
              <div className="msg error" role="alert">
                Не успяхме да заредим клиниката.{" "}
                <button type="button" className="link" onClick={() => { setFailed(false); load(); }}>Опитайте пак</button>
              </div>
            )}
            {!catalog && !failed && <div className="options" aria-busy="true" aria-label="Зареждане">{[1, 2, 3].map((n) => <div key={n} className="option skeleton" />)}</div>}

            {catalog && ready && step === 1 && (
              <div className="options">
                {catalog.services.map((s) => (
                  <button key={s.id} type="button" className="option" onClick={() => go({ service: s.id, doctor: null, day: null })}>
                    <b>{s.name}</b><span>{s.minutes} минути</span>
                  </button>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="options">
                <button type="button" className="option" onClick={() => go({ ...pick, doctor: "any" })}><b>Първият свободен</b><span>Най-ранният час при всеки лекар</span></button>
                {doctors.map((d) => <button key={d.id} type="button" className="option" onClick={() => go({ ...pick, doctor: d.id })}><b>{d.name}</b></button>)}
              </div>
            )}

            {step === 3 && service && (
              <SlotPicker key={`${service.id}:${practitioner}`} service={service.id} practitioner={practitioner} day={pick.day}
                onDay={(day) => go({ service: pick.service, doctor: pick.doctor ?? doctorId, day })} onPick={choose} />
            )}

            {step === 4 && start && (
              <form id="details" onSubmit={(e) => { e.preventDefault(); submit(start); }} noValidate>
                <label>Име и фамилия
                  <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required
                    aria-invalid={touched && !nameOk} aria-describedby={touched && !nameOk ? "name-err" : undefined} />
                  {touched && !nameOk && <small id="name-err" className="field-error">Въведете име и фамилия.</small>}
                </label>
                <label>Телефон
                  <input value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} type="tel" inputMode="tel" autoComplete="tel" placeholder="0888 123 456" required
                    aria-invalid={touched && !phoneOk} aria-describedby={touched && !phoneOk ? "phone-err" : undefined} />
                  {touched && !phoneOk && <small id="phone-err" className="field-error">Въведете български номер, например 0888 123 456.</small>}
                </label>
                <p className="consent">Със запазването разрешавате на клиниката да ви изпрати SMS напомняне за часа.</p>
                {error && (
                  <div className="msg error" role="alert">
                    {error}
                    {alternatives.length > 0 && <div className="time-list">{alternatives.map((a) => <button key={a} type="button" className="time wide" disabled={busy} onClick={() => { setStart(a); submit(a); }}>{longDate(a)}, {time(a)}</button>)}</div>}
                  </div>
                )}
              </form>
            )}

            {step === 5 && receipt && (
              <div className="done">
                <svg className="tick" viewBox="0 0 52 52" aria-hidden="true">
                  <circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 14-16" />
                </svg>
                <p className="when">{longDate(receipt.start)}, {time(receipt.start)} ч.</p>
                <p className="what">{receipt.service} при {receipt.doctor}</p>
                <p className={`msg ${receipt.status}`}>
                  {receipt.status === "pending" ? "Часът чака потвърждение от клиниката. Ще ви се обадим." : "Часът е потвърден. Очакваме ви!"}
                </p>
                <p className="label">Вашият код</p>
                <p className="code" aria-label={"Код " + receipt.reference.split("").join(" ")}>{receipt.reference}</p>
                <p className="hint">Запишете го. С кода и телефона си можете да преместите или отмените часа.</p>
                <a className="link" href={`/visit?code=${receipt.reference}`}>Управлявайте часа си</a>
                <button type="button" className="link" onClick={again}>Запиши още един час</button>
              </div>
            )}
          </div>

          {(step === 4 || step === 5) && (
            <div className="bar">
              {step === 4 ? <button className="submit" form="details" disabled={busy}>{busy ? "Запазваме…" : "Запази часа"}</button>
                : <button type="button" className="submit" onClick={download}>Добави в календара</button>}
            </div>
          )}
        </main>
      </Reveal>
    </div>
  );
}
