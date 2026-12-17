import Image from "next/image";
import type { CSSProperties } from "react";
import mark from "../../brand/logo/mark.svg";
import { Hero, CalendarPreview } from "./Example";
import DemoForm from "./DemoForm";
import RingWord from "./RingWord";
import "./landing.css";

function Brand() {
  return <a className="wordmark" href="#home">
    <Image src={mark} alt="" width={18} height={24} priority unoptimized />
    CallNine
  </a>;
}

const questions = [
  ["Какво става, ако желаният час е зает?", "CallNine проверява графика и предлага до три други възможности. Ако междувременно някой заеме избрания час, асистентът търси отново."],
  ["Можем ли да проверим заявките преди потвърждение?", "Да. В настройките изберете потвърждение от служител. Часът остава зает, докато екипът вземе решение."],
  ["Какво е нужно, за да започнем?", "Посочвате клиниката, лекарите и услугите с тяхната продължителност. След това задавате работните дни и почивките на всеки лекар."],
  ["Може ли пациент да премести или отмени час?", "Да. В учебната версия асистентът проверява името и телефона и уточнява за кое посещение става дума. При преместване старият час се освобождава само ако новият бъде записан успешно."],
  ["На какви други въпроси отговаря асистентът?", "На въпроси, за които сте предоставили информация, например за цени, работно време, адрес и паркиране. За медицинска консултация пациентът трябва да говори с лекар."],
  ["Ако пациентът предпочита да говори с човек?", "Асистентът оставя телефон и кратко резюме в „Обаждания“. Екипът вижда отворената задача и я приключва, след като върне обаждането."],
];

const steps = [
  {
    title: "Проверка на графика",
    text: "Пациентът иска час в 10:00. Той е зает, затова асистентът проверява продължителността на прегледа и предлага три алтернативи.",
    scene: <><div className="taken"><s>10:00</s> зает</div><div className="offer"><b>09:30</b><b>11:00</b><b>12:30</b></div></>,
  },
  {
    title: "Потвърждение на избора",
    text: "Пациентът избира 09:30. CallNine повтаря деня, часа и лекаря. Преди да запише посещението, системата отново проверява дали мястото е свободно.",
    scene: <div className="note"><small>Понеделник, 23 ноември</small><strong>09:30 · Преглед</strong>д-р Иванова</div>,
  },
  {
    title: "Задачи за екипа",
    text: "Клиниката избира директно записване или одобрение от служител. Ако е нужен разговор с човек, екипът получава задача за обратно обаждане.",
    scene: <div className="note"><small>Обаждания · 09:32</small><strong>Заявка за разговор</strong>Въпрос за първо посещение</div>,
  },
];

export default function Home() {
  return <div id="home" className="landing">
    <header>
      <nav aria-label="Основна навигация">
        <Brand />
        <a href="#product">Календар</a>
        <a href="#steps">Как работи</a>
        <a href="#faq">Въпроси</a>
        <a className="staff-link" href="/staff">Вход</a>
        <a className="primary small" href="#contact">Заявете демо</a>
      </nav>
    </header>
    <main>
      <Hero />

      <section id="night" className="night">
        <div className="lede">
          <h2>Телефонът звъни, докато работите.</h2>
          <p>По време на преглед, в обедната почивка или след затваряне на кабинета. Пациентът може да избере час още в разговора.</p>
        </div>
        <ol className="timeline">
          <li><time>21:40</time><b>Пациентът звъни</b>Кабинетът е затворен. Отговаря Нина, гласовият асистент на CallNine.</li>
          <li><time>21:42</time><b>Часът е записан</b>Графикът проверява лекаря, услугата и почивките, преди да запази 09:30.</li>
          <li><time>08:00</time><b>Екипът го вижда</b>Посещението е в календара на клиниката.</li>
        </ol>
        <dl className="specs">
          <div><dt>Приемане на обаждания</dt><dd>24/7</dd></div>
          <div><dt>Предложения за час</dt><dd>до 3</dd></div>
          <div><dt>Интервал между началните часове</dt><dd>15 мин</dd></div>
          <div><dt>Режими на потвърждение</dt><dd>2</dd></div>
        </dl>
      </section>

      <section id="product" className="tinted">
        <div className="lede center">
          <h2>Всички записани часове в един календар</h2>
          <p>Изберете име или ден в примерния график. В таблото на клиниката можете да преглеждате заявките, да потвърждавате посещения и да премествате часове.</p>
          <a className="text-link" href="/staff">Вход за екипа</a>
        </div>
        <CalendarPreview />
      </section>

      <section id="steps" className="dark">
        <div className="lede center"><h2>От разговора до записания час</h2></div>
        <div className="stack">
          {steps.map((step, i) => <article key={step.title} style={{ "--i": i } as CSSProperties}>
            <div>
              <span className="step">{i + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
            <div className="scene" aria-hidden="true">{step.scene}</div>
          </article>)}
        </div>
      </section>

      <section id="compare">
        <div className="lede center"><h2>Защо CallNine?</h2></div>
        <div className="columns">
          <div>
            <h3>Вместо съобщение след сигнала</h3>
            <p>Гласовата поща пази молбата на пациента. CallNine може да завърши записването още при първото обаждане.</p>
          </div>
          <div>
            <h3>Без допълнителен формуляр</h3>
            <p>Онлайн календарът е удобен за хората, които обичат да избират сами. С CallNine пациентите, които предпочитат телефона, могат да направят същото на български.</p>
          </div>
          <div>
            <h3>Графикът решава кой час е свободен</h3>
            <p>Асистентът води разговора. Java проверява лекаря, услугата и почивките, а базата данни не допуска две застъпващи се резервации за един лекар.</p>
          </div>
        </div>
      </section>

      <section id="faq" className="tinted">
        <div className="faq">
          <h2>Въпроси от клиниките</h2>
          <div>{questions.map(([question, answer], index) => <details key={question} open={index === 0}>
            <summary>{question}</summary><p>{answer}</p>
          </details>)}</div>
        </div>
      </section>

      <section id="contact">
        <div className="contact">
          <div>
            <h2>Заявете демо</h2>
            <p>Ще настроим примерен график с вашите лекари и услуги. Ще се обадим заедно и ще видите как часът се появява в календара.</p>
            <a className="text-link" href="tel:+359885266842">0885 266 842</a>
          </div>
          <DemoForm />
        </div>
      </section>
    </main>
    <footer>
      <div className="footer-links">
        <div><Brand /><p>Гласов асистент за дентални клиники.</p><small>© 2026 CallNine</small></div>
        <div><b>Продукт</b><a href="#product">Календар</a><a href="#steps">Как работи</a><a href="#faq">Въпроси</a></div>
        <div><b>За клиники</b><a href="#contact">Заявете демо</a><a href="tel:+359885266842">0885 266 842</a><a href="viber://chat?number=%2B359885266842">Viber</a></div>
        <div><b>Екип</b><a href="/staff">Вход</a></div>
      </div>
      <RingWord />
    </footer>
  </div>;
}
