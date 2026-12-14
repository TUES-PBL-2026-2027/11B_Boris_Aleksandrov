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
export type Activity = {
  patients: Patient[];
  tasks: { id: number; note: string; phone: string; done: boolean }[];
  calls: {
    id: number;
    received_at: string;
    seconds: number;
    summary: string | null;
  }[];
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
  patient: string;
  phone: string;
  service: string;
  status: string;
};
export type Mutate = (
  path: string,
  data?: object,
  method?: string,
) => Promise<boolean>;
export const weekdays = [
  "",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const labels: Record<string, string> = {
  pending: "Awaiting approval",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  rescheduled: "Moved",
};
export function sofiaDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"]
    .map((type) => parts.find((p) => p.type === type)?.value)
    .join("-");
}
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
  const response = await fetch("/api/staff/" + path, {
    method,
    cache: "no-store",
    headers: {
      Authorization: "Basic " + key,
      "Content-Type": "application/json",
      "X-Staff-Action": "1",
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const body = await response.text();
  if (!response.ok) {
    let message =
      response.status === 401
        ? "Wrong username or password."
        : "The request failed.";
    try {
      const error = JSON.parse(body);
      if (error.error && response.status === 409) message = error.error;
      if (error.alternatives?.length)
        message +=
          " Free times: " +
          error.alternatives.map((s: string) => s.slice(11, 16)).join(", ");
      if (response.status === 400) message = "Check the details you entered.";
    } catch {
      /* An empty response has no detail. */
    }
    throw new Error(message);
  }
  return body ? JSON.parse(body) : undefined;
}
export function addDays(day: string, n: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function monday(day: string) {
  return addDays(day, 1 - (new Date(day + "T12:00:00Z").getUTCDay() || 7));
}
export function longDate(day: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(day + "T12:00:00Z"));
}
