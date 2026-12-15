import { useState } from "react";
import type { Connections } from "../lib/backend.ts";
import type { Source } from "./Composer.tsx";
import { Dialog } from "./Dialog.tsx";
import { Icon, type IconName } from "./Icon.tsx";

export function buildSources(c: Connections | null): Source[] {
  const on = (p: string) => Boolean(c?.connected.some((x) => x.provider === p));
  return [
    { id: "gmail", name: "Gmail", icon: "mail", description: "Son e-postalarınızı okur", ready: on("google") },
    { id: "takvim", name: "Google Takvim", icon: "calendar", description: "Önümüzdeki 14 günü okur", ready: on("google") },
    { id: "notion", name: "Notion", icon: "note", description: "Paylaştığınız sayfalarda arar", ready: on("notion") },
    { id: "vikipedi", name: "Vikipedi", icon: "globe", description: "İlgili maddeleri bulur", ready: true },
    { id: "doviz", name: "Döviz kurları", icon: "coins", description: "Merkez Bankası günlük kurları", ready: true },
  ];
}

interface Props {
  demo: boolean;
  data: Connections | null;
  notice: { ok: boolean; text: string } | null;
  onAction: (action: string, data?: Record<string, string>) => Promise<{ url?: string }>;
}

export function Apps({ demo, data, notice, onAction }: Props) {
  const [notion, setNotion] = useState(false);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const account = (p: string) => data?.connected.find((x) => x.provider === p)?.account;
  const run = async (id: string, work: () => Promise<void>) => {
    setBusy(id);
    setError("");
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "Bağlanamadı."); } finally { setBusy(""); }
  };
  const row = (id: string, icon: IconName, name: string, text: string, connect: () => void, available: boolean) => {
    const who = account(id);
    return (
      <li key={id}>
        <div className="tile"><span className="tile-icon"><Icon name={icon} /></span><span><strong>{name}</strong><small>{who !== undefined ? `Bağlı: ${who}` : text}</small></span></div>
        {who !== undefined
          ? <button type="button" className="act" disabled={busy === id} onClick={() => run(id, async () => { await onAction("disconnect", { provider: id }); })}>Bağlantıyı kes</button>
          : available
            ? <button type="button" className="act main" disabled={busy === id} onClick={connect}>{busy === id ? "Bekleyin…" : "Bağla"}</button>
            : <span className="badge">{demo ? "Hesap gerekir" : data ? "Kurulum bekliyor" : "…"}</span>}
      </li>
    );
  };

  return (
    <div className="page">
      <header className="page-head"><div><h1>Entegrasyonlar</h1><p className="muted">Consilia'nın yanıt verirken okuyabileceği hesaplarınız. Yalnızca okur; e-posta göndermez, hiçbir şeyi değiştirmez.</p></div></header>
      {notice && <p className={notice.ok ? "notice" : "error"} role="status">{notice.text}</p>}
      {error && !notion && <p className="error" role="alert">{error}</p>}

      <h2>Hesaplarınız</h2>
      <ul className="tiles one">
        {row("google", "mail", "Gmail ve Google Takvim", data?.ready.google || demo ? "E-postalarınızı ve programınızı sorun" : "Site yöneticisi Google anahtarlarını ekleyince açılır", () => run("google", async () => {
          const { url } = await onAction("google_start");
          if (url) location.assign(url);
        }), Boolean(data?.ready.google))}
        {row("notion", "note", "Notion", "Notlarınızı ve belgelerinizi sorun", () => { setError(""); setToken(""); setNotion(true); }, Boolean(data?.ready.notion))}
      </ul>

      <h2>Hazır kaynaklar</h2>
      <ul className="tiles one">
        {buildSources(data).filter((s) => ["vikipedi", "doviz"].includes(s.id)).map((s) => (
          <li key={s.id}><div className="tile"><span className="tile-icon"><Icon name={s.icon} /></span><span><strong>{s.name}</strong><small>{s.description}</small></span></div><span className="badge on"><Icon name="check" size={16} />Açık</span></li>
        ))}
      </ul>
      <p className="muted empty">Sohbette yazma alanındaki + düğmesine dokunup kaynağı seçin, sonra sorunuzu yazın. Seçtiğiniz kaynaktan okunan bölüm, yanıtı yazan yapay zeka sağlayıcısına gönderilir. Ücretsiz modellerin sağlayıcıları bu metni saklayabilir; gizli içerikler için kullanmayın.</p>

      {notion && (
        <Dialog title="Notion'u bağla" onClose={() => setNotion(false)}>
          <ol className="steps">
            <li><a href="https://www.notion.so/profile/integrations" target="_blank" rel="noopener noreferrer">Notion entegrasyonlar sayfasını</a> açın, "Consilia" adıyla yeni bir iç entegrasyon oluşturun.</li>
            <li>Yalnızca içerik okuma izni verin ve gizli anahtarı kopyalayın.</li>
            <li>Okunmasını istediğiniz Notion sayfasında ••• menüsünden bu bağlantıyı ekleyin.</li>
          </ol>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run("notion", async () => { await onAction("notion_connect", { token }); setNotion(false); }); }}>
            <label className="field"><span>Notion anahtarı</span><input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ntn_…" autoComplete="off" required /><small>Şifrelenerek saklanır, yeniden gösterilmez.</small></label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button" disabled={busy === "notion"}>{busy === "notion" ? "Kontrol ediliyor…" : "Notion'u bağla"}</button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
