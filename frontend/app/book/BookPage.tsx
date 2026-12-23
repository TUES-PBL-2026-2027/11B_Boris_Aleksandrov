"use client";
import { useEffect, useRef, useState } from "react";
import Reveal from "../Reveal";
import { book, getCatalog, Taken, type Catalog, type Receipt } from "./api";
import { type Choice, nothing, readChoice, writeChoice } from "./choice";
import { longDate, time } from "./dates";
import DetailsStep, { validPerson } from "./DetailsStep";
import DoneStep, { DownloadButton } from "./DoneStep";
import { DoctorStep, ServiceStep } from "./OptionSteps";
import SlotPicker from "./SlotPicker";
import Summary from "./Summary";
import "./book.css";

const STEP = { service: 1, doctor: 2, time: 3, details: 4, done: 5 };
const TITLES = ["", "Какво ви е необходимо?", "При кой лекар?", "Кога ви е удобно?", "Още малко: вашите данни", "Часът е запазен"];
const nobody = { name: "", phone: "" };
const noProblem = { text: "", alternatives: [] as string[] };

// Online booking: one question at a time. The step is not stored; it follows from the answers.
export default function BookPage({ initial }: { initial: Choice }) {
  // useState is the memory of the page. When something in it changes, the page is drawn again.
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState(initial);
  const [start, setStart] = useState<string | null>(null);
  const [person, setPerson] = useState(nobody);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(noProblem);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const load = () => getCatalog().then(setCatalog).catch(() => setFailed(true));
  useEffect(() => {
    load();
    const back = () => {
      setChoice(readChoice(new URLSearchParams(location.search)));
      setStart(null);
      setProblem(noProblem);
    };
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  const service = catalog?.services.find((s) => s.id === choice.service);
  const doctors =
    catalog && service
      ? catalog.doctors.filter((d) => catalog.links.some((l) => l.service_id === service.id && l.practitioner_id === d.id))
      : [];
  // A single doctor needs no question.
  const doctorId = choice.doctor ?? (doctors.length === 1 ? doctors[0]!.id : null);
  const doctor = doctors.find((d) => d.id === doctorId);
  const practitioner = doctor?.id ?? null;
  const step = receipt ? STEP.done : !service ? STEP.service : doctorId === null ? STEP.doctor : !start ? STEP.time : STEP.details;

  // The step slides in from the right when going forward and from the left when going back.
  const [shown, setShown] = useState({ step, forward: true });
  if (shown.step !== step) setShown({ step, forward: step > shown.step });
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }, [step]);

  function go(next: Choice) {
    history.pushState(null, "", location.pathname + writeChoice(next));
    setChoice(next);
    setStart(null);
    setProblem(noProblem);
  }
  function chooseTime(at: string) {
    go({ ...choice, doctor: doctorId, day: at.slice(0, 10) });
    setStart(at);
  }

  async function submit(at: string) {
    if (!service) return;
    setTouched(true);
    if (!validPerson(person)) return;
    setBusy(true);
    setProblem(noProblem);
    try {
      setReceipt(await book({ service: service.id, practitioner, start: at, name: person.name.trim(), phone: person.phone.trim() }));
      history.replaceState(null, "", location.pathname);
    } catch (e) {
      setProblem(explain(e));
    } finally {
      setBusy(false);
    }
  }

  // Back goes one question up. With a single doctor that question is skipped.
  const toService = () => go(nothing);
  const toDoctor = () => (doctors.length > 1 ? go({ ...nothing, service: choice.service }) : toService());
  const toTime = () => go({ ...choice, doctor: doctorId });
  const back = step === STEP.doctor ? toService : step === STEP.time ? toDoctor : toTime;
  function again() {
    setReceipt(null);
    setPerson(nobody);
    setTouched(false);
    toService();
  }

  const doctorText = doctor ? doctor.name : choice.doctor === "any" ? "Първият свободен" : "";
  const rows = [
    { label: "Услуга", value: service ? `${service.name} · ${service.minutes} мин` : "", edit: toService },
    { label: "Лекар", value: doctorText, edit: toDoctor },
    { label: "Дата и час", value: start ? `${longDate(start)}, ${time(start)} ч.` : "", edit: toTime },
  ];

  return (
    <div className="book">
      <Reveal className="shell">
        <Summary clinic={catalog?.clinic.name} rows={rows} editable={step < STEP.done} />
        <main className="main">
          <p className="sr" aria-live="polite">{step < STEP.done ? `Стъпка ${step} от 4: ${TITLES[step]}` : TITLES[step]}</p>
          {step < STEP.done && (
            <div className="progress" role="img" aria-label={`Стъпка ${step} от 4`}>
              {[1, 2, 3, 4].map((n) => <i key={n} className={n <= step ? "on" : ""} />)}
            </div>
          )}
          {step > STEP.service && step < STEP.done && <button type="button" className="link back" onClick={back}>‹ Назад</button>}

          <div key={step} className={`step ${shown.forward ? "fwd" : "bwd"}`}>
            <h2 ref={heading} tabIndex={-1}>{TITLES[step]}</h2>
            {failed && (
              <div className="msg error" role="alert">
                Не успяхме да заредим клиниката.{" "}
                <button type="button" className="link" onClick={() => { setFailed(false); load(); }}>Опитайте пак</button>
              </div>
            )}
            {!catalog && !failed && <div className="options" aria-busy="true" aria-label="Зареждане">{[1, 2, 3].map((n) => <div key={n} className="option skeleton" />)}</div>}
            {catalog && step === STEP.service && <ServiceStep services={catalog.services} choose={(id) => go({ ...nothing, service: id })} />}
            {step === STEP.doctor && <DoctorStep doctors={doctors} choose={(id) => go({ ...choice, doctor: id })} />}
            {step === STEP.time && service && (
              <SlotPicker key={`${service.id}:${practitioner}`} service={service.id} practitioner={practitioner} day={choice.day}
                onDay={(day) => go({ ...choice, doctor: doctorId, day })} onPick={chooseTime} />
            )}
            {step === STEP.details && start && (
              <DetailsStep person={person} setPerson={setPerson} touched={touched} busy={busy} problem={problem}
                submit={() => submit(start)} chooseOther={(at) => { setStart(at); submit(at); }} />
            )}
            {receipt && <DoneStep receipt={receipt} again={again} />}
          </div>

          {step === STEP.details && (
            <div className="bar"><button className="submit" form="details" disabled={busy}>{busy ? "Запазваме…" : "Запази часа"}</button></div>
          )}
          {receipt && service && catalog && (
            <div className="bar"><DownloadButton receipt={receipt} service={service} clinic={catalog.clinic.name} /></div>
          )}
        </main>
      </Reveal>
    </div>
  );
}

function explain(error: unknown) {
  if (error instanceof Taken) return { text: "Този час току-що беше зает. Изберете друг:", alternatives: error.alternatives };
  const invalid = error instanceof Error && error.message === "400";
  const text = invalid
    ? "Проверете името и телефона. Пример: 0888 123 456."
    : "Нещо се обърка. Опитайте отново или се обадете в клиниката.";
  return { text, alternatives: [] };
}
