"use client";
import { useEffect, useRef, useState } from "react";
import Booking from "./Booking";
import Onboarding from "./Onboarding";
import Settings from "./Settings";
import {
  Activity,
  addDays,
  api,
  Catalog,
  labels,
  longDate,
  monday,
  Mutate,
  sofiaDate,
  Visit,
} from "./data";

const tabs = ["Dashboard", "Calendar", "Calls", "Tasks", "Settings"];
function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" alt="" width={30} height={41} />
      CallNine
    </div>
  );
}

export default function Page() {
  const [key, setKey] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (key) return <Dashboard token={key} logout={() => setKey("")} />;
  return (
    <main className="login">
      <section className="hero">
        <div className="heroMark" aria-hidden="true">
          <img src="/mark.svg" alt="" />
        </div>
        <div>
          <p className="brand">CallNine</p>
          <h2>Every call to your clinic gets answered.</h2>
          <p>
            The voice assistant books appointments day and night. You see the
            schedule, the calls and the tasks in one place.
          </p>
        </div>
      </section>
      <div className="loginBox">
        <h1>Staff sign-in</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              const bytes = new TextEncoder().encode(
                f.get("user") + ":" + f.get("password"),
              );
              const token = btoa(
                Array.from(bytes, (b) => String.fromCharCode(b)).join(""),
              );
              await api(token, "catalog");
              setKey(token);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Email
            <input
              name="user"
              type="email"
              autoComplete="username"
              required
              defaultValue="staff@callnine.local"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>Sign in</button>
        </form>
      </div>
    </main>
  );
}
function Dashboard({ token, logout }: { token: string; logout: () => void }) {
  const [day, setDay] = useState(sofiaDate),
    [tab, setTab] = useState(tabs[0]);
  const [catalog, setCatalog] = useState<Catalog>(),
    [activity, setActivity] = useState<Activity>(),
    [visits, setVisits] = useState<Visit[]>([]),
    [todays, setTodays] = useState<Visit[]>([]),
    [week, setWeek] = useState(false);
  const [booking, setBooking] = useState(false),
    [moving, setMoving] = useState(""),
    [version, refresh] = useState(0);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const writing = useRef(false);
  useEffect(() => {
    let live = true;
    setVisits([]);
    Promise.all([
      api<Catalog>(token, "catalog"),
      api<Activity>(token, "activity"),
      api<Visit[]>(
        token,
        week ? "day?days=7&day=" + monday(day) : "day?day=" + day,
      ),
      api<Visit[]>(token, "day?day=" + sofiaDate()),
    ])
      .then(([c, a, v, t]) => {
        if (live) {
          setCatalog(c);
          setActivity(a);
          setVisits(v);
          setTodays(t);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [token, day, week, version]);
  const mutate: Mutate = async (path, data, method = "POST") => {
    if (writing.current) return false;
    writing.current = true;
    setNotice("");
    setError("");
    try {
      await api(token, path, data, method);
      refresh((v) => v + 1);
      setNotice("Change saved.");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      writing.current = false;
    }
  };
  function changeDay(value: string) {
    if (value) {
      setDay(value);
      setMoving("");
      setError("");
      setNotice("");
    }
  }
  function step(n: number) {
    changeDay(addDays(day, week ? n * 7 : n));
  }
  function openDay(value: string) {
    setWeek(false);
    setTab("Calendar");
    changeDay(value);
  }
  const active = todays.filter((v) => v.status !== "cancelled");
  const open = activity?.tasks.filter((t) => !t.done) ?? [];
  return (
    <div className="shell">
      <aside>
        <Brand />
        <nav aria-label="Main navigation">
          {tabs.map((t) => (
            <button
              key={t}
              aria-current={tab === t ? "page" : undefined}
              onClick={() => {
                setTab(t);
                setError("");
                setNotice("");
              }}
            >
              {t}
            </button>
          ))}
        </nav>
        <button className="exit" onClick={logout}>
          Sign out
        </button>
      </aside>
      <main className="workspace">
        <header>
          <div>
            <p>{catalog?.clinic.name}</p>
            <h1>
              {catalog?.clinic.onboarded === false ? "Clinic setup" : tab}
            </h1>
          </div>
          <button className="plain" onClick={() => refresh((v) => v + 1)}>
            Refresh
          </button>
        </header>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div aria-live="polite">{notice}</div>
        {catalog && !catalog.clinic.onboarded && (
          <Onboarding
            catalog={catalog}
            mutate={mutate}
            done={() => setTab(tabs[0])}
          />
        )}
        {catalog?.clinic.onboarded && activity && (
          <>
            {tab === "Dashboard" && (
              <>
                <div className="metrics">
                  {[
                    [active.length, "Appointments today"],
                    [activity.pending, "Awaiting approval"],
                    [activity.callCount, "Calls"],
                    [open.length, "Open tasks"],
                  ].map(([n, l]) => (
                    <div key={l}>
                      <strong>{n}</strong>
                      {l}
                    </div>
                  ))}
                </div>
                <section className="panel">
                  <div className="toolbar">
                    <h2>Today · {longDate(sofiaDate())}</h2>
                    <button
                      onClick={() => {
                        openDay(sofiaDate());
                        setBooking(true);
                      }}
                    >
                      + New appointment
                    </button>
                  </div>
                  {!active.length && <p>No appointments today.</p>}
                  <ul>
                    {active.map((v) => (
                      <li key={v.reference}>
                        <span>
                          <strong>
                            {v.start}–{v.finish} · {v.patient}
                          </strong>
                          <small>
                            {v.service} · {v.doctor}
                          </small>
                        </span>
                        <span className={"status " + v.status}>
                          {labels[v.status]}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="panel">
                  <h2>Tasks to do</h2>
                  {!open.length && <p>No open tasks.</p>}
                  <ul>
                    {open.slice(0, 5).map((t) => (
                      <li key={t.id}>
                        <span>
                          <strong>{t.phone}</strong>
                          <small>{t.note}</small>
                        </span>
                        <button
                          className="plain"
                          onClick={() => mutate("done/" + t.id)}
                        >
                          Mark done
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}
            {tab === "Calendar" && (
              <>
                <div className="toolbar">
                  <div className="dates">
                    <button aria-pressed={!week} onClick={() => setWeek(false)}>
                      Day
                    </button>
                    <button aria-pressed={week} onClick={() => setWeek(true)}>
                      Week
                    </button>
                  </div>
                  <div className="dates">
                    <button aria-label="Previous" onClick={() => step(-1)}>
                      ‹
                    </button>
                    <input
                      aria-label="Schedule date"
                      type="date"
                      value={day}
                      onChange={(e) => changeDay(e.target.value)}
                    />
                    <button aria-label="Next" onClick={() => step(1)}>
                      ›
                    </button>
                  </div>
                  <button onClick={() => setBooking(true)}>
                    + New appointment
                  </button>
                </div>
                {booking && (
                  <Booking
                    token={token}
                    day={day}
                    catalog={catalog}
                    mutate={mutate}
                    close={() => setBooking(false)}
                  />
                )}
                {week ? (
                  <div className="week">
                    {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                      const d = addDays(monday(day), i);
                      return (
                        <section key={d} className="panel">
                          <button
                            className="plain"
                            aria-current={
                              d === sofiaDate() ? "date" : undefined
                            }
                            onClick={() => openDay(d)}
                          >
                            {longDate(d)}
                          </button>
                          {visits
                            .filter((v) => v.date === d)
                            .map((v) => (
                              <div
                                key={v.reference}
                                className={"slot " + v.status}
                              >
                                <strong>
                                  {v.start}–{v.finish}
                                </strong>
                                {v.patient}
                                <small>
                                  {v.doctor} · {labels[v.status]}
                                </small>
                              </div>
                            ))}
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  <section className="panel">
                    <h2>{longDate(day)}</h2>
                    {visits.length === 0 ? (
                      <p>No appointments booked for this day.</p>
                    ) : (
                      <ul>
                        {visits.map((v) => (
                          <li className="visit" key={v.reference}>
                            <strong>
                              {v.start}–{v.finish}
                            </strong>
                            <div>
                              <strong>{v.patient}</strong>
                              <small>
                                {v.service} · {v.doctor}
                              </small>
                              <small>{v.phone}</small>
                            </div>
                            <div className="actions">
                              <span className={"status " + v.status}>
                                {labels[v.status]}
                              </span>
                              {v.status === "confirmed" && (
                                <button
                                  className="plain"
                                  onClick={() =>
                                    mutate("complete/" + v.reference)
                                  }
                                >
                                  Completed
                                </button>
                              )}
                              {["pending", "confirmed"].includes(v.status) && (
                                <>
                                  <button
                                    className="plain"
                                    onClick={() => setMoving(v.reference)}
                                  >
                                    Move
                                  </button>
                                  {v.status === "pending" && (
                                    <button
                                      className="plain tinted"
                                      onClick={() =>
                                        mutate("confirm/" + v.reference)
                                      }
                                    >
                                      Confirm
                                    </button>
                                  )}
                                  <button
                                    className="plain quiet"
                                    aria-label={
                                      "Cancel appointment for " + v.patient
                                    }
                                    onClick={() => {
                                      if (confirm("Cancel this appointment?"))
                                        mutate("cancel", {
                                          reference: v.reference,
                                        });
                                    }}
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                            </div>
                            {moving === v.reference && (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  const start = String(
                                    new FormData(e.currentTarget).get("start"),
                                  );
                                  if (
                                    await mutate("move", {
                                      reference: v.reference,
                                      start,
                                    })
                                  ) {
                                    changeDay(start.slice(0, 10));
                                    setMoving("");
                                  }
                                }}
                              >
                                <label>
                                  New time (Sofia)
                                  <input
                                    required
                                    type="datetime-local"
                                    name="start"
                                    defaultValue={day + "T" + v.start}
                                  />
                                </label>
                                <button>Save time</button>{" "}
                                <button
                                  type="button"
                                  className="plain"
                                  onClick={() => setMoving("")}
                                >
                                  Cancel
                                </button>
                              </form>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
              </>
            )}
            {tab === "Calls" && (
              <>
                <div className="metrics">
                  {[
                    [activity.callCount, "Calls received"],
                    [activity.appointments, "Active bookings"],
                    [activity.pending, "Awaiting approval"],
                  ].map(([n, l]) => (
                    <div key={l}>
                      <strong>{n}</strong>
                      {l}
                    </div>
                  ))}
                </div>
                <section className="panel">
                  <h2>Recent calls</h2>
                  {!activity.calls.length && <p>No calls received yet.</p>}
                  <ul>
                    {activity.calls.map((c) => (
                      <li key={c.id}>
                        {new Date(c.received_at).toLocaleString("en-GB", {
                          timeZone: "Europe/Sofia",
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        <strong>
                          {Math.floor(c.seconds / 60)}:
                          {String(c.seconds % 60).padStart(2, "0")}
                        </strong>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}
            {tab === "Tasks" && (
              <section className="panel">
                <h2>Callback request</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    if (
                      await mutate(
                        "callback",
                        Object.fromEntries(new FormData(form)),
                      )
                    )
                      form.reset();
                  }}
                >
                  <div className="fields">
                    <label>
                      Phone
                      <input type="tel" required name="phone" />
                    </label>
                    <label>
                      Reason
                      <input required maxLength={300} name="note" />
                    </label>
                  </div>
                  <button>Add request</button>
                </form>
                <ul>
                  {activity.tasks.map((t) => (
                    <li key={t.id}>
                      <div>
                        <strong>{t.phone}</strong>
                        <small>{t.note}</small>
                      </div>
                      {t.done ? (
                        "Done"
                      ) : (
                        <button
                          className="plain"
                          onClick={() => mutate("done/" + t.id)}
                        >
                          Mark done
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {tab === "Settings" && (
              <Settings catalog={catalog} activity={activity} mutate={mutate} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
