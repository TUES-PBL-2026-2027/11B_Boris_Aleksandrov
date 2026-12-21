"use client";
import { useEffect, useRef, useState } from "react";
import Booking from "./Booking";
import Onboarding from "./Onboarding";
import Settings from "./Settings";
import {
  Activity,
  api,
  ApiError,
  Catalog,
  Free,
  monday,
  Mutate,
  Receipt,
  shortDate,
  sofia,
  Visit,
} from "./data";
import Calendar, { Slot, View } from "./staff/Calendar";
import Inbox from "./staff/Lists";
import Palette, { Help } from "./staff/Palette";
import Patients, { PatientPanel } from "./staff/Patients";
import Today from "./staff/Today";
import { Icon, Kbd, Skeleton } from "./staff/ui";
import VisitPanel from "./staff/VisitPanel";

const tabs = [
  ["Днес", "today"],
  ["Календар", "calendar"],
  ["Пациенти", "users"],
  ["Обаждания", "phone"],
  ["Управление", "settings"],
] as const;
type Tab = (typeof tabs)[number][0];

export default function Page() {
  // null until the saved sign-in is read, so a refresh does not flash the login form.
  const [key, setKey] = useState<string | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  // The sign-in lives in this tab only: it survives a refresh and is gone when the tab closes.
  useEffect(() => setKey(sessionStorage.getItem("staff") ?? ""), []);
  const save = (token: string) => {
    if (token) sessionStorage.setItem("staff", token);
    else sessionStorage.removeItem("staff");
    setKey(token);
  };
  if (key === null) return null;
  if (key) return <Workspace token={key} logout={() => save("")} />;
  return (
    <main className="login">
      <div className="loginCard">
        <div className="brand">
          <img src="/mark.svg" alt="" width={28} height={38} />
          CallNine
        </div>
        <h1>Вход за персонала</h1>
        <p className="muted">Графикът, пациентите и обажданията на клиниката на едно място.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              const bytes = new TextEncoder().encode(f.get("user") + ":" + f.get("password"));
              const token = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
              await api(token, "catalog");
              save(token);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Имейл
            <input
              name="user"
              type="email"
              autoComplete="username"
              required
              defaultValue="staff@callnine.local"
            />
          </label>
          <label>
            Парола
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button disabled={busy}>{busy ? "Влизане…" : "Вход"}</button>
        </form>
      </div>
    </main>
  );
}

type Toast = { id: number; text: string; kind?: "error" | "live"; visit?: Visit };

function Workspace({ token, logout }: { token: string; logout: () => void }) {
  const [tab, setTab] = useState<Tab>("Днес"),
    [day, setDay] = useState(() => sofia().day),
    // Phones start on the day view: seven columns are too narrow there.
    [view, setView] = useState<View>(() => (innerWidth < 700 ? "day" : "week")),
    [filter, setFilter] = useState<number[]>([]),
    [query, setQuery] = useState(""),
    // The sidebar can fold to icons; the choice is remembered on this computer.
    [folded, setFolded] = useState(() => localStorage.getItem("staff-side") === "folded");
  const [catalog, setCatalog] = useState<Catalog>(),
    [activity, setActivity] = useState<Activity>(),
    [visits, setVisits] = useState<Visit[] | null>(null),
    [upcoming, setUpcoming] = useState<Visit[]>([]),
    [free, setFree] = useState<Free[] | null>(null);
  const [booking, setBooking] = useState<Slot | null>(null),
    [selected, setSelected] = useState<Visit | null>(null),
    [patient, setPatient] = useState<number | null>(null),
    [palette, setPalette] = useState(false),
    [help, setHelp] = useState(false),
    [version, refresh] = useState(0),
    [now, setNow] = useState(sofia),
    [toast, setToast] = useState<Toast | null>(null),
    [fresh, setFresh] = useState<Set<string>>(new Set()),
    [offline, setOffline] = useState(false);
  const writing = useRef(false),
    shown = useRef(""),
    // References already on screen; anything new after a refresh came from a call.
    known = useRef<Set<string> | null>(null);

  const say = (text: string, kind?: Toast["kind"], visit?: Visit) =>
    setToast({ id: Date.now(), text, kind, visit });
  function highlight(refs: string[]) {
    setFresh((old) => new Set([...old, ...refs]));
    setTimeout(
      () => setFresh((old) => new Set([...old].filter((r) => !refs.includes(r)))),
      12000,
    );
  }
  // The clock drives the now-line, the greeting and "next appointment".
  useEffect(() => {
    const timer = setInterval(() => setNow(sofia()), 30000);
    return () => clearInterval(timer);
  }, []);
  // Bookings from phone calls appear without a reload: re-read every 5 s while the tab is visible and idle.
  useEffect(() => {
    if (booking || selected) return;
    const timer = setInterval(() => {
      if (!document.hidden && !writing.current) refresh((v) => v + 1);
    }, 5000);
    return () => clearInterval(timer);
  }, [booking, selected]);
  useEffect(() => {
    let live = true;
    const range = view === "week" ? "day?days=7&day=" + monday(day) : "day?day=" + day;
    // Clear the grid only when another range is chosen, so the 5 s refresh does not flicker.
    if (shown.current !== range) setVisits(null);
    shown.current = range;
    const today = sofia().day;
    Promise.all([
      api<Catalog>(token, "catalog"),
      api<Activity>(token, "activity"),
      api<Visit[]>(token, range),
      api<Visit[]>(token, "day?days=31&day=" + today),
      api<Free[]>(token, "free?day=" + today),
    ])
      .then(([c, a, v, u, f]) => {
        if (!live) return;
        setCatalog(c);
        setActivity(a);
        setVisits(v);
        setUpcoming(u);
        setFree(f);
        setOffline(false);
        const seen = known.current;
        const added = u.filter((x) => seen && !seen.has(x.reference) && x.status !== "cancelled");
        known.current = new Set([...(seen ?? []), ...u.map((x) => x.reference)]);
        if (added.length) {
          highlight(added.map((x) => x.reference));
          const first = added[0]!;
          say(
            added.length > 1
              ? `${added.length} нови часа от обаждания`
              : `Нов час от обаждане: ${first.patient}, ${shortDate(first.date)} ${first.start}`,
            "live",
            first,
          );
        }
      })
      .catch((e: ApiError) => {
        if (!live) return;
        // A saved sign-in stops working after a password change: go back to the login form.
        if (e.status === 401) logout();
        else setOffline(true);
      });
    return () => {
      live = false;
    };
    // logout is a new function each render; the token already covers it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, day, view, version]);
  // Toasts leave on their own; errors stay until the next action.
  useEffect(() => {
    if (!toast || toast.kind === "error") return;
    const timer = setTimeout(() => setToast(null), toast.kind === "live" ? 10000 : 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // After any write: our own new bookings are not "from a call", then reload.
  const saved = (result: unknown, text: string) => {
    const ref = (result as Receipt | undefined)?.reference;
    if (ref) {
      known.current?.add(ref);
      highlight([ref]);
    }
    refresh((v) => v + 1);
    say(text);
  };
  const success: Record<string, string> = {
    confirm: "Часът е потвърден.",
    complete: "Часът е отбелязан като завършен.",
    done: "Задачата е отметната.",
    callback: "Задачата е добавена.",
  };
  const mutate: Mutate = async (path, data, method = "POST") => {
    if (writing.current) return false;
    writing.current = true;
    try {
      const result = await api(token, path, data, method);
      saved(result, success[path.split("/")[0]!] ?? "Промените са запазени.");
      return true;
    } catch (e) {
      if ((e as ApiError).status === 401) logout();
      say((e as Error).message, "error");
      return false;
    } finally {
      writing.current = false;
    }
  };
  // "Потвърди всички": one request per visit, one refresh and one message at the end.
  async function confirmMany(refs: string[]) {
    if (writing.current) return;
    writing.current = true;
    let ok = 0;
    for (const ref of refs) {
      try {
        await api(token, "confirm/" + ref, undefined, "POST");
        ok++;
      } catch (e) {
        if ((e as ApiError).status === 401) return logout();
      }
    }
    writing.current = false;
    refresh((v) => v + 1);
    if (ok === refs.length) say(`Потвърдени: ${ok}.`);
    else say(`Потвърдени: ${ok} от ${refs.length}. Останалите вече са променени.`, "error");
  }
  function go(next: string) {
    setTab(next as Tab);
    setToast((t) => (t?.kind === "error" ? null : t));
    // Each tab starts at the top, like a new page.
    scrollTo({ top: 0 });
  }
  function showDay(d: string) {
    setDay(d);
    go("Календар");
  }
  const setup = catalog?.clinic.onboarded === false;
  const ready = !!catalog && !!activity && !setup;
  const newVisit = () => setBooking({ day: tab === "Календар" ? day : now.day });
  function findPatient() {
    go("Пациенти");
    // The input exists after the next render.
    requestAnimationFrame(() => document.getElementById("patient-search")?.focus());
  }

  // Keyboard: Ctrl/⌘+K anywhere; single keys only when no field or dialog has focus.
  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) setPalette(true);
        return;
      }
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (el.closest("input, textarea, select, [contenteditable]")) return;
      const k = e.key.toLowerCase();
      if (k === "n" || k === "н") newVisit();
      else if (k === "t" || k === "т") go("Днес");
      else if (e.key === "/") findPatient();
      else if (e.key === "?") setHelp(true);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  // The panel shows the newest copy of the visit after each refresh.
  const current =
    selected &&
    ([...(visits ?? []), ...upcoming].find((v) => v.reference === selected.reference) ??
      selected);

  return (
    <div className={"shell" + (folded ? " folded" : "")}>
      <aside className="side">
        <div className="brand">
          <img src="/mark.svg" alt="" width={24} height={33} />
          <span className="label">CallNine</span>
        </div>
        <nav aria-label="Основна навигация">
          {tabs.map(([name, icon]) => (
            <button
              key={name}
              className="navItem"
              aria-current={tab === name && !setup ? "page" : undefined}
              disabled={setup}
              title={folded ? name : undefined}
              onClick={() => go(name)}
            >
              <Icon name={icon} />
              <span className="label">{name}</span>
            </button>
          ))}
        </nav>
        <div className="sideFoot">
          <p className={"liveBadge" + (offline ? " off" : "")} role="status">
            <span aria-hidden="true" />
            <span className="label">{offline ? "Няма връзка" : "На живо"}</span>
          </p>
          <button
            className="iconButton fold"
            aria-label={folded ? "Разгъни менюто" : "Свий менюто"}
            aria-pressed={folded}
            onClick={() => {
              localStorage.setItem("staff-side", folded ? "open" : "folded");
              setFolded(!folded);
            }}
          >
            <Icon name="sidebar" />
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="top">
          <div className="topClinic">
            <img className="topMark" src="/mark.svg" alt="" width={20} height={27} />
            <strong>{catalog?.clinic.name ?? " "}</strong>
            <span className={"liveDot" + (offline ? " off" : "")} aria-hidden="true" />
          </div>
          {ready && (
            <>
              <button className="searchTrigger" aria-label="Търсене (Ctrl+K)" onClick={() => setPalette(true)}>
                <Icon name="search" size={18} />
                <span className="wide">Търсене на пациент или команда</span>
                <span className="wide keysHint">
                  <Kbd>Ctrl</Kbd>
                  <Kbd>K</Kbd>
                </span>
              </button>
              <button className="iconButton helpButton" aria-label="Клавишни комбинации" title="Клавишни комбинации" onClick={() => setHelp(true)}>
                <Icon name="keyboard" />
              </button>
              <button className="primary" aria-label="Нов час" onClick={newVisit}>
                <Icon name="plus" />
                <span className="wide">Нов час</span>
              </button>
            </>
          )}
          <button className="iconButton" aria-label="Изход" title="Изход" onClick={logout}>
            <Icon name="out" />
          </button>
        </header>
        <main className="content">
          {offline && (
            <p className="banner" role="alert">
              Няма връзка със сървъра. Опитваме отново на всеки 5 секунди.
            </p>
          )}
          {!catalog || !activity ? (
            <div className="loading">
              <div className="kpis">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="kpi">
                    <Skeleton rows={2} />
                  </div>
                ))}
              </div>
              <div className="card">
                <Skeleton rows={6} />
              </div>
            </div>
          ) : setup ? (
            <Onboarding catalog={catalog} mutate={mutate} done={() => go("Днес")} />
          ) : (
            // A new key per tab replays the page entrance.
            <div key={tab} className="page">
              {tab === "Днес" && (
                <Today
                  catalog={catalog}
                  activity={activity}
                  upcoming={upcoming}
                  free={free}
                  now={now}
                  fresh={fresh}
                  mutate={mutate}
                  confirmMany={confirmMany}
                  open={setSelected}
                  openPatient={setPatient}
                  book={setBooking}
                  go={go}
                />
              )}
              {tab === "Календар" && (
                <>
                  <h1 className="sr">Календар</h1>
                  <Calendar
                    catalog={catalog}
                    visits={visits}
                    day={day}
                    view={view}
                    now={now}
                    fresh={fresh}
                    filter={filter}
                    setFilter={setFilter}
                    setDay={setDay}
                    setView={setView}
                    onSlot={setBooking}
                    onOpen={setSelected}
                  />
                </>
              )}
              {tab === "Пациенти" && (
                <Patients
                  patients={activity.patients}
                  upcoming={upcoming}
                  query={query}
                  setQuery={setQuery}
                  openPatient={setPatient}
                />
              )}
              {tab === "Обаждания" && (
                <Inbox activity={activity} now={now} mutate={mutate} openPatient={setPatient} />
              )}
              {tab === "Управление" && (
                <Settings catalog={catalog} activity={activity} mutate={mutate} />
              )}
            </div>
          )}
        </main>
      </div>
      {booking && catalog && activity && (
        <Booking
          token={token}
          catalog={catalog}
          patients={activity.patients}
          start={booking}
          close={() => setBooking(null)}
          booked={(receipt) => {
            setBooking(null);
            setPatient(null);
            saved(receipt, "Часът е записан.");
            showDay(String(receipt.start).slice(0, 10));
          }}
        />
      )}
      {patient !== null && !booking && (
        <PatientPanel
          key={patient}
          id={patient}
          token={token}
          now={now}
          version={version}
          close={() => setPatient(null)}
          book={setBooking}
          open={(v) => {
            setPatient(null);
            setSelected(v);
          }}
          unauthorized={logout}
        />
      )}
      {current && catalog && (
        <VisitPanel
          key={current.reference}
          visit={current}
          catalog={catalog}
          token={token}
          saved={saved}
          close={() => setSelected(null)}
          moved={(d) => {
            setSelected(null);
            showDay(d);
          }}
          openPatient={(id) => {
            setSelected(null);
            setPatient(id);
          }}
        />
      )}
      {palette && activity && (
        <Palette
          patients={activity.patients}
          tabs={tabs}
          go={go}
          openPatient={setPatient}
          newVisit={newVisit}
          help={() => setHelp(true)}
          close={() => setPalette(false)}
        />
      )}
      {help && <Help close={() => setHelp(false)} />}
      <div className="toasts" aria-live="polite">
        {toast && (
          <div
            key={toast.id}
            className={"toast " + (toast.kind ?? "")}
            role={toast.kind === "error" ? "alert" : "status"}
          >
            {toast.kind === "live" ? <Icon name="phone" /> : toast.kind !== "error" && <Icon name="check" size={18} />}
            <span>{toast.text}</span>
            {toast.visit && (
              <button
                className="link"
                onClick={() => {
                  showDay(toast.visit!.date);
                  setSelected(toast.visit!);
                  setToast(null);
                }}
              >
                Покажи
              </button>
            )}
            <button className="iconButton" aria-label="Затвори известието" onClick={() => setToast(null)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
