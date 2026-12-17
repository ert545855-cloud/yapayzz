import { useEffect, useState } from "react";
import type { Backend, Memory, Plan, Profile, Settings as Saved } from "../lib/backend.ts";
import { ACCENTS, currentTheme, DEFAULT_LOOK, THEMES, type Look } from "../lib/look.ts";
import { Dialog } from "./Dialog.tsx";
import { Icon, type IconName } from "./Icon.tsx";
import { Mark } from "./Mark.tsx";
import { dateOf } from "./Plans.tsx";
import { canInstall, install, installed, isApple } from "../lib/install.ts";

const TABS: [string, string, IconName][] = [["look", "Görünüm", "palette"], ["me", "Kişiselleştirme", "person"], ["memory", "Öğrenme", "brain"], ["data", "Veriler", "data"], ["account", "Hesap", "settings"]];

interface Props {
  backend: Backend;
  tab?: string;
  onSwitch: (change: Saved) => Promise<void>;
  demo: boolean;
  me: Profile;
  look: Look;
  plan: Plan | null;
  onPlans: () => void;
  chats: number;
  onLook: (l: Look) => void;
  onSave: (name: string, about: string, style: string) => Promise<void>;
  onExport: () => Promise<void>;
  onClear: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function Settings(p: Props) {
  const [tab, setTab] = useState(p.tab ?? "look");
  const [name, setName] = useState(p.me.name);
  const [about, setAbout] = useState(p.me.settings.about ?? "");
  const [style, setStyle] = useState(p.me.settings.style ?? "");
  const [state, setState] = useState("");
  const { look } = p;
  const limits = p.plan?.limits[p.plan.premium ? "premium" : "free"];
  const theme = currentTheme(look);
  const set = (change: Partial<Look>) => p.onLook({ ...look, ...change });
  const work = async (fn: () => Promise<void>, done: string) => {
    setState("…");
    try { await fn(); setState(done); } catch (e) { setState(e instanceof Error ? e.message : "Tamamlanamadı."); }
  };
  const radios = <T extends string>(legend: string, key: string, value: T, options: [T, string][], on: (v: T) => void) => (
    <fieldset className="segments"><legend>{legend}</legend><div>
      {options.map(([id, label]) => <label key={id}><input type="radio" name={key} checked={value === id} onChange={() => on(id)} /><span>{label}</span></label>)}
    </div></fieldset>
  );

  return (
    <Dialog title="Ayarlar" wide onClose={p.onClose}>
      <div className="settings">
        <div className="tabs" role="tablist" aria-label="Ayarlar">
          {TABS.map(([id, label, icon]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setState(""); }}><Icon name={icon} />{label}</button>)}
        </div>
        <div className="tab" role="tabpanel">
          {tab === "look" && <>
            <fieldset className="themes"><legend>Tema</legend><div>
              {[{ ...THEMES[0], id: "cihaz", name: "Cihaza uy" }, ...THEMES].map((t) => (
                <label key={t.id}>
                  <input type="radio" name="theme" checked={look.theme === t.id} onChange={() => set({ theme: t.id, accent: "" })} />
                  <span className="swatch" style={{ background: t.id === "cihaz" ? `linear-gradient(105deg, ${THEMES[1].ground} 50%, ${THEMES[0].ground} 50%)` : t.ground }}>
                    {t.id !== "cihaz" && <><i style={{ background: t.raised }} /><b style={{ background: t.accent }} /></>}
                  </span>
                  <em>{t.name}</em>
                </label>
              ))}
            </div></fieldset>
            <fieldset className="accents"><legend>Vurgu rengi</legend><div>
              <label><input type="radio" name="accent" checked={!look.accent} onChange={() => set({ accent: "" })} /><span style={{ background: theme.accent }} /><em className="sr-only">Temanın rengi</em></label>
              {ACCENTS.map((c) => <label key={c}><input type="radio" name="accent" checked={look.accent === c} onChange={() => set({ accent: c })} /><span style={{ background: c }} /><em className="sr-only">{c}</em></label>)}
              <label className="own-color" title="Kendi rengim"><input type="color" value={look.accent || theme.accent} onChange={(e) => set({ accent: e.target.value })} aria-label="Kendi renginizi seçin" /><Icon name="palette" size={18} /></label>
            </div></fieldset>
            {radios("Yazı boyutu", "size", look.size, [["s", "Küçük"], ["m", "Normal"], ["l", "Büyük"]], (size) => set({ size }))}
            {radios("Yazı tipi", "font", look.font, [["onest", "Consilia"], ["system", "Cihazın"], ["serif", "Kitap"]], (font) => set({ font }))}
            <div className="preview" aria-hidden="true"><div className="msg-user">Bu tema nasıl görünüyor?</div><div className="preview-answer"><Mark size={22} /><span>Yanıtlar böyle görünecek. <a>Bağlantılar</a> da bu renkte.</span></div></div>
            <button type="button" className="link" onClick={() => p.onLook(DEFAULT_LOOK)}>Varsayılana dön</button>
          </>}

          {tab === "me" && (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); work(() => p.onSave(name.trim(), about.trim(), style.trim()), "Kaydedildi"); }}>
              <label className="field"><span>Adınız</span><input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
              <label className="field"><span>Consilia sizi tanısın</span><textarea rows={3} maxLength={1500} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Butik bir pastane işletiyorum, İzmir'deyim." /></label>
              <label className="field"><span>Nasıl yanıt versin?</span><textarea rows={3} maxLength={1500} value={style} onChange={(e) => setStyle(e.target.value)} placeholder="Kısa ve samimi yaz, önce sonucu söyle." /></label>
              <button className="button" disabled={state === "…"}>Değişiklikleri kaydet</button>
            </form>
          )}

          {tab === "memory" && <MemoryTab backend={p.backend} off={p.me.settings.memoryOff === true} noFix={p.me.settings.autoFixOff === true} noAuto={p.me.settings.autoOff === true} onSwitch={p.onSwitch} />}

          {tab === "data" && <div className="lines">
            <div><span><strong>Bugünkü mesajlar</strong><small>Hak her gece yenilenir.</small></span><b>{p.plan ? `${p.plan.used.messages} / ${limits!.messages}` : "…"}</b></div>
            <div><span><strong>Bugünkü görseller</strong></span><b>{p.plan ? `${p.plan.used.images} / ${limits!.images}` : "…"}</b></div>
            <div><span><strong>Sohbetleri indir</strong><small>{p.chats} sohbet, tek dosyada.</small></span><button type="button" className="act" disabled={!p.chats || state === "…"} onClick={() => work(p.onExport, "İndirildi")}><Icon name="download" size={18} />İndir</button></div>
            <div><span><strong>Tüm sohbetleri sil</strong><small>Geri alınamaz.</small></span><button type="button" className="act danger" disabled={!p.chats} onClick={p.onClear}><Icon name="trash" size={18} />Sil</button></div>
          </div>}

          {tab === "account" && <div className="lines">
            {!installed && (canInstall() || isApple) && <div><span><strong>Uygulama olarak yükle</strong><small>{canInstall() ? "Ana ekranda kendi simgesiyle açılır." : "Safari'de Paylaş düğmesine, sonra Ana Ekrana Ekle'ye dokunun."}</small></span>{canInstall() && <button type="button" className="act main" onClick={() => install()}><Icon name="phone" size={18} />Yükle</button>}</div>}
            <div><span><strong>{p.demo ? "Demo modu" : "E-posta"}</strong><small>{p.me.email}</small></span></div>
            <div><span><strong>Plan</strong><small>{!p.plan ? "…" : !p.plan.premium ? "Ücretsiz" : p.plan.until ? `Premium, ${dateOf(p.plan.until)} gününe kadar` : "Premium, süresiz"}</small></span><button type="button" className="act" onClick={p.onPlans}>Planları gör</button></div>
            {isApple && <div><span><strong>Siri ile aç</strong><small>Kestirmeler uygulamasında yeni kestirme yapın, "URL'leri Aç" eylemini ekleyip {location.origin}/?konus=1 yazın ve adını Consilia koyun. Sonra "Hey Siri, Consilia" deyin.</small></span></div>}
            <div><span><strong>Modeller hakkında</strong><small>Consilia modelleri, başka şirketlerin yapay zeka modelleri üzerinde çalışır. Yazdıklarınız yanıt için onlara iletilir. Otomatik modda yapılandırılmışsa OpenRouter yerine Groq metin sağlayıcısı kullanılabilir.</small></span></div>
            <div><span><strong>{p.demo ? "Demodan çık" : "Bu cihazdan çık"}</strong><small>{p.demo ? "Demo verileri silinir." : "Sohbetleriniz hesabınızda kalır."}</small></span><button type="button" className="act" onClick={p.onSignOut}><Icon name="logout" size={18} />Çıkış yap</button></div>
          </div>}
          {state && state !== "…" && <p className="notice" role="status">{state}</p>}
        </div>
      </div>
    </Dialog>
  );
}

function MemoryTab({ backend, off, noFix, noAuto, onSwitch }: { backend: Backend; off: boolean; noFix: boolean; noAuto: boolean; onSwitch: (change: Saved) => Promise<void> }) {
  const [list, setList] = useState<Memory[] | null>(null);
  const [text, setText] = useState("");
  const [query,setQuery]=useState("");
  const [edit,setEdit]=useState<Memory|null>(null);
  const [error, setError] = useState("");
  const run = async (work: () => Promise<void>) => { setError(""); try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "Tamamlanamadı."); } };
  useEffect(() => { run(async () => setList(await backend.memories())); }, [backend]);
  return (
    <div className="stack">
      <div className="lines"><div><span><strong>Sohbetler arasında hatırla</strong><small>İşiniz, projeleriniz ve tercihleriniz gibi bilgileri not eder. Sağlık, şifre gibi özel bilgileri kaydetmemesi istenir.</small></span>
        <button type="button" className="switch-button" role="switch" aria-checked={!off} aria-label="Hafıza" onClick={() => run(() => onSwitch({ memoryOff: !off }))}><i className="switch-dot" /></button></div>
        <div><span><strong>Gerekince kendisi araştırsın</strong><small>Hava, döviz, haber gibi güncel sorularda ilgili kaynağa ve internete kendiliğinden bakar. "Takvimimde ne var?" derseniz bağlı takviminizi okur.</small></span>
          <button type="button" className="switch-button" role="switch" aria-checked={!noAuto} aria-label="Gerekince kendisi araştırsın" onClick={() => run(() => onSwitch({ autoOff: !noAuto }))}><i className="switch-dot" /></button></div>
        <div><span><strong>Hatasını kendi düzeltsin</strong><small>Yaptığı uygulama açılışta hata verirse bir kez kendisi düzeltir. Bu, 1 mesaj hakkı kullanır.</small></span>
          <button type="button" className="switch-button" role="switch" aria-checked={!noFix} aria-label="Hatasını kendi düzeltsin" onClick={() => run(() => onSwitch({ autoFixOff: !noFix }))}><i className="switch-dot" /></button></div></div>
      <form className="add-row" onSubmit={(e) => { e.preventDefault(); const v = text.trim(); if (v) run(async () => { const m = await backend.addMemory(v); setList((l) => [m, ...(l ?? [])]); setText(""); }); }}>
        <input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Hatırlamasını istediğiniz bir şey" aria-label="Hafızaya ekle" /><button className="act main" disabled={!text.trim()}>Ekle</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {list?.length === 0 && <p className="muted">Henüz kayıtlı bilgi yok.</p>}
      <label className="field">Hafızada ara<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Bilgi veya kategori ara"/></label>
      <p className="muted">Sabitlenen bilgiler önceliklidir. Proje sohbetleri kişisel hafızaya otomatik kayıt yapmaz.</p>
      {edit&&<form className="stack" onSubmit={e=>{e.preventDefault();run(async()=>{if(!backend.updateMemory||!edit.content.trim())return;const saved=await backend.updateMemory(edit.id,{content:edit.content.trim(),pinned:edit.pinned??false,category:edit.category??"general"});setList(old=>old?.map(x=>x.id===saved.id?saved:x)??[]);setEdit(null);});}}><label className="field">Bilgiyi düzenle<textarea maxLength={300} value={edit.content} onChange={e=>setEdit({...edit,content:e.target.value})}/></label><label className="field">Kategori<select value={edit.category??"general"} onChange={e=>setEdit({...edit,category:e.target.value})}><option value="general">Genel</option><option value="preference">Tercih</option><option value="work">İş</option><option value="personal">Kişisel</option></select></label><div className="actions"><button type="button" className="act" onClick={()=>setEdit(null)}>Vazgeç</button><button className="button" disabled={!edit.content.trim()}>Kaydet</button></div></form>}
      <ul className="plain-list memory-list">{list?.filter(m=>(m.content+" "+(m.category??"")).toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr"))).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)).map((m) => <li key={m.id}><span>{m.pinned?"📌 ":""}{m.content}<small>{({general:"Genel",preference:"Tercih",work:"İş",personal:"Kişisel"} as Record<string,string>)[m.category??"general"]}</small></span>{backend.updateMemory&&<><button type="button" className="act" aria-label={m.pinned?"Sabitlemeyi kaldır":"Sabitle"} onClick={()=>run(async()=>{const saved=await backend.updateMemory!(m.id,{pinned:!m.pinned});setList(old=>old?.map(x=>x.id===m.id?saved:x)??[]);})}>{m.pinned?"Çöz":"Sabitle"}</button><button type="button" className="act bare" aria-label="Hafızayı düzenle" onClick={()=>setEdit({...m})}><Icon name="edit" size={18}/></button></>}<button type="button" className="act bare" aria-label={`Sil: ${m.content}`} onClick={() => run(async () => { await backend.removeMemory(m.id); setList((l) => l!.filter((x) => x.id !== m.id)); })}><Icon name="trash" size={18} /></button></li>)}</ul>
    </div>
  );
}
