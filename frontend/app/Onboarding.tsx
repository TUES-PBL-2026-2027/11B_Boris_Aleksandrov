import { useState } from "react";
import { Catalog, Mutate } from "./data";
import { Records } from "./Settings";
import { Icon } from "./staff/ui";

const steps = ["Клиника", "Лекари", "Услуги", "Готово"];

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
    <div className="onboarding">
      <div className="pageHead">
        <div>
          <h1>Настройка на клиниката</h1>
          <p className="muted">Около минута. Всичко може да се промени по-късно.</p>
        </div>
      </div>
      <ol className="steps" aria-label="Стъпки">
        {steps.map((s, i) => (
          <li
            key={s}
            className={i < step ? "past" : ""}
            aria-current={i === step ? "step" : undefined}
          >
            <span className="num">{i < step ? <Icon name="check" size={14} /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {step === 0 && (
        <section className="card">
          <h2>Добре дошли в CallNine</h2>
          <p className="muted">
            Как се казва клиниката? Асистентът ще я представя с това име.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await mutate("clinic", { name })) setStep(1);
            }}
          >
            <label>
              Име на клиниката
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="switch">
              <input
                type="checkbox"
                role="switch"
                checked={c.clinic.approval_required}
                onChange={(e) => mutate("mode", { approval: e.target.checked })}
              />
              <span>
                <strong>Часовете от обаждания чакат потвърждение</strong>
                <small>Иначе асистентът записва часа веднага.</small>
              </span>
            </label>
            <div className="row end">
              <button>Напред</button>
            </div>
          </form>
        </section>
      )}
      {step === 1 && <Records kind="doctors" rows={c.doctors} mutate={mutate} />}
      {step === 2 && <Records kind="services" rows={c.services} mutate={mutate} />}
      {step === 3 && (
        <section className="card">
          <h2>{c.clinic.name} е готова</h2>
          <p className="muted">
            {c.doctors.length} лекари и {c.services.length} услуги. Новите лекари
            получават работно време понеделник–петък, 9–17 ч, с обедна почивка
            12–13 ч, и всички услуги. Това се променя в „Управление“.
          </p>
          {!ready && (
            <p className="error" role="alert">
              Добавете поне един лекар и една услуга.
            </p>
          )}
          <button
            disabled={!ready}
            onClick={async () => {
              if (await mutate("clinic", { name: c.clinic.name, onboarded: true })) done();
            }}
          >
            Към таблото
          </button>
        </section>
      )}
      {step > 0 && (
        <div className="row between">
          <button className="secondary" onClick={() => setStep(step - 1)}>
            <Icon name="left" size={18} /> Назад
          </button>
          {step < 3 && <button onClick={() => setStep(step + 1)}>Напред</button>}
        </div>
      )}
    </div>
  );
}
