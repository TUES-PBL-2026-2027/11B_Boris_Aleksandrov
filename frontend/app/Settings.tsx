import { useState } from "react";
import { Activity, Catalog, Mutate, weekdays } from "./data";

type Kind = "doctors" | "services" | "patients" | "faq";
type Entry = {
  id?: number;
  name?: string;
  phone?: string;
  minutes?: number;
  question?: string;
  answer?: string;
};
const names = {
  doctors: "Doctors",
  services: "Services",
  patients: "Patients",
  faq: "Questions and answers",
};
export function Records({
  kind,
  rows,
  mutate,
}: {
  kind: Kind;
  rows: Entry[];
  mutate: Mutate;
}) {
  const [edit, setEdit] = useState<Entry>({});
  return (
    <section className="panel">
      <h2>{names[kind]}</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.id}>
            <span>
              <strong>{r.name ?? r.question}</strong>
              <small>
                {r.phone ?? r.answer ?? (r.minutes ? r.minutes + " min" : "")}
              </small>
            </span>
            <span>
              <button className="plain" onClick={() => setEdit(r)}>
                Edit
              </button>{" "}
              <button
                className="plain"
                onClick={async () => {
                  if (
                    confirm("Delete this record?") &&
                    (await mutate(
                      "records/" + kind + "/" + r.id,
                      undefined,
                      "DELETE",
                    )) &&
                    edit.id === r.id
                  )
                    setEdit({});
                }}
              >
                Delete
              </button>
            </span>
          </li>
        ))}
      </ul>
      <form
        key={edit.id ?? "new"}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            values = Object.fromEntries(new FormData(form));
          const data = {
            ...values,
            id: edit.id,
            minutes: values.minutes ? Number(values.minutes) : 0,
          };
          if (await mutate("records/" + kind, data)) {
            form.reset();
            setEdit({});
          }
        }}
      >
        <div className="fields">
          {kind === "faq" ? (
            <>
              <label>
                Question
                <input required name="question" defaultValue={edit.question} />
              </label>
              <label>
                Answer
                <input required name="answer" defaultValue={edit.answer} />
              </label>
            </>
          ) : (
            <label>
              Name
              <input required name="name" defaultValue={edit.name} />
            </label>
          )}
          {kind === "services" && (
            <label>
              Minutes
              <input
                type="number"
                required
                min="5"
                max="480"
                name="minutes"
                defaultValue={edit.minutes ?? 30}
              />
            </label>
          )}
          {kind === "patients" && (
            <label>
              Phone
              <input
                type="tel"
                name="phone"
                required
                defaultValue={edit.phone}
              />
            </label>
          )}
        </div>
        <button>{edit.id ? "Save changes" : "Add record"}</button>{" "}
        {edit.id && (
          <button className="plain" type="button" onClick={() => setEdit({})}>
            Cancel
          </button>
        )}
      </form>
    </section>
  );
}
export default function Settings({
  catalog: c,
  activity: a,
  mutate,
}: {
  catalog: Catalog;
  activity: Activity;
  mutate: Mutate;
}) {
  const [section, setSection] = useState("schedule");
  return (
    <>
      <select
        aria-label="Settings section"
        value={section}
        onChange={(e) => setSection(e.target.value)}
      >
        <option value="schedule">Working hours and booking</option>
        {Object.entries(names).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
      {section !== "schedule" ? (
        <Records
          key={section}
          kind={section as Kind}
          rows={
            section === "patients"
              ? a.patients
              : c[section as "faq" | "doctors" | "services"]
          }
          mutate={mutate}
        />
      ) : (
        <>
          <section className="panel">
            <h2>Clinic name</h2>
            <form
              key={c.clinic.name}
              onSubmit={(e) => {
                e.preventDefault();
                mutate("clinic", {
                  name: new FormData(e.currentTarget).get("name"),
                });
              }}
            >
              <div className="fields">
                <label>
                  Name
                  <input
                    name="name"
                    required
                    maxLength={100}
                    defaultValue={c.clinic.name}
                  />
                </label>
              </div>
              <button>Save name</button>{" "}
              <button
                type="button"
                className="plain"
                onClick={() =>
                  mutate("clinic", { name: c.clinic.name, onboarded: false })
                }
              >
                Run setup again
              </button>
            </form>
          </section>
          <section className="panel">
            <h2>Booking mode</h2>
            <label className="check">
              <input
                type="checkbox"
                checked={c.clinic.approval_required}
                onChange={(e) => mutate("mode", { approval: e.target.checked })}
              />
              Require staff approval
            </label>
          </section>
          {c.doctors.map((d) => (
            <section className="panel" key={d.id}>
              <h2>{d.name}</h2>
              <h3>Services</h3>
              {c.services.map((s) => (
                <label key={s.id} className="check">
                  <input
                    type="checkbox"
                    checked={c.links.some(
                      (l) =>
                        l.practitioner_id === d.id && l.service_id === s.id,
                    )}
                    onChange={(e) =>
                      mutate("link", {
                        practitioner: d.id,
                        service: s.id,
                        enabled: e.target.checked,
                      })
                    }
                  />
                  {s.name}
                </label>
              ))}
              <h3>Working hours</h3>
              <ul>
                {c.hours
                  .filter((h) => h.practitioner_id === d.id)
                  .map((h) => (
                    <li key={h.weekday}>
                      {weekdays[h.weekday]} · {h.opens.slice(0, 5)}–
                      {h.closes.slice(0, 5)}
                      <button
                        className="plain"
                        onClick={() =>
                          mutate(
                            `hours/${d.id}/${h.weekday}`,
                            undefined,
                            "DELETE",
                          )
                        }
                      >
                        Remove
                      </button>
                      {c.breaks
                        .filter(
                          (b) =>
                            b.practitioner_id === d.id &&
                            b.weekday === h.weekday,
                        )
                        .map((b) => (
                          <span key={b.opens}>
                            {" "}
                            · break {b.opens.slice(0, 5)}–{b.closes.slice(0, 5)}
                            <button
                              className="plain"
                              aria-label={`Remove ${weekdays[h.weekday]} break`}
                              onClick={() =>
                                mutate(
                                  `breaks/${d.id}/${h.weekday}/${b.opens.slice(0, 5)}`,
                                  undefined,
                                  "DELETE",
                                )
                              }
                            >
                              Remove
                            </button>
                          </span>
                        ))}
                    </li>
                  ))}
              </ul>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  // One form, two buttons: the clicked one says hours or a break.
                  const what = (
                    e.nativeEvent as SubmitEvent
                  ).submitter?.getAttribute("value");
                  await mutate(what === "breaks" ? "breaks" : "hours", {
                    practitioner: d.id,
                    weekday: Number(f.get("weekday")),
                    opens: f.get("opens"),
                    closes: f.get("closes"),
                  });
                }}
              >
                <div className="fields">
                  <label>
                    Day
                    <select name="weekday">
                      {weekdays.slice(1).map((w, i) => (
                        <option value={i + 1} key={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    From
                    <input type="time" required name="opens" />
                  </label>
                  <label>
                    To
                    <input type="time" required name="closes" />
                  </label>
                </div>
                <button value="hours">Save hours</button>{" "}
                <button value="breaks" className="plain">
                  Add break
                </button>
              </form>
            </section>
          ))}
        </>
      )}
    </>
  );
}
