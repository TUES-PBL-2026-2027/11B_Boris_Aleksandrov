import { type Catalog } from "./api";

// Step 1: a button for each service.
export function ServiceStep({ services, choose }: { services: Catalog["services"]; choose: (id: number) => void }) {
  return (
    <div className="options">
      {services.map((s) => (
        <button key={s.id} type="button" className="option" onClick={() => choose(s.id)}>
          <b>{s.name}</b><span>{s.minutes} минути</span>
        </button>
      ))}
    </div>
  );
}

// Step 2: a button for each doctor, and one for "whoever is free first".
export function DoctorStep({ doctors, choose }: { doctors: Catalog["doctors"]; choose: (id: number | "any") => void }) {
  return (
    <div className="options">
      <button type="button" className="option" onClick={() => choose("any")}>
        <b>Първият свободен</b><span>Най-ранният час при всеки лекар</span>
      </button>
      {doctors.map((d) => (
        <button key={d.id} type="button" className="option" onClick={() => choose(d.id)}><b>{d.name}</b></button>
      ))}
    </div>
  );
}
