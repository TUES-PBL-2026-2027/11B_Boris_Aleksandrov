"use client";
import { useEffect, useRef, useState } from "react";
import Reveal from "../Reveal";
import { cancelVisit, getVisit, moveVisit, Taken, type Visit } from "../book/api";
import { longDate, time } from "../book/dates";
import { formatPhone, validPhone } from "../book/phone";
import SlotPicker from "../book/SlotPicker";
import "../book/book.css";

// "My visit": find a booking by code + phone (no login), then move or cancel it.
type View = "find" | "show" | "move" | "moved" | "cancelled";

export default function VisitPage() {
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [visit, setVisit] = useState<Visit | null>(null);
  const [view, setView] = useState<View>("find");
  const [day, setDay] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => { setCode((new URLSearchParams(location.search).get("code") ?? "").replace(/\D/g, "").slice(0, 10)); }, []);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }, [view]);

  const codeOk = /^\d{10}$/.test(code);
  const phoneOk = validPhone(phone);
  const fail = (e: unknown, notFound: string) =>
    setError(e instanceof Error && e.message === "404" ? notFound : "Нещо се обърка или опитвате твърде често. Изчакайте малко и опитайте пак.");

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!codeOk || !phoneOk) return;
    setBusy(true); setError("");
    try { setVisit(await getVisit(code, phone)); setView("show"); }
    catch (err) { fail(err, "Не намираме предстоящ час с този код и телефон. Проверете ги и опитайте пак."); }
    finally { setBusy(false); }
  }

  async function move(at: string) {
    setBusy(true); setError(""); setAlternatives([]);
    try {
      const done = await moveVisit(code, phone, at);
      setVisit({ ...visit!, start: done.start.slice(0, 19), status: done.status === "pending" ? "pending" : "confirmed" });
      setView("moved");
    } catch (err) {
      if (err instanceof Taken) { setError("Този час току-що беше зает. Изберете друг:"); setAlternatives(err.alternatives); }
      else fail(err, "Часът вече не може да се премести.");
    } finally { setBusy(false); }
  }

  async function cancel() {
    setBusy(true); setError("");
    try { await cancelVisit(code, phone); dialog.current?.close(); setView("cancelled"); }
    catch (err) { dialog.current?.close(); fail(err, "Часът вече е отказан или е минал."); }
    finally { setBusy(false); }
  }

  const title = { find: "Моят час", show: "Вашият час", move: "Изберете нов час", moved: "Часът е преместен", cancelled: "Часът е отказан" }[view];
  const status = visit?.status === "pending" ? "Чака потвърждение" : "Потвърден";

  return (
    <div className="book">
      <Reveal className="shell visit">
        <aside className="side" aria-label="Клиника">
          <div className="brand"><img src="/mark.svg" alt="" width={26} height={35} /><p className="clinic">{visit?.clinic ?? "CallNine"}</p></div>
          <h1>Управление на час</h1>
          <p className="note">Нужни са само кодът от потвърждението и телефонът, с който сте записани. Без парола.</p>
        </aside>

        <main className="main">
          <p className="sr" aria-live="polite">{title}</p>
          {view === "move" && <button type="button" className="link back" onClick={() => { setView("show"); setTarget(null); setError(""); setAlternatives([]); }}>‹ Назад</button>}
          <div key={view} className="step fwd">
            <h2 ref={heading} tabIndex={-1}>{title}</h2>

            {view === "find" && (
              <form onSubmit={find} noValidate>
                <label>Код на часа
                  <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" autoComplete="off" placeholder="10 цифри" maxLength={10}
                    aria-invalid={touched && !codeOk} aria-describedby={touched && !codeOk ? "code-err" : undefined} />
                  {touched && !codeOk && <small id="code-err" className="field-error">Кодът е 10 цифри.</small>}
                </label>
                <label>Телефон
                  <input value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} type="tel" inputMode="tel" autoComplete="tel" placeholder="0888 123 456"
                    aria-invalid={touched && !phoneOk} aria-describedby={touched && !phoneOk ? "phone-err" : undefined} />
                  {touched && !phoneOk && <small id="phone-err" className="field-error">Въведете български номер, например 0888 123 456.</small>}
                </label>
                {error && <div className="msg error" role="alert">{error}</div>}
                <div className="bar"><button className="submit" disabled={busy}>{busy ? "Търсим…" : "Покажи часа"}</button></div>
              </form>
            )}

            {visit && (view === "show" || view === "moved") && (
              <div className="visit-card">
                {view === "moved" && <svg className="tick" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 14-16" /></svg>}
                <p className="when">{longDate(visit.start)}, {time(visit.start)} ч.</p>
                <dl className="facts">
                  <div><dt>Услуга</dt><dd>{visit.service} · {visit.minutes} мин</dd></div>
                  <div><dt>Лекар</dt><dd>{visit.doctor}</dd></div>
                  <div><dt>Клиника</dt><dd>{visit.clinic}</dd></div>
                  <div><dt>Статус</dt><dd><span className={`badge ${visit.status}`}>{status}</span></dd></div>
                  <div><dt>Код</dt><dd className="mono">{visit.reference}</dd></div>
                </dl>
                {error && <div className="msg error" role="alert">{error}</div>}
                {view === "show" && (
                  <div className="bar actions">
                    <button type="button" className="submit" onClick={() => { setError(""); setView("move"); }}>Премести</button>
                    <button type="button" className="ghost danger" onClick={() => { setError(""); dialog.current?.showModal(); }}>Откажи</button>
                  </div>
                )}
                {view === "moved" && <p className="hint">{visit.status === "pending" ? "Новият час чака потвърждение от клиниката." : "Новият час е потвърден."}</p>}
              </div>
            )}

            {view === "move" && visit && (
              <>
                {!target ? (
                  <SlotPicker key={visit.reference} service={visit.service_id} practitioner={visit.practitioner_id} day={day} skip={visit.start} onDay={setDay} onPick={(s) => { setTarget(s); setError(""); }} />
                ) : (
                  <div className="visit-card">
                    <p className="hint">От {longDate(visit.start)}, {time(visit.start)} ч.</p>
                    <p className="when">към {longDate(target)}, {time(target)} ч.</p>
                    {error && (
                      <div className="msg error" role="alert">{error}
                        {alternatives.length > 0 && <div className="time-list">{alternatives.map((a) => <button key={a} type="button" className="time wide" disabled={busy} onClick={() => { setTarget(a); move(a); }}>{longDate(a)}, {time(a)}</button>)}</div>}
                      </div>
                    )}
                    <div className="bar actions">
                      <button type="button" className="submit" disabled={busy} onClick={() => move(target)}>{busy ? "Местим…" : "Потвърди новия час"}</button>
                      <button type="button" className="ghost" onClick={() => { setTarget(null); setError(""); setAlternatives([]); }}>Друг час</button>
                    </div>
                  </div>
                )}
              </>
            )}

            {view === "cancelled" && (
              <div className="visit-card">
                <p className="what">Часът е отказан. Ще се радваме да ви видим отново.</p>
                <div className="bar actions"><a className="submit" href="/book">Запиши нов час</a></div>
              </div>
            )}
          </div>
        </main>
      </Reveal>

      <dialog ref={dialog} className="dialog" aria-labelledby="cancel-title">
        <h2 id="cancel-title">Да откажем ли часа?</h2>
        {visit && <p>{longDate(visit.start)}, {time(visit.start)} ч. · {visit.service}</p>}
        <div className="actions">
          <button type="button" className="ghost danger" disabled={busy} onClick={cancel}>{busy ? "Отказваме…" : "Да, откажи"}</button>
          <button type="button" className="ghost" onClick={() => dialog.current?.close()}>Запази часа</button>
        </div>
      </dialog>
    </div>
  );
}
