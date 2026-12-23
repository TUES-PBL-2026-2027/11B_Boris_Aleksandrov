import { useEffect, useState } from "react";
import { Visit } from "../data";
import { Icon } from "./ui";

const CALL_MS = 10_000;
const NORMAL_MS = 4_000;

// "live" is news from a phone call.
type Kind = "error" | "live";
type Toast = { id: number; text: string; kind?: Kind; visit?: Visit };
export type Say = (text: string, kind?: Kind, visit?: Visit) => void;

// Remembers which message is on screen and takes it away after a while.
export function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const say: Say = (text, kind, visit) => setToast({ id: Date.now(), text, kind, visit });
  // Toasts leave on their own; errors stay until the next action.
  useEffect(() => {
    if (!toast || toast.kind === "error") return;
    const timer = setTimeout(() => setToast(null), toast.kind === "live" ? CALL_MS : NORMAL_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  return {
    toast,
    say,
    dismiss: () => setToast(null),
    dismissError: () => setToast((t) => (t?.kind === "error" ? null : t)),
  };
}

type Props = { toast: Toast | null; dismiss: () => void; open: (visit: Visit) => void };

// The small message that pops up like toast from a toaster.
export default function Toasts({ toast, dismiss, open }: Props) {
  const visit = toast?.visit;
  return (
    <div className="toasts" aria-live="polite">
      {toast && (
        <div
          key={toast.id}
          className={"toast " + (toast.kind ?? "")}
          role={toast.kind === "error" ? "alert" : "status"}
        >
          {toast.kind === "live" && <Icon name="phone" />}
          {!toast.kind && <Icon name="check" size={18} />}
          <span>{toast.text}</span>
          {visit && (
            <button
              className="link"
              onClick={() => {
                open(visit);
                dismiss();
              }}
            >
              Покажи
            </button>
          )}
          <button className="iconButton" aria-label="Затвори известието" onClick={dismiss}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
