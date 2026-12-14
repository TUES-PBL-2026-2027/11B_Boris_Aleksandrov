import { useEffect, useState } from "react";
import { api, Catalog, Mutate } from "./data";

export default function Booking({
  token,
  day,
  catalog,
  mutate,
  close,
}: {
  token: string;
  day: string;
  catalog: Catalog;
  mutate: Mutate;
  close: () => void;
}) {
  const [service, setService] = useState(catalog.services[0]?.id ?? 0);
  const doctors = catalog.doctors.filter((d) =>
    catalog.links.some(
      (l) => l.practitioner_id === d.id && l.service_id === service,
    ),
  );
  const [choice, setChoice] = useState(0);
  const doctor = doctors.find((d) => d.id === choice)?.id ?? doctors[0]?.id;
  const [slots, setSlots] = useState<string[]>([]),
    [error, setError] = useState(""),
    [version, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setSlots([]);
    setError("");
    if (doctor)
      api<string[]>(
        token,
        `slots?day=${day}&service=${service}&practitioner=${doctor}`,
      )
        .then((s) => {
          if (active) setSlots(s);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [token, day, doctor, service, version]);
  return (
    <form
      className="panel"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        if (
          await mutate("book", {
            practitioner: doctor,
            service,
            start: f.get("slot"),
            name: f.get("name"),
            phone: f.get("phone"),
          })
        )
          close();
        else refresh((v) => v + 1);
        setBusy(false);
      }}
    >
      <h2>Book an appointment</h2>
      <div className="fields">
        <label>
          Service
          <select value={service} onChange={(e) => setService(+e.target.value)}>
            {catalog.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.minutes} min
              </option>
            ))}
          </select>
        </label>
        <label>
          Doctor
          <select
            value={doctor ?? ""}
            onChange={(e) => setChoice(+e.target.value)}
          >
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Available time
          <select name="slot" required key={doctor + "-" + service + "-" + day}>
            {slots.length === 0 && (
              <option value="">No free times</option>
            )}
            {slots.map((s) => (
              <option key={s} value={s}>
                {s.slice(11, 16)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Patient name
          <input name="name" required maxLength={100} />
        </label>
        <label>
          Phone
          <input type="tel" name="phone" required />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy || !slots.length}>Book appointment</button>{" "}
      <button type="button" className="plain" onClick={close}>
        Close
      </button>
    </form>
  );
}
