import { useState, type FormEvent } from "react";
import { db } from "./supabase";

export default function SetPassword({ onDone }: { onDone: () => void }) {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (p1.length < 10) { setMsg("Şifre en az 10 karakter olsun."); return; }
    if (p1 !== p2) { setMsg("İki şifre aynı değil."); return; }
    setBusy(true); setMsg(null);
    const { error } = await db.auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    history.replaceState(null, "", import.meta.env.BASE_URL);
    onDone();
  }

  return (
    <div className="center">
      <form className="box" onSubmit={submit}>
        <h1>Şifreni belirle</h1>
        <p className="muted">Panele bundan sonra bu şifreyle gireceksin.</p>
        <label>Yeni şifre<input type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} required /></label>
        <label>Yeni şifre (tekrar)<input type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} required /></label>
        <button className="primary" disabled={busy}>{busy ? "Kaydediliyor…" : "Kaydet ve devam et"}</button>
        {msg && <p className="note">{msg}</p>}
      </form>
    </div>
  );
}
