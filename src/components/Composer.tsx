import { useEffect, useRef } from "react";
import type { Mode } from "../lib/backend.ts";
import { Icon } from "./Icon.tsx";

interface Props {
  value: string;
  onChange: (v: string) => void;
  mode: Mode;
  onMode: (m: Mode) => void;
  busy: boolean;
  onSend: () => void;
  onStop: () => void;
  focusKey: string;
}

export function Composer({ value, onChange, mode, onMode, busy, onSend, onStop, focusKey }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);
  const touch = matchMedia("(pointer: coarse)").matches;
  useEffect(() => { if (!touch) ref.current?.focus(); }, [focusKey, touch]);

  return (
    <form className="composer" onSubmit={(e) => { e.preventDefault(); if (!busy) onSend(); }}>
      <textarea ref={ref} rows={1} value={value} maxLength={8000} placeholder="Bir şey sorun" aria-label="Mesajınız"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (!busy) onSend();
          }
        }} />
      <div className="composer-bar">
        <fieldset className="modes">
          <legend className="sr-only">Yanıt türü</legend>
          {([["hizli", "Hızlı", "bolt"], ["derin", "Derin", "layers"]] as const).map(([id, label, icon]) => (
            <label key={id}>
              <input type="radio" name="mode" checked={mode === id} onChange={() => onMode(id)} />
              <span><Icon name={icon} size={17} />{label}</span>
            </label>
          ))}
        </fieldset>
        {busy
          ? <button type="button" className="send" onClick={onStop} aria-label="Yanıtı durdur"><Icon name="stop" /></button>
          : <button className="send" disabled={!value.trim()} aria-label="Gönder"><Icon name="send" /></button>}
      </div>
    </form>
  );
}
