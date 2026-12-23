import { useEffect, useEffectEvent } from "react";

type Shortcuts = {
  palette: () => void;
  newVisit: () => void;
  today: () => void;
  findPatient: () => void;
  help: () => void;
};

// Keyboard shortcuts. Ctrl/⌘+K works anywhere. Single letters rest while you type or a window is open.
export function useShortcuts(enabled: boolean, run: Shortcuts) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    const dialogOpen = !!document.querySelector("dialog[open]");
    if ((e.metaKey || e.ctrlKey) && key === "k") {
      e.preventDefault();
      if (!dialogOpen) run.palette();
      return;
    }
    const typing = (e.target as HTMLElement).closest("input, textarea, select, [contenteditable]");
    if (e.metaKey || e.ctrlKey || e.altKey || dialogOpen || typing) return;
    // The same physical keys with a Bulgarian layout.
    if (key === "n" || key === "н") run.newVisit();
    else if (key === "t" || key === "т") run.today();
    else if (key === "/") run.findPatient();
    else if (key === "?") run.help();
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    if (!enabled) return;
    const listener = (e: KeyboardEvent) => onKey(e);
    addEventListener("keydown", listener);
    return () => removeEventListener("keydown", listener);
  }, [enabled]);
}
