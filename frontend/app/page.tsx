import Image from "next/image";
import mark from "../../brand/logo/mark.svg";
import Reveal from "./Reveal";
import { CallPlayer } from "./Example";
import DemoForm from "./DemoForm";
import HeroVisual from "./landing/HeroVisual";
import Stats from "./landing/Stats";
import Features from "./landing/Features";
import Skills from "./landing/Skills";
import Faq from "./landing/Faq";
import "./landing.css";

// The logo with the name, a link to the top.
function Brand() {
  return <a className="lp-brand" href="#top" aria-label="CallNine, към началото">
    <Image src={mark} alt="" width={20} height={27} priority unoptimized />
    <span>CallNine</span>
  </a>;
}

const marquee = ["Записване на часове", "Преместване и отмяна", "SMS напомняния", "Обратни обаждания",
  "Цени и работно време", "Говори на български", "Отговаря 24/7", "Без чакане на линия"];

const platform = [
  { title: "Календар", text: "Ден, седмица и месец за всеки лекар. Плъзнете час, за да го преместите.", icon: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></> },
  { title: "Обаждания", text: "Запис, текст и кратко резюме на всеки разговор с асистента.", icon: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" /> },
  { title: "Онлайн записване", text: "Страница, на която пациентите сами избират лекар, услуга и час.", icon: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></> },
  { title: "SMS напомняния", text: "Потвърждение веднага след записа и напомняне в деня преди посещението.", icon: <path d="M4 5h16v11H9l-5 4V5Z" /> },
  { title: "Задачи", text: "Обратни обаждания и заявки за одобрение на едно място, докато не бъдат приключени.", icon: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8 12 3 3 5-6" /></> },
  { title: "Табло", text: "Днешните часове, новите заявки и пропуснатите обаждания с един поглед.", icon: <><rect x="3" y="3" width="8" height="10" rx="2" /><rect x="13" y="3" width="8" height="6" rx="2" /><rect x="13" y="11" width="8" height="10" rx="2" /><rect x="3" y="15" width="8" height="6" rx="2" /></> },
];

// The home page, from top to bottom. Each part is a component in landing/.
export default function Home() {
  return <div id="top" className="lp">
    <a className="lp-skip" href="#main">Към съдържанието</a>
    <header className="lp-nav">
      <nav className="lp-wrap" aria-label="Основна навигация">
        <Brand />
        <div className="lp-nav-links">
          <a href="#product">Продукт</a>
          <a href="#how">Как работи</a>
          <a href="#faq">Въпроси</a>
        </div>
        <div className="lp-nav-actions">
          <a className="lp-nav-login" href="/staff">Вход</a>
          <a className="lp-btn lp-btn-ghost lp-nav-book" href="/book">Запишете час онлайн</a>
          <a className="lp-btn lp-btn-primary" href="#contact">Заявете демо</a>
        </div>
      </nav>
    </header>

    <main id="main">
      <section className="lp-hero" aria-labelledby="hero-title">
        <div className="lp-hero-glow" aria-hidden="true" />
        <div className="lp-wrap lp-hero-copy">
          <p className="lp-pill">Нина отговаря денем и нощем</p>
          <h1 id="hero-title">Гласов асистент за дентални клиники</h1>
          <p className="lp-hero-sub">CallNine вдига телефона, предлага свободни часове и ги записва в календара ви.</p>
          <div className="lp-hero-actions">
            <a className="lp-btn lp-btn-primary lp-btn-lg" href="#contact">Заявете демо</a>
            <a className="lp-btn lp-btn-ghost lp-btn-lg" href="#call">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2Z" /></svg>
              Чуйте разговор
            </a>
          </div>
          <p className="lp-hero-note">Пациент сте? <a href="/book">Запишете час онлайн</a></p>
        </div>
        <HeroVisual />
      </section>

      <div className="lp-marquee" aria-label="Какво поема асистентът">
        <ul className="lp-marquee-track">
          {[0, 1].map(copy => marquee.map(item => <li key={copy + item} aria-hidden={copy === 1 || undefined}>{item}</li>))}
        </ul>
      </div>

      <Stats />

      <section id="call" className="lp-section lp-call" aria-labelledby="call-title">
        <div className="lp-wrap lp-call-grid">
          <Reveal className="lp-head">
            <p className="lp-eyebrow">Тестово обаждане</p>
            <h2 id="call-title">Чуйте как Нина записва час</h2>
            <p>Истински запис от тест с Демо Дентал. Пациентът иска зает час, асистентът предлага три други и записва избрания. Текстът върви заедно със звука.</p>
          </Reveal>
          <Reveal delay={120}><CallPlayer /></Reveal>
        </div>
      </section>

      <Features />

      <Skills />

      <section id="product" className="lp-section" aria-labelledby="platform-title">
        <div className="lp-wrap">
          <Reveal className="lp-head lp-head-center">
            <p className="lp-eyebrow">Платформата</p>
            <h2 id="platform-title">Всичко за рецепцията на едно място</h2>
            <p>Асистентът и екипът работят върху един и същ график, затова няма двойни записи.</p>
          </Reveal>
          <ul className="lp-cards">
            {platform.map((card, i) => <Reveal as="li" key={card.title} delay={(i % 3) * 80}><div className="lp-card">
              <span className="lp-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24">{card.icon}</svg></span>
              <h3>{card.title}</h3>
              <p>{card.text}</p>
            </div></Reveal>)}
          </ul>
        </div>
      </section>

      <Faq />

      <section id="contact" className="lp-cta" aria-labelledby="contact-title">
        <div className="lp-cta-glow" aria-hidden="true" />
        <div className="lp-wrap lp-cta-grid">
          <Reveal>
            <p className="lp-eyebrow">Демо</p>
            <h2 id="contact-title">Нека Нина вдигне първото ви обаждане</h2>
            <p>Ще настроим примерен график с вашите лекари и услуги. Обаждаме се заедно и гледате как часът се появява в календара.</p>
            <a className="lp-cta-phone" href="tel:+359885266842">0885 266 842</a>
          </Reveal>
          <Reveal delay={120} className="lp-form-card"><DemoForm /></Reveal>
        </div>
      </section>
    </main>

    <footer className="lp-footer">
      <div className="lp-wrap lp-footer-grid">
        <div><Brand /><p>Гласов асистент за дентални клиники.</p></div>
        <nav aria-label="Продукт"><h2>Продукт</h2><a href="#product">Платформа</a><a href="#how">Как работи</a><a href="#faq">Въпроси</a></nav>
        <nav aria-label="За клиники"><h2>За клиники</h2><a href="#contact">Заявете демо</a><a href="tel:+359885266842">0885 266 842</a><a href="viber://chat?number=%2B359885266842">Viber</a></nav>
        <nav aria-label="Достъп"><h2>Достъп</h2><a href="/staff">Вход за екипа</a><a href="/book">Запишете час онлайн</a></nav>
      </div>
      <div className="lp-wrap lp-footer-base"><small>© 2026 CallNine</small><small>Учебен проект, ТУЕС</small></div>
      <p className="lp-footer-word" aria-hidden="true">CallNine</p>
    </footer>
  </div>;
}
