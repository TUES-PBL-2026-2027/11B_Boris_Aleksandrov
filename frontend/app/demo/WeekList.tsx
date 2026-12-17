"use client";

import { useEffect, useRef } from "react";
import bg from "@locales/bg.json";
import { MarkCurrent } from "./icons";
import { type Appointment, type Fmt, fill, noon } from "./lib";

const t = bg.dashboard.demo;
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-raspberry";

// "д-р Мария Иванова" -> "д-р Иванова": enough to tell two doctors apart.
const shortDoctor = (name: string) => {
  const parts = name.split(/\s+/);
  return parts.length > 2 && parts[0] === "д-р" ? `${parts[0]} ${parts.at(-1)}` : name;
};

type Props = {
  days: string[];
  today: string;
  byDay: (d: string) => Appointment[];
  doctor: (id: string) => string;
  freshId: string | null;
  loud: boolean; // the fresh booking arrived live less than 90 s ago
  nowMs: number;
  fmt: Fmt;
  onOpenDay: (d: string) => void;
};

export function WeekList({ days, today, byDay, doctor, freshId, loud, nowMs, fmt, onOpenDay }: Props) {
  // Open on the new booking and on today's next booking, so the top edge
  // falls between cards (scroll-margin clears the sticky day header). On
  // landscape each day scrolls on its own, so both apply; stacked, the days
  // share one scroll and the new booking wins.
  const freshTarget = days.flatMap(byDay).find((a) => a.id === freshId)?.id;
  const nowTarget = days.includes(today) ? byDay(today).find((a) => Date.parse(a.end) > nowMs)?.id : undefined;
  const targets = new Set([freshTarget, nowTarget].filter((x): x is string => !!x));
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = root.current?.closest<HTMLElement>("[data-scroll]");
    const els = [...(root.current?.querySelectorAll<HTMLElement>("[data-target]") ?? [])];
    const perDay = window.matchMedia("(min-width: 1024px)").matches;
    box?.scrollTo({ top: 0 });
    // Stacked, the new booking wins over today's next one.
    const first = els.find((el) => el.dataset.target === "fresh") ?? els[0];
    for (const el of perDay ? els : first ? [first] : []) el.scrollIntoView({ block: "start", inline: "nearest" });
    // Only when the week or the new booking changes, not on every refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0], freshId]);

  return (
    <div ref={root} className="grid lg:h-full grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-7 lg:divide-x">
      {days.map((d) => {
        const items = byDay(d);
        const isToday = d === today;
        const date = noon(d);
        return (
          <section key={d} aria-label={fmt.dayLong.format(date)} className="cn-scroll flex min-w-0 flex-col sm:border-b sm:border-line lg:min-h-0 lg:overflow-y-auto lg:border-b-0">
            <button
              type="button"
              onClick={() => onOpenDay(d)}
              aria-label={`${t.openDay}: ${fmt.dayLong.format(date)}`}
              className={`sticky top-0 z-10 flex min-h-14 items-center gap-3 border-b border-line bg-white px-3 py-2 text-left hover:bg-paper lg:flex-col lg:items-start lg:gap-0 ${FOCUS} focus-visible:-outline-offset-2`}
            >
              <span className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold tabular-nums leading-7 ${isToday ? "text-raspberry" : "text-ink"}`}>
                  {date.getUTCDate()}
                </span>
                <span className={`text-sm font-semibold ${isToday ? "text-raspberry" : "text-muted"}`}>
                  {isToday ? t.today : fmt.weekday.format(date)}
                </span>
              </span>
              <span className="ml-auto text-[13px] text-muted lg:ml-0">
                {items.length === 0 ? t.free : items.length === 1 ? t.countOne : fill(t.countMany, items.length)}
              </span>
            </button>
            {items.length ? (
              <ul className="flex flex-col gap-1.5 px-2 pb-3 pt-1 lg:pt-2">
                {items.map((a) => (
                  <Row
                    key={a.id}
                    a={a}
                    doctor={shortDoctor(doctor(a.practitioner_id))}
                    loud={loud && a.id === freshId}
                    target={a.id === freshTarget ? "fresh" : targets.has(a.id) ? "now" : undefined}
                    fmt={fmt}
                  />
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

type RowProps = { a: Appointment; doctor: string; loud: boolean; target?: "fresh" | "now"; fmt: Fmt };
function Row({ a, doctor, loud, target, fmt }: RowProps) {
  const tone = loud
    ? "cn-new border-raspberry bg-raspberry text-white"
    : a.by_ai
      ? "border-raspberry/20 bg-[color-mix(in_oklab,var(--cn-raspberry)_6%,white)] text-ink"
      : "border-line bg-paper text-ink";
  const sub = loud ? "text-white/90" : "text-muted";
  return (
    <li data-target={target} className={`relative scroll-mt-[3.75rem] rounded-[10px] border px-2.5 py-1.5 ${tone}`}>
      <p className="flex items-center gap-1.5 text-[13px] font-bold leading-5">
        <span className={`tabular-nums ${loud ? "text-white" : "text-wine"}`}>{fmt.time.format(new Date(a.start))}</span>
        <span className="min-w-0 truncate">{a.first_name}</span>
        {a.by_ai ? (
          <span className={`ml-auto shrink-0 ${loud ? "text-white" : "text-raspberry"}`} title={t.byAi}>
            <MarkCurrent className="h-3.5 w-auto" />
            <span className="sr-only">{t.byAi}</span>
          </span>
        ) : null}
      </p>
      <p className={`line-clamp-2 text-xs leading-4 ${sub}`}>{a.service}</p>
      {doctor ? <p className={`truncate text-xs leading-4 ${sub}`}>{doctor}</p> : null}
      {loud ? (
        <span className="mt-1 inline-block rounded-full bg-white px-2 py-0.5 text-xs font-bold leading-4 text-raspberry">
          {t.newBooking}
        </span>
      ) : null}
    </li>
  );
}
