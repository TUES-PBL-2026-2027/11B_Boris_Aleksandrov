"use client";

import { useState, type FormEvent } from "react";
import { send } from "./send";

// "I want a demo": three fields. The answer lands in the to-do list of the staff.
export default function DemoForm() {
  const [status, setStatus] = useState("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus("sending");
    try {
      const response = await send("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      if (response.status === 429) setStatus("limited");
      else setStatus(response.ok ? "sent" : "error");
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent") return <p role="status" className="lp-form-done">Заявката е записана в таблото на екипа. Датата за демонстрацията предстои да се уточни.</p>;

  return <form className="lp-form" onSubmit={submit}>
    <label>Вашето име<input required name="name" autoComplete="name" maxLength={80} pattern=".*\S.*" /></label>
    <label>Клиника<input required name="clinic" autoComplete="organization" maxLength={120} pattern=".*\S.*" /></label>
    <label>Имейл<input required name="email" autoComplete="email" type="email" maxLength={254} pattern=".+@.+[.].+" /></label>
    <small>Данните се записват в локалното табло на екипа. За учебен тест използвайте примерни данни.</small>
    <button type="submit" className="lp-btn lp-btn-primary lp-btn-lg" disabled={status === "sending"}>{status === "sending" ? "Изпращане…" : "Заявете демо"}</button>
    {status === "error" && <p role="alert">Не успяхме да запишем заявката. Проверете данните или се обадете.</p>}
    {status === "limited" && <p role="alert">Твърде много заявки. Опитайте след минута.</p>}
  </form>;
}
