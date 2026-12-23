import { CSSProperties, useState } from "react";
import { Activity, Catalog, colorOf, Mutate } from "./data";
import Records from "./Records";
import { Empty, Icon } from "./staff/ui";
import Week from "./Week";

const sections = [
  ["clinic", "Клиника"],
  ["team", "Лекари и услуги"],
  ["hours", "Работно време"],
  ["patients", "Пациенти"],
  ["faq", "Въпроси"],
] as const;

// The page „Управление“: buttons on top, and under them the chosen section.
export default function Settings({
  catalog: c,
  activity: a,
  mutate,
}: {
  catalog: Catalog;
  activity: Activity;
  mutate: Mutate;
}) {
  const [section, setSection] = useState<string>("clinic");
  return (
    <>
      <div className="pageHead">
        <div>
          <h1>Управление</h1>
          <p className="muted">Промените важат веднага и за гласовия асистент.</p>
        </div>
      </div>
      <nav className="subnav" aria-label="Раздели">
        {sections.map(([id, label]) => (
          <button
            key={id}
            className="tab"
            aria-current={section === id ? "page" : undefined}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      {section === "clinic" && <ClinicSection catalog={c} mutate={mutate} />}
      {section === "team" && (
        <>
          <Records kind="doctors" rows={c.doctors} mutate={mutate} />
          <Records kind="services" rows={c.services} mutate={mutate} />
          {c.doctors.length > 0 && c.services.length > 0 && <WhoDoesWhat catalog={c} mutate={mutate} />}
        </>
      )}
      {section === "hours" &&
        (c.doctors.length ? (
          c.doctors.map((d) => <Week key={d.id} catalog={c} doctor={d} mutate={mutate} />)
        ) : (
          <Empty icon="clock" title="Първо добавете лекар" />
        ))}
      {section === "patients" && <Records kind="patients" rows={a.patients} mutate={mutate} />}
      {section === "faq" && <Records kind="faq" rows={c.faq} mutate={mutate} />}
    </>
  );
}

// The clinic itself: its name, how phone bookings work, and the first-day setup.
function ClinicSection({ catalog: c, mutate }: { catalog: Catalog; mutate: Mutate }) {
  return (
    <>
      <section className="card">
        <h2>Клиника</h2>
        <form
          className="inline"
          key={c.clinic.name}
          onSubmit={(e) => {
            e.preventDefault();
            mutate("clinic", { name: new FormData(e.currentTarget).get("name") });
          }}
        >
          <label className="grow">
            Име на клиниката
            <input name="name" required maxLength={100} defaultValue={c.clinic.name} />
          </label>
          <button>Запази</button>
        </form>
      </section>
      <section className="card">
        <h2>Записване по телефона</h2>
        <label className="switch">
          <input
            type="checkbox"
            role="switch"
            checked={c.clinic.approval_required}
            onChange={(e) => mutate("mode", { approval: e.target.checked })}
          />
          <span>
            <strong>Часовете от обаждания чакат потвърждение</strong>
            <small>
              Изключено: асистентът записва часа веднага. Включено: часът е
              „чакащ“, докато някой от екипа го потвърди.
            </small>
          </span>
        </label>
      </section>
      <section className="card">
        <h2>Първоначална настройка</h2>
        <p className="muted">
          Минете отново през стъпките за клиника, лекари и услуги. Данните се
          запазват.
        </p>
        <button
          className="secondary"
          onClick={() => mutate("clinic", { name: c.clinic.name, onboarded: false })}
        >
          Стартирай настройката отново
        </button>
      </section>
    </>
  );
}

// A row of buttons for each doctor. A pressed button means "this doctor does this service".
function WhoDoesWhat({ catalog: c, mutate }: { catalog: Catalog; mutate: Mutate }) {
  return (
    <section className="card">
      <h2>Кой какво прави</h2>
      <p className="muted">Асистентът записва услугата само при избраните лекари.</p>
      <ul className="rows">
        {c.doctors.map((d) => (
          <li key={d.id} className="links" style={{ "--c": colorOf(c, d.id) } as CSSProperties}>
            <strong>
              <span className="dot" aria-hidden="true" /> {d.name}
            </strong>
            <span className="chips" role="group" aria-label={"Услуги на " + d.name}>
              {c.services.map((s) => {
                const on = c.links.some(
                  (l) => l.practitioner_id === d.id && l.service_id === s.id,
                );
                return (
                  <button
                    key={s.id}
                    className="chip"
                    aria-pressed={on}
                    onClick={() =>
                      mutate("link", { practitioner: d.id, service: s.id, enabled: !on })
                    }
                  >
                    {on && <Icon name="check" size={14} />}
                    {s.name}
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
