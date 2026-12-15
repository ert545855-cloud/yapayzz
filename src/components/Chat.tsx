import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SKILLS } from "../../supabase/functions/_shared/skills.ts";
import { takeGoogleReturn, type Backend, type Connections, type Conversation, type Message as Msg, type Meta, type Mode, type OwnSkill, type Profile, type Settings as Saved } from "../lib/backend.ts";
import { save } from "../lib/blocks.ts";
import { cleanLook, type Look } from "../lib/look.ts";
import { Apps, buildSources } from "./Apps.tsx";
import { BlockContext } from "./Blocks.tsx";
import { Composer, type Pick } from "./Composer.tsx";
import { Dialog } from "./Dialog.tsx";
import { Icon, type IconName } from "./Icon.tsx";
import { Mark } from "./Mark.tsx";
import { Message } from "./Message.tsx";
import { Settings } from "./Settings.tsx";
import { Sidebar, useNarrow, type View } from "./Sidebar.tsx";
import { Skills } from "./Skills.tsx";

const STARTERS = ["sunum", "tablo", "grafik", "eposta", "karar", "belge"];
const MODES: [Mode, string, string, IconName][] = [["hizli", "Hızlı", "Günlük sorular için, saniyeler içinde", "bolt"], ["derin", "Derin", "Karşılaştırma ve planlar için, daha ayrıntılı", "layers"]];
type Panel = { kind: "settings" } | { kind: "clear" } | { kind: "rename" | "delete"; target: Conversation } | null;
const say = (e: unknown) => (e instanceof Error ? e.message : "Bir sorun oluştu. Yeniden deneyin.");

interface Props { backend: Backend; look: Look; onLook: (l: Look) => void; onSignOut: () => void }

export function Chat({ backend, look, onLook, onSignOut }: Props) {
  const narrow = useNarrow();
  const [view, setView] = useState<View>("chat");
  const [list, setList] = useState<Conversation[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [live, setLive] = useState<string | null>(null); // null: yanıt beklenmiyor
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<Mode>("hizli");
  const [modes, setModes] = useState(false);
  const [error, setError] = useState("");
  const [side, setSide] = useState(() => !matchMedia("(max-width: 860px)").matches);
  const [away, setAway] = useState(false); // kullanıcı yukarı kaydırdı
  const [panel, setPanel] = useState<Panel>(null);
  const [me, setMe] = useState<Profile>({ name: "", email: "", settings: {} });
  const [own, setOwn] = useState<OwnSkill[]>([]);
  const [apps, setApps] = useState<Connections | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [skillId, setSkillId] = useState<string | null>(null);
  const [active, setActive] = useState<string[]>([]); // seçili kaynaklar
  const [used, setUsed] = useState<number | null>(null);
  const [field, setField] = useState("");
  const abort = useRef<AbortController | null>(null);
  const request = useRef(0); // sohbet değişince eski yanıtları yok saymak için
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const settings = useRef<Saved>({});

  const refresh = useCallback(async () => {
    try { setList(await backend.conversations()); } catch (e) { setList((l) => l ?? []); setError(say(e)); }
  }, [backend]);
  const loadApps = useCallback(async () => { try { setApps(await backend.connections()); } catch (e) { console.error(e); } }, [backend]);

  useEffect(() => {
    refresh();
    backend.profile().then((p) => {
      setMe(p);
      settings.current = p.settings;
      if (p.settings.look) onLook(cleanLook(p.settings.look));
    }).catch((e) => setError(say(e)));
    backend.skills().then(setOwn).catch(console.error);
    const back = backend.demo ? null : takeGoogleReturn();
    if (back) {
      setView("apps");
      (back.denied ? Promise.reject(new Error("Google bağlantısı iptal edildi.")) : backend.connect("google_finish", { state: back.state, code: back.code }))
        .then(() => setNotice({ ok: true, text: "Gmail ve Google Takvim bağlandı." }), (e) => setNotice({ ok: false, text: say(e) }))
        .finally(loadApps);
    } else loadApps();
    return () => { request.current++; abort.current?.abort(); };
  }, [backend]); // eslint-disable-line

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, live]);
  useEffect(() => {
    if (!modes) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.(".mode")) setModes(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setModes(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [modes]);

  const picks = useMemo<Pick[]>(() => [
    ...own.map((s) => ({ ...s, icon: "spark" as IconName })),
    ...SKILLS.map((s) => ({ id: s.id, name: s.name, description: s.description, icon: s.icon as IconName })),
  ], [own]);
  const skill = picks.find((s) => s.id === skillId) ?? null;
  const sources = useMemo(() => buildSources(apps), [apps]);
  const off = me.settings.skillsOff ?? [];

  function patchSettings(change: Saved, name?: string) {
    settings.current = { ...settings.current, ...change };
    setMe((m) => ({ ...m, ...(name !== undefined && { name }), settings: settings.current }));
    return backend.saveProfile({ name, settings: settings.current });
  }
  function changeLook(next: Look) {
    onLook(next);
    clearTimeout(saving.current);
    saving.current = setTimeout(() => patchSettings({ look: next }).catch((e) => setError(say(e))), 600);
  }

  function leave() {
    request.current++;
    abort.current?.abort();
    setLive(null);
    setError("");
    setAway(false);
    setView("chat");
    if (narrow) setSide(false);
    stick.current = true;
  }
  function startNew() {
    leave();
    setActiveId(null);
    setMessages([]);
    setLoading(false);
    setSkillId(null);
  }
  function go(v: View) { setView(v); setNotice(null); if (narrow) setSide(false); }
  function trySkill(id: string, example = "") {
    startNew();
    setSkillId(id);
    setDraft(example);
  }
  async function open(id: string) {
    if (id === activeId) { setView("chat"); if (narrow) setSide(false); return; }
    leave();
    const ticket = request.current;
    setActiveId(id);
    setMessages([]);
    setLoading(true);
    try {
      const rows = await backend.messages(id);
      if (ticket === request.current) setMessages(rows);
    } catch (e) {
      if (ticket === request.current) setError(say(e));
    } finally {
      if (ticket === request.current) setLoading(false);
    }
  }

  async function send(raw: string, again = false) {
    const content = raw.trim();
    if ((!content && !again) || live !== null || loading) return;
    const ticket = ++request.current;
    const controller = new AbortController();
    abort.current = controller;
    const before = messages;
    const question: Msg = { id: crypto.randomUUID(), role: "user", content };
    stick.current = true;
    setError("");
    if (!again) setDraft("");
    setMessages(again ? before.slice(0, -1) : [...before, question]);
    setLive("");
    const picked = skillId;
    let id = activeId;
    let created = false;
    let answer = "";
    let failure = "";
    let meta: Meta = {};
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
      setSkillId(null);
      meta = await backend.send(id, content, { mode, skill: picked ?? undefined, sources: active, regenerate: again || undefined }, (full) => {
        answer = full;
        if (ticket === request.current) setLive(full);
      }, controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) failure = say(e);
    }
    if (ticket === request.current) {
      setLive(null);
      if (answer) setMessages((m) => [...m, { id: crypto.randomUUID(), role: "assistant", content: answer, meta }]);
      else if (again) setMessages(before);
      if (failure) {
        setError(failure);
        if (!answer && !again) { // hiç yanıt gelmedi: soruyu kutuya geri koy
          setMessages(before);
          setDraft((d) => d || content);
          setSkillId(picked);
          if (created) setActiveId(null);
        }
      }
    }
    if (failure && !answer && created && id) await backend.remove(id).catch(() => {});
    refresh();
  }
  const sendRef = useRef(send);
  sendRef.current = send;
  const retry = useCallback(() => sendRef.current("", true), []);

  async function act(work: () => Promise<void>) {
    try { await work(); setPanel(null); } catch (e) { setPanel(null); setError(say(e)); }
  }
  async function saveSkill(s: Omit<OwnSkill, "id"> & { id?: string }) {
    const saved = await backend.saveSkill(s);
    setOwn((l) => (l.some((x) => x.id === saved.id) ? l.map((x) => (x.id === saved.id ? saved : x)) : [...l, saved]));
  }
  async function exportChats() {
    const all = [];
    for (const c of list ?? []) all.push({ baslik: c.title, tarih: c.updated_at, mesajlar: (await backend.messages(c.id)).map((m) => ({ kim: m.role === "user" ? "Siz" : "Consilia", metin: m.content })) });
    save("Consilia sohbetleri.json", new Blob([JSON.stringify(all, null, 2)], { type: "application/json" }));
  }

  const blockContext = useMemo(() => ({ live: false, addSkill: saveSkill }), [backend]); // eslint-disable-line
  const liveContext = useMemo(() => ({ live: true }), []);
  const empty = !activeId && messages.length === 0;
  const last = messages.length - 1;
  const composer = (
    <div className="composer-wrap">
      {error && (
        <p className="error" role="alert">{error}
          <button type="button" className="icon-button" onClick={() => setError("")} aria-label="Uyarıyı kapat"><Icon name="close" size={18} /></button>
        </p>
      )}
      <Composer value={draft} onChange={setDraft} busy={live !== null} onSend={() => send(draft)} onStop={() => abort.current?.abort()}
        focusKey={activeId ?? "new"} skills={picks} skill={skill} onSkill={(s) => setSkillId(s?.id ?? null)} sources={sources} active={active}
        onSource={(id) => setActive((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))} onConnect={() => go("apps")} />
      <p className="fineprint">Consilia hata yapabilir. Önemli bilgileri ayrıca kontrol edin.</p>
    </div>
  );
  const starters = (
    <div className="starters">
      {STARTERS.map((id) => SKILLS.find((s) => s.id === id)!).map((s) => (
        <button key={s.id} type="button" onClick={() => { setSkillId(s.id); setDraft(s.example); }}><Icon name={s.icon as IconName} size={18} />{s.name}</button>
      ))}
      <button type="button" onClick={() => go("skills")}>Tümü</button>
    </div>
  );

  return (
    <div className={`app ${side ? "with-side" : ""}`}>
      <Sidebar open={side} view={view} list={list} activeId={activeId} name={me.name} email={me.email}
        onClose={() => setSide(false)} onNew={startNew} onView={go} onSelect={open}
        onRename={(c) => { setField(c.title); setPanel({ kind: "rename", target: c }); }}
        onDelete={(c) => setPanel({ kind: "delete", target: c })}
        onSettings={() => { backend.usedToday().then(setUsed).catch(() => {}); if (narrow) setSide(false); setPanel({ kind: "settings" }); }} />

      <main className={`chat ${view === "chat" && empty ? "is-empty" : ""}`}>
        <header className="chat-top">
          {!side && <button type="button" className="icon-button" onClick={() => setSide(true)} aria-label="Menüyü aç"><Icon name={narrow ? "menu" : "panel"} size={22} /></button>}
          <div className="mode">
            <button type="button" aria-expanded={modes} onClick={() => setModes(!modes)}>Consilia <span>{MODES.find(([id]) => id === mode)![1]}</span><Icon name="chevron" size={18} /></button>
            {modes && (
              <div className="pop" role="radiogroup" aria-label="Yanıt türü">
                {MODES.map(([id, name, text, icon]) => (
                  <button key={id} type="button" className="option" role="radio" aria-checked={mode === id} onClick={() => { setMode(id); setModes(false); }}>
                    <Icon name={icon} /><span><strong>{name}</strong><small>{text}</small></span>{mode === id && <Icon name="check" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          {backend.demo && <button type="button" className="act" onClick={onSignOut}>Demodan çık</button>}
          {(narrow || !side) && <button type="button" className="icon-button" onClick={startNew} aria-label="Yeni sohbet"><Icon name="compose" size={22} /></button>}
        </header>

        {view === "skills" && (
          <div className="scroller">
            <Skills own={own} off={off} onUse={trySkill} onSave={saveSkill}
              onToggle={(id) => patchSettings({ skillsOff: off.includes(id) ? off.filter((x) => x !== id) : [...off, id] }).catch((e) => setError(say(e)))}
              onRemove={async (id) => { await backend.removeSkill(id); setOwn((l) => l.filter((x) => x.id !== id)); }} />
          </div>
        )}
        {view === "apps" && (
          <div className="scroller">
            <Apps demo={backend.demo} data={apps} notice={notice} onAction={async (action, data) => {
              const r = await backend.connect(action, data);
              if (action !== "google_start") {
                setNotice(null);
                if (action === "disconnect") setActive((a) => a.filter((x) => (data?.provider === "notion" ? x !== "notion" : x !== "gmail" && x !== "takvim")));
                await loadApps();
              }
              return r;
            }} />
          </div>
        )}
        {view === "chat" && empty && (
          <div className="home">
            <Mark size={44} />
            <h1>{me.name && !backend.demo ? `Merhaba ${me.name.split(" ")[0]}, nereden başlayalım?` : "Nereden başlayalım?"}</h1>
            {!narrow && composer}
            {starters}
          </div>
        )}
        {view === "chat" && !empty && (
          <div className="scroller" ref={scroller} onScroll={(e) => {
            const el = e.currentTarget;
            const gap = el.scrollHeight - el.scrollTop - el.clientHeight;
            stick.current = gap < 80;
            setAway(gap > 240);
          }}>
            <div className="thread" aria-busy={live !== null}>
              {loading && <div className="thinking" role="status"><Mark size={26} state="thinking" /><span>Sohbet açılıyor</span></div>}
              <BlockContext.Provider value={blockContext}>
                {messages.map((m, i) => <Message key={m.id} role={m.role} content={m.content} meta={m.meta} onAgain={i === last && m.role === "assistant" && live === null ? retry : undefined} />)}
              </BlockContext.Provider>
              {live === "" && <div className="thinking" role="status"><Mark size={26} state="thinking" /><span>{active.length ? "Kaynaklar okunuyor" : "Düşünüyor"}</span></div>}
              {live && <BlockContext.Provider value={liveContext}><Message role="assistant" content={live} live /></BlockContext.Provider>}
            </div>
          </div>
        )}
        {view === "chat" && away && !empty && (
          <button type="button" className="to-end" aria-label="Son mesaja in" onClick={() => {
            stick.current = true;
            scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
          }}><Icon name="down" /></button>
        )}
        {view === "chat" && (narrow || !empty) && composer}
      </main>

      {panel?.kind === "settings" && (
        <Settings demo={backend.demo} me={me} look={look} used={used} chats={list?.length ?? 0} onLook={changeLook}
          onSave={(name, about, style) => patchSettings({ about, style }, name)} onExport={exportChats}
          onClear={() => setPanel({ kind: "clear" })} onSignOut={onSignOut} onClose={() => setPanel(null)} />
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
