import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { isTable, tablesOf, toCsv } from "../../supabase/functions/_shared/tables.ts";
import { GROUPS, SKILLS } from "../../supabase/functions/_shared/skills.ts";
import { inCode } from "../../supabase/functions/_shared/text.ts";
import { takeGoogleReturn, type Backend, type Connections, type Conversation, type FileRef, type Message as Msg, type Meta, type Mode, type Model, type Plan, type OwnSkill, type Profile, type Project, type Settings as Saved } from "../lib/backend.ts";
import { save } from "../lib/blocks.ts";
import { readFile } from "../lib/files.ts";
import { cleanLook, type Look } from "../lib/look.ts";
import { Apps, buildSources } from "./Apps.tsx";
import { BlockContext, CopyButton, type BlockTools } from "./Blocks.tsx";
import { Composer, type Attached, type Pick } from "./Composer.tsx";
import { Dialog } from "./Dialog.tsx";
import { FileContext } from "./FileContext.ts";
import { Icon, type IconName } from "./Icon.tsx";
import { Mark } from "./Mark.tsx";
import { Message, Think } from "./Message.tsx";
import { ProjectForm, ProjectPage } from "./Projects.tsx";
import { Settings } from "./Settings.tsx";
import { Sidebar, useNarrow, type View } from "./Sidebar.tsx";
import { Learn, type VoteExtra } from "./Learn.tsx";
import { Plans } from "./Plans.tsx";
import { Skills } from "./Skills.tsx";
import { Talk } from "./Talk.tsx";
import { Studio, StudioHealth, type SessionMetric } from "./Studio.tsx";
import { canTalk, wake } from "../lib/voice.ts";

const STARTERS = ["gorsel", "video", "uygulama", "sarki", "dusun", "arastirma"];
const MODES: [Mode, string, string, IconName][] = [
  ["hizli", "Hızlı", "Günlük sorular için", "bolt"],
  ["derin", "Derin", "Önce uzun uzun düşünür, düşüncesini de gösterir. Daha yavaş", "brain"],
  ["kurul", "Danışma kurulu", "Üç model ayrı ayrı düşünür, tek karar çıkar. 4 mesaj hakkı kullanır", "council"],
];
// Siri kestirmesi ve uygulama simgesindeki "Konuş" bu adresle açar: /?konus=1
const wantsTalk = new URLSearchParams(location.search).has("konus");
type Panel = { kind: "settings"; tab?: string } | { kind: "clear" } | { kind: "project"; target: Project | null } | { kind: "rename" | "delete" | "move" | "share"; target: Conversation } | null;
interface Upload extends Attached { refs?: FileRef[] }
const say = (e: unknown) => (e instanceof Error ? e.message : "Bir sorun oluştu. Yeniden deneyin.");

interface Props { backend: Backend; look: Look; onLook: (l: Look) => void; onSignOut: () => void }

export function Chat({ backend, look, onLook, onSignOut }: Props) {
  const narrow = useNarrow();
  const [view, setView] = useState<View>("chat");
  const [list, setList] = useState<Conversation[] | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null); // açık proje sayfası veya yeni sohbetin projesi
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [live, setLive] = useState<string | null>(null); // null: yanıt beklenmiyor
  const [step, setStep] = useState("");
  const [thought, setThought] = useState("");
  const [liveMeta, setLiveMeta] = useState<Meta>({});
  const [draft, setDraft] = useState("");
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [mode, setMode] = useState<Mode>("hizli");
  const [model, setModel] = useState("");
  const [models, setModels] = useState<Model[]>([]);
  const [modes, setModes] = useState(false);
  const [error, setError] = useState("");
  const [metrics, setMetrics] = useState<SessionMetric[]>([]);
  const [side, setSide] = useState(() => !matchMedia("(max-width: 860px)").matches);
  const [away, setAway] = useState(false); // kullanıcı yukarı kaydırdı
  const [panel, setPanel] = useState<Panel>(null);
  const [me, setMe] = useState<Profile>({ name: "", email: "", settings: {} });
  const [own, setOwn] = useState<OwnSkill[]>([]);
  const [apps, setApps] = useState<Connections | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [skillId, setSkillId] = useState<string | null>(null);
  const [active, setActive] = useState<string[]>([]); // seçili kaynaklar
  const [shelf, setShelf] = useState<FileRef[]>([]); // açık sohbetin projesindeki dosyalar
  const talkable = canTalk(!backend.demo);
  const [talk, setTalk] = useState<"" | "auto" | "tap">(wantsTalk && talkable ? "tap" : "");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [field, setField] = useState("");
  const [link, setLink] = useState<string | null | undefined>(undefined); // paylaşım adresi
  const [freshId, setFreshId] = useState(""); // az önce gelen yanıt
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

  const loadPlan = useCallback(() => { backend.plan().then(setPlan).catch(console.error); }, [backend]);

  useEffect(() => {
    refresh();
    loadPlan();
    if (wantsTalk) history.replaceState(null, "", location.pathname);
    backend.profile().then((p) => {
      setMe(p);
      settings.current = p.settings;
      if (p.settings.look) onLook(cleanLook(p.settings.look));
    }).catch((e) => setError(say(e)));
    backend.skills().then(setOwn).catch(console.error);
    backend.projects().then(setProjects).catch(console.error);
    backend.models().then(setModels).catch(console.error);
    const back = backend.demo ? null : takeGoogleReturn();
    if (back) {
      setView("apps");
      (back.denied ? Promise.reject(new Error("Google bağlantısı iptal edildi.")) : backend.connect("google_finish", { state: back.state, code: back.code }))
        .then(() => setNotice({ ok: true, text: "Gmail, Takvim ve Drive bağlandı." }), (e) => setNotice({ ok: false, text: say(e) }))
        .finally(loadApps);
    } else loadApps();
    return () => { request.current++; abort.current?.abort(); };
  }, [backend]); // eslint-disable-line

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, live, step]);
  useEffect(() => { // kart açılınca (görsel, önizleme) sonda kal
    const el = scroller.current;
    if (!el?.firstElementChild) return;
    const ro = new ResizeObserver(() => { if (stick.current) el.scrollTop = el.scrollHeight; });
    ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [activeId, view, messages.length === 0]); // eslint-disable-line
  useEffect(() => {
    if (!modes) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.(".mode")) setModes(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setModes(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [modes]);

  const picks = useMemo<Pick[]>(() => [
    ...own.map((s) => ({ ...s, icon: "spark" as IconName, group: "Sizin becerileriniz" })),
    ...GROUPS.flatMap((group) => SKILLS.filter((s) => s.group === group).map((s) => ({ id: s.id, name: s.name, description: s.description, icon: s.icon as IconName, group }))),
  ], [own]);
  const skill = picks.find((s) => s.id === skillId) ?? null;
  const sources = useMemo(() => buildSources(apps), [apps]);
  const off = me.settings.skillsOff ?? [];
  const current = list?.find((c) => c.id === activeId);
  const project = projects.find((p) => p.id === (view === "project" || !activeId ? projectId : current?.project_id));

  useEffect(() => { if (project) backend.projectFiles(project.id).then(setShelf, () => setShelf([])); else setShelf([]); }, [project?.id, messages.length === 0]); // eslint-disable-line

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
  function startNew(inProject: string | null = null) {
    leave();
    setActiveId(null);
    setProjectId(inProject);
    setMessages([]);
    setLoading(false);
    setSkillId(null);
  }
  function go(v: View) { if (v === "plans") loadPlan(); setView(v); setNotice(null); if (narrow) setSide(false); }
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

  async function attach(files: File[]) {
    setError("");
    for (const file of files.slice(0, 6 - uploads.length)) {
      const key = crypto.randomUUID();
      setUploads((u) => [...u, { key, name: file.name || "fotoğraf", state: "busy" }]);
      try {
        const parts = await readFile(file);
        const refs: FileRef[] = [];
        for (const part of parts) { refs.push(await backend.addFile(part)); if (part.note) setError(`${file.name}: ${part.note}`); }
        const image = parts[0].blob ? URL.createObjectURL(parts[0].blob) : undefined;
        setUploads((u) => u.map((x) => (x.key === key ? { ...x, state: "ok", refs, image } : x)));
      } catch (e) {
        setUploads((u) => u.filter((x) => x.key !== key));
        setError(`${file.name}: ${say(e)}`);
      }
    }
  }
  function detach(key: string) {
    uploads.find((u) => u.key === key)?.refs?.forEach((f) => backend.removeFile(f).catch(console.error));
    setUploads((u) => u.filter((x) => x.key !== key));
  }

  async function send(raw: string, how: "new" | "again" | "more" | "ask" | "edit" = "new", round = 0, voice = false, target = "") {
    const again = how === "again" || how === "more";
    const aside = how === "ask" || how === "edit"; // düğmeden gelen soru: kullanıcının yazdığı taslağa dokunmaz
    const refs = again || aside ? [] : uploads.flatMap((u) => u.refs ?? []).slice(0, 6);
    const content = raw.trim() || (refs.length ? "Bu dosyayı incele ve önemli noktaları özetle." : "");
    if ((!content && !again) || live !== null || loading || (how === "new" && uploads.some((u) => u.state === "busy"))) return;
    const ticket = ++request.current;
    const startedAt = performance.now();
    const controller = new AbortController();
    abort.current = controller;
    const before = messages, sent = uploads;
    const spot = how === "edit" ? before.findIndex((m) => m.id === target) : -1;
    const kept = spot >= 0 ? before[spot].meta?.files : undefined; // düzenlenen mesajın dosyaları kalır
    const previous = how === "more" ? before.at(-1)!.content : "";
    const question: Msg = { id: crypto.randomUUID(), role: "user", content, ...((refs.length || kept) && { meta: { files: kept ?? refs } }) };
    stick.current = true;
    setView("chat");
    setError("");
    if (how === "new") { setDraft(""); setUploads([]); }
    setMessages(again ? before.slice(0, -1) : [...(spot >= 0 ? before.slice(0, spot) : before), question]);
    setLive(previous);
    setLiveMeta(how === "more" ? before.at(-1)!.meta ?? {} : {});
    setThought("");
    setStep(how === "more" ? "Devam ediyor" : "Gönderiliyor");
    const picked = aside ? null : skillId;
    const inProject = projectId;
    let id = activeId;
    let created = false;
    let answer = "";
    let failure = "";
    let meta: Meta = {};
    try {
      if (!id) {
        const title = content.replace(/\s+/g, " ");
        const c = await backend.create(title.length > 60 ? `${title.slice(0, 57).trimEnd()}…` : title, inProject);
        id = c.id;
        created = true;
        if (ticket === request.current) {
          setActiveId(id);
          setList((l) => [c, ...(l ?? [])]);
        }
      }
      if (!aside) setSkillId(null);
      const mine = () => ticket === request.current;
      meta = await backend.send(id, content, {
        mode: voice ? "hizli" : mode, model: voice ? undefined : model || undefined, voice: voice || undefined, message_id: again ? undefined : question.id, edit: spot >= 0 ? target : undefined, skill: picked ?? undefined, sources: active, files: refs.length ? refs.map((f) => f.id) : undefined,
        regenerate: how === "again" || undefined, extend: how === "more" || undefined, partial: how === "more" ? previous : undefined,
      }, {
        onText: (full) => { answer = full; if (mine()) setLive(previous + full); },
        onThink: (t) => { if (mine()) setThought(t); },
        onStatus: (s) => { if (mine()) setStep(s); },
        onMeta: (m) => { meta = m; if (mine()) setLiveMeta(m); },
      }, controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) failure = say(e);
      if (answer) meta = { ...meta, cut: true };
    }
    if (!controller.signal.aborted) {
      const metric: SessionMetric = { ms: Math.round(performance.now() - startedAt), ok: Boolean(answer) && !failure, kind: failure.includes("kota") ? "quota" : failure ? "error" : answer ? "ok" : "empty" };
      setMetrics((m) => [...m, metric].slice(-100));
    }
    if (ticket === request.current) {
      setLive(null);
      if (answer) {
        const done: Msg = { id: meta.id ?? crypto.randomUUID(), role: "assistant", content: previous + answer, meta };
        setFreshId(done.id);
        setMessages((m) => [...m, done]);
        // Kod sunucu süresine takıldıysa kullanıcıya sormadan sürdür
        if (meta.cut && !failure && !controller.signal.aborted && round < 3 && inCode(done.content)) setTimeout(() => { if (ticket === request.current) sendRef.current("", "more", round + 1); }, 400);
      } else if (again) setMessages(before);
      if (failure) {
        setError(failure);
        if (!answer && !again) { // hiç yanıt gelmedi: soruyu kutuya geri koy
          setMessages(before);
          if (!aside) setDraft((d) => d || raw.trim());
          setUploads((u) => (u.length ? u : sent));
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
  const retry = useCallback(() => sendRef.current("", "again"), []);
  const askNow = useCallback((t: string) => { sendRef.current(t, "ask"); }, []);
  const editMessage = useCallback((id: string, t: string) => { sendRef.current(t, "edit", 0, false, id); }, []);
  const speakOut = useCallback((t: string) => { sendRef.current(t, "ask", 0, true); }, []);
  const vote = useCallback((id: string, v: number, extra?: VoteExtra) => backend.vote(id, v, extra), [backend]);
  const more = useCallback(() => sendRef.current("", "more"), []);
  const showMemory = useCallback(() => setPanel({ kind: "settings", tab: "memory" }), []);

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
  const linkOf = (token: string) => `${location.origin}/?paylasim=${token}`;
  function openShare(c: Conversation) {
    setLink(undefined);
    setPanel({ kind: "share", target: c });
    backend.shareToken(c.id).then((t) => setLink(t && linkOf(t)), () => setLink(null));
  }

  // Sohbete veya projesine eklenen tablolar (Python kodu bunları dosya olarak okur)
  const tableKey = [...messages.flatMap((m) => m.meta?.files ?? []), ...shelf].filter((f) => f.kind === "text" && isTable(f.name)).map((f) => f.id).filter((x, i, a) => a.indexOf(x) === i).join(",");
  const tools = useMemo<BlockTools>(() => ({
    live: false, addSkill: saveSkill, ask: askNow, images: { saved: backend.savedImage, make: backend.makeImage },
    tables: tableKey ? async () => (await backend.fileTexts(tableKey.split(","))).flatMap((f) => tablesOf(f.name, f.content).map((t) => ({ file: t.file, csv: toCsv(t.rows) }))) : undefined,
    sing: plan?.songs && plan.premium ? backend.song : undefined,
  }), [backend, tableKey, plan?.songs, plan?.premium]); // eslint-disable-line
  // Kendi düzeltmesi de hata verirse durur, sonsuza kadar denemez
  const asked = messages.findLast((m) => m.role === "user")?.content ?? "";
  const autoFix = !backend.demo && me.settings.autoFixOff !== true && !asked.includes("çalışırken şu hatayı verdi");
  const freshTools = useMemo<BlockTools>(() => ({ ...tools, fresh: true, autoFix }), [tools, autoFix]);
  const liveTools = useMemo<BlockTools>(() => ({ live: true }), []);
  const empty = !activeId && messages.length === 0;
  const last = messages.length - 1;
  const chosen = models.find((m) => m.id === model);
  const composer = (
    <div className="composer-wrap">
      {error && (
        <p className="error" role="alert">{error}
          <button type="button" className="icon-button" onClick={() => setError("")} aria-label="Uyarıyı kapat"><Icon name="close" size={18} /></button>
        </p>
      )}
      <Composer value={draft} onChange={setDraft} busy={live !== null} onSend={() => send(draft)} onStop={() => abort.current?.abort()} onTalk={talkable ? () => { wake(); setTalk("auto"); } : undefined}
        focusKey={activeId ?? "new"} skills={picks} skill={skill} onSkill={(s) => setSkillId(s?.id ?? null)} sources={sources} active={active}
        onSource={(id) => setActive((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id].slice(-5)))} onConnect={() => go("apps")}
        files={uploads} onFiles={attach} onDrop={detach} onError={setError} />
      <p className="fineprint">Consilia hata yapabilir. Önemli bilgileri ayrıca kontrol edin.</p>
    </div>
  );
  const starters = (
    <div className="starters studio-starters">
      {STARTERS.map((id) => SKILLS.find((s) => s.id === id)!).map((s) => (
        <button key={s.id} type="button" onClick={() => { setSkillId(s.id); setDraft(s.example); }}><Icon name={s.icon as IconName} size={18} /><span><strong>{s.name}</strong><small>{s.description}</small></span></button>
      ))}
      <button type="button" onClick={() => go("studio")}><Icon name="layers" size={20}/><span><strong>Consilia Studio</strong><small>Tüm üretim araçları</small></span></button><button type="button" onClick={() => go("skills")}><Icon name="spark" size={20}/><span><strong>Tüm beceriler</strong><small>Keşfet ve özelleştir</small></span></button>
    </div>
  );

  return (
    <FileContext.Provider value={backend.fileUrl}>
      <div className={`app ${side ? "with-side" : ""}`}>
        <Sidebar open={side} view={view} list={list} activeId={activeId} name={me.name} email={me.email} premium={plan ? plan.premium : null} admin={plan?.admin === true} projects={projects} projectId={projectId}
          onClose={() => setSide(false)} onNew={() => startNew()} onView={go} onSelect={open}
          onProject={(id) => { leave(); setActiveId(null); setMessages([]); setProjectId(id); setView("project"); }} onNewProject={() => setPanel({ kind: "project", target: null })}
          onMove={(c) => setPanel({ kind: "move", target: c })}
          onRename={(c) => { setField(c.title); setPanel({ kind: "rename", target: c }); }}
          onDelete={(c) => setPanel({ kind: "delete", target: c })}
          onSettings={() => { loadPlan(); if (narrow) setSide(false); setPanel({ kind: "settings" }); }} />

        <main className={`chat ${view === "chat" && empty ? "is-empty" : ""}`}>
          <header className="chat-top">
            {!side && <button type="button" className="icon-button" onClick={() => setSide(true)} aria-label="Menüyü aç"><Icon name={narrow ? "menu" : "panel"} size={22} /></button>}
            <div className="mode">
              <button type="button" aria-expanded={modes} onClick={() => setModes(!modes)}>{!narrow && "Consilia "}<span>{MODES.find(([id]) => id === mode)![1]}{chosen && mode !== "kurul" ? `, ${chosen.name.replace("Consilia ", "")}` : ""}</span><Icon name="chevron" size={18} /></button>
              {modes && (
                <div className="pop">
                  <div role="radiogroup" aria-label="Yanıt türü">
                    {MODES.map(([id, name, text, icon]) => (
                      <button key={id} type="button" className="option" role="radio" aria-checked={mode === id} onClick={() => { setMode(id); setModes(false); }}>
                        <Icon name={icon} /><span><strong>{name}</strong><small>{text}</small></span>{mode === id && <Icon name="check" />}
                      </button>
                    ))}
                  </div>
                  {models.length > 0 && mode !== "kurul" && (
                    <div role="radiogroup" aria-label="Model">
                      <h3>Model</h3>
                      {[{ id: "", name: "Otomatik", about: "Soruya uygun olanı seçer", premium: false }, ...models].map((m) => (
                        <button key={m.id} type="button" className="option" role="radio" aria-checked={model === m.id} onClick={() => { setModes(false); if (m.premium && !plan?.premium) go("plans"); else setModel(m.id); }}>
                          <span><strong>{m.name}</strong><small>{m.about}</small></span>{model === m.id ? <Icon name="check" /> : m.premium && !plan?.premium && <em className="tag">Premium</em>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            {view === "chat" && current && !backend.demo && messages.length > 0 && <button type="button" className="icon-button" onClick={() => openShare(current)} aria-label="Sohbeti paylaş" title="Sohbeti paylaş"><Icon name="share" size={21} /></button>}
            {backend.demo && <button type="button" className="act" onClick={onSignOut}>Demodan çık</button>}
            {(narrow || !side) && <button type="button" className="icon-button" onClick={() => startNew()} aria-label="Yeni sohbet"><Icon name="compose" size={22} /></button>}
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
              <Apps demo={backend.demo} data={apps} notice={notice} onTry={(id) => { startNew(); setActive([id]); }} onAction={async (action, data) => {
                const r = await backend.connect(action, data);
                if (action !== "google_start") {
                  setNotice(null);
                  if (action === "disconnect") setActive((a) => a.filter((x) => (data?.provider === "google" ? !["gmail", "takvim", "drive"].includes(x) : x !== data?.provider)));
                  await loadApps();
                }
                return r;
              }} />
            </div>
          )}
          {view === "studio" && <div className="scroller"><Studio backend={backend} scope={backend.demo ? "demo" : me.email} onUse={trySkill} /></div>}
          {view === "health" && plan?.admin && <div className="scroller"><StudioHealth backend={backend} plan={plan} metrics={metrics} onRefresh={loadPlan} /></div>}
          {view === "learn" && <div className="scroller"><Learn backend={backend} /></div>}
          {view === "plans" && <div className="scroller"><Plans backend={backend} plan={plan} onChange={loadPlan} /></div>}
          {view === "project" && project && (
            <div className="scroller">
              <ProjectPage backend={backend} project={project} chats={(list ?? []).filter((c) => c.project_id === project.id)}
                onEdit={() => setPanel({ kind: "project", target: project })} onOpen={open} onNew={() => startNew(project.id)} />
            </div>
          )}
          {view === "chat" && empty && (
            <div className="home">
              <div className="home-orbit"><Mark size={52} /></div><span className="studio-eyebrow">CONSILIA · ÇALIŞMA ALANI</span>
              <h1>{me.name && !backend.demo ? `Merhaba ${me.name.split(" ")[0]}, nereden başlayalım?` : "Nereden başlayalım?"}</h1>
              {project && <p className="in-project"><Icon name="folder" size={18} />{project.name}</p>}
              <p className="home-intro">Düşün, keşfet, tasarla. Fikirlerini bir çalışma alanında hayata geçir.</p>
              {starters}
              {!narrow && composer}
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
                {messages.map((m, i) => (
                  <BlockContext.Provider key={m.id} value={m.id === freshId ? freshTools : tools}>
                    <Message role={m.role} content={m.content} meta={m.meta} onAgain={i === last && m.role === "assistant" && live === null ? retry : undefined}
                      onMore={i === last && live === null ? more : undefined} onMemory={showMemory} id={m.meta?.id ?? m.id} vote={m.vote} onVote={backend.demo ? undefined : vote} onEdit={live === null && !loading ? editMessage : undefined} onAsk={i === last && live === null ? askNow : undefined} />
                  </BlockContext.Provider>
                ))}
                {live && <BlockContext.Provider value={liveTools}><Message role="assistant" content={live} meta={liveMeta} live /></BlockContext.Provider>}
                {live === "" && <div className="thinking" role="status"><Mark size={26} state="thinking" /><span>{step}</span></div>}
                {live === "" && thought && <Think text={thought} />}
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
          {narrow && live === null && !side && <nav className="studio-mobile-nav" aria-label="Hızlı gezinme">
            <button type="button" aria-current={view === "chat" ? "page" : undefined} onClick={() => go("chat")}><Icon name="compose"/>Sohbet</button>
            <button type="button" aria-current={view === "studio" ? "page" : undefined} onClick={() => go("studio")}><Icon name="layers"/>Studio</button>
            <button type="button" aria-current={view === "skills" ? "page" : undefined} onClick={() => go("skills")}><Icon name="spark"/>Beceriler</button>
            <button type="button" onClick={() => setSide(true)}><Icon name="folder"/>Projeler</button>
            <button type="button" onClick={() => setPanel({kind:"settings"})}><Icon name="settings"/>Ayarlar</button>
          </nav>}
        </main>

        {talk && <Talk live={live} answer={messages.at(-1)?.role === "assistant" ? messages.at(-1)!.content : ""} error={error} auto={talk === "auto"}
          onSay={speakOut} onStop={() => abort.current?.abort()} onClose={() => setTalk("")} transcribe={backend.transcribe} />}
        {panel?.kind === "settings" && (
          <Settings backend={backend} tab={panel.tab} demo={backend.demo} me={me} look={look} plan={plan} onPlans={() => { setPanel(null); go("plans"); }} chats={list?.length ?? 0} onLook={changeLook}
            onSave={(name, about, style) => patchSettings({ about, style }, name)} onSwitch={patchSettings} onExport={exportChats}
            onClear={() => setPanel({ kind: "clear" })} onSignOut={onSignOut} onClose={() => setPanel(null)} />
        )}
        {panel?.kind === "project" && (
          <ProjectForm project={panel.target} onClose={() => setPanel(null)}
            onSave={async (p) => {
              const saved = await backend.saveProject(p);
              setProjects((l) => (p.id ? l.map((x) => (x.id === saved.id ? saved : x)) : [...l, saved]));
              setPanel(null);
              if (!p.id) { leave(); setActiveId(null); setMessages([]); setProjectId(saved.id); setView("project"); }
            }}
            onRemove={panel.target ? async () => {
              const { id } = panel.target!;
              await backend.removeProject(id);
              setProjects((l) => l.filter((x) => x.id !== id));
              setPanel(null);
              startNew();
              await refresh();
            } : undefined} />
        )}
        {panel?.kind === "move" && (
          <Dialog title="Projeye taşı" onClose={() => setPanel(null)}>
            <div>
              {[...projects, { id: null, name: "Proje dışında" }].map((p) => (
                <button key={p.id ?? "yok"} type="button" className="option" onClick={() => act(async () => { await backend.move(panel.target.id, p.id); await refresh(); })}>
                  <Icon name={p.id ? "folder" : "close"} /><span><strong>{p.name}</strong></span>{panel.target.project_id === p.id && <Icon name="check" />}
                </button>
              ))}
            </div>
          </Dialog>
        )}
        {panel?.kind === "share" && (
          <Dialog title="Sohbeti paylaş" onClose={() => setPanel(null)}>
            <p>{link ? "Bağlantıyı bilen herkes bu sohbetin paylaştığınız andaki halini okuyabilir. Sonraki mesajlar eklenmez." : "Bağlantıyı bilen herkes bu sohbeti okuyabilir. Yazdıklarınızda özel bilgi olmadığından emin olun. Eklediğiniz dosyalar paylaşılmaz."}</p>
            {link && <input className="share-link" readOnly value={link} aria-label="Paylaşım bağlantısı" onFocus={(e) => e.target.select()} />}
            <div className="card-actions">
              {link ? <>
                <CopyButton text={() => link} label="Bağlantıyı kopyala" />
                <button type="button" className="act" onClick={async () => { try { setLink(linkOf(await backend.share(panel.target.id))); } catch (e) { setPanel(null); setError(say(e)); } }}><Icon name="refresh" size={18} />Son hali yükle</button>
                <button type="button" className="act danger" onClick={async () => { try { await backend.unshare(panel.target.id); setLink(null); } catch (e) { setPanel(null); setError(say(e)); } }}>Paylaşımı kapat</button>
              </> : <button type="button" className="button" disabled={link === undefined} onClick={async () => { try { setLink(linkOf(await backend.share(panel.target.id))); } catch (e) { setPanel(null); setError(say(e)); } }}><Icon name="link" />Bağlantı oluştur</button>}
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
            <p>{panel.kind === "clear" ? `${list?.length ?? 0} sohbetin tamamı` : `“${panel.target.title}”`} ve içindeki dosyalar kalıcı olarak silinir. Geri alınamaz.</p>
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
    </FileContext.Provider>
  );
}
