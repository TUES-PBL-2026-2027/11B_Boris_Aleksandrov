import { type Catalog, type Receipt } from "./api";
import { calendarFile, longDate, time } from "./dates";

// The last step: "your visit is saved", with the code.
export default function DoneStep({ receipt, again }: { receipt: Receipt; again: () => void }) {
  return (
    <div className="done">
      <svg className="tick" viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 14-16" />
      </svg>
      <p className="when">{longDate(receipt.start)}, {time(receipt.start)} ч.</p>
      <p className="what">{receipt.service} при {receipt.doctor}</p>
      <p className={`msg ${receipt.status}`}>
        {receipt.status === "pending" ? "Часът чака потвърждение от клиниката. Ще ви се обадим." : "Часът е потвърден. Очакваме ви!"}
      </p>
      <p className="label">Вашият код</p>
      <p className="code" aria-label={"Код " + receipt.reference.split("").join(" ")}>{receipt.reference}</p>
      <p className="hint">Запишете го. С кода и телефона си можете да преместите или отмените часа.</p>
      <a className="link" href={`/visit?code=${receipt.reference}`}>Управлявайте часа си</a>
      <button type="button" className="link" onClick={again}>Запиши още един час</button>
    </div>
  );
}

type DownloadProps = { receipt: Receipt; service: Catalog["services"][number]; clinic: string };

// Saves the visit as an .ics file, which every calendar app can open.
export function DownloadButton({ receipt, service, clinic }: DownloadProps) {
  function download() {
    const file = calendarFile(receipt.start, service.minutes, `${service.name} - ${clinic}`, clinic);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
    link.download = "chas.ics";
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return <button type="button" className="submit" onClick={download}>Добави в календара</button>;
}
