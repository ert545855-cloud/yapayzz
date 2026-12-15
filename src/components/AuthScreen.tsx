import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Icon } from "./Icon.tsx";
import { Logo, Mark } from "./Mark.tsx";

type View = "login" | "signup" | "forgot" | "recovery" | "sent";

const ERRORS: Record<string, string> = {
  invalid_credentials: "E-posta veya şifre hatalı.",
  email_not_confirmed: "E-postanız henüz doğrulanmadı. Gelen kutunuzdaki bağlantıya dokunun.",
  user_already_exists: "Bu e-posta ile bir hesap var. Giriş yapmayı deneyin.",
  weak_password: "Şifre çok zayıf. En az 8 karakter kullanın, harf ve rakamı karıştırın.",
  same_password: "Yeni şifre eskisinden farklı olmalı.",
  email_address_invalid: "Bu e-posta adresi geçerli değil.",
  email_address_not_authorized: "Doğrulama e-postası bu adrese gönderilemedi. Site yöneticisinin e-posta ayarını tamamlaması gerekiyor.",
  over_email_send_rate_limit: "Kısa sürede çok fazla e-posta istendi. Bir saat sonra yeniden deneyin.",
  over_request_rate_limit: "Çok fazla deneme yapıldı. Birkaç dakika bekleyin.",
  signup_disabled: "Yeni hesap açma şu an kapalı.",
};
const explain = (e: { code?: string; message: string }) => {
  console.error(e.code, e.message);
  return ERRORS[e.code ?? ""] ?? "İşlem tamamlanamadı. Bağlantınızı kontrol edip yeniden deneyin.";
};

const COPY: Record<Exclude<View, "sent">, { title: string; button: string }> = {
  login: { title: "Giriş yapın", button: "Giriş yap" },
  signup: { title: "Hesap açın", button: "Hesap aç" },
  forgot: { title: "Şifrenizi yenileyin", button: "Bağlantı gönder" },
  recovery: { title: "Yeni şifre belirleyin", button: "Şifreyi kaydet" },
};

interface Props {
  db: SupabaseClient | null; // null: tanıtım sürümü
  recovery: boolean;
  onRecovered: () => void;
  onDemo: () => void;
}

export function AuthScreen({ db, recovery, onRecovered, onDemo }: Props) {
  const [view, setView] = useState<View>(recovery ? "recovery" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(db ? "" : "ornek@consilia.app");
  const [password, setPassword] = useState(db ? "" : "ornek-sifre");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentText, setSentText] = useState("");

  const go = (next: View) => { setView(next); setError(""); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!db) return onDemo();
    setBusy(true);
    setError("");
    const redirect = window.location.origin + window.location.pathname;
    try {
      if (view === "login") {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) setError(explain(error));
      } else if (view === "signup") {
        const { data, error } = await db.auth.signUp({
          email, password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: redirect },
        });
        if (error) setError(explain(error));
        else if (!data.session) {
          setSentText(`${email} adresine bir doğrulama bağlantısı gönderdik. Bağlantıya dokununca hesabınız açılır.`);
          setView("sent");
        }
      } else if (view === "forgot") {
        const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: redirect });
        if (error) setError(explain(error));
        else {
          setSentText(`${email} adresine ait bir hesap varsa şifre yenileme bağlantısı birkaç dakika içinde gelir.`);
          setView("sent");
        }
      } else if (view === "recovery") {
        const { error } = await db.auth.updateUser({ password });
        if (error) setError(explain(error));
        else onRecovered();
      }
    } catch {
      setError("Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.");
    } finally {
      setBusy(false);
    }
  }

  const isNew = view === "signup" || view === "recovery";
  return (
    <div className="auth">
      <section className="auth-brand">
        <Logo />
        <div className="moon"><Mark state={busy ? "thinking" : "enter"} lit /></div>
        <p className="auth-line">Karar vermeden önce danışın.</p>
      </section>

      <main className="auth-main">
        {view === "sent" ? (
          <div className="auth-form" role="status">
            <h1>E-postanıza bakın</h1>
            <p>{sentText}</p>
            <p className="muted">Göremiyorsanız istenmeyen posta klasörünü kontrol edin.</p>
            <button type="button" className="button secondary" onClick={() => go("login")}>Girişe dön</button>
          </div>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            <h1>{COPY[view].title}</h1>
            {view === "forgot" && <p className="muted">Hesabınızın e-postasını yazın, size yenileme bağlantısı gönderelim.</p>}
            {!db && <p className="muted">Bu bir tanıtım sürümü. Bilgi girmeniz gerekmez, örnek hesapla devam edin.</p>}

            {view === "signup" && (
              <label className="field">
                <span>Adınız</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={80} required />
              </label>
            )}
            {view !== "recovery" && (
              <label className="field">
                <span>E-posta</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"
                  inputMode="email" readOnly={!db} required />
              </label>
            )}
            {view !== "forgot" && (
              <div className="field">
                <label htmlFor="password">{view === "recovery" ? "Yeni şifre" : "Şifre"}</label>
                <div className="password">
                  <input id="password" type={visible ? "text" : "password"} value={password}
                    onChange={(e) => setPassword(e.target.value)} minLength={isNew ? 8 : undefined}
                    autoComplete={isNew ? "new-password" : "current-password"} readOnly={!db}
                    aria-describedby={isNew ? "password-hint" : undefined} required />
                  <button type="button" className="icon-button" onClick={() => setVisible(!visible)}
                    aria-label={visible ? "Şifreyi gizle" : "Şifreyi göster"}>
                    <Icon name={visible ? "eyeOff" : "eye"} />
                  </button>
                </div>
                {isNew && <small id="password-hint">En az 8 karakter</small>}
              </div>
            )}
            {view === "login" && db && (
              <button type="button" className="link align-end" onClick={() => go("forgot")}>Şifremi unuttum</button>
            )}

            {error && <p className="error" role="alert">{error}</p>}
            <button className="button" disabled={busy}>{busy ? "Bekleyin…" : COPY[view].button}</button>

            {view === "login" && db && (
              <button type="button" className="button secondary" onClick={onDemo}>Hesap açmadan demoyu gez</button>
            )}
            {db && view === "login" && (
              <p className="switch">Hesabınız yok mu? <button type="button" className="link" onClick={() => go("signup")}>Hesap açın</button></p>
            )}
            {(view === "signup" || view === "forgot") && (
              <p className="switch">Hesabınız var mı? <button type="button" className="link" onClick={() => go("login")}>Giriş yapın</button></p>
            )}
          </form>
        )}
      </main>
    </div>
  );
}
