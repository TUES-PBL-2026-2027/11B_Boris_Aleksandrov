"use client";
import { useState } from "react";

const questions = [
  ["Какво става, ако желаният час е зает?", "CallNine проверява графика и предлага до три други възможности. Ако междувременно някой заеме избрания час, асистентът търси отново."],
  ["Можем ли да проверим заявките преди потвърждение?", "Да. В настройките изберете потвърждение от служител. Часът остава зает, докато екипът вземе решение."],
  ["Какво е нужно, за да започнем?", "Посочвате клиниката, лекарите и услугите с тяхната продължителност. След това задавате работните дни и почивките на всеки лекар."],
  ["Може ли пациент да премести или отмени час?", "Да. Асистентът проверява името и телефона и уточнява за кое посещение става дума. При преместване старият час се освобождава само ако новият бъде записан успешно."],
  ["На какви други въпроси отговаря асистентът?", "На въпроси, за които сте предоставили информация, например за цени, работно време, адрес и паркиране. За медицинска консултация пациентът трябва да говори с лекар."],
  ["Ако пациентът предпочита да говори с човек?", "Асистентът оставя телефон и кратко резюме в „Обаждания“. Екипът вижда отворената задача и я приключва, след като върне обаждането."],
];

// Questions like drawers: a click opens the answer. aria-expanded tells a screen reader if it is open.
export default function Faq() {
  const [open, setOpen] = useState(0);
  return <section id="faq" className="lp-section lp-faq" aria-labelledby="faq-title">
    <div className="lp-wrap lp-faq-grid">
      <div className="lp-head">
        <p className="lp-eyebrow">Въпроси</p>
        <h2 id="faq-title">Въпроси от клиниките</h2>
        <p>Не намирате отговор? Обадете се на <a href="tel:+359885266842">0885 266 842</a>.</p>
      </div>
      <div className="lp-acc">
        {questions.map(([q, a], i) => <div key={q} className={i === open ? "lp-acc-item is-open" : "lp-acc-item"}>
          <h3>
            <button type="button" id={`faq-q-${i}`} aria-expanded={i === open} aria-controls={`faq-a-${i}`}
              onClick={() => setOpen(i === open ? -1 : i)}>
              {q}<span className="lp-acc-icon" aria-hidden="true" />
            </button>
          </h3>
          <div id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className="lp-acc-panel" inert={i !== open}>
            <div><p>{a}</p></div>
          </div>
        </div>)}
      </div>
    </div>
  </section>;
}
