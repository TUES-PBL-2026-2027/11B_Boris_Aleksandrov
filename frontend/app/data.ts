// What the server sends, described piece by piece, and small helpers every screen uses.
import { send } from "./send";

export type Doctor = { id: number; name: string };
export type Service = Doctor & { minutes: number };
export type Patient = Doctor & { phone: string };
export type Faq = { id: number; question: string; answer: string };
export type Hours = {
  practitioner_id: number;
  weekday: number;
  opens: string;
  closes: string;
};
export type Catalog = {
  clinic: { name: string; approval_required: boolean; onboarded: boolean };
  today: string;
  doctors: Doctor[];
  services: Service[];
  links: { practitioner_id: number; service_id: number }[];
  hours: Hours[];
  breaks: Hours[];
  faq: Faq[];
};
export type Call = {
  id: number;
  received_at: string;
  seconds: number;
  summary: string | null;
  phone: string | null;
  patient_id: number | null;
  patient: string | null;
  // What came of the call: a booking, a callback task, or neither (a question answered).
  booked: boolean;
  callback: boolean;
};
export type Task = {
  id: number;
  note: string;
  phone: string | null;
  done: boolean;
  // "callback": the assistant promised a call back; "administrative": e.g. a demo request.
  kind: "callback" | "administrative";
  created_at: string;
};
export type Activity = {
  patients: Patient[];
  tasks: Task[];
  calls: Call[];
  appointments: number;
  callCount: number;
  pending: number;
};
export type Visit = {
  reference: string;
  date: string;
  start: string;
  finish: string;
  doctor: string;
  patient_id: number;
  patient: string;
  phone: string;
  service: string;
  status: string;
  // Booked by the voice assistant; SMS reminder already sent.
  by_phone: boolean;
  reminded: boolean;
};
// GET patients/{id}
export type Profile = { patient: Patient; visits: Visit[]; calls: Call[] };
// GET free?day=: start times for each doctor's shortest service.
export type Free = {
  practitioner_id: number;
  doctor: string;
  service_id: number;
  minutes: number;
  slots: string[];
};
// What the book and move endpoints answer.
export type Receipt = { reference: string; start: string; status: string };
// "Change this on the server." Answers true when it worked.
export type Mutate = (
  path: string,
  data?: object,
  method?: string,
) => Promise<boolean>;

// Monday is 1, as in the database.
export const weekdays = [
  "",
  "Понеделник",
  "Вторник",
  "Сряда",
  "Четвъртък",
  "Петък",
  "Събота",
  "Неделя",
];
const dayShort = ["нд", "пн", "вт", "ср", "чт", "пт", "сб"];
const dayLong = [
  "неделя",
  "понеделник",
  "вторник",
  "сряда",
  "четвъртък",
  "петък",
  "събота",
];
const monthShort = [
  "яну",
  "фев",
  "мар",
  "апр",
  "май",
  "юни",
  "юли",
  "авг",
  "сеп",
  "окт",
  "ное",
  "дек",
];
export const months = [
  "януари",
  "февруари",
  "март",
  "април",
  "май",
  "юни",
  "юли",
  "август",
  "септември",
  "октомври",
  "ноември",
  "декември",
];
export const labels: Record<string, string> = {
  pending: "Чака потвърждение",
  confirmed: "Потвърден",
  cancelled: "Отменен",
  completed: "Завършен",
  rescheduled: "Преместен",
};

// The API answers in English; the screen speaks Bulgarian.
export class ApiError extends Error {
  status: number;
  alternatives: string[];
  constructor(message: string, status: number, alternatives: string[] = []) {
    super(message);
    this.status = status;
    this.alternatives = alternatives;
  }
}
// Every answer of a server has a number. Here each bad number gets words a person understands.
const messages: Record<number, string> = {
  400: "Проверете въведените данни.",
  401: "Грешен имейл или парола.",
  404: "Записът не е намерен. Може би вече е променен.",
  409: "Не може: записът е свързан с други данни.",
};
const READ_TIMEOUT_MS = 10_000;
const serverOff = "Сървърът на клиниката е изключен. Опитайте по-късно.";
// The postman: takes a question to the server and brings back the answer. Without data it only reads.
export function api<T>(key: string, path: string): Promise<T>;
export function api(
  key: string,
  path: string,
  data: object | undefined,
  method: string,
): Promise<unknown>;
export async function api(
  key: string,
  path: string,
  data?: object,
  method = "GET",
): Promise<unknown> {
  let response: Response;
  try {
    response = await send("/api/staff/" + path, {
      method,
      cache: "no-store",
      headers: {
        Authorization: "Basic " + key,
        "Content-Type": "application/json",
        "X-Staff-Action": "1",
      },
      body: data === undefined ? undefined : JSON.stringify(data),
      // Reads only: a change that is cut off may still have been saved.
      signal: method === "GET" ? AbortSignal.timeout(READ_TIMEOUT_MS) : undefined,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "TimeoutError") throw new ApiError(serverOff, 0);
    throw new ApiError("Няма връзка със сървъра. Опитайте отново.", 0);
  }
  const body = await response.text();
  // An HTML 404 or a 502+ comes from a proxy in front of the API: the API itself is off.
  const html = response.headers.get("Content-Type")?.includes("text/html");
  if (response.status >= 502 || (response.status === 404 && html))
    throw new ApiError(serverOff, 0);
  if (!response.ok) {
    let alternatives: string[] = [];
    try {
      alternatives = JSON.parse(body).alternatives ?? [];
    } catch {
      /* An empty response has no detail. */
    }
    const message = alternatives.length
      ? "Този час вече е зает."
      : (messages[response.status] ?? "Нещо се обърка. Опитайте отново.");
    throw new ApiError(message, response.status, alternatives);
  }
  return body ? JSON.parse(body) : undefined;
}

// Dates travel as "YYYY-MM-DD" strings; noon UTC keeps day arithmetic clear of DST.
const utc = (day: string) => new Date(day + "T12:00:00Z");
export function addDays(day: string, n: number) {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function monday(day: string) {
  return addDays(day, 1 - (utc(day).getUTCDay() || 7));
}
// 1 = Monday … 7 = Sunday
export const weekday = (day: string) => utc(day).getUTCDay() || 7;
// Sofia wall-clock date and time of an instant, whatever the browser's zone.
export function sofia(at = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}
export const sofiaDate = () => sofia().day;
// "вт, 22 дек"
export function shortDate(day: string) {
  const d = utc(day);
  return `${dayShort[d.getUTCDay()]}, ${d.getUTCDate()} ${monthShort[d.getUTCMonth()]}`;
}
// "вторник, 22 декември"
export function longDate(day: string) {
  const d = utc(day);
  return `${dayLong[d.getUTCDay()]}, ${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}
export const dayName = (day: string) => dayShort[utc(day).getUTCDay()];
export const dayNumber = (day: string) => utc(day).getUTCDate();
// "21 – 27 дек 2026", or "28 дек – 3 яну 2027" across months.
export function weekTitle(first: string, last: string) {
  const a = utc(first),
    b = utc(last);
  const start =
    a.getUTCMonth() === b.getUTCMonth()
      ? a.getUTCDate()
      : `${a.getUTCDate()} ${monthShort[a.getUTCMonth()]}`;
  return `${start} – ${b.getUTCDate()} ${monthShort[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
}
export const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const clock = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
// Each doctor keeps one colour across the calendar, chips and lists.
const palette = ["#E0245E", "#4F46E5", "#0E8A7E", "#C2410C", "#7C3AED", "#2563EB"];
export function colorOf(catalog: Catalog, doctor: string | number) {
  const i = catalog.doctors.findIndex((d) =>
    typeof doctor === "number" ? d.id === doctor : d.name === doctor,
  );
  return palette[Math.max(i, 0) % palette.length];
}

// "Мария Георгиева" -> "МГ"
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
// 95 -> "1:35"
export const duration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
// "след 25 мин", "след 1 ч 10 мин"
export function until(from: number, to: number) {
  const m = Math.max(to - from, 0);
  return m < 60 ? m + " мин" : Math.floor(m / 60) + " ч" + (m % 60 ? " " + (m % 60) + " мин" : "");
}
// Phone numbers are typed in many ways; compare digits only, with +359 read as 0.
export const digits = (phone: string) => phone.replace(/^\+359/, "0").replace(/\D/g, "");
export function matchesPatient(p: { name: string; phone: string }, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const d = digits(q);
  return p.name.toLowerCase().includes(q) || (d.length >= 3 && digits(p.phone).includes(d));
}
