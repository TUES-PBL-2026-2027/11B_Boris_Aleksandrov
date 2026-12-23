import { useEffect, useState } from "react";
import { api, ApiError } from "./data";
import type { Slot } from "./staff/Calendar";

type Options = {
  token: string;
  service: number;
  doctor?: number;
  day: string;
  start: Slot; // where in the calendar the user clicked
  onError: (text: string) => void;
};

// Asks the server: "When is this doctor free on this day?" It asks again when an answer above changes.
export function useFreeTimes({ token, service, doctor, day, start, onError }: Options) {
  const [slot, setSlot] = useState(""); // the time the user chose
  const [version, setVersion] = useState(0); // one more = ask the same question again
  // An answer is kept with its question. If the question has changed, the answer is old, so we are loading.
  const [answer, setAnswer] = useState({ question: "", list: [] as string[] });
  const question = `slots?day=${day}&service=${service}&practitioner=${doctor}#${version}`;

  useEffect(() => {
    if (!doctor) return;
    let wanted = true;
    // Keep the chosen time if it is still free. If not, take the time clicked in the calendar.
    function keepOrGuess(old: string, list: string[]) {
      if (list.includes(old)) return old;
      if (day !== start.day || !start.time) return "";
      return list.find((s) => s.slice(11, 16) >= start.time!) ?? "";
    }
    api<string[]>(token, question.split("#")[0]!)
      .then((list) => {
        if (!wanted) return;
        setAnswer({ question, list });
        setSlot((old) => keepOrGuess(old, list));
      })
      .catch((e: ApiError) => {
        if (!wanted) return;
        setAnswer({ question, list: [] });
        onError(e.message);
      });
    // The user moved on before the answer came, so nobody wants it any more.
    return () => {
      wanted = false;
    };
  }, [token, question, doctor, day, start, onError]);

  let slots: string[] | null = null; // null = still loading
  if (!doctor) slots = [];
  else if (answer.question === question) slots = answer.list;
  return { slots, slot, setSlot, askAgain: () => setVersion((v) => v + 1) };
}
