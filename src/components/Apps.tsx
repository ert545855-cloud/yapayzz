import { useState } from "react";
import type { Connections } from "../lib/backend.ts";
import { Brand } from "./Brand.tsx";
import type { Source } from "./Composer.tsx";
import { Dialog } from "./Dialog.tsx";
import { Icon } from "./Icon.tsx";

interface App { id: string; name: string; text: string; link: [string, string]; steps: string[]; hint: string }
// Anahtarla bağlanan eklentiler. Sunucudaki karşılığı: supabase/functions/_shared/providers.ts
const APPS: App[] = [
  { id: "notion", name: "Notion", text: "Notlarınızda ve belgelerinizde arar", hint: "ntn_…",
    link: ["https://www.notion.so/profile/integrations", "Notion entegrasyonlar sayfasını"],
    steps: ["\"Consilia\" adıyla yeni bir iç entegrasyon oluşturun, yalnızca içerik okuma izni verin.", "Gizli anahtarı kopyalayın.", "Okunmasını istediğiniz Notion sayfasında ••• menüsünden bu bağlantıyı ekleyin."] },
  { id: "github", name: "GitHub", text: "Depolarınızı, değişiklikleri ve iş kayıtlarını okur", hint: "github_pat_…",
    link: ["https://github.com/settings/personal-access-tokens/new", "GitHub anahtar sayfasını"],
    steps: ["Okunmasını istediğiniz depoları seçin.", "Contents, Issues ve Metadata için yalnızca Read-only izni verin.", "Generate token'a basıp anahtarı kopyalayın."] },
  { id: "todoist", name: "Todoist", text: "Açık görevlerinizi ve tarihlerini okur", hint: "40 haneli anahtar",
    link: ["https://app.todoist.com/app/settings/integrations/developer", "Todoist geliştirici ayarlarını"],
    steps: ["API token bölümündeki anahtarı kopyalayın."] },
  { id: "airtable", name: "Airtable", text: "Tablolarınızdaki kayıtları okur", hint: "pat….…",
    link: ["https://airtable.com/create/tokens", "Airtable anahtar sayfasını"],
    steps: ["data.records:read, schema.bases:read ve user.email:read izinlerini ekleyin.", "Okunacak tabanları seçip anahtarı oluşturun ve kopyalayın."] },
  { id: "linear", name: "Linear", text: "Ekibinizin iş kayıtlarını okur", hint: "lin_api_…",
    link: ["https://linear.app/settings/account/security", "Linear güvenlik ayarlarını"],
    steps: ["Personal API keys altında yalnızca Read izinli yeni bir anahtar oluşturup kopyalayın."] },
];
const READY: [string, string, string][] = [
  ["haber", "Haberler", "TRT Haber, AA, BBC Türkçe, Webrazzi"], ["hava", "Hava durumu", "Şehir yazın, 6 günlük tahmin"], ["doviz", "Döviz kurları", "Merkez Bankası günlük kurları"],
  ["kripto", "Kripto fiyatları", "Bitcoin, Ethereum ve diğerleri"], ["vikipedi", "Vikipedi", "İlgili maddeleri bulur"],
  ["makale", "arXiv makaleleri", "Bilimsel makaleler, İngilizce sorun"], ["stackoverflow", "Stack Overflow", "Yazılım soruları, İngilizce sorun"],
];

export function buildSources(c: Connections | null): Source[] {
  const on = (p: string) => Boolean(c?.connected.some((x) => x.provider === p));
  return [
    { id: "web", name: "İnternet araması", description: "Güncel sonuçlar, bağlantılarıyla", ready: Boolean(c?.ready.web) },
    ...READY.map(([id, name, description]) => ({ id, name, description, ready: true })),
    { id: "gmail", name: "Gmail", description: "Son e-postalarınızı okur", ready: on("google") },
    { id: "takvim", name: "Google Takvim", description: "Önümüzdeki 14 günü okur", ready: on("google") },
    { id: "drive", name: "Google Drive", description: "Dosyalarınızda arar", ready: on("google") },
    ...APPS.map((a) => ({ id: a.id, name: a.name, description: a.text, ready: on(a.id) })),
  ].sort((a, b) => Number(b.ready) - Number(a.ready));
}

interface Props {
  demo: boolean;
  data: Connections | null;
  notice: { ok: boolean; text: string } | null;
  onAction: (action: string, data?: Record<string, string>) => Promise<{ url?: string }>;
  onTry: (source: string) => void;
}

export function Apps({ demo, data, notice, onAction, onTry }: Props) {
  const [open, setOpen] = useState<App | null>(null);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const run = async (id: string, work: () => Promise<void>) => {
    setBusy(id);
    setError("");
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "Bağlanamadı."); } finally { setBusy(""); }
  };
  const row = (id: string, name: string, text: string, connect: () => void, available: boolean) => {
    const who = data?.connected.find((x) => x.provider === id)?.account;
    return (
      <li key={id}>
        <div className="tile"><Brand id={id} size={26} /><span><strong>{name}</strong><small>{who !== undefined ? `Bağlı: ${who}` : text}</small></span></div>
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
      <header className="page-head"><div><h1>Eklentiler</h1><p className="muted">Consilia'nın yanıt verirken okuyabileceği yerler. Yalnızca okur; e-posta göndermez, hiçbir şeyi değiştirmez.</p></div></header>
      {notice && <p className={notice.ok ? "notice" : "error"} role="status">{notice.text}</p>}
      {error && !open && <p className="error" role="alert">{error}</p>}

      <h2>Hesaplarınız</h2>
      <ul className="tiles">
        {row("google", "Gmail, Takvim ve Drive", data?.ready.google || demo ? "E-postalarınızı, programınızı ve dosyalarınızı sorun" : "Site yöneticisi Google anahtarlarını ekleyince açılır", () => run("google", async () => {
          const { url } = await onAction("google_start");
          if (url) location.assign(url);
        }), Boolean(data?.ready.google))}
        {APPS.map((a) => row(a.id, a.name, a.text, () => { setError(""); setToken(""); setOpen(a); }, Boolean(data) && !demo))}
      </ul>

      <h2>Hazır kaynaklar</h2>
      <ul className="tiles">
        <li>
          <div className="tile"><Brand id="web" size={26} /><span><strong>İnternet araması</strong><small>{data?.ready.web ? "Güncel sonuçlar, bağlantılarıyla" : "Site yöneticisi arama anahtarını ekleyince açılır"}</small></span></div>
          {data?.ready.web ? <button type="button" className="act" onClick={() => onTry("web")}>Dene</button> : <span className="badge">Kurulum bekliyor</span>}
        </li>
        {READY.map(([id, name, text]) => (
          <li key={id}><div className="tile"><Brand id={id} size={26} /><span><strong>{name}</strong><small>{text}</small></span></div><button type="button" className="act" onClick={() => onTry(id)}>Dene</button></li>
        ))}
      </ul>
      <p className="muted empty">Sohbette + düğmesinden kaynağı seçip sorun. Mesajınıza yapıştırdığınız https bağlantıları kendiliğinden okunur. Okunan bölüm, yanıtı yazan yapay zeka sağlayıcısına gönderilir. Ücretsiz modellerin sağlayıcıları bu metni saklayabilir; gizli içerikler için kullanmayın.</p>

      {open && (
        <Dialog title={`${open.name} bağlantısı`} onClose={() => setOpen(null)}>
          <ol className="steps">
            <li><a href={open.link[0]} target="_blank" rel="noopener noreferrer">{open.link[1]}</a> açın.</li>
            {open.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(open.id, async () => { await onAction("token_connect", { provider: open.id, token }); setOpen(null); }); }}>
            <label className="field"><span>{open.name} anahtarı</span><input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder={open.hint} autoComplete="off" required /><small>Şifrelenerek saklanır, yeniden gösterilmez.</small></label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button" disabled={busy === open.id}><Icon name="plug" size={18} />{busy === open.id ? "Kontrol ediliyor…" : "Bağla"}</button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
