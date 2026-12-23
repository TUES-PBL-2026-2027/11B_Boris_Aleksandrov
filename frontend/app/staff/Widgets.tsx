import { CSSProperties, useState } from "react";
import {
  Call,
  Catalog,
  colorOf,
  duration,
  minutes,
  Mutate,
  shortDate,
  sofia,
  Task,
  until,
  Visit,
} from "../data";
import type { Slot } from "./Calendar";
import type { Gap } from "./Today";
import { Avatar, Icon } from "./ui";

type Now = { day: string; time: string };

// Visits waiting for a person to confirm them: one click each, or all at once.
export function Unconfirmed({
  visits,
  now,
  fresh,
  mutate,
  confirmMany,
  open,
}: {
  visits: Visit[];
  now: Now;
  fresh: Set<string>;
  mutate: Mutate;
  confirmMany: (refs: string[]) => Promise<void>;
  open: (v: Visit) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <section className="card widget" aria-labelledby="w-pending">
      <div className="cardHead">
        <h2 id="w-pending">Непотвърдени</h2>
        <span className={"count" + (visits.length ? " warn" : "")}>{visits.length}</span>
        {visits.length > 1 && (
          <button
            className="ghost small push"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await confirmMany(visits.map((v) => v.reference));
              setBusy(false);
            }}
          >
            <Icon name="check" size={16} /> Потвърди всички
          </button>
        )}
      </div>
      {!visits.length ? (
        <p className="allGood">
          <Icon name="check" size={18} /> Всичко е потвърдено.
        </p>
      ) : (
        <ul className="rows">
          {visits.slice(0, 6).map((v) => (
            <li key={v.reference} className={"enter" + (fresh.has(v.reference) ? " fresh" : "")}>
              <button className="rowMain" onClick={() => open(v)}>
                <strong>{v.patient}</strong>
                <small>
                  {v.date === now.day ? "Днес" : shortDate(v.date)}, {v.start} · {v.service}
                  {v.by_phone && " · по телефона"}
                </small>
              </button>
              <a
                className="iconButton"
                href={"tel:" + v.phone}
                aria-label={"Обади се на " + v.patient}
                title={v.phone}
              >
                <Icon name="phone" size={18} />
              </a>
              <button
                className="secondary small"
                aria-label={"Потвърди часа на " + v.patient}
                onClick={() => mutate("confirm/" + v.reference)}
              >
                Потвърди
              </button>
            </li>
          ))}
        </ul>
      )}
      {visits.length > 6 && <p className="more muted">и още {visits.length - 6}</p>}
    </section>
  );
}

// Today's to-do list: callbacks the assistant promised and requests from the website.
export function TaskList({
  tasks,
  mutate,
  go,
  limit = 5,
}: {
  tasks: Task[];
  mutate: Mutate;
  go?: (tab: string) => void;
  limit?: number;
}) {
  // Ticked rows stay a moment, struck through, so the check-off is visible before they leave.
  const [ticking, setTicking] = useState<number[]>([]);
  const open = tasks.filter((t) => !t.done);
  async function tick(t: Task) {
    setTicking((old) => [...old, t.id]);
    const ok = await mutate("done/" + t.id);
    if (!ok) setTicking((old) => old.filter((id) => id !== t.id));
  }
  return (
    <section className="card widget" aria-labelledby="w-tasks">
      <div className="cardHead">
        <h2 id="w-tasks">Задачи за деня</h2>
        <span className="count">{open.length}</span>
        {go && (
          <button className="link push" onClick={() => go("Обаждания")}>
            Всички
          </button>
        )}
      </div>
      {!open.length ? (
        <p className="allGood">
          <Icon name="check" size={18} /> Няма чакащи задачи.
        </p>
      ) : (
        <ul className="rows checklist">
          {open.slice(0, limit).map((t) => {
            const done = ticking.includes(t.id);
            return (
              <li key={t.id} className={"enter" + (done ? " ticked" : "")}>
                <button
                  className="tick"
                  role="checkbox"
                  aria-checked={done}
                  disabled={done}
                  aria-label={"Отметни: " + (t.phone ?? t.note)}
                  onClick={() => tick(t)}
                >
                  <Icon name="check" size={14} />
                </button>
                <span className="rowMain">
                  <strong>
                    <span className={"tag " + t.kind}>
                      {t.kind === "callback" ? "Обаждане" : "Заявка"}
                    </span>
                    {t.phone ? <a href={"tel:" + t.phone}>{t.phone}</a> : t.note.split(" · ")[0]}
                  </strong>
                  <small>{t.phone ? t.note : t.note.split(" · ").slice(1).join(" · ")}</small>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {open.length > limit && <p className="more muted">и още {open.length - limit}</p>}
    </section>
  );
}

// What came of a call, in one word.
export function outcome(c: Call) {
  return c.booked
    ? { label: "Записан час", tone: "success" }
    : c.callback
      ? { label: "За обратно обаждане", tone: "warning" }
      : { label: "Информация", tone: "info" };
}

// One phone call: who, when, how long and what came of it.
export function CallRow({
  call: c,
  now,
  openPatient,
}: {
  call: Call;
  now: Now;
  openPatient?: (id: number) => void;
}) {
  const at = sofia(new Date(c.received_at));
  const o = outcome(c);
  const who = c.patient ?? c.phone ?? "Скрит номер";
  const ago = minutes(now.time) - minutes(at.time);
  const when =
    at.day === now.day
      ? ago < 60
        ? `преди ${until(0, Math.max(ago, 1))}`
        : at.time
      : `${shortDate(at.day)}, ${at.time}`;
  const body = (
    <>
      <Avatar name={c.patient ?? "?"} size={36} />
      <span className="rowMain">
        <strong>{who}</strong>
        <small>{c.summary || "Без обобщение"}</small>
      </span>
      <span className="callMeta">
        <span className={"pill " + o.tone}>{o.label}</span>
        <small className="muted nowrap">
          {when} · {duration(c.seconds)}
        </small>
      </span>
    </>
  );
  return c.patient_id && openPatient ? (
    <button className="callRow" onClick={() => openPatient(c.patient_id!)}>
      {body}
    </button>
  ) : (
    <div className="callRow">{body}</div>
  );
}

// The latest calls, newest first.
export function CallFeed({
  calls,
  now,
  openPatient,
  go,
}: {
  calls: Call[];
  now: Now;
  openPatient: (id: number) => void;
  go: (tab: string) => void;
}) {
  return (
    <section className="card widget" aria-labelledby="w-calls">
      <div className="cardHead">
        <h2 id="w-calls">Последни обаждания</h2>
        <button className="link push" onClick={() => go("Обаждания")}>
          Всички
        </button>
      </div>
      {!calls.length ? (
        <p className="muted">Когато асистентът вдигне телефона, разговорът ще се появи тук.</p>
      ) : (
        <ul className="rows">
          {calls.slice(0, 4).map((c) => (
            <li key={c.id} className="enter">
              <CallRow call={c} now={now} openPatient={openPatient} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Short-notice gaps: who can still take a patient today, and from when.
export function FreeToday({
  gaps,
  loading,
  book,
  day,
  catalog,
}: {
  gaps: Gap[];
  loading: boolean;
  book: (slot: Slot) => void;
  day: string;
  catalog: Catalog;
}) {
  return (
    <section className="card widget" aria-labelledby="w-free">
      <div className="cardHead">
        <h2 id="w-free">Свободни места днес</h2>
        <span className="count">{gaps.length}</span>
      </div>
      {loading ? (
        <p className="muted">Зареждане…</p>
      ) : !gaps.length ? (
        <p className="muted">Днес няма свободни места.</p>
      ) : (
        <ul className="gaps">
          {gaps.slice(0, 6).map((g) => (
            <li key={g.doctor + g.from} className="enter">
              <button
                className="gap"
                style={{ "--c": colorOf(catalog, g.doctor) } as CSSProperties}
                aria-label={`Запиши час при ${g.name} от ${g.from}`}
                onClick={() => book({ day, time: g.from, doctor: g.doctor })}
              >
                <span className="gapTime">
                  {g.from}–{g.to}
                </span>
                <span className="gapWho">
                  <span className="dot" aria-hidden="true" />
                  {g.name}
                </span>
                <span className="gapLen">{g.minutes} мин</span>
                <Icon name="plus" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
