import { useState, type FormEvent } from "react";
import { db } from "./supabase";

export default function Login({ linkError }: { linkError: string | null }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(linkError ? `Bağlantı geçersiz veya süresi dolmuş: ${linkError}` : null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setMsg(error.message === "Invalid login credentials" ? "E-posta veya şifre hatalı." : error.message);
  }

  async function forgot() {
    if (!email.trim()) { setMsg("Önce e-posta adresini yaz."); return; }
    setBusy(true);
    const { error } = await db.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + import.meta.env.BASE_URL });
    setBusy(false);
    setMsg(error ? error.message : "Şifre belirleme bağlantısı e-postana gönderildi.");
  }

  return (
    <div className="center">
      <form className="box" onSubmit={submit}>
        <h1>Şirket Paneli</h1>
        <p className="muted">SwipeUp, Consilia, Club Empire ve Panama tek yerde.</p>
        <label>E-posta<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Şifre<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <button className="primary" disabled={busy}>{busy ? "Bekle…" : "Giriş yap"}</button>
        <button type="button" className="link" onClick={forgot} disabled={busy}>Şifremi unuttum</button>
        {msg && <p className="note">{msg}</p>}
      </form>
    </div>
  );
}
