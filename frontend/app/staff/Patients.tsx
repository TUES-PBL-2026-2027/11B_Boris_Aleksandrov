import { useEffect, useState } from "react";
import {
  api,
  ApiError,
  labels,
  matchesPatient,
  Patient,
  Profile,
  shortDate,
  Visit,
} from "../data";
import type { Slot } from "./Calendar";
import { Avatar, Dialog, Empty, Icon, Kbd, Skeleton } from "./ui";
import { CallRow } from "./Widgets";

type Now = { day: string; time: string };

// More rows would make typing in the search box slow.
const MAX_ROWS = 200;

// „Пациенти“: type a name or a phone number, pick a patient, see everything about them.
export default function Patients({
  patients,
  upcoming,
  query,
  setQuery,
  openPatient,
}: {
  patients: Patient[];
  upcoming: Visit[];
  query: string;
  setQuery: (q: string) => void;
  openPatient: (id: number) => void;
}) {
  const list = patients.filter((p) => matchesPatient(p, query));
  // Next visit per patient, from the 31 days the app already loads.
  const next = new Map<number, Visit>();
  for (const v of upcoming)
    if (v.status !== "cancelled" && v.status !== "completed" && !next.has(v.patient_id))
      next.set(v.patient_id, v);
  return (
    <>
      <div className="pageHead">
        <div>
          <h1>Пациенти</h1>
          <p className="muted">{patients.length} пациенти в картотеката.</p>
        </div>
      </div>
      <div className="searchBox">
        <Icon name="search" />
        <input
          id="patient-search"
          type="search"
          aria-label="Търсене на пациент"
          placeholder="Име или телефон"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Kbd>/</Kbd>
      </div>
      <p className="sr" role="status">
        {query ? `${list.length} намерени` : ""}
      </p>
      {!list.length ? (
        <Empty icon="users" title={query ? "Няма такъв пациент" : "Още няма пациенти"}>
          <p>Пациентите се добавят сами, когато запишат час по телефона или тук.</p>
        </Empty>
      ) : (
        <ul className="patientList">
          {list.slice(0, MAX_ROWS).map((p) => {
            const v = next.get(p.id);
            return (
              <li key={p.id} className="enter">
                <button className="patientRow" onClick={() => openPatient(p.id)}>
                  <Avatar name={p.name} />
                  <span className="rowMain">
                    <strong>{p.name}</strong>
                    <small>{p.phone}</small>
                  </span>
                  <span className="patientNext">
                    {v ? (
                      <>
                        <span className={"pill " + (v.status === "pending" ? "warning" : "success")}>
                          {labels[v.status]}
                        </span>
                        <small className="muted nowrap">
                          {shortDate(v.date)}, {v.start}
                        </small>
                      </>
                    ) : (
                      <small className="muted">Няма предстоящ час</small>
                    )}
                  </span>
                  <Icon name="right" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// The profile drawer: contact, quick actions, upcoming and past visits, calls.
export function PatientPanel({
  id,
  token,
  now,
  version,
  close,
  book,
  open,
  unauthorized,
}: {
  id: number;
  token: string;
  now: Now;
  // Bumps with each app refresh, so the profile stays live too.
  version: number;
  close: () => void;
  book: (slot: Slot) => void;
  open: (v: Visit) => void;
  unauthorized: () => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api<Profile>(token, "patients/" + id)
      .then((p) => live && setProfile(p))
      .catch((e: ApiError) => {
        if (!live) return;
        if (e.status === 401) unauthorized();
        else setError(e.message);
      });
    return () => {
      live = false;
    };
    // unauthorized is a new function each render; token and id cover the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, id, version]);
  const p = profile?.patient;
  const isFuture = (v: Visit) => v.date > now.day || (v.date === now.day && v.finish > now.time);
  const visits = profile?.visits.filter((v) => v.status !== "cancelled") ?? [];
  const coming = visits.filter((v) => isFuture(v) && v.status !== "completed").reverse();
  const past = visits.filter((v) => !coming.includes(v));
  const cancelled = profile?.visits.filter((v) => v.status === "cancelled").length ?? 0;
  return (
    <Dialog kind="drawer" title="Пациент" onClose={close}>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : !profile || !p ? (
        <Skeleton rows={6} />
      ) : (
        <div className="profile">
          <div className="profileHead">
            <Avatar name={p.name} size={56} />
            <div>
              <h3 className="panelName">{p.name}</h3>
              <a href={"tel:" + p.phone}>{p.phone}</a>
            </div>
          </div>
          <div className="quick">
            <button onClick={() => book({ day: now.day, patient: { name: p.name, phone: p.phone } })}>
              <Icon name="plus" /> Нов час
            </button>
            <a className="secondary" href={"tel:" + p.phone}>
              <Icon name="phone" /> Обади се
            </a>
          </div>
          <dl className="stats">
            <div>
              <dt>Посещения</dt>
              <dd>{past.filter((v) => v.status === "completed").length}</dd>
            </div>
            <div>
              <dt>Предстоящи</dt>
              <dd>{coming.length}</dd>
            </div>
            <div>
              <dt>Отменени</dt>
              <dd>{cancelled}</dd>
            </div>
            <div>
              <dt>Обаждания</dt>
              <dd>{profile.calls.length}</dd>
            </div>
          </dl>
          <h4>Предстоящи часове</h4>
          {coming.length ? (
            <VisitList visits={coming} open={open} />
          ) : (
            <p className="muted">Няма записан час.</p>
          )}
          <h4>История</h4>
          {past.length ? (
            <VisitList visits={past} open={open} />
          ) : (
            <p className="muted">Още няма минали посещения.</p>
          )}
          <h4>Обаждания</h4>
          {profile.calls.length ? (
            <ul className="rows">
              {profile.calls.map((c) => (
                <li key={c.id}>
                  <CallRow call={c} now={now} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Няма разговори с асистента.</p>
          )}
        </div>
      )}
    </Dialog>
  );
}

// Visits as a list of buttons. A click opens the visit.
function VisitList({ visits, open }: { visits: Visit[]; open: (v: Visit) => void }) {
  return (
    <ul className="rows visitList">
      {visits.map((v) => (
        <li key={v.reference}>
          <button className="rowMain" onClick={() => open(v)}>
            <strong>
              {shortDate(v.date)}, {v.start}
            </strong>
            <small>
              {v.service} · {v.doctor}
            </small>
          </button>
          <span className="commIcons">
            {v.by_phone && (
              <span role="img" title="Записан по телефона" aria-label="Записан по телефона">
                <Icon name="phone" size={14} />
              </span>
            )}
            {v.reminded && (
              <span role="img" title="Изпратено SMS напомняне" aria-label="Изпратено SMS напомняне">
                <Icon name="message" size={14} />
              </span>
            )}
          </span>
          <span className={"status " + v.status}>{labels[v.status]}</span>
        </li>
      ))}
    </ul>
  );
}
