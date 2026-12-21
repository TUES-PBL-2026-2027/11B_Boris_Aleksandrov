import { CSSProperties, useState } from "react";
import { Activity, Catalog, colorOf, Hours, Mutate, weekdays } from "./data";
import { Empty, Icon } from "./staff/ui";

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
  doctors: ["Лекари", "Добави лекар", "Все още няма лекари."],
  services: ["Услуги", "Добави услуга", "Все още няма услуги."],
  patients: ["Пациенти", "Добави пациент", "Все още няма пациенти."],
  faq: [
    "Въпроси и отговори",
    "Добави въпрос",
    "Асистентът ще отговаря на тези въпроси по телефона.",
  ],
} as const;

// One editable list: each row turns into a small form in place.
export function Records({
  kind,
  rows,
  mutate,
}: {
  kind: Kind;
  rows: Entry[];
  mutate: Mutate;
}) {
  const [edit, setEdit] = useState<number | "new" | null>(null),
    [search, setSearch] = useState("");
  const [title, add, empty] = names[kind];
  const q = search.toLowerCase();
  const list = rows.filter(
    (r) => !q || (r.name ?? r.question ?? "").toLowerCase().includes(q) || r.phone?.includes(q),
  );
  const form = (r: Entry) => (
    <form
      className="editRow"
      onSubmit={async (e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        const data = {
          ...values,
          id: r.id,
          minutes: values.minutes ? Number(values.minutes) : 0,
        };
        if (await mutate("records/" + kind, data)) setEdit(null);
      }}
    >
      {kind === "faq" ? (
        <>
          <label className="grow">
            Въпрос
            <input required name="question" defaultValue={r.question} autoFocus />
          </label>
          <label className="grow">
            Отговор
            <input required name="answer" defaultValue={r.answer} />
          </label>
        </>
      ) : (
        <label className="grow">
          Име
          <input required maxLength={100} name="name" defaultValue={r.name} autoFocus />
        </label>
      )}
      {kind === "services" && (
        <label>
          Минути
          <input
            type="number"
            required
            min="5"
            max="480"
            step="5"
            name="minutes"
            defaultValue={r.minutes ?? 30}
          />
        </label>
      )}
      {kind === "patients" && (
        <label>
          Телефон
          <input type="tel" name="phone" required defaultValue={r.phone} />
        </label>
      )}
      <div className="row">
        <button>{r.id ? "Запази" : "Добави"}</button>
        <button className="secondary" type="button" onClick={() => setEdit(null)}>
          Отказ
        </button>
      </div>
    </form>
  );
  return (
    <section className="card">
      <div className="cardHead">
        <h2>{title}</h2>
        {edit !== "new" && (
          <button className="secondary small" onClick={() => setEdit("new")}>
            <Icon name="plus" size={16} /> {add}
          </button>
        )}
      </div>
      {kind === "patients" && rows.length > 5 && (
        <input
          className="search"
          type="search"
          aria-label="Търси пациент"
          placeholder="Търси по име или телефон"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}
      {edit === "new" && form({})}
      {!rows.length && edit !== "new" && <Empty icon="plus" title={empty} />}
      <ul className="rows">
        {list.map((r) =>
          edit === r.id ? (
            <li key={r.id}>{form(r)}</li>
          ) : (
            <li key={r.id}>
              <span className="rowMain">
                <strong>{r.name ?? r.question}</strong>
                <small>{r.phone ?? r.answer ?? (r.minutes ? r.minutes + " мин" : "")}</small>
              </span>
              <button
                className="ghost small"
                aria-label={"Редактирай " + (r.name ?? r.question)}
                onClick={() => setEdit(r.id!)}
              >
                Редактирай
              </button>
              <button
                className="ghost small dangerText"
                aria-label={"Изтрий " + (r.name ?? r.question)}
                onClick={() => {
                  if (confirm(`Да се изтрие ли „${r.name ?? r.question}“?`))
                    mutate("records/" + kind + "/" + r.id, undefined, "DELETE");
                }}
              >
                Изтрий
              </button>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

const sections = [
  ["clinic", "Клиника"],
  ["team", "Лекари и услуги"],
  ["hours", "Работно време"],
  ["patients", "Пациенти"],
  ["faq", "Въпроси"],
] as const;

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
      {section === "clinic" && (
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
      )}
      {section === "team" && (
        <>
          <Records kind="doctors" rows={c.doctors} mutate={mutate} />
          <Records kind="services" rows={c.services} mutate={mutate} />
          {c.doctors.length > 0 && c.services.length > 0 && (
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
          )}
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

// A doctor's week: one row per weekday with hours and breaks, saved as you edit.
function Week({
  catalog: c,
  doctor: d,
  mutate,
}: {
  catalog: Catalog;
  doctor: { id: number; name: string };
  mutate: Mutate;
}) {
  const [adding, setAdding] = useState(0);
  const short = (t: string) => t.slice(0, 5);
  const save = (day: number, opens: string, closes: string, old?: Hours) => {
    if (opens && closes && opens < closes && (opens !== short(old?.opens ?? "") || closes !== short(old?.closes ?? "")))
      mutate("hours", { practitioner: d.id, weekday: day, opens, closes });
  };
  return (
    <section className="card" style={{ "--c": colorOf(c, d.id) } as CSSProperties}>
      <h2>
        <span className="dot" aria-hidden="true" /> {d.name}
      </h2>
      <ul className="week">
        {[1, 2, 3, 4, 5, 6, 7].map((w) => {
          const h = c.hours.find((x) => x.practitioner_id === d.id && x.weekday === w);
          const breaks = c.breaks.filter((b) => b.practitioner_id === d.id && b.weekday === w);
          return (
            <li key={w} className={h ? "" : "off"}>
              <label className="switch compact">
                <input
                  type="checkbox"
                  role="switch"
                  checked={!!h}
                  aria-label={`${d.name} работи в ${weekdays[w]}`}
                  onChange={(e) =>
                    e.target.checked
                      ? mutate("hours", { practitioner: d.id, weekday: w, opens: "09:00", closes: "17:00" })
                      : mutate(`hours/${d.id}/${w}`, undefined, "DELETE")
                  }
                />
                <strong>{weekdays[w]}</strong>
              </label>
              {h ? (
                <div className="dayHours" key={h.opens + h.closes}>
                  <input
                    type="time"
                    aria-label={`${weekdays[w]} от`}
                    defaultValue={short(h.opens)}
                    onBlur={(e) => save(w, e.target.value, short(h.closes), h)}
                  />
                  <span aria-hidden="true">–</span>
                  <input
                    type="time"
                    aria-label={`${weekdays[w]} до`}
                    defaultValue={short(h.closes)}
                    onBlur={(e) => save(w, short(h.opens), e.target.value, h)}
                  />
                  {breaks.map((b) => (
                    <span key={b.opens} className="chip static">
                      Почивка {short(b.opens)}–{short(b.closes)}
                      <button
                        className="iconButton tiny"
                        aria-label={`Премахни почивката в ${weekdays[w]} ${short(b.opens)}`}
                        onClick={() =>
                          mutate(`breaks/${d.id}/${w}/${short(b.opens)}`, undefined, "DELETE")
                        }
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </span>
                  ))}
                  {adding === w ? (
                    <form
                      className="breakForm"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        if (
                          await mutate("breaks", {
                            practitioner: d.id,
                            weekday: w,
                            opens: f.get("opens"),
                            closes: f.get("closes"),
                          })
                        )
                          setAdding(0);
                      }}
                    >
                      <input type="time" name="opens" required defaultValue="12:00" aria-label="Почивка от" />
                      <span aria-hidden="true">–</span>
                      <input type="time" name="closes" required defaultValue="13:00" aria-label="Почивка до" />
                      <button className="primary small">Добави</button>
                      <button type="button" className="ghost small" onClick={() => setAdding(0)}>
                        Отказ
                      </button>
                    </form>
                  ) : (
                    <button className="ghost small" onClick={() => setAdding(w)}>
                      <Icon name="plus" size={16} /> Почивка
                    </button>
                  )}
                </div>
              ) : (
                <span className="muted">Почива</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
