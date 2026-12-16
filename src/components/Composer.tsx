import { Fragment, useEffect, useRef, useState } from "react";
import { ACCEPT } from "../lib/files.ts";
import { canListen, listen } from "../lib/voice.ts";
import { Brand } from "./Brand.tsx";
import { Icon, type IconName } from "./Icon.tsx";

export interface Pick { id: string; name: string; description: string; icon: IconName; group: string }
export interface Source { id: string; name: string; description: string; ready: boolean }
export interface Attached { key: string; name: string; image?: string; state: "busy" | "ok" }

interface Props {
  value: string;
  onChange: (v: string) => void;
  busy: boolean;
  onSend: () => void;
  /** Sesli konuşmayı açar; desteklenmiyorsa yoktur */
  onTalk?: () => void;
  onStop: () => void;
  focusKey: string;
  skills: Pick[];
  skill: Pick | null;
  onSkill: (s: Pick | null) => void;
  sources: Source[];
  active: string[];
  onSource: (id: string) => void;
  onConnect: () => void;
  files: Attached[];
  onFiles: (f: File[]) => void;
  onDrop: (key: string) => void;
  onError: (text: string) => void;
}

export function Composer(p: Props) {
  const { value, onChange, busy, onSend, skill } = p;
  const ref = useRef<HTMLTextAreaElement>(null);
  const root = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const stopTalk = useRef<(() => void) | null>(null);
  const [menu, setMenu] = useState(false);
  const [talking, setTalking] = useState(false);
  const [over, setOver] = useState(false);
  const [cursor, setCursor] = useState(0);
  const touch = matchMedia("(pointer: coarse)").matches;
  const slash = value.startsWith("/") && !value.includes("\n") ? value.slice(1).toLocaleLowerCase("tr") : null;
  const found = slash === null ? [] : p.skills.filter((s) => s.name.toLocaleLowerCase("tr").includes(slash));
  const listing = slash !== null && found.length > 0 && !skill;
  const loading = p.files.some((f) => f.state === "busy");

  useEffect(() => {
    const el = ref.current!;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);
  useEffect(() => { if (!touch) ref.current?.focus(); }, [p.focusKey, touch]);
  useEffect(() => setCursor(0), [slash]);
  useEffect(() => () => stopTalk.current?.(), []);
  useEffect(() => {
    if (!menu) return;
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) setMenu(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [menu]);

  function talk() {
    if (talking) { stopTalk.current?.(); return; }
    const before = value ? `${value.trimEnd()} ` : "";
    setTalking(true);
    try {
      stopTalk.current = listen((t) => onChange(before + t), (error) => { setTalking(false); stopTalk.current = null; if (error) p.onError(error); });
    } catch { setTalking(false); }
  }
  const submit = () => { stopTalk.current?.(); onSend(); };
  const choose = (s: Pick) => { p.onSkill(s); if (slash !== null) onChange(""); setMenu(false); ref.current?.focus(); };
  const option = (s: Pick, i = -1) => (
    <button key={s.id} type="button" className={i === cursor && listing ? "option on" : "option"} onClick={() => choose(s)}>
      <Icon name={s.icon} /><span><strong>{s.name}</strong><small>{s.description}</small></span>
    </button>
  );

  return (
    <form ref={root} className={over ? "composer over" : "composer"} onSubmit={(e) => { e.preventDefault(); if (!busy && !loading) submit(); }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); p.onFiles([...e.dataTransfer.files]); } setOver(false); }}>
      {listing && <div className="pop" aria-label="Beceriler">{found.map(option)}</div>}
      {menu && !listing && (
        <div className="pop">
          <button type="button" className="option" onClick={() => { setMenu(false); picker.current?.click(); }}><Icon name="clip" /><span><strong>Dosya veya fotoğraf ekle</strong><small>PDF, Word, Excel, PowerPoint, yazı, fotoğraf</small></span></button>
          <h3>Kaynaklar</h3>
          {p.sources.map((s) => (
            <button key={s.id} type="button" className="option" role="switch" aria-checked={p.active.includes(s.id)}
              onClick={() => (s.ready ? p.onSource(s.id) : p.onConnect())}>
              <Brand id={s.id} size={18} /><span><strong>{s.name}</strong><small>{s.ready ? s.description : "Bağlamak için dokunun"}</small></span>
              {s.ready && <i className="switch-dot" />}
            </button>
          ))}
          {[...new Set(p.skills.map((s) => s.group))].map((g) => <Fragment key={g}><h3>{g}</h3>{p.skills.filter((s) => s.group === g).map((s) => option(s))}</Fragment>)}
        </div>
      )}
      {(skill || p.active.length > 0 || p.files.length > 0) && (
        <div className="picked">
          {p.files.map((f) => (
            <button key={f.key} type="button" className={f.image ? "with-image" : ""} onClick={() => p.onDrop(f.key)} aria-label={`${f.name} dosyasını kaldır`}>
              {f.image ? <img src={f.image} alt="" /> : <Icon name="doc" size={17} />}<span>{f.state === "busy" ? "Okunuyor…" : f.name}</span><Icon name="close" size={15} />
            </button>
          ))}
          {skill && <button type="button" onClick={() => p.onSkill(null)} aria-label={`${skill.name} becerisini kaldır`}><Icon name={skill.icon} size={17} />{skill.name}<Icon name="close" size={15} /></button>}
          {p.sources.filter((s) => p.active.includes(s.id)).map((s) => (
            <button key={s.id} type="button" onClick={() => p.onSource(s.id)} aria-label={`${s.name} kaynağını kaldır`}><Brand id={s.id} size={13} />{s.name}<Icon name="close" size={15} /></button>
          ))}
        </div>
      )}
      <div className="composer-row">
        <button type="button" className="round" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Dosya, kaynak veya beceri ekle"><Icon name="plus" size={22} /></button>
        <textarea ref={ref} rows={1} value={value} maxLength={12000} placeholder={talking ? "Dinliyorum…" : skill ? `${skill.name} için ne gerekiyor?` : "Bir şey sorun"} aria-label="Mesajınız"
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); p.onFiles([...e.clipboardData.files]); } }}
          onKeyDown={(e) => {
            if (listing && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              setCursor((cursor + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
            } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && (listing || !touch)) {
              e.preventDefault();
              if (listing) choose(found[cursor]);
              else if (!busy && !loading) submit();
            }
          }} />
        {canListen && !busy && <button type="button" className={talking ? "round talking" : "round"} onClick={talk} aria-pressed={talking} aria-label={talking ? "Dinlemeyi durdur" : "Konuşarak yaz"}><Icon name="mic" size={21} /></button>}
        {busy
          ? <button type="button" className="round send" onClick={p.onStop} aria-label="Yanıtı durdur"><Icon name="stop" /></button>
          : p.onTalk && !value.trim() && !p.files.length ? <button type="button" className="round send" onClick={p.onTalk} aria-label="Sesli konuş" title="Sesli konuş"><Icon name="wave" size={21} /></button>
          : <button className="round send" disabled={(!value.trim() && !p.files.length) || listing || loading} aria-label="Gönder"><Icon name="send" size={21} /></button>}
      </div>
      <input ref={picker} type="file" hidden multiple accept={ACCEPT} onChange={(e) => { p.onFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
    </form>
  );
}
