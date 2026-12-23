import { FormEvent, useState } from "react";
import { DoctorStep, PatientStep, Problem, ServiceStep, TimeStep } from "./BookingSteps";
import { api, ApiError, Catalog, Patient, Receipt, shortDate, sofiaDate } from "./data";
import type { Slot } from "./staff/Calendar";
import { Dialog } from "./staff/ui";
import { useFreeTimes } from "./useFreeTimes";

type Props = {
  token: string;
  catalog: Catalog;
  patients: Patient[];
  start: Slot;
  close: () => void;
  booked: (receipt: Receipt) => void;
};

// The "new visit" window: service, doctor, a free time, then the patient.
// It remembers the answers. How each question looks is in BookingSteps.tsx.
export default function Booking({ token, catalog, patients, start, close, booked }: Props) {
  const offers = (doctor: number, service: number) =>
    catalog.links.some((l) => l.practitioner_id === doctor && l.service_id === service);
  // Starts with the first service that the clicked doctor does.
  function firstService() {
    const fits = catalog.services.find((s) => !start.doctor || offers(start.doctor, s.id));
    return (fits ?? catalog.services[0])?.id ?? 0;
  }

  const [service, setService] = useState(firstService);
  const [choice, setChoice] = useState(start.doctor ?? 0);
  const [day, setDay] = useState(start.day < sofiaDate() ? sofiaDate() : start.day);
  // "Нов час" from a patient profile arrives with the patient filled in.
  const [person, setPerson] = useState({ name: start.patient?.name ?? "", phone: start.patient?.phone ?? "" });
  const [error, setError] = useState("");
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const doctors = catalog.doctors.filter((d) => offers(d.id, service));
  // The chosen doctor may not do the new service. Then the first one who does is taken.
  const doctor = (doctors.find((d) => d.id === choice) ?? doctors[0])?.id;
  const { slots, slot, setSlot, askAgain } = useFreeTimes({ token, service, doctor, day, start, onError: setError });

  function showProblem(text: string, others: string[] = []) {
    setError(text);
    setAlternatives(others);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!slot) return setError("Изберете свободен час.");
    setBusy(true);
    showProblem("");
    try {
      const visit = { practitioner: doctor, service, start: slot, ...person };
      booked((await api(token, "book", visit, "POST")) as Receipt);
    } catch (err) {
      const e = err as ApiError;
      showProblem(e.message, e.alternatives);
      askAgain(); // someone may have been faster, so the list is old
    } finally {
      setBusy(false);
    }
  }

  function chooseOther(other: string) {
    setDay(other.slice(0, 10));
    setSlot(other);
    showProblem("");
  }

  const serviceName = catalog.services.find((s) => s.id === service)?.name ?? "—";
  const footer = (
    <>
      <p className="summary">
        {serviceName}
        {slot && ` · ${shortDate(slot.slice(0, 10))}, ${slot.slice(11, 16)}`}
      </p>
      <button type="button" className="secondary" onClick={close}>
        Отказ
      </button>
      <button form="booking" disabled={busy}>
        {busy ? "Записване…" : "Запази часа"}
      </button>
    </>
  );

  return (
    <Dialog title="Нов час" onClose={close} footer={footer}>
      <form id="booking" className="booking" onSubmit={submit}>
        <ServiceStep services={catalog.services} value={service} pick={setService} />
        <DoctorStep catalog={catalog} doctors={doctors} value={doctor} pick={setChoice} />
        <TimeStep day={day} pickDay={setDay} slots={slots} slot={slot} pickSlot={setSlot} />
        <PatientStep patients={patients} person={person} change={setPerson} />
        {error && <Problem text={error} alternatives={alternatives} choose={chooseOther} />}
      </form>
    </Dialog>
  );
}
