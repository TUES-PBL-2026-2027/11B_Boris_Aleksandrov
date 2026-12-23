"use client";
import { useEffect, useRef } from "react";

const stats = [
  { value: 24, suffix: "/7", label: "Приемане на обаждания" },
  { value: 3, prefix: "до ", label: "Свободни часа в отговор" },
  { value: 15, suffix: " мин", label: "Стъпка между началните часове" },
  { value: 2, label: "Режима на потвърждение" },
];

const COUNT_MS = 1200;
// Numbers that count up once when you reach them. People who turned animations off see the final number.
export default function Stats() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nums = [...el.querySelectorAll<HTMLElement>("[data-to]")];
    if (el.getBoundingClientRect().top < innerHeight) return; // already visible: leave the final values
    nums.forEach(n => { n.textContent = "0"; });
    let frame = 0;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      seen.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min((now - start) / COUNT_MS, 1);
        const eased = 1 - Math.pow(1 - t, 4);
        nums.forEach(n => { n.textContent = String(Math.round(Number(n.dataset.to) * eased)); });
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { rootMargin: "0px 0px -15% 0px" });
    seen.observe(el);
    return () => { seen.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  return <section className="lp-stats" ref={root} aria-label="CallNine в числа">
    <dl className="lp-wrap lp-stats-grid">
      {stats.map(s => <div key={s.label}>
        <dt>{s.label}</dt>
        <dd>{s.prefix && <span className="lp-stat-affix">{s.prefix}</span>}<span data-to={s.value}>{s.value}</span>{s.suffix}</dd>
      </div>)}
    </dl>
  </section>;
}
