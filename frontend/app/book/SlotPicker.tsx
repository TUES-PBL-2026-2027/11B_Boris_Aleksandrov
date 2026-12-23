"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSlots } from "./api";
import Calendar from "./Calendar";
import { addDays, longDate, pad, shortDate, time, today } from "./dates";

type Props = {
  service: number;
  practitioner: number | null; // null = first free doctor
  day: string | null;
  skip?: string | null; // a time to hide (the visit being moved)
  onDay: (day: string) => void;
  onPick: (start: string) => void;
};

const BOOKING_DAYS = 90; // the server accepts the same
const SEARCH_DAYS = 42;
const SUGGESTIONS = 3;
const DAYS_AT_ONCE = 6; // parallel requests, so the server is not flooded
const ONE_COLUMN_WIDTH = 800;

// Next free times, a month calendar and the times of the chosen day. Shared by /book and /visit.
// It remembers the times it already asked for. Give it key={service:practitioner}, so that a new
// service or doctor starts with an empty memory.
export default function SlotPicker({ service, practitioner, day, skip = null, onDay, onPick }: Props) {
  const now = today();
  const last = addDays(now, BOOKING_DAYS);
  const [slots, setSlots] = useState<Record<string, string[] | undefined>>({});
  const [chips, setChips] = useState<string[]>([]);
  const [scanning, setScanning] = useState(true);
  const cache = useRef(new Map<string, Promise<string[]>>());

  const load = useCallback((d: string) => {
    let p = cache.current.get(d);
    if (!p) {
      p = getSlots(service, practitioner, d).catch(() => [] as string[]).then((list) => {
        const shown = list.filter((s) => s !== skip);
        setSlots((s) => ({ ...s, [d]: shown }));
        return shown;
      });
      cache.current.set(d, p);
    }
    return p;
  }, [service, practitioner, skip]);

  // "Next free time": the first time of each of the next three days that have one.
  useEffect(() => {
    let off = false;
    (async () => {
      const found: string[] = [];
      for (let i = 0; i < SEARCH_DAYS && found.length < SUGGESTIONS && !off; i += DAYS_AT_ONCE) {
        const lists = await Promise.all(Array.from({ length: DAYS_AT_ONCE }, (_, k) => load(addDays(now, i + k))));
        for (const l of lists) if (l[0] && found.length < SUGGESTIONS) found.push(l[0]);
        if (!off) setChips([...found]);
      }
      if (!off) setScanning(false);
    })();
    return () => { off = true; };
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  // The calendar asks for the days of the month on screen, a few at a time.
  const loadMonth = useCallback(async (y: number, m: number) => {
    const days: string[] = [];
    for (let d = `${y}-${pad(m + 1)}-01`; d.slice(0, 7) === `${y}-${pad(m + 1)}`; d = addDays(d, 1)) if (d >= now && d <= last) days.push(d);
    for (let i = 0; i < days.length; i += DAYS_AT_ONCE) await Promise.all(days.slice(i, i + DAYS_AT_ONCE).map(load));
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = day ? slots[day] : undefined;
  // On a phone the times sit below the calendar: bring them into view after a day is picked.
  const timesRef = useRef<HTMLDivElement>(null);
  const firstDay = useRef(true);
  useEffect(() => {
    if (firstDay.current) { firstDay.current = false; return; }
    if (day && innerWidth <= ONE_COLUMN_WIDTH) timesRef.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [day]);
  return (
    <div className="picker">
      <section className="quick" aria-label="Следващ свободен час">
        <h3>Следващ свободен час</h3>
        <div className="chips" aria-busy={scanning}>
          {chips.map((c) => (
            <button key={c} type="button" className="chip" onClick={() => onPick(c)}>
              <span>{shortDate(c)}</span><b>{time(c)}</b>
            </button>
          ))}
          {scanning && chips.length < SUGGESTIONS && Array.from({ length: SUGGESTIONS - chips.length }, (_, n) => <span key={n} className="chip skeleton" aria-hidden="true" />)}
        </div>
        {!scanning && chips.length === 0 && <p className="hint">Няма свободни часове в следващите седмици. Опитайте в календара или се обадете в клиниката.</p>}
      </section>

      <div className="pick">
        <Calendar today={now} last={last} slots={slots} selected={day} onPick={onDay} onMonth={loadMonth} />
        <div className="times" aria-live="polite" ref={timesRef}>
          {day ? (
            <>
              <h3>{longDate(day)}</h3>
              <div className="time-list">
                {list?.map((s) => <button key={s} type="button" className="time" onClick={() => onPick(s)}>{time(s)}</button>)}
                {list === undefined && [1, 2, 3, 4].map((n) => <span key={n} className="time skeleton" aria-hidden="true" />)}
              </div>
              {list?.length === 0 && <p className="hint">Няма свободни часове за този ден.</p>}
            </>
          ) : <p className="hint">Изберете оцветен ден в календара, за да видите часовете.</p>}
        </div>
      </div>
    </div>
  );
}
