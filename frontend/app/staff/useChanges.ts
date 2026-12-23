import { RefObject } from "react";
import { api, ApiError, Mutate, Receipt } from "../data";
import { Say } from "./Toasts";

const success: Record<string, string> = {
  confirm: "Часът е потвърден.",
  complete: "Часът е отбелязан като завършен.",
  done: "Задачата е отметната.",
  callback: "Задачата е добавена.",
};

type Options = {
  token: string;
  writing: RefObject<boolean>;
  logout: () => void;
  refresh: () => void;
  addOwn: (reference: string) => void;
  say: Say;
};

// Sends changes to the server, one at a time, and says what happened.
export function useChanges({ token, writing, logout, refresh, addOwn, say }: Options) {
  // After every change: read everything again and tell the user.
  function saved(result: unknown, text: string) {
    const reference = (result as Receipt | undefined)?.reference;
    if (reference) addOwn(reference);
    refresh();
    say(text);
  }

  const mutate: Mutate = async (path, data, method = "POST") => {
    // One at a time, like a door for one person. A second click waits outside.
    if (writing.current) return false;
    writing.current = true;
    try {
      const result = await api(token, path, data, method);
      saved(result, success[path.split("/")[0]!] ?? "Промените са запазени.");
      return true;
    } catch (e) {
      if ((e as ApiError).status === 401) logout();
      say((e as Error).message, "error");
      return false;
    } finally {
      writing.current = false;
    }
  };

  // "Потвърди всички": one request per visit, one refresh and one message at the end.
  async function confirmMany(references: string[]) {
    if (writing.current) return;
    writing.current = true;
    let confirmed = 0;
    for (const reference of references) {
      try {
        await api(token, "confirm/" + reference, undefined, "POST");
        confirmed++;
      } catch (e) {
        if ((e as ApiError).status === 401) return logout();
        // Someone else changed this visit. The message below counts it.
      }
    }
    writing.current = false;
    refresh();
    if (confirmed === references.length) say(`Потвърдени: ${confirmed}.`);
    else
      say(`Потвърдени: ${confirmed} от ${references.length}. Останалите вече са променени.`, "error");
  }

  return { saved, mutate, confirmMany };
}
