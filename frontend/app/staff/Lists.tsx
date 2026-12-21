import { Activity, Mutate } from "../data";
import { Empty, Icon } from "./ui";
import { CallRow, TaskList } from "./Widgets";

type Now = { day: string; time: string };

// „Обаждания“: every call the assistant took, and the tasks that came out of them.
export default function Inbox({
  activity: a,
  now,
  mutate,
  openPatient,
}: {
  activity: Activity;
  now: Now;
  mutate: Mutate;
  openPatient: (id: number) => void;
}) {
  const done = a.tasks.filter((t) => t.done);
  return (
    <>
      <div className="pageHead">
        <div>
          <h1>Обаждания</h1>
          <p className="muted">Разговорите на гласовия асистент и задачите след тях.</p>
        </div>
      </div>
      <div className="inbox">
        <section className="card" aria-labelledby="calls-title">
          <div className="cardHead">
            <h2 id="calls-title">Всички обаждания</h2>
            <span className="count">{a.callCount}</span>
          </div>
          {!a.calls.length ? (
            <Empty icon="phone" title="Още няма обаждания">
              <p>Когато асистентът вдигне телефона, разговорът ще се появи тук.</p>
            </Empty>
          ) : (
            <ul className="rows">
              {a.calls.map((c) => (
                <li key={c.id} className="enter">
                  <CallRow call={c} now={now} openPatient={openPatient} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="stack">
          <TaskList tasks={a.tasks} mutate={mutate} limit={50} />
          <section className="card">
            <h2>Нова задача за обаждане</h2>
            <form
              className="stackForm"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                if (await mutate("callback", Object.fromEntries(new FormData(form))))
                  form.reset();
              }}
            >
              <label>
                Телефон
                <input type="tel" required name="phone" placeholder="0888 123 456" />
              </label>
              <label>
                Причина
                <input required maxLength={300} name="note" placeholder="Иска час за почистване" />
              </label>
              <button>
                <Icon name="plus" /> Добави
              </button>
            </form>
          </section>
          {done.length > 0 && (
            <details className="card doneList">
              <summary>Свършени задачи ({done.length})</summary>
              <ul className="rows">
                {done.map((t) => (
                  <li key={t.id} className="done">
                    <span className="rowMain">
                      <strong>{t.phone ?? "Заявка"}</strong>
                      <small>{t.note}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
