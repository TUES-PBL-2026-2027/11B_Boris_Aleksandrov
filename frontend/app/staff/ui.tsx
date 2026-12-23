import { ReactNode, useEffect, useRef, useState } from "react";
import { initials } from "../data";

// Small icons drawn with lines, so the app needs no icon package.
const paths: Record<string, string> = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  today: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 13v3l2 1",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  phone:
    "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  tasks: "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",
  settings:
    "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4",
  users:
    "M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0M4 20a6 6 0 0 1 12 0M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6",
  search: "M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14M16 16l4.5 4.5",
  plus: "M12 5v14M5 12h14",
  out: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  close: "M6 6l12 12M18 6 6 18",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 8 0 0 1 16 0",
  tag: "M3 12V4h8l10 10-8 8zM7.5 7.5h0",
  check: "M5 12l5 5L20 7",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  sidebar: "M4 5h16v14H4zM9 5v14",
  keyboard: "M3 7h18v10H3zM7 11h0M11 11h0M15 11h0M8 14h8",
  message: "M4 5h16v11H9l-5 4z",
  spark: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6",
  arrow: "M5 12h14M13 6l6 6-6 6",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 8v4l3 2",
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

// A window on top of the page. The browser's own <dialog> does the hard part: the keyboard stays inside
// and the page behind cannot be clicked.
// Esc closes it, and focus goes back to the button that opened it.
export function Dialog({
  title,
  onClose,
  children,
  kind = "modal",
  footer,
  head = true,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  kind?: "modal" | "drawer" | "palette";
  footer?: ReactNode;
  head?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    return () => opener?.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      className={kind}
      aria-label={title}
      // Esc: let React state close the dialog, not the browser.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A click on the dimmed backdrop lands on the <dialog> itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet">
        {head && (
          <header className="sheetHead">
            <h2>{title}</h2>
            <button
              type="button"
              className="iconButton"
              aria-label="Затвори"
              onClick={onClose}
            >
              <Icon name="close" />
            </button>
          </header>
        )}
        <div className="sheetBody">{children}</div>
        {footer && <footer className="sheetFoot">{footer}</footer>}
      </div>
    </dialog>
  );
}

// "Nothing here yet", with a picture and a hint.
export function Empty({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="emptyIcon">
        <Icon name={icon} size={24} />
      </span>
      <strong>{title}</strong>
      {children}
    </div>
  );
}

// Grey lines that hold the place until the data arrives.
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skeleton" aria-busy="true" aria-label="Зареждане">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

const COUNT_MS = 700;
// A number that rolls from its last value to the new one. Screen readers get the final value.
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return setShown(value);
    const began = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const p = Math.min((t - began) / COUNT_MS, 1);
      // ease-out cubic: fast start, soft landing
      setShown(Math.round(start + (value - start) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr">{value}</span>
    </>
  );
}

// A circle with the first letters of a name.
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  // Same name, same hue: patients are easier to tell apart at a glance.
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.38, ["--h" as string]: hash }}
    >
      {initials(name) || "?"}
    </span>
  );
}

// Keyboard key hint, e.g. <Kbd>N</Kbd>.
export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="kbd">{children}</kbd>;
