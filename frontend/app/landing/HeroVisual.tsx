"use client";
import { useEffect, useRef, type CSSProperties } from "react";

// The visits in the picture. A row is half an hour, from 08:00, and tone is the colour.
const visits = [
  { d: 1, s: 1, l: 2, name: "Елица Николова", svc: "Почистване", tone: "info" },
  { d: 1, s: 6, l: 2, name: "Иван Попов", svc: "Преглед", tone: "ok" },
  { d: 2, s: 2, l: 3, name: "София Костова", svc: "Пломба", tone: "warn" },
  { d: 2, s: 8, l: 2, name: "Петър Стоянов", svc: "Преглед", tone: "info" },
  { d: 3, s: 1, l: 2, name: "Мария Димова", svc: "Почистване", tone: "ok" },
  { d: 3, s: 5, l: 4, name: "Никола Илиев", svc: "Коренов канал", tone: "warn" },
  { d: 4, s: 3, l: 2, name: "Виктория Ангелова", svc: "Преглед", tone: "info" },
  { d: 4, s: 9, l: 2, name: "Калина Тодорова", svc: "Избелване", tone: "ok" },
  { d: 5, s: 2, l: 2, name: "Борис Генов", svc: "Преглед", tone: "info" },
  { d: 5, s: 6, l: 3, name: "Деси Маринова", svc: "Почистване", tone: "ok" },
];
const days = ["Пн 23", "Вт 24", "Ср 25", "Чт 26", "Пт 27"];
const hours = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00"];

// Only a picture of the app, not the real one. The cards float at different speeds as you scroll.
export default function HeroVisual() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    // Two numbers for the CSS: --p moves the cards; --t turns the monitor (0 is tilted, 1 faces you).
    const update = () => {
      frame = 0;
      el.style.setProperty("--p", String(Math.min(scrollY / innerHeight, 1)));
      const top = el.getBoundingClientRect().top;
      el.style.setProperty("--t", String(Math.min(Math.max((innerHeight - top) / innerHeight, 0), 1)));
    };
    update();
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    addEventListener("scroll", onScroll, { passive: true });
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);

  return <div className="lp-wrap lp-hero-visual" ref={root} aria-hidden="true">
    <div className="hv-monitor">
    <div className="hv-window">
      <div className="hv-app">
        <div className="hv-side">
          <b className="hv-logo" />
          {["Табло", "Календар", "Обаждания", "Задачи", "Настройки"].map((item, i) =>
            <span key={item} className={i === 1 ? "on" : ""}>{item}</span>)}
        </div>
        <div className="hv-main">
          <div className="hv-top">
            <strong>23 – 27 ноември</strong>
            <span className="hv-seg"><span>Ден</span><span className="on">Седмица</span><span>Месец</span></span>
          </div>
          <div className="hv-grid">
            <span />
            {days.map((day, i) => <b key={day} className={`hv-day d${i + 1}`}>{day}</b>)}
            {hours.map((hour, i) => <span key={hour} className="hv-hour" style={{ gridRow: `${i * 2 + 2} / span 2` }}>{hour}</span>)}
            {visits.map(v => <span key={v.name} className={`hv-ev ${v.tone} d${v.d}`}
              style={{ gridColumn: v.d + 1, gridRow: `${v.s + 1} / span ${v.l}` }}>
              <b>{v.name}</b>{v.svc}
            </span>)}
            <span className="hv-ev new d1" style={{ gridColumn: 2, gridRow: "5 / span 2" }}>
              <b>Георги Василев</b>Преглед · от Нина
            </span>
          </div>
        </div>
      </div>
    </div>
    <span className="hv-neck" /><span className="hv-base" />
    </div>

    <div className="hv-float hv-call" style={{ "--k": -60 } as CSSProperties}>
      <div className="hv-bob">
        <div className="hv-call-head">
          <span className="hv-avatar"><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" /></svg></span>
          <span><small>Входящо обаждане · 21:40</small><b>+359 88 *** ** 42</b></span>
        </div>
        <div className="hv-wave">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
        <p>„Имам свободни 09:30, 11:00 и 12:30. Кой час ви е удобен?“</p>
        <span className="hv-call-foot">Нина отговаря · 00:42</span>
      </div>
    </div>

    <div className="hv-float hv-toast" style={{ "--k": -110 } as CSSProperties}>
      <div className="hv-bob">
        <span className="hv-check"><svg viewBox="0 0 24 24"><path d="m6 12 4 4 8-9" /></svg></span>
        <span><b>Часът е записан</b><small>Пн 23.11 · 09:30 · SMS изпратен</small></span>
      </div>
    </div>
  </div>;
}
