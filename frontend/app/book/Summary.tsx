import Logo from "../Logo";

type Row = { label: string; value: string; edit: () => void };

// The left side of the booking page: the answers so far.
export default function Summary({ clinic, rows, editable }: { clinic?: string; rows: Row[]; editable: boolean }) {
  return (
    <aside className="side" aria-label="Вашият час">
      <div className="brand">
        <Logo height={35} />
        <p className="clinic">{clinic ?? "CallNine"}</p>
      </div>
      <h1>Запишете час онлайн</h1>
      <dl className="sum">
        {rows.map((r) => (
          <div key={r.label} className={r.value ? "row filled" : "row"}>
            <dt>{r.label}</dt>
            <dd>{r.value || "Предстои"}</dd>
            {r.value && editable && <button type="button" className="link" onClick={r.edit}>Промени<span className="sr">: {r.label}</span></button>}
          </div>
        ))}
      </dl>
      <p className="note">Часовете са по българско време. Без регистрация.</p>
    </aside>
  );
}
