import { send } from "../send";

// Small helper for the public booking API (no login needed).
export type Catalog = {
  clinic: { name: string; approval_required: boolean };
  doctors: { id: number; name: string }[];
  services: { id: number; name: string; minutes: number }[];
  links: { practitioner_id: number; service_id: number }[];
};

export type Receipt = { reference: string; status: "confirmed" | "pending"; start: string; doctor: string; service: string };

// "Someone was faster." Carries other free times to offer.
export class Taken extends Error {
  constructor(public alternatives: string[]) {
    super("taken");
  }
}

// The postman: asks the server and turns a bad answer into an error.
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await send("/api/public/" + path, init);
  const body = await response.json().catch(() => null);
  if (response.status === 409 && body?.alternatives) throw new Taken(body.alternatives);
  if (!response.ok) throw new Error(String(response.status));
  return body as T;
}

const READ_TIMEOUT_MS = 10_000;
// Reads give up when the clinic's laptop is off. Bookings do not: one that is cut off may still have been saved.
const read = () => ({ signal: AbortSignal.timeout(READ_TIMEOUT_MS) });
export const getCatalog = () => call<Catalog>("catalog", read());

export const getSlots = (service: number, doctor: number | null, day: string) =>
  call<string[]>(`slots?service=${service}&day=${day}` + (doctor ? `&practitioner=${doctor}` : ""), read());

export const book = (data: { service: number; practitioner: number | null; start: string; name: string; phone: string }) =>
  call<Receipt>("book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

// "My visit": the patient proves the visit with the 10-digit code and the phone used to book.
export type Visit = { reference: string; start: string; status: "confirmed" | "pending"; practitioner_id: number; service_id: number; doctor: string; service: string; minutes: number; clinic: string };
export type Changed = { reference: string; start: string; status: "confirmed" | "pending" | "cancelled" };

const post = (data: object): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
export const getVisit = (reference: string, phone: string) => call<Visit>("visit", post({ reference, phone }));
export const moveVisit = (reference: string, phone: string, start: string) => call<Changed>("move", post({ reference, phone, start }));
export const cancelVisit = (reference: string, phone: string) => call<Changed>("cancel", post({ reference, phone }));
