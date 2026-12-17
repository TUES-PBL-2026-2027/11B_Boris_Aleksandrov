"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import bg from "@locales/bg.json";
import mark from "../../../brand/logo/mark.svg";
import "./demo.css";
import { DayGrid } from "./DayGrid";
import { WeekList } from "./WeekList";
import { ChevronLeft, ChevronRight, MarkCurrent, PhoneIn } from "./icons";
import {
  type Appointment,
  type Calendar,
  type View,
  addDays,
  ago,
  capitalise,
  clinicClock,
  fill,
  formatters,
  noon,
} from "./lib";

// Tablet view for sales visits: read-only calendar of the demo clinic.
const t = bg.dashboard.demo;
const REFRESH_MS = 5000;
const DAYS_AHEAD = 14; // what the API returns after today
const FRESH_MS = 60 * 60_000; // on a reload, a booking younger than this still counts as new
const LOUD_MS = 90_000; // how long a live arrival stays solid raspberry
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-raspberry";

export default function CalendarView({token}: {token:string}) {
  const [data, setData] = useState<Calendar | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  // Phones open on the week list, which reads at 390 px; tablets on the day grid.
  const [view, setView] = useState<View>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches ? "week" : "day",
  );
  const [anchor, setAnchor] = useState<string | null>(null);
  // The booking shown as new. After the first load only a booking created
  // strictly later than any seen before counts, so newest_id moving backward
  // (a cancellation, a wipe, the midnight window) is never announced.
  const [arrived, setArrived] = useState<string | null>(null);
  // When a booking arrived live on this page (tablet clock, so a wrong clock
  // cannot hide the moment). A reload or first load starts settled.
  const [arrivedAt, setArrivedAt] = useState<number | null>(null);
  const lastCreated = useRef<number | undefined>(undefined);
  const inFlight = useRef(false);
  const generation = useRef(0);
  const viewRef = useRef<View>(view);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const refresh = useCallback(async (tok: string, gen: number) => {
    // One poll at a time, so responses can never land out of order.
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const r = await fetch("/api/calendar", {
        headers: { Authorization: tok },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });
      if (gen !== generation.current) return; // token changed meanwhile
      if (r.status === 401) {
        return setProblem(t.refused);
      }
      if (!r.ok) return setProblem(t.unavailable);
      const next = (await r.json()) as Calendar;
      if (gen !== generation.current) return;
      const newest = next.appointments.find((x) => x.id === next.newest_id);
      const created = newest ? Date.parse(newest.created_at) : -Infinity;
      const isNew =
        !!newest &&
        (lastCreated.current === undefined
          ? Date.now() - created < FRESH_MS
          : created > lastCreated.current);
      const live = lastCreated.current !== undefined;
      lastCreated.current = Math.max(lastCreated.current ?? -Infinity, created);
      if (newest && isNew) {
        // A call just booked something: bring its day on screen.
        const day = clinicClock(next.timezone)(newest.start).date;
        setAnchor((cur) => {
          const from = cur ?? next.today;
          const inWeek = day >= from && day <= addDays(from, 6);
          return viewRef.current === "week" && inWeek ? cur : day;
        });
        setArrived(newest.id);
        setArrivedAt(live ? Date.now() : null);
      }
      setData(next);
      setUpdatedAt(new Date());
      setProblem(null);
    } catch {
      if (gen === generation.current) setProblem(t.unavailable);
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const gen = ++generation.current;
    inFlight.current = false;
    const first = setTimeout(() => void refresh(token, gen), 0);
    const id = setInterval(() => void refresh(token, gen), REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [token, refresh]);

  if (problem === t.refused) return <Message text={t.refused} />;
  if (!data) return problem ? <Message text={problem} /> : <Skeleton />;

  const fmt = formatters(data.timezone);
  const clock = clinicClock(data.timezone);
  const now = updatedAt ?? new Date();
  const last = addDays(data.today, DAYS_AHEAD);
  // A week never runs past the feed, so no day beyond it reads as "free".
  const cap = view === "week" ? addDays(last, -6) : last;
  const wanted = anchor ?? data.today;
  const day = wanted > cap ? cap : wanted;
  const step = view === "day" ? 1 : 7;
  const days = view === "day" ? [day] : Array.from({ length: 7 }, (_, i) => addDays(day, i));

  const byDay = (d: string) =>
    data.appointments.filter((a) => clock(a.start).date === d).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const doctor = (id: string) => data.practitioners.find((p) => p.id === id)?.name ?? "";
  // Shown as new only while it is still the newest agent booking.
  const fresh = arrived && arrived === data.newest_id ? (data.appointments.find((a) => a.id === arrived) ?? null) : null;
  const loud = !!fresh && arrivedAt !== null && now.getTime() - arrivedAt < LOUD_MS;
  const aiToday = data.appointments.filter((a) => a.by_ai && clock(a.created_at).date === data.today).length;

  const title =
    view === "day"
      ? capitalise(fmt.dayLong.format(noon(day)))
      : noon(days[0]!).getUTCMonth() === noon(days[6]!).getUTCMonth()
        ? `${fmt.dayNum.format(noon(days[0]!))} – ${fmt.dayMonth.format(noon(days[6]!))}`
        : `${fmt.dayMonth.format(noon(days[0]!))} – ${fmt.dayMonth.format(noon(days[6]!))}`;
  const nowMin = day === data.today ? clock(now).minutes : null;

  return (
    <main className="cn-demo mx-auto flex h-full max-w-[1440px] flex-col gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
          <h1 className="min-w-0 truncate text-lg font-bold text-ink sm:text-xl">{data.clinic_name}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {/* The mark here explains the mark on the cards. */}
          <p className="flex items-center gap-1.5 text-sm font-semibold text-wine">
            <MarkCurrent className="h-4 w-auto shrink-0 text-raspberry" />
            {aiToday === 0 ? t.aiTodayNone : aiToday === 1 ? t.aiTodayOne : fill(t.aiTodayMany, aiToday)}
          </p>
          <Live updatedAt={updatedAt} offline={problem !== null} fmt={fmt} />
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <nav aria-label={t.title} className="flex items-center gap-1.5">
          <IconBtn
            label={view === "day" ? t.previousDay : t.previousWeek}
            disabled={day <= data.today}
            onClick={() => setAnchor(addDays(day, -step) < data.today ? data.today : addDays(day, -step))}
          >
            <ChevronLeft className="size-5" />
          </IconBtn>
          <button
            type="button"
            onClick={() => setAnchor(data.today)}
            aria-current={day === data.today ? "date" : undefined}
            className={`min-h-11 rounded-brand border border-line bg-white px-4 text-[15px] font-bold text-ink hover:border-wine/40 active:bg-paper ${FOCUS}`}
          >
            {t.today}
          </button>
          <IconBtn
            label={view === "day" ? t.nextDay : t.nextWeek}
            disabled={day >= cap}
            onClick={() => setAnchor(addDays(day, step) > cap ? cap : addDays(day, step))}
          >
            <ChevronRight className="size-5" />
          </IconBtn>
        </nav>
        <h2
          ref={titleRef}
          tabIndex={-1}
          className="min-w-0 text-xl font-bold text-ink outline-none max-sm:order-last max-sm:basis-full sm:flex-1 sm:basis-48 sm:text-2xl"
        >
          {title}
        </h2>
        <Segmented view={view} onChange={setView} />
      </div>

      <Strip
        appt={fresh}
        loud={loud}
        when={fresh ? `${capitalise(fmt.dayLong.format(noon(clock(fresh.start).date)))}, ${fmt.time.format(new Date(fresh.start))}` : ""}
        doctor={fresh ? doctor(fresh.practitioner_id) : ""}
        fmt={fmt}
        now={now.getTime()}
      />

      <div
        data-scroll
        className="cn-scroll relative min-h-0 flex-1 overflow-auto rounded-brand border border-line bg-white shadow-[0_10px_30px_-18px_color-mix(in_oklab,var(--cn-ink)_35%,transparent)]"
      >
        {view === "day" ? (
          <DayGrid
            key={day}
            day={day}
            practitioners={data.practitioners}
            appointments={byDay(day)}
            minutesOf={(iso) => clock(iso).minutes}
            nowMin={nowMin}
            freshId={fresh?.id ?? null}
            loud={loud}
            fmt={fmt}
          />
        ) : (
          <WeekList
            days={days}
            today={data.today}
            byDay={byDay}
            doctor={doctor}
            freshId={fresh?.id ?? null}
            loud={loud}
            nowMs={now.getTime()}
            fmt={fmt}
            onOpenDay={(d) => {
              setAnchor(d);
              setView("day");
              // The pressed header disappears with the week; keep focus on the page.
              requestAnimationFrame(() => titleRef.current?.focus());
            }}
          />
        )}
      </div>
    </main>
  );
}

function Live({ updatedAt, offline, fmt }: { updatedAt: Date | null; offline: boolean; fmt: ReturnType<typeof formatters> }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted">
      {/* Only the connection state is announced, not the 5 s clock. */}
      <span aria-live="polite" className="sr-only">
        {offline ? t.offline : ""}
      </span>
      <span
        aria-hidden="true"
        className={`size-2.5 rounded-full ${offline ? "bg-muted/50" : "cn-live-dot bg-raspberry"}`}
      />
      {offline ? (
        <span className="font-semibold text-wine">{t.offline}</span>
      ) : (
        <>
          <span className="font-bold text-ink">{t.live}</span>
          {updatedAt ? (
            <span className="tabular-nums max-lg:sr-only">
              {t.updated} {fmt.time.format(updatedAt)}
            </span>
          ) : null}
        </>
      )}
    </p>
  );
}

type StripProps = {
  appt: Appointment | null;
  loud: boolean;
  when: string;
  doctor: string;
  fmt: ReturnType<typeof formatters>;
  now: number;
};
function Strip({ appt, loud, when, doctor, fmt, now }: StripProps) {
  // Fixed height in all states, so the grid never jumps when a call lands.
  // Solid raspberry only for the first 90 s; then it settles onto white.
  // The live line holds no relative time, so it is read once per booking.
  const at = doctor ? ` ${t.atDoctor} ${doctor}` : "";
  const box = "flex min-h-[4.5rem] items-center gap-3 rounded-brand px-4 py-2.5";
  return (
    <div className="min-h-[4.5rem]">
      <p aria-live="polite" className="sr-only">
        {appt ? `${t.justBooked}: ${when}. ${appt.first_name}, ${appt.service}${at}.` : ""}
      </p>
      {appt ? (
        <div
          key={appt.id}
          aria-hidden="true"
          className={
            loud
              ? `${box} cn-strip-in bg-raspberry text-white shadow-[0_8px_20px_-10px_color-mix(in_oklab,var(--cn-raspberry)_80%,transparent)]`
              : `${box} border border-line bg-white text-ink`
          }
        >
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-full ${loud ? "bg-white/15" : "bg-raspberry/10 text-raspberry"}`}
          >
            <PhoneIn className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={`text-[13px] font-semibold max-sm:hidden ${loud ? "text-white/90" : "text-muted"}`}>
              {t.justBooked}, {ago(fmt, appt.created_at, now)}
            </p>
            <p className={`truncate text-base font-bold leading-6 sm:text-lg ${loud ? "" : "text-raspberry"}`}>{when}</p>
            <p className={`truncate text-[15px] leading-5 ${loud ? "text-white/90" : "text-muted"}`}>
              <span className={`font-bold ${loud ? "text-white" : "text-ink"}`}>{appt.first_name}</span>, {appt.service}
              {at}
            </p>
          </div>
        </div>
      ) : (
        <div className={`${box} border border-dashed border-raspberry/35 bg-white/60`}>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-raspberry/10 text-raspberry">
            <PhoneIn className="size-5" />
          </span>
          <p className="text-[15px] font-medium text-muted max-sm:line-clamp-2">{t.idle}</p>
        </div>
      )}
    </div>
  );
}

function Segmented({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const opts: [View, string][] = [
    ["day", t.viewDay],
    ["week", t.viewWeek],
  ];
  return (
    <div role="group" aria-label={t.views} className="ml-auto flex rounded-brand border border-line bg-white p-1 sm:ml-0">
      {opts.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => onChange(v)}
          className={`min-h-11 rounded-[9px] px-3 sm:min-w-[5.5rem] sm:px-4 text-[15px] font-bold transition-colors duration-150 ${FOCUS} ${
            view === v ? "bg-ink text-white" : "text-muted hover:text-ink"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function IconBtn({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  // aria-disabled, not disabled: a focused button that reaches the end keeps focus.
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className={`grid size-11 place-items-center rounded-brand border border-line bg-white text-ink hover:border-wine/40 active:bg-paper aria-disabled:cursor-not-allowed aria-disabled:text-muted/40 aria-disabled:hover:border-line aria-disabled:active:bg-white ${FOCUS}`}
    >
      {children}
    </button>
  );
}

function Message({ text }: { text: string }) {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-5 p-6 text-center">
      <Image src={mark} alt="" unoptimized priority className="h-12 w-auto" />
      <p role="status" className="text-lg font-medium leading-7 text-ink">
        {text}
      </p>
    </main>
  );
}

function Skeleton() {
  const bar = "rounded-brand bg-line/70 motion-safe:animate-pulse";
  return (
    <main className="mx-auto flex h-full max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6" aria-busy="true">
      <p role="status" className="sr-only">
        {t.loading}
      </p>
      <div className="flex items-center gap-3">
        <Image src={mark} alt="" unoptimized priority className="h-8 w-auto" />
        <div className={`h-6 w-56 ${bar}`} />
      </div>
      <div className="flex items-center gap-2">
        <div className={`size-11 ${bar}`} />
        <div className={`h-11 w-20 ${bar}`} />
        <div className={`size-11 ${bar}`} />
        <div className={`ml-2 h-7 w-48 ${bar}`} />
      </div>
      <div className={`h-[4.5rem] ${bar}`} />
      <div className="grid min-h-0 flex-1 grid-cols-[3.5rem_1fr_1fr] gap-px overflow-hidden rounded-brand border border-line bg-white p-3">
        <div />
        {[0, 1].map((c) => (
          <div key={c} className="flex flex-col gap-3 px-2">
            <div className={`h-10 ${bar}`} />
            <div className={`mt-6 h-20 ${bar}`} />
            <div className={`h-12 ${bar}`} />
            <div className={`mt-10 h-24 ${bar}`} />
          </div>
        ))}
      </div>
    </main>
  );
}

