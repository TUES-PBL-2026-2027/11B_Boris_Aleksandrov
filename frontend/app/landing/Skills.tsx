"use client";
import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

const skills = [
  {
    tab: "Записване", title: "Записва нов час",
    text: "Пита за услуга и удобен ден, предлага до три свободни часа и повтаря избора, преди да го запише.",
    chat: [["patient", "Искам час за почистване в четвъртък."], ["agent", "В четвъртък д-р Петров има 10:00, 11:30 и 15:00. Кой час ви е удобен?"], ["patient", "11:30."]],
    result: "Записан · Чт 26.11 · 11:30",
  },
  {
    tab: "Преместване", title: "Мести час без риск",
    text: "Проверява името и телефона. Старият час се освобождава само когато новият е записан успешно.",
    chat: [["patient", "Може ли да преместя часа си от понеделник?"], ["agent", "Разбира се. Намерих ви: понеделник, 09:30 при д-р Иванова. В сряда имам 10:00 или 14:30."], ["patient", "Сряда в 14:30."]],
    result: "Преместен · Ср 25.11 · 14:30",
  },
  {
    tab: "Отмяна", title: "Отменя и освобождава часа",
    text: "Уточнява кое посещение отпада, потвърждава с пациента и веднага освобождава мястото в графика.",
    chat: [["patient", "Трябва да отменя утрешния си час."], ["agent", "Имате преглед утре в 12:30. Да го отменя ли?"], ["patient", "Да, благодаря."]],
    result: "Отменен · мястото е свободно",
  },
  {
    tab: "Обратно обаждане", title: "Предава разговора на човек",
    text: "Когато пациентът иска да говори с някого от екипа, асистентът оставя телефон и кратко резюме като задача.",
    chat: [["patient", "Бих искал да говоря с лекаря за моя случай."], ["agent", "Ще предам на екипа. Да ви потърсят ли на номера, от който звъните?"], ["patient", "Да, моля."]],
    result: "Задача: обратно обаждане",
  },
  {
    tab: "Въпроси", title: "Отговаря на въпроси",
    text: "За цени, работно време, адрес и паркиране, по информацията, която сте въвели. За медицински съвет насочва към лекар.",
    chat: [["patient", "Колко струва почистване на зъбен камък?"], ["agent", "Почистването е 40 € и отнема около 45 минути. Да ви запиша ли час?"]],
    result: "Отговорено от настройките",
  },
];

// WAI-ARIA tabs: arrow keys, Home and End move between tabs; the indicator slides with transform only.
export default function Skills() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [bar, setBar] = useState({ x: 0, w: 0 });

  useLayoutEffect(() => {
    const place = () => { const t = tabs.current[active]; if (t) setBar({ x: t.offsetLeft, w: t.offsetWidth }); };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [active]);

  function onKey(event: KeyboardEvent) {
    const last = skills.length - 1;
    const next = { ArrowRight: active === last ? 0 : active + 1, ArrowLeft: active === 0 ? last : active - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
    tabs.current[next]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  const skill = skills[active]!;
  return <section className="lp-section lp-skills" aria-labelledby="skills-title">
    <div className="lp-wrap">
      <div className="lp-head lp-head-center">
        <p className="lp-eyebrow">Разговори</p>
        <h2 id="skills-title">Какво прави асистентът</h2>
      </div>
      <div className="lp-tabs-scroll">
        <div className="lp-tabs" role="tablist" aria-label="Задачи на асистента" onKeyDown={onKey}
          style={{ "--x": `${bar.x}px`, "--w": bar.w } as CSSProperties}>
          <span className="lp-tab-bar" aria-hidden="true" data-ready={bar.w > 0 || undefined} />
          {skills.map((s, i) => <button key={s.tab} ref={el => { tabs.current[i] = el; }} role="tab" type="button"
            id={`skill-tab-${i}`} aria-selected={i === active} aria-controls="skill-panel" tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}>{s.tab}</button>)}
        </div>
      </div>
      <div id="skill-panel" role="tabpanel" aria-labelledby={`skill-tab-${active}`} tabIndex={0} className="lp-skill" key={active}>
        <div className="lp-skill-copy">
          <h3>{skill.title}</h3>
          <p>{skill.text}</p>
          <span className="lp-skill-result"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-9" /></svg>{skill.result}</span>
        </div>
        <ol className="lp-chat" aria-label="Примерен разговор">
          {skill.chat.map(([who, line], i) => <li key={i} className={who} style={{ "--i": i } as CSSProperties}>
            <b>{who === "agent" ? "Нина" : "Пациент"}</b>{line}
          </li>)}
        </ol>
      </div>
    </div>
  </section>;
}
