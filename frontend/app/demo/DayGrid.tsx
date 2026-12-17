"use client";

import { useEffect, useRef } from "react";
import bg from "@locales/bg.json";
import { MarkCurrent } from "./icons";
import { type Appointment, type Fmt, type Practitioner, fill, lanes } from "./lib";

const t = bg.dashboard.demo;
const HOUR_PX = 88; // 30 minutes = 44 px: room for two lines of text
const PX = HOUR_PX / 60;

type Props = {
  practitioners: Practitioner[];
  appointments: Appointment[]; // already filtered to this clinic-local day
  minutesOf: (iso: string) => number;
  nowMin: number | null; // clinic-local minutes, only when the day is today
  freshId: string | null;
  loud: boolean; // the fresh booking arrived live less than 90 s ago
  fmt: Fmt;
  day: string;
};

export function DayGrid({ practitioners, appointments, minutesOf, nowMin, freshId, loud, fmt, day }: Props) {
  // Working day 08:00-18:00, stretched to fit every booking and the current time.
  let lo = 8 * 60;
  let hi = 18 * 60;
  for (const a of appointments) {
    lo = Math.min(lo, minutesOf(a.start));
    hi = Math.max(hi, minutesOf(a.end) || 24 * 60);
  }
  if (nowMin !== null && nowMin >= 6 * 60 && nowMin <= 22 * 60) {
    lo = Math.min(lo, nowMin - 30);
    hi = Math.max(hi, nowMin + 30);
  }
  const startH = Math.floor(lo / 60);
  const endH = Math.ceil(hi / 60);
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
  const height = hours.length * HOUR_PX;
  const y = (min: number) => (min - startH * 60) * PX;

  // Open the day where the action is: a new booking on this day, else the
  // current time, else the first booking. Snap to a whole hour line so no
  // card is cut at the top edge. An empty day stays at the top.
  const scroller = useRef<HTMLDivElement>(null);
  const fresh = appointments.find((a) => a.id === freshId);
  const firstTop = appointments.length ? y(minutesOf(appointments[0]!.start)) : 0;
  const focusTop = fresh
    ? y(minutesOf(fresh.start))
    : nowMin !== null && nowMin >= startH * 60 && nowMin <= endH * 60
      ? y(nowMin)
      : firstTop;
  useEffect(() => {
    const el = scroller.current?.closest<HTMLElement>("[data-scroll]");
    if (!el) return;
    if (appointments.length === 0) return void el.scrollTo({ top: 0 });
    // The nearest hour line at or above the target that no booking crosses.
    let h = startH + Math.max(0, Math.floor((focusTop - 96) / HOUR_PX));
    const crossed = (m: number) => appointments.some((a) => minutesOf(a.start) < m && (minutesOf(a.end) || 1440) > m);
    while (h > startH && crossed(h * 60)) h -= 1;
    const top = (h - startH) * HOUR_PX;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top, behavior: fresh && !reduce ? "smooth" : "auto" });
    // Only when the day or the new booking changes, not on every 5 s refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, freshId]);

  // A booking whose doctor is not in the list still shows, in its own column.
  const known = new Set(practitioners.map((p) => p.id));
  const orphans = appointments.filter((a) => !known.has(a.practitioner_id));
  const columns = orphans.length ? [...practitioners, { id: "", name: t.otherDoctor }] : practitioners;
  const inColumn = (id: string) => (id ? appointments.filter((a) => a.practitioner_id === id) : orphans);
  if (columns.length === 0) {
    return <p className="px-6 py-16 text-center text-[15px] text-muted">{t.noDoctors}</p>;
  }
  // Every doctor column is the same width and never moves; overlaps (which
  // the database forbids for one doctor) split lanes inside the column.
  const laid = columns.map((p) => {
    const mine = inColumn(p.id).map((a) => ({ a, s: minutesOf(a.start), e: minutesOf(a.end) || 24 * 60 }));
    return { mine, lane: lanes(mine.map(({ a, s, e }) => ({ id: a.id, s, e }))) };
  });
  const empty = appointments.length === 0;
  return (
    <div
      ref={scroller}
      className="grid min-w-full"
      style={{ gridTemplateColumns: `3.5rem repeat(${columns.length}, minmax(9.5rem, 1fr))` }}
    >
      {/* Column heads stay pinned while the hours scroll. */}
      <div className="sticky left-0 top-0 z-40 border-b border-line bg-white" />
      {columns.map((p) => {
        const n = inColumn(p.id).length;
        return (
          <div key={p.id || "other"} className="sticky top-0 z-30 border-b border-l border-line bg-white px-3 py-2.5">
            <p className="truncate text-[15px] font-bold text-ink">{p.name}</p>
            {empty ? null : (
              <p className="text-[13px] text-muted">{n === 0 ? t.free : n === 1 ? t.countOne : fill(t.countMany, n)}</p>
            )}
          </div>
        );
      })}

      {/* Hour gutter */}
      <div className="sticky left-0 z-20 bg-white" style={{ height, gridRow: 2, gridColumn: 1 }} aria-hidden="true">
        {hours.map((h) => (
          <span
            key={h}
            className="absolute right-2 text-xs font-semibold tabular-nums text-muted"
            // Just below its line, so the label under the pinned headings never clips.
            style={{ top: (h - startH) * HOUR_PX + 4 }}
          >
            {`${String(h).padStart(2, "0")}:00`}
          </span>
        ))}
      </div>

      {columns.map((p, i) => (
        <ul
          key={p.id || "other"}
          aria-label={p.name}
          className="relative border-l border-line"
          style={{
            height,
            gridRow: 2,
            gridColumn: i + 2,
            // Hour lines solid, half-hour lines faint; both from the line token.
            backgroundImage: `linear-gradient(to bottom, var(--cn-line) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--cn-line) 45%, transparent) 1px, transparent 1px)`,
            backgroundSize: `100% ${HOUR_PX}px, 100% ${HOUR_PX / 2}px`,
          }}
        >
          {(() => {
            const { mine, lane } = laid[i]!;
            return mine.map(({ a, s, e }) => {
              const top = y(s);
              const l = lane.get(a.id) ?? { lane: 0, of: 1 };
              return (
                <Block
                  key={a.id}
                  a={a}
                  top={top}
                  height={Math.max(y(e) - top - 3, 24)}
                  lane={l.lane}
                  of={l.of}
                  fresh={a.id === freshId}
                  loud={loud && a.id === freshId}
                  fmt={fmt}
                />
              );
            });
          })()}
          {nowMin !== null && nowMin >= startH * 60 && nowMin <= endH * 60 ? (
            <li aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-20" style={{ top: y(nowMin) }}>
              <div className="h-0.5 bg-raspberry" />
              {i === 0 ? <div className="absolute -left-1.5 -top-[5px] size-3 rounded-full bg-raspberry" /> : null}
            </li>
          ) : null}
        </ul>
      ))}

      {empty ? (
        // One message for the whole day, pinned so it stays in view while scrolling.
        <p
          className="pointer-events-none sticky left-16 top-32 z-20 mx-4 mt-16 max-w-[min(28rem,calc(100vw-7rem))] self-start justify-self-start sm:justify-self-center rounded-brand border border-line bg-white px-5 py-4 text-center text-[15px] font-medium leading-6 text-muted shadow-[0_8px_20px_-12px_color-mix(in_oklab,var(--cn-ink)_30%,transparent)]"
          style={{ gridColumn: "2 / -1", gridRow: 2 }}
        >
          {t.emptyDay}
        </p>
      ) : null}
      {nowMin !== null && nowMin >= startH * 60 && nowMin <= endH * 60 ? (
        <span className="sr-only">
          {t.now}: {String(Math.floor(nowMin / 60)).padStart(2, "0")}:{String(nowMin % 60).padStart(2, "0")}
        </span>
      ) : null}
    </div>
  );
}

type BlockProps = {
  a: Appointment;
  top: number;
  height: number;
  lane: number;
  of: number;
  fresh: boolean; // the newest agent booking: brought into view
  loud: boolean; // ...and it arrived live in the last 90 s: solid raspberry
  fmt: Fmt;
};
function Block({ a, top, height, lane, of, fresh, loud, fmt }: BlockProps) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // Sideways only (narrow screens); the grid itself snaps vertically.
    if (fresh) ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [fresh]);

  const time = `${fmt.time.format(new Date(a.start))}–${fmt.time.format(new Date(a.end))}`;
  const tall = height >= 60;
  const tone = loud
    ? "cn-new z-10 border-raspberry bg-raspberry text-white"
    : a.by_ai
      ? "border-raspberry/25 bg-[color-mix(in_oklab,var(--cn-raspberry)_7%,white)] text-ink"
      : "border-line bg-paper text-ink";
  const sub = loud ? "text-white/90" : "text-muted";
  const timeTone = loud ? "text-white/90" : "text-wine";

  return (
    <li
      ref={ref}
      className={`absolute rounded-[10px] border ${tone}`}
      // Overlapping bookings for one doctor sit side by side, 6 px inset overall.
      style={{
        top: top + 1.5,
        height,
        left: `calc(${(lane / of) * 100}% + ${lane === 0 ? 6 : 2}px)`,
        width: `calc(${100 / of}% - ${of === 1 ? 12 : 8}px)`,
      }}
    >
      <div className={`h-full overflow-hidden px-2.5 pr-7 ${tall ? "py-1.5" : "py-1"}`}>
        {tall ? (
          <>
            <p className={`text-xs font-bold leading-4 tabular-nums ${timeTone}`}>{time}</p>
            <p className="truncate text-[15px] font-bold leading-5">{a.first_name}</p>
            <p className={`truncate text-[13px] leading-4 ${sub}`}>{a.service}</p>
          </>
        ) : (
          <>
            <p className="truncate text-[13px] font-bold leading-4">
              <span className={`tabular-nums ${timeTone}`}>{fmt.time.format(new Date(a.start))}</span> {a.first_name}
            </p>
            <p className={`truncate text-xs leading-4 ${sub}`}>{a.service}</p>
          </>
        )}
      </div>
      {a.by_ai ? (
        <span className={`absolute right-1.5 top-1.5 ${loud ? "text-white" : "text-raspberry"}`} title={t.byAi}>
          <MarkCurrent className="h-3.5 w-auto" />
          <span className="sr-only">{t.byAi}</span>
        </span>
      ) : null}
      {loud ? (
        <span className="absolute -top-3 right-6 whitespace-nowrap rounded-full border border-raspberry bg-white px-2 py-0.5 text-xs font-bold leading-4 text-raspberry shadow-[0_2px_6px_-2px_color-mix(in_oklab,var(--cn-ink)_30%,transparent)]">
          {t.newBooking}
        </span>
      ) : null}
    </li>
  );
}
