import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Backend, Conversation, Message as Msg, Mode } from "../lib/backend.ts";
import type { Theme } from "../lib/theme.ts";
import { Composer } from "./Composer.tsx";
import { Dialog } from "./Dialog.tsx";
import { Icon } from "./Icon.tsx";
import { Mark } from "./Mark.tsx";
import { Message } from "./Message.tsx";
import { Sidebar } from "./Sidebar.tsx";

const TOPICS = [
  { name: "İş", icon: "work", questions: ["İki iş teklifini nasıl karşılaştırmalıyım?", "Maaş görüşmesine nasıl hazırlanmalıyım?", "Küçük bir iş fikrini test etmenin yolu ne?"] },
  { name: "Para", icon: "money", questions: ["Aylık bütçemi nasıl planlamalıyım?", "Gereksiz aboneliklerimi nasıl bulurum?", "Büyük bir alışverişten önce neye bakmalıyım?"] },
  { name: "Yazı", icon: "pen", questions: ["Müşteriye teslimat gecikmesini anlatan bir mesaj yaz", "Kısa ve etkileyici bir özgeçmiş özeti yaz", "Doğum günü için samimi bir kutlama yaz"] },
  { name: "Ev", icon: "home", questions: ["Kira sözleşmesini imzalamadan önce neye bakmalıyım?", "Haftalık yemek planı çıkar", "Taşınma için kontrol listesi hazırla"] },
  { name: "Fikir", icon: "idea", questions: ["Markam için beş isim öner", "Hafta sonu için farklı bir plan öner", "Instagram için içerik fikirleri ver"] },
] as const;
const FOLLOW_UPS = ["Daha kısa anlat", "Örnek ver", "Ayrıntıya gir"];
const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? "İyi geceler" : h < 12 ? "Günaydın" : h < 18 ? "İyi günler" : h < 23 ? "İyi akşamlar" : "İyi geceler";
};
type Panel = { kind: "settings" } | { kind: "clear" } | { kind: "rename" | "delete"; target: Conversation } | null;
const text = (e: unknown) => (e instanceof Error ? e.message : "Bir sorun oluştu. Yeniden deneyin.");

interface Props { backend: Backend; theme: Theme; onTheme: (t: Theme) => void; onSignOut: () => void }

export function Chat({ backend, theme, onTheme, onSignOut }: Props) {
  const [list, setList] = useState<Conversation[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [live, setLive] = useState<string | null>(null); // null: yanıt beklenmiyor
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<Mode>("hizli");
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [topic, setTopic] = useState(0);
  const [away, setAway] = useState(false); // kullanıcı yukarı kaydırdı
  const [panel, setPanel] = useState<Panel>(null);
  const [me, setMe] = useState({ name: "", email: "" });
  const [field, setField] = useState("");
  const abort = useRef<AbortController | null>(null);
  const request = useRef(0); // sohbet değişince eski yanıtları yok saymak için
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const refresh = useCallback(async () => {
    try { setList(await backend.conversations()); } catch (e) { setList((l) => l ?? []); setError(text(e)); }
  }, [backend]);

  useEffect(() => {
    refresh();
    backend.profile().then(setMe).catch(() => {});
    return () => { request.current++; abort.current?.abort(); };
  }, [backend, refresh]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, live]);

  function leave() {
    request.current++;
    abort.current?.abort();
    setLive(null);
    setError("");
    setMenu(false);
    setAway(false);
    stick.current = true;
  }
  function startNew() {
    leave();
    setActiveId(null);
    setMessages([]);
    setLoading(false);
  }
  async function open(id: string) {
    if (id === activeId) return setMenu(false);
    leave();
    const ticket = request.current;
    setActiveId(id);
    setMessages([]);
    setLoading(true);
    try {
      const rows = await backend.messages(id);
      if (ticket === request.current) setMessages(rows);
    } catch (e) {
      if (ticket === request.current) setError(text(e));
    } finally {
      if (ticket === request.current) setLoading(false);
    }
  }

  async function send(raw: string) {
    const content = raw.trim();
    if (!content || live !== null || loading) return;
    const ticket = ++request.current;
    const controller = new AbortController();
    abort.current = controller;
    const question: Msg = { id: crypto.randomUUID(), role: "user", content };
    stick.current = true;
    setError("");
    setDraft("");
    setMessages((m) => [...m, question]);
    setLive("");
    let id = activeId;
    let created = false;
    let answer = "";
    let failure = "";
    try {
      if (!id) {
        const title = content.replace(/\s+/g, " ");
        const c = await backend.create(title.length > 60 ? `${title.slice(0, 57).trimEnd()}…` : title);
        id = c.id;
        created = true;
        if (ticket === request.current) {
          setActiveId(id);
          setList((l) => [c, ...(l ?? [])]);
        }
      }
      await backend.send(id, content, mode, (full) => {
        answer = full;
        if (ticket === request.current) setLive(full);
      }, controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) failure = text(e);
    }
    if (ticket === request.current) {
      setLive(null);
      if (answer) setMessages((m) => [...m, { id: crypto.randomUUID(), role: "assistant", content: answer }]);
      if (failure) {
        setError(failure);
        if (!answer) { // hiç yanıt gelmedi: soruyu kutuya geri koy
          setMessages((m) => m.filter((x) => x.id !== question.id));
          setDraft((d) => d || content);
          if (created) setActiveId(null);
        }
      }
    }
    if (failure && !answer && created && id) await backend.remove(id).catch(() => {});
    refresh();
  }

  async function act(work: () => Promise<void>) {
    try { await work(); setPanel(null); } catch (e) { setPanel(null); setError(text(e)); }
  }

  const empty = !activeId && messages.length === 0;
  const title = list?.find((c) => c.id === activeId)?.title;
  const composer = (
    <div className="composer-wrap">
      {error && (
        <p className="error" role="alert">{error}
          <button type="button" className="icon-button" onClick={() => setError("")} aria-label="Uyarıyı kapat"><Icon name="close" size={18} /></button>
        </p>
      )}
      <Composer value={draft} onChange={setDraft} mode={mode} onMode={setMode} busy={live !== null}
        onSend={() => send(draft)} onStop={() => abort.current?.abort()} focusKey={activeId ?? "new"} />
    </div>
  );

  return (
    <div className="app">
      <Sidebar open={menu} list={list} activeId={activeId} name={me.name} email={me.email}
        onClose={() => setMenu(false)} onNew={startNew} onSelect={open}
        onRename={(c) => { setField(c.title); setPanel({ kind: "rename", target: c }); }}
        onDelete={(c) => setPanel({ kind: "delete", target: c })}
        onSettings={() => { setField(me.name); setPanel({ kind: "settings" }); }} />

      <main className={`chat ${empty ? "is-empty" : ""}`}>
        <header className="chat-top">
          <button type="button" className="icon-button only-narrow" onClick={() => setMenu(true)} aria-label="Sohbetleri aç"><Icon name="menu" /></button>
          <span className="chat-title">{title ?? ""}</span>
          {backend.demo && <button type="button" className="demo-tag" onClick={onSignOut}>Demodan çık</button>}
          <button type="button" className="icon-button only-narrow" onClick={startNew} aria-label="Yeni sohbet"><Icon name="plus" /></button>
        </header>

        <div className="scroller" ref={scroller} onScroll={(e) => {
          const el = e.currentTarget;
          const gap = el.scrollHeight - el.scrollTop - el.clientHeight;
          stick.current = gap < 80;
          setAway(!empty && gap > 240);
        }}>
          {empty ? (
            <div className="home">
              <div className="moon"><Mark state={draft ? "listening" : "idle"} lit /></div>
              <h1>{greeting()}{me.name && !backend.demo ? ` ${me.name.split(" ")[0]}` : ""}, <br />bugün ne konuşalım?</h1>
              <div className="topics" role="group" aria-label="Konular">
                {TOPICS.map((t, i) => (
                  <button key={t.name} type="button" aria-pressed={i === topic} onClick={() => setTopic(i)}><Icon name={t.icon} size={19} />{t.name}</button>
                ))}
              </div>
              <ul className="questions" key={topic}>
                {TOPICS[topic].questions.map((q) => <li key={q}><button type="button" onClick={() => send(q)}>{q}</button></li>)}
              </ul>
              <p className="fineprint">Consilia hata yapabilir. Özel bilgilerinizi yazmayın.</p>
            </div>
          ) : (
            <div className="thread" aria-busy={live !== null}>
              {loading && <div className="thinking" role="status"><Mark size={30} state="thinking" /><span>Sohbet açılıyor</span></div>}
              {messages.map((m) => <Message key={m.id} role={m.role} content={m.content} />)}
              {live === "" && <div className="thinking" role="status"><Mark size={30} state="thinking" /><span>Düşünüyor</span></div>}
              {live && <Message role="assistant" content={live} live />}
              {live === null && !backend.demo && messages.at(-1)?.role === "assistant" && (
                <div className="follow-ups" role="group" aria-label="Devam et">
                  {FOLLOW_UPS.map((f) => <button key={f} type="button" onClick={() => send(f)}>{f}</button>)}
                </div>
              )}
            </div>
          )}
        </div>
        {away && (
          <button type="button" className="to-end" aria-label="Son mesaja in" onClick={() => {
            stick.current = true;
            scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
          }}><Icon name="down" /></button>
        )}
        {composer}
      </main>

      {panel?.kind === "settings" && (
        <Dialog title="Ayarlar" onClose={() => setPanel(null)}>
          <form className="stack" onSubmit={(e) => {
            e.preventDefault();
            act(async () => { const n = field.trim(); await backend.rename(n); setMe((m) => ({ ...m, name: n })); });
          }}>
            <label className="field"><span>Adınız</span><input value={field} onChange={(e) => setField(e.target.value)} maxLength={80} /></label>
            <p className="muted">{me.email}</p>
            <fieldset className="themes">
              <legend>Görünüm</legend>
              {([["dark", "Gece"], ["light", "Gündüz"], ["system", "Cihaza uy"]] as const).map(([id, label]) => (
                <label key={id}><input type="radio" name="theme" checked={theme === id} onChange={() => onTheme(id)} /><span>{label}</span></label>
              ))}
            </fieldset>
            <button className="button">Değişiklikleri kaydet</button>
          </form>
          <div className="settings-foot">
            <button type="button" className="link danger" onClick={() => setPanel({ kind: "clear" })} disabled={!list?.length}>Tüm sohbetleri sil</button>
            <button type="button" className="link" onClick={onSignOut}>{backend.demo ? "Demodan çık" : "Çıkış yap"}</button>
          </div>
        </Dialog>
      )}
      {panel?.kind === "rename" && (
        <Dialog title="Sohbetin adını değiştir" onClose={() => setPanel(null)}>
          <form className="stack" onSubmit={(e) => {
            e.preventDefault();
            const { target } = panel;
            act(async () => { await backend.retitle(target.id, field.trim()); await refresh(); });
          }}>
            <label className="field"><span>Yeni ad</span><input value={field} onChange={(e) => setField(e.target.value)} maxLength={120} autoFocus /></label>
            <button className="button" disabled={!field.trim()}>Adı değiştir</button>
          </form>
        </Dialog>
      )}
      {(panel?.kind === "delete" || panel?.kind === "clear") && (
        <Dialog title={panel.kind === "clear" ? "Tüm sohbetler silinsin mi?" : "Sohbet silinsin mi?"} onClose={() => setPanel(null)}>
          <p>{panel.kind === "clear" ? `${list?.length ?? 0} sohbetin tamamı` : `“${panel.target.title}”`} kalıcı olarak silinir. Geri alınamaz.</p>
          <div className="actions">
            <button type="button" className="button secondary" onClick={() => setPanel(null)}>Vazgeç</button>
            <button type="button" className="button destructive" onClick={() => act(async () => {
              if (panel.kind === "clear") { startNew(); await backend.removeAll(); }
              else { if (panel.target.id === activeId) startNew(); await backend.remove(panel.target.id); }
              await refresh();
            })}>{panel.kind === "clear" ? "Tümünü sil" : "Sil"}</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
