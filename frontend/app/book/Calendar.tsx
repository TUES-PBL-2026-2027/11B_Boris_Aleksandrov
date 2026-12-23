"use client";
import { useEffect, useRef, useState } from "react";
import { addDays, longDate, monthDays, monthName } from "./dates";

type Props = {
  today: string;
  last: string; // last bookable day
  slots: Record<string, string[] | undefined>; // undefined = still loading
  selected: string | null;
  onPick: (day: string) => void;
  onMonth: (year: number, month: number) => void;
};

// One month, like a calendar on the wall. Arrow keys move by day or week, PageUp/PageDown by month.
// The keys can step on a day without free times, but it cannot be chosen (aria-disabled says so).
export default function Calendar({ today, last, slots, selected, onPick, onMonth }: Props) {
  const start = selected ?? today;
  const [year, setYear] = useState(Number(start.slice(0, 4)));
  const [month, setMonth] = useState(Number(start.slice(5, 7)) - 1);
  const [focus, setFocus] = useState(start);
  const moved = useRef(false);

  useEffect(() => { onMonth(year, month); }, [year, month]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (moved.current) document.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus, year, month]);

  function show(day: string) {
    if (day < today || day > last) return;
    setFocus(day);
    setYear(Number(day.slice(0, 4)));
    setMonth(Number(day.slice(5, 7)) - 1);
  }
  function step(delta: number) {
    const d = new Date(Date.UTC(year, month + delta, 1));
    const first = d.toISOString().slice(0, 10);
    if (first > last || addDays(first, 31) < today) return;
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth());
    setFocus(first < today ? today : first);
  }
  function key(e: React.KeyboardEvent) {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in moves) show(addDays(focus, moves[e.key]!));
    else if (e.key === "PageUp") step(-1);
    else if (e.key === "PageDown") step(1);
    else return;
    moved.current = true;
    e.preventDefault();
  }

  const days = monthDays(year, month);
  const prevOk = addDays(days.find(Boolean)!, -1) >= today;
  const nextOk = addDays(days.at(-1)!, 1) <= last;
  const rovingDay = days.includes(focus) ? focus : days.find((d) => d && d >= today) ?? null;

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="icon" onClick={() => step(-1)} disabled={!prevOk} aria-label="Предишен месец">‹</button>
        <strong aria-live="polite">{monthName(year, month)}</strong>
        <button type="button" className="icon" onClick={() => step(1)} disabled={!nextOk} aria-label="Следващ месец">›</button>
      </div>
      <div className="cal-grid" role="group" aria-label={monthName(year, month)} onKeyDown={key}>
        {["пн", "вт", "ср", "чт", "пт", "сб", "нд"].map((w) => <span key={w} className="cal-week" aria-hidden="true">{w}</span>)}
        {days.map((day, i) => {
          if (!day) return <span key={"x" + i} />;
          const list = slots[day];
          const outside = day < today || day > last;
          const free = !outside && !!list?.length;
          const loading = !outside && list === undefined;
          const label = `${longDate(day)}, ${outside ? "извън периода" : loading ? "проверяваме" : free ? `${list!.length} свободни часа` : "няма свободни часове"}`;
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              className={`day${free ? " free" : ""}${day === selected ? " picked" : ""}${loading ? " loading" : ""}${day === today ? " today" : ""}`}
              tabIndex={day === rovingDay ? 0 : -1}
              aria-disabled={!free}
              aria-pressed={day === selected}
              aria-label={label}
              onFocus={() => setFocus(day)}
              onClick={() => free && onPick(day)}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
