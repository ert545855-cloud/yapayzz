// Tarayıcının kendi ses özellikleri. Ücretsizdir; desteklemeyen tarayıcıda düğmeler görünmez.
interface Recognition extends EventTarget {
  lang: string; interimResults: boolean; continuous: boolean;
  start(): void; stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}
const Ctor = (globalThis as unknown as Record<string, new () => Recognition>).SpeechRecognition ?? (globalThis as unknown as Record<string, new () => Recognition>).webkitSpeechRecognition;
export const canListen = Boolean(Ctor);
export const canSpeak = "speechSynthesis" in globalThis;

export function listen(onText: (text: string) => void, onEnd: (error?: string) => void) {
  const r = new Ctor();
  let problem: string | undefined;
  r.lang = "tr-TR";
  r.interimResults = true;
  r.continuous = true;
  r.onresult = (e) => onText(Array.from(e.results, (x) => x[0].transcript).join(" ").replace(/\s+/g, " ").trim());
  r.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") problem = "Mikrofon izni kapalı. Tarayıcı ayarlarından bu site için mikrofonu açın.";
    else if (e.error !== "no-speech" && e.error !== "aborted") problem = "Ses anlaşılamadı. Yeniden deneyin.";
  };
  r.onend = () => onEnd(problem);
  r.start();
  return () => r.stop();
}

const plain = (md: string) => md.replace(/```[\s\S]*?(```|$)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/https?:\S+/g, "").replace(/^\s*\|?[\s|:-]+\|?\s*$/gm, "").replace(/[*_#`>|]/g, " ").replace(/\s+/g, " ").trim();
export function speak(md: string, onEnd: () => void) {
  speechSynthesis.cancel();
  // Uzun metinler bazı telefonlarda yarıda kesilir, cümle cümle okunur
  const parts = plain(md).match(/[^.!?…]+[.!?…]*/g) ?? [];
  if (!parts.length) { onEnd(); return; }
  const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith("tr"));
  parts.forEach((text, i) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "tr-TR";
    if (voice) u.voice = voice;
    if (i === parts.length - 1) { u.onend = onEnd; u.onerror = onEnd; }
    speechSynthesis.speak(u);
  });
}
export const hush = () => { if (canSpeak) speechSynthesis.cancel(); };
