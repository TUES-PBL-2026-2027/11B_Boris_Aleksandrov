// What the patient has chosen so far. It is kept in the address (?service=&doctor=&day=), so a refresh keeps the place.
export type Choice = { service: number | null; doctor: number | "any" | null; day: string | null };

export const nothing: Choice = { service: null, doctor: null, day: null };

// Each answer needs the ones before it, and anything can be typed in an address.
export function readChoice(query: URLSearchParams): Choice {
  const service = Number(query.get("service")) || null;
  if (!service) return nothing;
  const doctor = query.get("doctor") === "any" ? "any" : Number(query.get("doctor")) || null;
  const day = query.get("day");
  return { service, doctor, day: doctor && day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null };
}

export function writeChoice({ service, doctor, day }: Choice): string {
  const query = new URLSearchParams();
  if (service) query.set("service", String(service));
  if (doctor) query.set("doctor", String(doctor));
  if (day) query.set("day", day);
  return query.size ? "?" + query : "";
}
