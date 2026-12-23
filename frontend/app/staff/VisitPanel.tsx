import { CSSProperties, useEffect, useState } from "react";
import {
  api,
  ApiError,
  Catalog,
  colorOf,
  labels,
  longDate,
  Visit,
} from "../data";
import { Avatar, Dialog, Icon } from "./ui";
import { Times } from "../BookingSteps";

type Saved = (result: unknown, message: string) => void;

// Side panel for one appointment: details, then confirm, complete, move or cancel.
export default function VisitPanel({
  visit: v,
  catalog,
  token,
  saved,
  close,
  moved,
  openPatient,
}: {
  visit: Visit;
  catalog: Catalog;
  token: string;
  saved: Saved;
  close: () => void;
  moved: (day: string) => void;
  openPatient: (id: number) => void;
}) {
  const [mode, setMode] = useState<"" | "move" | "cancel">("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const open = v.status === "pending" || v.status === "confirmed";
  async function run(path: string, data: object | undefined, message: string) {
    setBusy(true);
    setError("");
    try {
      saved(await api(token, path, data, "POST"), message);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      kind="drawer"
      title="Час"
      onClose={close}
      footer={
        open &&
        !mode && (
          <>
            {v.status === "pending" && (
              <button
                disabled={busy}
                onClick={() => run("confirm/" + v.reference, undefined, "Часът е потвърден.")}
              >
                <Icon name="check" /> Потвърди
              </button>
            )}
            {v.status === "confirmed" && (
              <button
                disabled={busy}
                onClick={() => run("complete/" + v.reference, undefined, "Часът е отбелязан като завършен.")}
              >
                <Icon name="check" /> Завърши
              </button>
            )}
            <button className="secondary" onClick={() => setMode("move")}>
              Премести
            </button>
            <button className="danger" onClick={() => setMode("cancel")}>
              Отмени часа
            </button>
          </>
        )
      }
    >
      <span className={"status " + v.status}>{labels[v.status]}</span>
      <div className="profileHead">
        <Avatar name={v.patient} size={48} />
        <div>
          <h3 className="panelName">{v.patient}</h3>
          <button className="link" onClick={() => openPatient(v.patient_id)}>
            Профил на пациента <Icon name="arrow" size={16} />
          </button>
        </div>
      </div>
      <ul className="facts">
        <li>
          <Icon name="calendar" />
          <span>
            {longDate(v.date)}
            <small>
              {v.start}–{v.finish}
            </small>
          </span>
        </li>
        <li>
          <Icon name="tag" />
          {v.service}
        </li>
        <li style={{ "--c": colorOf(catalog, v.doctor) } as CSSProperties}>
          <span className="dot big" aria-hidden="true" />
          {v.doctor}
        </li>
        <li>
          <Icon name="phone" />
          <a href={"tel:" + v.phone}>{v.phone}</a>
        </li>
      </ul>
      {/* Communication: how the visit was made and whether the patient has heard from us. */}
      <ul className="comm" aria-label="Комуникация">
        <li className={v.by_phone ? "on" : ""}>
          <Icon name="phone" size={16} />
          {v.by_phone ? "Записан от гласовия асистент" : "Записан от екипа"}
        </li>
        <li className={v.status === "pending" ? "warn" : "on"}>
          <Icon name={v.status === "pending" ? "bell" : "check"} size={16} />
          {v.status === "pending" ? "Чака потвърждение от екипа" : "Потвърден"}
        </li>
        <li className={v.reminded ? "on" : ""}>
          <Icon name="message" size={16} />
          {v.reminded ? "SMS напомнянето е изпратено" : "SMS напомняне: още не е изпратено"}
        </li>
      </ul>
      <p className="muted small">Код на записа: {v.reference}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {mode === "cancel" && (
        <div className="confirmBox" role="group" aria-label="Потвърдете отмяната">
          <strong>Да се отмени ли часът на {v.patient}?</strong>
          <p>Часът ще се освободи за други пациенти.</p>
          <div className="row">
            <button
              className="dangerSolid"
              disabled={busy}
              onClick={async () => {
                if (await run("cancel", { reference: v.reference }, "Часът е отменен.")) close();
              }}
            >
              Да, отмени
            </button>
            <button className="secondary" onClick={() => setMode("")}>
              Назад
            </button>
          </div>
        </div>
      )}
      {mode === "move" && (
        <Move
          visit={v}
          catalog={catalog}
          token={token}
          busy={busy}
          back={() => setMode("")}
          save={async (start) => {
            if (await run("move", { reference: v.reference, start }, "Часът е преместен.")) moved(start.slice(0, 10));
          }}
        />
      )}
    </Dialog>
  );
}

// Picks a new day and time for this visit.
function Move({
  visit: v,
  catalog,
  token,
  busy,
  back,
  save,
}: {
  visit: Visit;
  catalog: Catalog;
  token: string;
  busy: boolean;
  back: () => void;
  save: (start: string) => void;
}) {
  // The day list carries names; slots need the ids.
  const doctor = catalog.doctors.find((d) => d.name === v.doctor)?.id;
  const service = catalog.services.find((s) => s.name === v.service)?.id;
  const [day, setDay] = useState(v.date),
    [slot, setSlot] = useState(""),
    [error, setError] = useState("");
  const request = `slots?day=${day}&service=${service}&practitioner=${doctor}`;
  const [loaded, setLoaded] = useState({ request: "", list: [] as string[] });
  const slots = loaded.request === request ? loaded.list : null;
  useEffect(() => {
    let live = true;
    api<string[]>(token, request)
      .then((list) => live && setLoaded({ request, list }))
      .catch((e: ApiError) => {
        if (!live) return;
        setLoaded({ request, list: [] });
        setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [token, request]);
  return (
    <div className="confirmBox">
      <strong>Нов час</strong>
      <label>
        Дата
        <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <Times slots={slots} value={slot} pick={setSlot} />
      <div className="row">
        <button disabled={busy || !slot} onClick={() => save(slot)}>
          Запази новия час
        </button>
        <button className="secondary" onClick={back}>
          Назад
        </button>
      </div>
    </div>
  );
}
