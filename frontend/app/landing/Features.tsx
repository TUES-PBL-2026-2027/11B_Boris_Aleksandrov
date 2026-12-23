"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

const features: { title: string; text: string; visual: ReactNode }[] = [
  {
    title: "Отговаря на всяко обаждане, 24/7",
    text: "По време на преглед, в обедната почивка или в 22:00. Нина вдига веднага, говори на български и никой пациент не чува „заето“.",
    visual: <div className="fv fv-log">
      <small>Обаждания · снощи</small>
      {[["21:40", "Записан час", "Георги В.", "ok"], ["22:15", "Въпрос за цена", "Отговорено", "info"], ["23:02", "Преместен час", "Мария Д.", "ok"], ["07:05", "Обратно обаждане", "Задача за екипа", "warn"]].map(([time, what, who, tone]) =>
        <div key={time} className="fv-row"><time>{time}</time><b>{what}</b><span className={`fv-chip ${tone}`}>{who}</span></div>)}
    </div>,
  },
  {
    title: "Записва директно в календара",
    text: "Асистентът вижда работното време, почивките и продължителността на всяка услуга. Преди да потвърди, графикът проверява часа още веднъж.",
    visual: <div className="fv fv-cal">
      <small>Понеделник, 23 ноември · д-р Иванова</small>
      {["09:00", "09:30", "10:00", "10:30", "11:00"].map((time, i) => <div key={time} className="fv-slot">
        <time>{time}</time>
        {i === 1 ? <span className="fv-booked"><b>Георги Василев</b>Преглед · записан от Нина</span>
          : i === 2 || i === 3 ? <span className="fv-busy">Почистване · Е. Николова</span> : <span className="fv-free">Свободно</span>}
      </div>)}
    </div>,
  },
  {
    title: "Потвърждава и напомня с SMS",
    text: "Пациентът получава съобщение веднага след записа и напомняне ден преди посещението. По-малко празни столове, без ръчни обаждания.",
    visual: <div className="fv fv-phone">
      <small>Демо Дентал</small>
      <p className="fv-sms">Здравейте, Георги! Часът ви е в понеделник, 23.11, от 09:30 при д-р Иванова.</p>
      <p className="fv-sms">Напомняне: утре в 09:30 ви очакваме. Ако не можете да дойдете, обадете се и Нина ще премести часа.</p>
      <span className="fv-sms-time">Доставено · 18:00</span>
    </div>,
  },
  {
    title: "Табло за рецепцията",
    text: "Екипът вижда новите часове, заявките за одобрение и пациентите, които искат разговор с човек. Всичко остава отворено, докато някой не го приключи.",
    visual: <div className="fv fv-dash">
      <div className="fv-kpis">{[["12", "Часа днес"], ["3", "Нови заявки"], ["1", "За обаждане"]].map(([n, label]) =>
        <span key={label}><b>{n}</b>{label}</span>)}</div>
      {[["Одобрете часа на Калина Т.", "Избелване · Чт 13:00"], ["Обадете се на Петър С.", "Въпрос за първо посещение"]].map(([what, detail]) =>
        <div key={what} className="fv-task"><i /><span><b>{what}</b>{detail}</span></div>)}
    </div>,
  },
];

// A numbered list. On a wide screen the picture on the right stays in place and changes to match the
// item in the middle of the screen.
export default function Features() {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    const seen = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.i));
    }, { rootMargin: "-45% 0px -45% 0px" });
    items.current.forEach(item => item && seen.observe(item));
    return () => seen.disconnect();
  }, []);

  return <section id="how" className="lp-section lp-features" aria-labelledby="how-title">
    <div className="lp-wrap">
      <div className="lp-head">
        <p className="lp-eyebrow">Как работи</p>
        <h2 id="how-title">От обаждането до стола в кабинета</h2>
      </div>
      <div className="lp-features-grid">
        <ol className="lp-features-list">
          {features.map((f, i) => <li key={f.title} data-i={i} ref={el => { items.current[i] = el; }}
            className={i === active ? "is-active" : ""}>
            <span className="lp-num">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
              <div className="lp-feature-inline" aria-hidden="true">{f.visual}</div>
            </div>
          </li>)}
        </ol>
        <div className="lp-features-stage" aria-hidden="true">
          <div className="lp-stage-card">
            {features.map((f, i) => <div key={f.title} className={i === active ? "lp-stage-item is-active" : "lp-stage-item"}>{f.visual}</div>)}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
