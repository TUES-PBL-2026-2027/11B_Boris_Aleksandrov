import { FormEvent, useState } from "react";
import { Mutate } from "./data";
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

const SEARCH_FROM = 5; // a shorter list is easy to read without a search box

type FormProps = { kind: Kind; entry: Entry; save: (data: object) => Promise<boolean>; cancel: () => void };

// The small form for one entry. An entry without an id is a new one.
function RecordForm({ kind, entry: r, save, cancel }: FormProps) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const saved = await save({ ...values, id: r.id, minutes: Number(values.minutes ?? 0) });
    if (saved) cancel();
  }
  return (
    <form className="editRow" onSubmit={submit}>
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
        <button className="secondary" type="button" onClick={cancel}>
          Отказ
        </button>
      </div>
    </form>
  );
}

// One entry to read, with the buttons "edit" and "delete".
function RecordRow({ entry: r, edit, remove }: { entry: Entry; edit: () => void; remove: () => void }) {
  const title = r.name ?? r.question;
  function askAndRemove() {
    if (confirm(`Да се изтрие ли „${title}“?`)) remove();
  }
  return (
    <li>
      <span className="rowMain">
        <strong>{title}</strong>
        <small>{r.phone ?? r.answer ?? (r.minutes ? r.minutes + " мин" : "")}</small>
      </span>
      <button className="ghost small" aria-label={"Редактирай " + title} onClick={edit}>
        Редактирай
      </button>
      <button className="ghost small dangerText" aria-label={"Изтрий " + title} onClick={askAndRemove}>
        Изтрий
      </button>
    </li>
  );
}

// One list that can be changed: doctors, services, patients or questions. They all work the same way.
export default function Records({ kind, rows, mutate }: { kind: Kind; rows: Entry[]; mutate: Mutate }) {
  // Which entry is being edited: its id, "new", or null for none.
  const [edit, setEdit] = useState<number | "new" | null>(null);
  const [search, setSearch] = useState("");
  const [title, add, empty] = names[kind];
  const q = search.toLowerCase();
  const list = rows.filter(
    (r) => !q || (r.name ?? r.question ?? "").toLowerCase().includes(q) || r.phone?.includes(q),
  );
  const form = (entry: Entry) => (
    <RecordForm
      kind={kind}
      entry={entry}
      save={(data) => mutate("records/" + kind, data)}
      cancel={() => setEdit(null)}
    />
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
      {kind === "patients" && rows.length > SEARCH_FROM && (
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
            <RecordRow
              key={r.id}
              entry={r}
              edit={() => setEdit(r.id!)}
              remove={() => mutate("records/" + kind + "/" + r.id, undefined, "DELETE")}
            />
          ),
        )}
      </ul>
    </section>
  );
}
