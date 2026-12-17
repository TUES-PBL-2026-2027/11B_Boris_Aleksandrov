"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import CalendarView from "../demo/Calendar";
import { CalendarIcon, ClockIcon, GearIcon, LogoutIcon, MarkCurrent, PeopleIcon, PhoneIn } from "../demo/icons";
import "./staff.css";

type Doctor = { practitioner_id: number; full_name: string };
type Service = { service_id: number; name: string; duration_minutes: number };
type Visit = { appointment_id: number; full_name: string; name: string; starts_at: string; status: string; practitioner_id: number; service_id: number };
type Clinic = {
  admin: boolean;
  name: string;
  requires_confirmation: boolean;
  stats: { calls: number; confirmed: number; pending: number };
  visits: Visit[];
  doctors: Doctor[];
  patients: { patient_id: number; full_name: string; phone: string }[];
  services: Service[];
  assignments: { practitioner_id: number; service_id: number }[];
  hours: { practitioner_id: number; day_of_week: number; start_time: string; end_time: string; pause: string | null; resume: string | null }[];
  calls: { started_at: string; caller_phone: string; summary: string }[];
  tasks: { task_id: number; callback_phone: string | null; description: string }[];
};
type Slot = { practitioner_id: number; practitioner_name: string; start: string };
type Tab = "calendar" | "visits" | "calls" | "patients" | "settings";

const when = (value: string) => new Date(value).toLocaleString("bg-BG", {
  timeZone: "Europe/Sofia", dateStyle: "medium", timeStyle: "short",
});
const days = ["Пн","Вт","Ср","Чт","Пт","Сб","Нд"];
const short = (time: string | null) => time?.slice(0, 5) ?? "";

// The browser keeps the login only for this tab, so a refresh does not sign
// the user out, and closing the tab does.
const savedLogin = "callnine-staff";
const savedEmail = "callnine-staff-email";

const pages: { id: Tab; label: string; icon: ReactNode; admin?: boolean }[] = [
  { id: "calendar", label: "Календар", icon: <CalendarIcon className="icon" /> },
  { id: "visits", label: "Часове", icon: <ClockIcon className="icon" /> },
  { id: "calls", label: "Обаждания", icon: <PhoneIn className="icon" /> },
  { id: "patients", label: "Пациенти", icon: <PeopleIcon className="icon" /> },
  { id: "settings", label: "Настройки", icon: <GearIcon className="icon" />, admin: true },
];

function fields(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget));
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export default function StaffPage() {
  const [auth, setAuth] = useState("");
  const [email, setEmail] = useState(() => typeof window === "undefined" ? "" : sessionStorage.getItem(savedEmail) ?? "");
  const [restoring, setRestoring] = useState(true);
  const [data, setData] = useState<Clinic>();
  const [tab, setTab] = useState<Tab>(() => {
    const page = typeof window === "undefined" ? "" : location.hash.slice(1);
    return pages.find(p => p.id === page)?.id ?? "calendar";
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState<Visit>();
  const [offer, setOffer] = useState<{slots: Slot[]; request: object}>();

  async function request(path: string, body?: object, credentials = auth) {
    const response = await fetch("/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: credentials, "Content-Type": "application/json" },
      body: JSON.stringify(body), cache: "no-store",
    });
    if (response.status === 401) {
      sessionStorage.removeItem(savedLogin);
      setAuth(""); setData(undefined); setOffer(undefined); setMoving(undefined);
      throw new Error("Проверете имейла и паролата.");
    }
    if (!response.ok) throw new Error(response.status === 409
      ? "Конфликт в графика или данните. Проверете избора си и опитайте отново."
      : "Заявката е отказана. Проверете въведените данни.");
    return response;
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setMessage("");
    try { await action(); }
    catch (error) { setMessage(error instanceof TypeError ? "Няма връзка със сървъра." : (error as Error).message); }
    finally { setBusy(false); }
  }

  async function refresh(credentials = auth) {
    setData(await (await request("clinic", undefined, credentials)).json());
  }

  function save(path: string, body: object, done = "Промяната е запазена.") {
    void run(async () => {
      await request(path, body);
      setOffer(undefined); setMoving(undefined);
      setMessage(done);
      await refresh();
    });
  }

  function open(next: Tab) {
    setTab(next); setOffer(undefined); setMoving(undefined);
    history.replaceState(null, "", "#" + next);
    if (next !== "calendar") void run(() => refresh());
  }

  // Restore the login and the open page after a refresh.
  useEffect(() => {
    const credentials = sessionStorage.getItem(savedLogin);
    const check = !credentials ? Promise.resolve() :
      fetch("/api/clinic", { headers: { Authorization: credentials }, cache: "no-store" })
        .then(async response => {
          if (!response.ok) throw new Error();
          setData(await response.json());
          setAuth(credentials);
        });
    check.catch(() => sessionStorage.removeItem(savedLogin)).finally(() => setRestoring(false));
  }, []);

  // A status message disappears after a few seconds.
  useEffect(() => {
    if (!message || !data) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message, data]);

  function signOut() {
    sessionStorage.removeItem(savedLogin);
    location.replace("/staff");
  }

  if (restoring) return <main className="staff-login" aria-busy="true" />;

  if (!data) return <main className="staff-login">
    <form onSubmit={event => {
      const f = fields(event);
      const bytes = new TextEncoder().encode(f.email + ":" + f.password);
      const credentials = "Basic " + btoa(String.fromCharCode(...bytes));
      void run(async () => {
        await refresh(credentials);
        sessionStorage.setItem(savedLogin, credentials);
        sessionStorage.setItem(savedEmail, String(f.email));
        setEmail(String(f.email));
        setAuth(credentials);
      });
    }}>
      <Link href="/" className="brand"><MarkCurrent className="mark" />CallNine</Link>
      <h1>Вход за служители</h1>
      <label>Имейл<input name="email" type="email" autoComplete="username" required /></label>
      <label>Парола<input name="password" type="password" maxLength={72} autoComplete="current-password" required /></label>
      <button className="primary" disabled={busy}>{busy ? "Проверка…" : "Вход"}</button>
      <p role="alert">{message}</p>
    </form>
  </main>;

  const doctor = (id: number) => data.doctors.find(d => d.practitioner_id === id)?.full_name;
  const service = (id: number) => data.services.find(s => s.service_id === id)?.name;
  const doctors = data.doctors.map(d => <option key={d.practitioner_id} value={d.practitioner_id}>{d.full_name}</option>);
  const services = data.services.map(s => <option key={s.service_id} value={s.service_id}>{s.name} · {s.duration_minutes} мин</option>);
  const phone = <label>Телефон<input type="tel" name="phone" required pattern="[+]?[0-9]{7,15}" placeholder="0888123456" /></label>;
  const name = <label>Име<input name="name" required maxLength={120} /></label>;
  const visible = pages.filter(p => !p.admin || data.admin);
  const current = visible.find(p => p.id === tab) ?? visible[0]!;

  const subtitle = {
    calendar: "",
    visits: `${data.stats.confirmed} потвърдени · ${data.stats.pending} чакат потвърждение`,
    calls: `${data.tasks.length} отворени задачи · ${data.stats.calls} обаждания`,
    patients: `${data.patients.length} пациенти`,
    settings: data.requires_confirmation ? "Новите часове чакат потвърждение от служител" : "Новите часове се записват директно",
  }[current.id];

  function manageForm(kind: "patient" | "doctor" | "service", title: string) {
    const items = kind === "patient" ? data!.patients.map(p => [p.patient_id, p.full_name, p.phone])
      : kind === "doctor" ? data!.doctors.map(d => [d.practitioner_id, d.full_name])
      : data!.services.map(s => [s.service_id, s.name, s.duration_minutes + " мин"]);
    return <form className="panel row" onSubmit={e => {
      const f = fields(e);
      save("manage/" + kind, {...f, id: Number(f.id) || null});
      e.currentTarget.reset();
    }}>
      <label>{title}
        <select name="id"><option value="">Нов запис</option>{items.map(row => <option key={row[0]} value={row[0]}>{row.slice(1).join(" · ")}</option>)}</select>
      </label>
      {name}{kind === "patient" && phone}
      {kind === "service" && <label>Минути<input name="duration" type="number" min="1" max="1440" required /></label>}
      <button className="primary">Запази</button>
    </form>;
  }

  return <div className="staff-app">
    <aside className="sidebar">
      <div className="workspace-name">
        <MarkCurrent className="mark" />
        <span><b>{data.name}</b><small>CallNine</small></span>
      </div>
      <nav aria-label="Основно меню">
        {visible.map(p => <button key={p.id} aria-current={current.id === p.id ? "page" : undefined}
          disabled={busy} onClick={() => open(p.id)}>
          {p.icon}<span>{p.label}</span>
          {p.id === "calls" && data.tasks.length > 0 && <em aria-label={data.tasks.length + " отворени"}>{data.tasks.length}</em>}
          {p.id === "visits" && data.stats.pending > 0 && <em aria-label={data.stats.pending + " чакат"}>{data.stats.pending}</em>}
        </button>)}
      </nav>
      <div className="account">
        <span className="avatar" aria-hidden="true">{(email || "?")[0]!.toUpperCase()}</span>
        <span className="who"><b>{email || "Служител"}</b><small>{data.admin ? "Администратор" : "Служител"}</small></span>
        <button className="icon-button" onClick={signOut} aria-label="Изход" title="Изход"><LogoutIcon className="icon" /></button>
      </div>
    </aside>

    <div className="workspace">
      {current.id === "calendar" ? <CalendarView token={auth} /> :
      <main key={current.id} className="page">
        <header className="page-head">
          <h1>{current.label}</h1>
          {subtitle && <p>{subtitle}</p>}
        </header>
        <fieldset disabled={busy}>

        {current.id === "visits" && <>
          <section>
            <h2>{moving ? "Преместване на час" : "Нов час"}</h2>
            <form className="panel row" key={moving?.appointment_id ?? "new"} onChange={() => setOffer(undefined)} onSubmit={e => {
              const f = fields(e);
              const query = { service_id: Number(f.service), practitioner_id: Number(f.doctor) || null, date_from: f.date, date_to: f.date };
              void run(async () => {
                const {slots} = await (await request("find_slots", query)).json();
                setOffer({slots, request: {service_id: query.service_id, ...(moving ? {booking_id: moving.appointment_id} : {name: f.name, phone: f.phone})}});
                if (!slots.length) setMessage("Няма свободни часове за този ден.");
              });
            }}>
              {moving ? <p className="moving"><b>{moving.full_name}</b> · {when(moving.starts_at)}</p> : <>{name}{phone}</>}
              <label>Лекар<select name="doctor" defaultValue={moving?.practitioner_id}><option value="">Всички</option>{doctors}</select></label>
              <label>Услуга<select name="service" required defaultValue={moving?.service_id}>{services}</select></label>
              <label>Дата<input name="date" type="date" required /></label>
              <button className="primary">Свободни часове</button>
              {moving && <button type="button" className="secondary" onClick={() => { setMoving(undefined); setOffer(undefined); }}>Отказ</button>}
            </form>
            {offer && offer.slots.length > 0 && <div className="slots" aria-label="Свободни часове">
              {offer.slots.map(slot => <button key={slot.start + slot.practitioner_id} className="slot" onClick={() =>
                save(moving ? "reschedule" : "book", {...offer.request, practitioner_id: slot.practitioner_id, start: slot.start}, moving ? "Часът е преместен." : "Часът е записан.")}>
                <b>{when(slot.start)}</b><span>{slot.practitioner_name}</span>
              </button>)}
            </div>}
          </section>

          <section>
            <h2>Предстоящи часове</h2>
            {data.visits.length === 0 ? <Empty>Няма предстоящи часове. Запишете час по-горе или се обадете на клиниката.</Empty> :
            <div className="table-wrap"><table>
              <thead><tr><th>Час</th><th>Пациент</th><th>Услуга</th><th>Лекар</th><th>Статус</th><th><span className="sr-only">Действия</span></th></tr></thead>
              <tbody>{data.visits.map(v => <tr key={v.appointment_id}>
                <td className="num">{when(v.starts_at)}</td>
                <td><b>{v.full_name}</b></td>
                <td>{v.name}</td>
                <td>{doctor(v.practitioner_id)}</td>
                <td><span className={"status " + v.status}>{v.status === "pending" ? "Чака" : "Потвърден"}</span></td>
                <td className="actions">
                  {v.status === "pending" && <button className="primary small" onClick={() => save("confirm/" + v.appointment_id, {}, "Часът е потвърден.")}>Потвърди</button>}
                  <button className="secondary small" onClick={() => { setMoving(v); setOffer(undefined); document.querySelector(".workspace")?.scrollTo(0, 0); }}>Премести</button>
                  <button className="danger small" onClick={() => { if (confirm("Да отменя ли часа на " + v.full_name + "?")) save("cancel", {booking_id: v.appointment_id}, "Часът е отменен."); }}>Отмени</button>
                </td>
              </tr>)}</tbody>
            </table></div>}
          </section>
        </>}

        {current.id === "calls" && <>
          <section>
            <h2>Задачи за обратно обаждане</h2>
            {data.tasks.length === 0 ? <Empty>Няма отворени задачи. Заявките за демо и обратно обаждане ще се появят тук.</Empty> :
            <div className="table-wrap"><table>
              <thead><tr><th>Телефон</th><th>Описание</th><th><span className="sr-only">Действия</span></th></tr></thead>
              <tbody>{data.tasks.map(t => <tr key={t.task_id}>
                <td className="num">{t.callback_phone ? <a href={"tel:" + t.callback_phone}>{t.callback_phone}</a> : "—"}</td>
                <td>{t.description}</td>
                <td className="actions"><button className="secondary small" onClick={() => save("manage/done", {id: t.task_id}, "Задачата е приключена.")}>Приключи</button></td>
              </tr>)}</tbody>
            </table></div>}
          </section>
          <section>
            <h2>Последни обаждания</h2>
            {data.calls.length === 0 ? <Empty>Все още няма обаждания към асистента.</Empty> :
            <div className="table-wrap"><table>
              <thead><tr><th>Време</th><th>Телефон</th><th>Резюме</th></tr></thead>
              <tbody>{data.calls.map((c, i) => <tr key={i}>
                <td className="num">{when(c.started_at)}</td><td className="num">{c.caller_phone}</td><td>{c.summary}</td>
              </tr>)}</tbody>
            </table></div>}
          </section>
        </>}

        {current.id === "patients" && <>
          <section>
            <h2>Добавяне или редакция</h2>
            {manageForm("patient", "Пациент")}
          </section>
          <section>
            <h2>Всички пациенти</h2>
            {data.patients.length === 0 ? <Empty>Няма пациенти.</Empty> :
            <div className="table-wrap"><table>
              <thead><tr><th>Име</th><th>Телефон</th></tr></thead>
              <tbody>{data.patients.map(p => <tr key={p.patient_id}><td><b>{p.full_name}</b></td><td className="num"><a href={"tel:" + p.phone}>{p.phone}</a></td></tr>)}</tbody>
            </table></div>}
          </section>
        </>}

        {current.id === "settings" && <>
          <section>
            <h2>Потвърждение на часове</h2>
            <div className="panel setting">
              <div>
                <b>Потвърждение от служител</b>
                <p>Когато е включено, часовете от асистента остават „Чака“, докато някой от екипа ги потвърди.</p>
              </div>
              <button role="switch" aria-checked={data.requires_confirmation} aria-label="Потвърждение от служител" className="switch"
                onClick={() => save("manage/mode", {confirmation: !data.requires_confirmation})} />
            </div>
          </section>
          <section>
            <h2>Лекари</h2>
            {manageForm("doctor", "Лекар")}
          </section>
          <section>
            <h2>Услуги</h2>
            {manageForm("service", "Услуга")}
          </section>
          <section>
            <h2>Кой лекар коя услуга извършва</h2>
            <form className="panel row" onSubmit={e => save("manage/assign", fields(e))}>
              <label>Лекар<select name="doctor" required>{doctors}</select></label>
              <label>Услуга<select name="service" required>{services}</select></label>
              <button className="primary">Свържи</button>
            </form>
            {data.assignments.length > 0 && <div className="table-wrap"><table>
              <thead><tr><th>Лекар</th><th>Услуга</th></tr></thead>
              <tbody>{data.assignments.map(a => <tr key={a.practitioner_id + "-" + a.service_id}><td>{doctor(a.practitioner_id)}</td><td>{service(a.service_id)}</td></tr>)}</tbody>
            </table></div>}
          </section>
          <section>
            <h2>Работно време и почивки</h2>
            <form className="panel row" onSubmit={e => {
              const {action, ...values} = fields(e);
              save("manage/" + action, {...values, start: values.start || null, end: values.end || null});
            }}>
              <label>Лекар<select name="doctor" required>{doctors}</select></label>
              <label>Ден<select name="day">{days.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label>
              <label>От<input type="time" name="start" /></label>
              <label>До<input type="time" name="end" /></label>
              <label>Действие<select name="action"><option value="hours">Работно време</option><option value="break">Добави почивка</option>
                <option value="clear">Изчисти почивките</option><option value="closed">Неработен ден</option></select></label>
              <button className="primary">Запази</button>
            </form>
            {data.hours.length > 0 && <div className="table-wrap"><table>
              <thead><tr><th>Лекар</th><th>Ден</th><th>Работно време</th><th>Почивка</th></tr></thead>
              <tbody>{data.hours.map((h, i) => <tr key={i}>
                <td>{doctor(h.practitioner_id)}</td><td>{days[h.day_of_week - 1]}</td>
                <td className="num">{short(h.start_time)} – {short(h.end_time)}</td>
                <td className="num">{h.pause ? short(h.pause) + " – " + short(h.resume) : "—"}</td>
              </tr>)}</tbody>
            </table></div>}
          </section>
        </>}
        </fieldset>
      </main>}
    </div>
    <p className="toast" role="status">{message}</p>
  </div>;
}
