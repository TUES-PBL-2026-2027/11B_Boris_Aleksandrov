// Types and clinic-time helpers for the demo calendar. All dates are computed
// in the clinic's timezone (not the tablet's), so the grid is right even when
// the tablet's own zone setting is wrong.

export type Appointment = {
  id: string;
  practitioner_id: string;
  service: string;
  first_name: string;
  start: string;
  end: string;
  status: string;
  by_ai: boolean;
  created_at: string;
};
export type Practitioner = { id: string; name: string };
export type Calendar = {
  clinic_name: string;
  timezone: string;
  today: string;
  practitioners: Practitioner[];
  appointments: Appointment[];
  newest_id: string | null;
};
export type View = "day" | "week";

const DAY_MS = 86_400_000;

export const addDays = (iso: string, n: number): string =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** Clinic-local calendar date (YYYY-MM-DD) and minutes since local midnight. */
export function clinicClock(tz: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return (at: Date | string) => {
    const p = Object.fromEntries(
      fmt.formatToParts(typeof at === "string" ? new Date(at) : at).map((x) => [x.type, x.value]),
    );
    return {
      date: `${p.year}-${p.month}-${p.day}`,
      minutes: Number(p.hour) * 60 + Number(p.minute),
    };
  };
}

export function formatters(tz: string) {
  return {
    time: new Intl.DateTimeFormat("bg-BG", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: tz,
    }),
    // Calendar dates (YYYY-MM-DD) are already clinic-local; format them at noon UTC.
    dayLong: new Intl.DateTimeFormat("bg-BG", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }),
    weekday: new Intl.DateTimeFormat("bg-BG", { weekday: "short", timeZone: "UTC" }),
    dayNum: new Intl.DateTimeFormat("bg-BG", { day: "numeric", timeZone: "UTC" }),
    dayMonth: new Intl.DateTimeFormat("bg-BG", { day: "numeric", month: "long", timeZone: "UTC" }),
    relative: new Intl.RelativeTimeFormat("bg-BG", { numeric: "auto" }),
  };
}
export type Fmt = ReturnType<typeof formatters>;

export const noon = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const capitalise = (s: string) => s.charAt(0).toLocaleUpperCase("bg-BG") + s.slice(1);
export const fill = (s: string, n: number) => s.replace("{n}", String(n));

export function ago(fmt: Fmt, fromIso: string, now: number): string {
  const s = Math.round((Date.parse(fromIso) - now) / 1000);
  if (s > -60) return fmt.relative.format(Math.min(s, 0), "second");
  if (s > -3600) return fmt.relative.format(Math.round(s / 60), "minute");
  return fmt.relative.format(Math.round(s / 3600), "hour");
}

/** Side-by-side lanes for bookings that overlap: lane index and lane count per id. */
export function lanes(items: { id: string; s: number; e: number }[]): Map<string, { lane: number; of: number }> {
  const out = new Map<string, { lane: number; of: number }>();
  let group: string[] = [];
  let ends: number[] = []; // end minute of the last booking in each lane
  let groupEnd = -Infinity;
  const close = () => {
    for (const id of group) out.get(id)!.of = ends.length;
    group = [];
    ends = [];
  };
  for (const x of [...items].sort((a, b) => a.s - b.s || a.e - b.e)) {
    if (x.s >= groupEnd) {
      close();
      groupEnd = -Infinity;
    }
    let lane = ends.findIndex((end) => end <= x.s);
    if (lane === -1) lane = ends.push(x.e) - 1;
    else ends[lane] = x.e;
    out.set(x.id, { lane, of: 0 });
    group.push(x.id);
    groupEnd = Math.max(groupEnd, x.e);
  }
  close();
  return out;
}
