import { RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import { Activity, api, ApiError, Catalog, Free, monday, sofia, Visit } from "../data";
import { View } from "./Calendar";

const REFRESH_MS = 5_000;
const HIGHLIGHT_MS = 12_000;

type Data = {
  catalog: Catalog;
  activity: Activity;
  range: string;
  visits: Visit[];
  upcoming: Visit[];
  free: Free[];
};
type Options = {
  token: string;
  day: string;
  view: View;
  paused: boolean;
  writing: RefObject<boolean>;
  logout: () => void;
  onCallBookings: (visits: Visit[]) => void;
};

// Asks five questions at the same time and waits for all the answers.
async function load(token: string, range: string): Promise<Data> {
  const today = sofia().day;
  const [catalog, activity, visits, upcoming, free] = await Promise.all([
    api<Catalog>(token, "catalog"),
    api<Activity>(token, "activity"),
    api<Visit[]>(token, range),
    api<Visit[]>(token, "day?days=31&day=" + today),
    api<Free[]>(token, "free?day=" + today),
  ]);
  return { catalog, activity, range, visits, upcoming, free };
}

// Everything the workspace shows. It is read again every 5 seconds, so bookings from phone calls appear.
export function useClinicData({ token, day, view, paused, writing, logout, onCallBookings }: Options) {
  const range = view === "week" ? "day?days=7&day=" + monday(day) : "day?day=" + day;
  const [data, setData] = useState<Data>();
  const [offline, setOffline] = useState(false);
  const [version, setVersion] = useState(0);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  // Codes already on screen; anything new after a refresh came from a call.
  const known = useRef<Set<string> | null>(null);
  const refresh = () => setVersion((v) => v + 1);

  function highlight(references: string[]) {
    setFresh((old) => new Set([...old, ...references]));
    setTimeout(
      () => setFresh((old) => new Set([...old].filter((r) => !references.includes(r)))),
      HIGHLIGHT_MS,
    );
  }
  // A visit made here is highlighted, but not announced as a phone booking.
  function addOwn(reference: string) {
    known.current?.add(reference);
    highlight([reference]);
  }

  const show = useEffectEvent((next: Data) => {
    setData(next);
    setOffline(false);
    const seen = known.current;
    const added = next.upcoming.filter(
      (v) => seen && !seen.has(v.reference) && v.status !== "cancelled",
    );
    known.current = new Set([...(seen ?? []), ...next.upcoming.map((v) => v.reference)]);
    if (!added.length) return;
    highlight(added.map((v) => v.reference));
    onCallBookings(added);
  });
  const fail = useEffectEvent((error: ApiError) => {
    // A saved sign-in stops working after a password change: go back to the login form.
    if (error.status === 401) logout();
    else setOffline(true);
  });
  useEffect(() => {
    // If the user moves on before the answer comes, live is false and the old answer is thrown away.
    let live = true;
    load(token, range).then(
      (next) => live && show(next),
      (error) => live && fail(error),
    );
    return () => {
      live = false;
    };
  }, [token, range, version]);

  useEffect(() => {
    if (paused) return;
    // Like an alarm clock that rings every 5 seconds. It is silent while the tab is hidden.
    const timer = setInterval(() => {
      if (!document.hidden && !writing.current) refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [paused, writing]);

  return {
    catalog: data?.catalog,
    activity: data?.activity,
    // Visits of another week are not shown while the new ones load.
    visits: data?.range === range ? data.visits : null,
    upcoming: data?.upcoming ?? [],
    free: data?.free ?? null,
    offline,
    version,
    fresh,
    refresh,
    addOwn,
  };
}
