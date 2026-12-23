import { useState } from "react";
import { matchesPatient, Patient } from "../data";
import { Avatar, Dialog, Icon, Kbd } from "./ui";

type Item = { id: string; label: string; hint?: string; icon?: string; patient?: Patient; run: () => void };

// Ctrl/⌘+K: one box to jump anywhere: a patient, a tab, or a new visit.
export default function Palette({
  patients,
  tabs,
  go,
  openPatient,
  newVisit,
  help,
  close,
}: {
  patients: Patient[];
  tabs: readonly (readonly [string, string])[];
  go: (tab: string) => void;
  openPatient: (id: number) => void;
  newVisit: () => void;
  help: () => void;
  close: () => void;
}) {
  const [query, setQuery] = useState(""),
    [active, setActive] = useState(0);
  // Every choice closes the palette first, so focus can move to whatever opens next.
  const pick = (run: () => void) => () => {
    close();
    run();
  };
  const q = query.trim().toLowerCase();
  const actions: Item[] = [
    { id: "new", label: "Нов час", hint: "N", icon: "plus", run: pick(newVisit) },
    ...tabs.map(([name, icon]) => ({
      id: "tab-" + name,
      label: "Отиди на „" + name + "“",
      hint: name === "Днес" ? "T" : name === "Пациенти" ? "/" : undefined,
      icon,
      run: pick(() => go(name)),
    })),
    { id: "help", label: "Клавишни комбинации", hint: "?", icon: "keyboard", run: pick(help) },
  ].filter((a) => !q || a.label.toLowerCase().includes(q));
  const found: Item[] = (q ? patients.filter((p) => matchesPatient(p, q)) : [])
    .slice(0, 6)
    .map((p) => ({ id: "p-" + p.id, label: p.name, hint: p.phone, patient: p, run: pick(() => openPatient(p.id)) }));
  const items = [...found, ...actions];
  const index = Math.min(active, Math.max(items.length - 1, 0));
  const option = (item: Item, i: number) => (
    <li
      key={item.id}
      id={"cmd-" + item.id}
      role="option"
      aria-selected={i === index}
      className="cmd"
      onMouseMove={() => i !== index && setActive(i)}
      onClick={item.run}
    >
      {item.patient ? <Avatar name={item.patient.name} size={28} /> : <Icon name={item.icon ?? "arrow"} size={18} />}
      <span className="cmdLabel">{item.label}</span>
      {item.hint && (item.patient ? <small className="muted">{item.hint}</small> : <Kbd>{item.hint}</Kbd>)}
    </li>
  );
  return (
    <Dialog kind="palette" title="Команди и търсене" onClose={close} head={false}>
      <div className="cmdInput">
        <Icon name="search" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="cmd-list"
          aria-activedescendant={items[index] ? "cmd-" + items[index].id : undefined}
          aria-label="Търсете пациент или команда"
          placeholder="Пациент, телефон или команда…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive((index + step + items.length) % Math.max(items.length, 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              items[index]?.run();
            }
          }}
        />
        <Kbd>Esc</Kbd>
      </div>
      <ul id="cmd-list" role="listbox" aria-label="Резултати" className="cmdList">
        {found.length > 0 && <li role="presentation" className="cmdGroup">Пациенти</li>}
        {found.map((item, i) => option(item, i))}
        {actions.length > 0 && <li role="presentation" className="cmdGroup">Действия</li>}
        {actions.map((item, i) => option(item, found.length + i))}
        {!items.length && <li role="presentation" className="cmdEmpty">Нищо не е намерено.</li>}
      </ul>
    </Dialog>
  );
}

const keys: [string[], string][] = [
  [["Ctrl", "K"], "Търсене и команди (⌘K на Mac)"],
  [["N"], "Нов час"],
  [["T"], "Към „Днес“"],
  [["/"], "Търсене на пациент"],
  [["?"], "Тази помощ"],
  [["Esc"], "Затваря прозорец"],
];

// The list of keyboard shortcuts.
export function Help({ close }: { close: () => void }) {
  return (
    <Dialog title="Клавишни комбинации" onClose={close}>
      <dl className="keys">
        {keys.map(([combo, text]) => (
          <div key={text}>
            <dt>
              {combo.map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
