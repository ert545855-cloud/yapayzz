import { useCallback, useEffect, useRef, useState } from "react";
import { hear, speaker, spoken, wake } from "../lib/voice.ts";
import { Icon } from "./Icon.tsx";
import { Mark } from "./Mark.tsx";

type State = "ready" | "listening" | "writing" | "thinking" | "speaking";
const SAYS: Record<State, string> = { ready: "Dokunun ve konuşun", listening: "Dinliyorum", writing: "Anlıyorum", thinking: "Düşünüyorum", speaking: "Sözümü kesmek için dokunun" };

interface Props {
  /** Yazılmakta olan yanıt. null: yanıt beklenmiyor. */
  live: string | null;
  /** Son tamamlanan yanıt */
  answer: string;
  error: string;
  auto: boolean;
  onSay: (text: string) => void;
  onStop: () => void;
  onClose: () => void;
  transcribe?: (sound: Blob) => Promise<string>;
}

/** Siri gibi karşılıklı konuşma: dinler, yanıtı sesli okur, yeniden dinler. */
export function Talk({ live, answer, error, auto, onSay, onStop, onClose, transcribe }: Props) {
  const [state, setState] = useState<State>("ready");
  const [mine, setMine] = useState("");
  const [note, setNote] = useState("");
  const [level, setLevel] = useState(0);
  const stopEar = useRef<(() => void) | null>(null);
  const mouth = useRef<ReturnType<typeof speaker> | null>(null);
  const asked = useRef(false); // bir soru gönderildi, yanıtı bekleniyor
  const started = useRef(false); // yanıt akmaya başladı
  const box = useRef<HTMLDivElement>(null);

  const quiet = useCallback(() => { stopEar.current?.(); stopEar.current = null; mouth.current?.stop(); mouth.current = null; asked.current = false; started.current = false; setLevel(0); }, []);
  const listenNow = useCallback(() => {
    quiet();
    setNote("");
    setMine("");
    setState("listening");
    stopEar.current = hear({
      transcribe, onText: setMine, onLevel: setLevel, onWait: () => { setLevel(0); setState("writing"); },
      onDone: (text) => {
        stopEar.current = null;
        setLevel(0);
        if (!text) { setState("ready"); return; }
        setMine(text);
        setState("thinking");
        asked.current = true;
        onSay(text);
      },
      onError: (message) => { stopEar.current = null; setLevel(0); setNote(message); setState("ready"); },
    });
  }, [quiet, onSay, transcribe]);

  useEffect(() => { // yanıt geldikçe oku, bitince yeniden dinle
    if (!asked.current) return;
    if (live !== null) {
      started.current = true;
      if (!live) return;
      mouth.current ??= speaker(() => listenRef.current());
      mouth.current.feed(live);
      setState("speaking");
    } else if (started.current) {
      asked.current = false;
      started.current = false;
      if (error) { quiet(); setNote(error); setState("ready"); return; }
      mouth.current ??= speaker(() => listenRef.current());
      setState("speaking");
      mouth.current.feed(answer, true);
    }
  }, [live, answer, error]); // eslint-disable-line
  const listenRef = useRef(listenNow);
  listenRef.current = listenNow;

  useEffect(() => {
    box.current?.focus();
    if (auto) listenRef.current();
    let lock: { release(): Promise<void> } | undefined;
    (navigator as unknown as { wakeLock?: { request(type: string): Promise<typeof lock> } }).wakeLock?.request("screen").then((l) => { lock = l; }, () => {});
    const hide = () => { if (document.hidden) { quiet(); setState("ready"); } };
    document.addEventListener("visibilitychange", hide);
    return () => { quiet(); lock?.release().catch(() => {}); document.removeEventListener("visibilitychange", hide); };
  }, []); // eslint-disable-line

  const tap = () => {
    wake();
    if (state === "listening") { quiet(); setState("ready"); return; }
    if (live !== null) onStop();
    listenNow();
  };
  const close = () => { if (live !== null && state !== "speaking") onStop(); quiet(); onClose(); };
  const text = live ?? (asked.current ? "" : answer);
  const shown = state === "speaking" ? spoken(text) : "";
  const made = state === "speaking" && text.includes("```");
  return (
    <div ref={box} className={`talk talk-${state}`} role="dialog" aria-modal="true" aria-label="Sesli konuşma" tabIndex={-1} onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      <button type="button" className="icon-button talk-close" onClick={close} aria-label="Konuşmayı kapat"><Icon name="close" size={24} /></button>
      <button type="button" className="orb" onClick={tap} aria-label={state === "listening" ? "Dinlemeyi durdur" : state === "ready" ? "Konuşmaya başla" : "Sözünü kes ve konuş"}>
        <span style={{ transform: `scale(${1 + level * 0.18})` }} /><Mark size={112} state={state === "ready" ? "still" : state === "thinking" || state === "writing" ? "thinking" : "idle"} />
      </button>
      <p className="talk-state" role="status">{SAYS[state]}</p>
      <div className="talk-text">
        {mine && <p className="muted">{mine}</p>}
        {shown && <p>{shown.length > 320 ? `…${shown.slice(-300)}` : shown}</p>}
        {note && <p className="error" role="alert">{note}</p>}
      </div>
      <button type="button" className="act" onClick={close}>{made ? "Ekranda göster" : "Yazıya dön"}</button>
    </div>
  );
}
