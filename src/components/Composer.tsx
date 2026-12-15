import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon.tsx";

export interface Pick { id: string; name: string; description: string; icon: IconName }
export interface Source extends Pick { ready: boolean }

interface Props {
  value: string;
  onChange: (v: string) => void;
  busy: boolean;
  onSend: () => void;
  onStop: () => void;
  focusKey: string;
  skills: Pick[];
  skill: Pick | null;
  onSkill: (s: Pick | null) => void;
  sources: Source[];
  active: string[];
  onSource: (id: string) => void;
  onConnect: () => void;
}

export function Composer(p: Props) {
  const { value, onChange, busy, onSend, skill } = p;
  const ref = useRef<HTMLTextAreaElement>(null);
  const root = useRef<HTMLFormElement>(null);
  const [menu, setMenu] = useState(false);
  const [cursor, setCursor] = useState(0);
  const touch = matchMedia("(pointer: coarse)").matches;
  const slash = value.startsWith("/") && !value.includes("\n") ? value.slice(1).toLocaleLowerCase("tr") : null;
  const found = slash === null ? [] : p.skills.filter((s) => s.name.toLocaleLowerCase("tr").includes(slash));
  const listing = slash !== null && found.length > 0 && !skill;

  useEffect(() => {
    const el = ref.current!;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);
  useEffect(() => { if (!touch) ref.current?.focus(); }, [p.focusKey, touch]);
  useEffect(() => setCursor(0), [slash]);
  useEffect(() => {
    if (!menu) return;
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) setMenu(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [menu]);

  const choose = (s: Pick) => { p.onSkill(s); if (slash !== null) onChange(""); setMenu(false); ref.current?.focus(); };
  const option = (s: Pick, i = -1) => (
    <button key={s.id} type="button" className={i === cursor && listing ? "option on" : "option"} onClick={() => choose(s)}>
      <Icon name={s.icon} /><span><strong>{s.name}</strong><small>{s.description}</small></span>
    </button>
  );

  return (
    <form ref={root} className="composer" onSubmit={(e) => { e.preventDefault(); if (!busy) onSend(); }}>
      {listing && <div className="pop" aria-label="Beceriler">{found.map(option)}</div>}
      {menu && !listing && (
        <div className="pop">
          <h3>Kaynaklar</h3>
          {p.sources.map((s) => (
            <button key={s.id} type="button" className="option" role="switch" aria-checked={p.active.includes(s.id)}
              onClick={() => (s.ready ? p.onSource(s.id) : p.onConnect())}>
              <Icon name={s.icon} /><span><strong>{s.name}</strong><small>{s.ready ? s.description : "Bağlamak için dokunun"}</small></span>
              {s.ready && <i className="switch-dot" />}
            </button>
          ))}
          <h3>Beceriler</h3>
          {p.skills.map((s) => option(s))}
        </div>
      )}
      {(skill || p.active.length > 0) && (
        <div className="picked">
          {skill && <button type="button" onClick={() => p.onSkill(null)} aria-label={`${skill.name} becerisini kaldır`}><Icon name={skill.icon} size={17} />{skill.name}<Icon name="close" size={15} /></button>}
          {p.sources.filter((s) => p.active.includes(s.id)).map((s) => (
            <button key={s.id} type="button" onClick={() => p.onSource(s.id)} aria-label={`${s.name} kaynağını kaldır`}><Icon name={s.icon} size={17} />{s.name}<Icon name="close" size={15} /></button>
          ))}
        </div>
      )}
      <div className="composer-row">
        <button type="button" className="round" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Beceri veya kaynak ekle"><Icon name="plus" size={22} /></button>
        <textarea ref={ref} rows={1} value={value} maxLength={8000} placeholder={skill ? `${skill.name} için ne gerekiyor?` : "Bir şey sorun"} aria-label="Mesajınız"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (listing && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              setCursor((cursor + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
            } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && (listing || !touch)) {
              e.preventDefault();
              if (listing) choose(found[cursor]);
              else if (!busy) onSend();
            }
          }} />
        {busy
          ? <button type="button" className="round send" onClick={p.onStop} aria-label="Yanıtı durdur"><Icon name="stop" /></button>
          : <button className="round send" disabled={!value.trim() || listing} aria-label="Gönder"><Icon name="send" size={21} /></button>}
      </div>
    </form>
  );
}
