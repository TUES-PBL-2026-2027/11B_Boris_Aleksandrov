import { FormEvent, useState } from "react";
import { api } from "../data";
import Logo from "../Logo";

// Packs "email:password" the way the server expects it (HTTP Basic). This is packing, not a secret code:
// HTTPS hides it on the way. btoa knows only simple letters, so Cyrillic is turned into bytes first.
function basicToken(email: string, password: string) {
  const bytes = new TextEncoder().encode(email + ":" + password);
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
}

// The sign-in form. It tries one question to the server: if the server answers, the password is right.
export default function Login({ login }: { login: (token: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const token = basicToken(String(form.get("user")), String(form.get("password")));
    setBusy(true);
    setError("");
    try {
      // Any staff request will do: it fails when the password is wrong.
      await api(token, "catalog");
      login(token);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <div className="loginCard">
        <div className="brand">
          <Logo height={38} />
          CallNine
        </div>
        <h1>Вход за персонала</h1>
        <p className="muted">Графикът, пациентите и обажданията на клиниката на едно място.</p>
        <form onSubmit={submit}>
          <label>
            Имейл
            <input
              name="user"
              type="email"
              autoComplete="username"
              required
              defaultValue="staff@callnine.local"
            />
          </label>
          <label>
            Парола
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button disabled={busy}>{busy ? "Влизане…" : "Вход"}</button>
        </form>
      </div>
    </main>
  );
}
