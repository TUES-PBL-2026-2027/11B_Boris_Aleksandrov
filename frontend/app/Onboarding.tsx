import { useState } from "react";
import { Catalog, Mutate } from "./data";
import { Records } from "./Settings";

const steps = ["Clinic", "Doctors", "Services", "Done"];

// First-run wizard: the clinic, its doctors and services get their own names.
export default function Onboarding({
  catalog: c,
  mutate,
  done,
}: {
  catalog: Catalog;
  mutate: Mutate;
  done: () => void;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(c.clinic.name);
  const ready = c.doctors.length > 0 && c.services.length > 0;
  return (
    <>
      <ol className="steps" aria-label="Setup steps">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined}>
            <span>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {step === 0 && (
        <section className="panel">
          <h2>Welcome to CallNine</h2>
          <p>
            Set up your clinic in about a minute. You can change all of it later
            in Settings.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await mutate("clinic", { name })) setStep(1);
            }}
          >
            <div className="fields">
              <label>
                Clinic name
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={c.clinic.approval_required}
                onChange={(e) => mutate("mode", { approval: e.target.checked })}
              />
              Phone bookings wait for staff approval
            </label>
            <button>Next</button>
          </form>
        </section>
      )}
      {step === 1 && (
        <Records kind="doctors" rows={c.doctors} mutate={mutate} />
      )}
      {step === 2 && (
        <Records kind="services" rows={c.services} mutate={mutate} />
      )}
      {step === 3 && (
        <section className="panel">
          <h2>{c.clinic.name} is ready</h2>
          <p>
            {c.doctors.length} doctors and {c.services.length} services. New
            doctors get working hours Monday–Friday, 9–17 with a lunch break
            12–13, and every service.
          </p>
          {!ready && (
            <p role="alert">Add at least one doctor and one service.</p>
          )}
          <button
            disabled={!ready}
            onClick={async () => {
              if (
                await mutate("clinic", { name: c.clinic.name, onboarded: true })
              )
                done();
            }}
          >
            Go to dashboard
          </button>
        </section>
      )}
      {step > 0 && (
        <div className="toolbar">
          <button className="plain" onClick={() => setStep(step - 1)}>
            ‹ Back
          </button>
          {step < 3 && <button onClick={() => setStep(step + 1)}>Next</button>}
        </div>
      )}
    </>
  );
}
