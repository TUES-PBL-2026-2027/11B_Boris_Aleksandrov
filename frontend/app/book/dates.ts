// Small helpers for dates. "2026-12-28T09:15:00" is what the clock on the clinic's wall shows, so a
// patient abroad sees the same time. Only the calendar file needs the exact moment.
export const SOFIA = "Europe/Sofia";
const MONTHS = ["януари", "февруари", "март", "април", "май", "юни", "юли", "август", "септември", "октомври", "ноември", "декември"];
const WEEKDAYS = ["неделя", "понеделник", "вторник", "сряда", "четвъртък", "петък", "събота"];

export const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
export const monthName = (y: number, m: number) => `${MONTHS[m]} ${y}`;
export const time = (slot: string) => slot.slice(11, 16);

// Today in Sofia as YYYY-MM-DD.
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: SOFIA }).format(new Date());

export function addDays(day: string, n: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function longDate(day: string) {
  const d = new Date(day.slice(0, 10) + "T12:00:00Z");
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

const SHORT = ["нд", "пн", "вт", "ср", "чт", "пт", "сб"];
export function shortDate(day: string) {
  const d = new Date(day.slice(0, 10) + "T12:00:00Z");
  return `${SHORT[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]!.slice(0, 3)}`;
}

// The squares of a month, from Monday: first the empty ones (null), then the days.
export function monthDays(y: number, m: number): (string | null)[] {
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => iso(y, m, i + 1))];
}

// The exact moment when the clock in Sofia shows this time. The second step corrects summer time.
function sofiaToUtc(local: string) {
  const [y = 0, mo = 1, da = 1, h = 0, mi = 0] = local.split(/[-T:]/).map(Number);
  const wall = Date.UTC(y, mo - 1, da, h, mi);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: SOFIA, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(wall));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(wall - (shown - wall));
}

// A one-event calendar file (.ics) the patient can open in any calendar app.
export function calendarFile(start: string, minutes: number, title: string, place: string) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const from = sofiaToUtc(start);
  const to = new Date(from.getTime() + minutes * 60000);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CallNine//BG", "BEGIN:VEVENT",
    `UID:${stamp(from)}-${Math.random().toString(36).slice(2)}@callnine`,
    `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(from)}`, `DTEND:${stamp(to)}`,
    `SUMMARY:${title}`, `LOCATION:${place}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}
