import { useEffect, useState } from "react";
import { sofia } from "../data";

const TICK_MS = 30_000;

// The clinic's time. It drives the now-line, the greeting and "next appointment".
export function useNow() {
  const [now, setNow] = useState(sofia);
  useEffect(() => {
    const timer = setInterval(() => setNow(sofia()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}
