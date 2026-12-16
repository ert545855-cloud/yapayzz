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

// ---- Karşılıklı konuşma ----
// Dinleme iki yolla olur: tarayıcının ses tanıması (anında yazar) ya da kayıt + sunucuda yazıya çevirme.
// iPhone'da tarayıcı yolu konuşma ile dinleme arasında takılabildiği için doğrudan kayıt kullanılır.
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const canRecord = Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";
let recordOnly = apple || !canListen;
export const canTalk = (server: boolean) => canSpeak && ((canListen && !apple) || (server && canRecord));

let audio: AudioContext | null = null;
/** Dokunma anında çağrılır: telefonlar sesi ancak dokunuştan sonra açar. */
export function wake() {
  audio ??= new AudioContext();
  audio.resume().catch(() => {});
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  speechSynthesis.speak(u);
}

export interface Hearing {
  onText(text: string): void;
  onLevel(level: number): void;
  /** Konuşma bitti, yazıya çevriliyor */
  onWait(): void;
  /** null: kimse konuşmadı */
  onDone(text: string | null): void;
  onError(message: string): void;
  transcribe?: (sound: Blob) => Promise<string>;
}
const NO_MIC = "Mikrofon izni kapalı. Tarayıcı ayarlarından bu site için mikrofonu açın.";

/** Bir kez dinler: konuşma bitince onDone çağrılır. Dönen işlev dinlemeyi iptal eder. */
export function hear(h: Hearing): () => void {
  let stop = () => {}, off = false;
  const guard = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => { if (!off) f(...a); };
  const safe: Hearing = { ...h, onText: guard(h.onText), onLevel: guard(h.onLevel), onWait: guard(h.onWait), onDone: guard(h.onDone), onError: guard(h.onError) };
  if (recordOnly && h.transcribe) stop = record(safe);
  else stop = recognize(safe, () => { recordOnly = true; if (!off) stop = record(safe); });
  return () => { off = true; stop(); };
}

function recognize(h: Hearing, fallback: () => void) {
  const r = new Ctor();
  let text = "", problem = "", moved = false;
  r.lang = "tr-TR";
  r.interimResults = true;
  r.continuous = false;
  r.onresult = (e) => { text = Array.from(e.results, (x) => x[0].transcript).join(" ").replace(/\s+/g, " ").trim(); h.onText(text); };
  r.onerror = (e) => { problem = e.error; };
  r.onend = () => {
    if (moved) return;
    if (text) h.onDone(text);
    else if (["service-not-allowed", "network", "language-not-supported"].includes(problem) && h.transcribe && canRecord) { moved = true; fallback(); }
    else if (problem === "not-allowed" || problem === "service-not-allowed") h.onError(NO_MIC);
    else if (problem === "audio-capture") h.onError("Mikrofon bulunamadı.");
    else if (problem === "network") h.onError("Ses tanıma için internet bağlantısı gerekiyor.");
    else h.onDone(null);
  };
  r.start();
  return () => { moved = true; r.stop(); };
}

const QUIET = 1300, PATIENCE = 8000, LONGEST = 30_000;
function record(h: Hearing) {
  let cancelled = false, close = () => {};
  (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
    audio ??= new AudioContext();
    await audio.resume().catch(() => {});
    const source = audio.createMediaStreamSource(stream), meter = audio.createAnalyser();
    meter.fftSize = 1024;
    source.connect(meter);
    const recorder = new MediaRecorder(stream), chunks: Blob[] = [], wave = new Float32Array(meter.fftSize);
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const start = performance.now();
    let heard = false, loud = 0, last = 0, noise = 0.01;
    const timer = setInterval(() => {
      meter.getFloatTimeDomainData(wave);
      const level = Math.sqrt(wave.reduce((a, x) => a + x * x, 0) / wave.length), now = performance.now();
      h.onLevel(Math.min(1, level * 9));
      const limit = Math.min(0.05, Math.max(0.014, noise * 2.6));
      if (level > limit) { if (++loud >= 3) { heard = true; last = now; } } else { loud = 0; if (!heard) noise = noise * 0.9 + level * 0.1; }
      if ((heard && now - last > QUIET) || now - start > LONGEST) finish(heard);
      else if (!heard && now - start > PATIENCE) finish(false);
    }, 50);
    const release = () => { clearInterval(timer); source.disconnect(); stream.getTracks().forEach((t) => t.stop()); };
    let ended = false;
    function finish(useful: boolean) {
      if (ended) return;
      ended = true;
      clearInterval(timer);
      recorder.onstop = async () => {
        release();
        if (cancelled) return;
        if (!useful) { h.onDone(null); return; }
        h.onWait();
        try {
          const text = await h.transcribe!(await toWav(new Blob(chunks, { type: recorder.mimeType })));
          h.onDone(text || null);
        } catch (e) { h.onError(e instanceof Error ? e.message : "Ses anlaşılamadı. Yeniden deneyin."); }
      };
      recorder.stop();
    }
    close = () => { if (!ended) { ended = true; if (recorder.state !== "inactive") recorder.stop(); release(); } };
    recorder.start();
  })().catch((e) => { if (!cancelled) h.onError(e instanceof DOMException && e.name === "NotAllowedError" ? NO_MIC : "Mikrofon açılamadı."); });
  return () => { cancelled = true; close(); };
}

/** Kaydı 16 kHz tek kanal WAV yapar: her tarayıcının kaydı farklı biçimdedir. */
async function toWav(blob: Blob) {
  const sound = await audio!.decodeAudioData(await blob.arrayBuffer());
  const RATE = 16_000, offline = new OfflineAudioContext(1, Math.ceil(sound.duration * RATE), RATE), node = offline.createBufferSource();
  node.buffer = sound;
  node.connect(offline.destination);
  node.start();
  const data = (await offline.startRendering()).getChannelData(0), out = new DataView(new ArrayBuffer(44 + data.length * 2));
  const word = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); out.setUint32(4, 36 + data.length * 2, true); word(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true); out.setUint32(28, RATE * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); word(36, "data"); out.setUint32(40, data.length * 2, true);
  data.forEach((x, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 0x7fff, true));
  return new Blob([out], { type: "audio/wav" });
}

/** Yanıt yazılırken cümle cümle okur: ilk cümle biter bitmez konuşmaya başlar. */
export function speaker(onQuiet: () => void) {
  let at = 0, ended = false, over = false, idle = 0;
  const queue: SpeechSynthesisUtterance[] = []; // tarayıcı okumadan silmesin diye tutulur
  const voice = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("tr")).sort((a, b) => Number(b.localService) - Number(a.localService))[0];
  const say = (raw: string) => {
    for (const text of plain(raw).match(/[^.!?…]+[.!?…]*/g) ?? []) {
      if (!/[\p{L}\p{N}]/u.test(text)) continue;
      const u = new SpeechSynthesisUtterance(text.trim());
      u.lang = "tr-TR";
      if (voice) u.voice = voice;
      u.onend = u.onerror = () => { const i = queue.indexOf(u); if (i >= 0) queue.splice(i, 1); check(); };
      queue.push(u);
      speechSynthesis.speak(u);
    }
  };
  const done = () => { if (!over) { over = true; clearInterval(watch); onQuiet(); } };
  const check = () => { if (ended && !queue.length) done(); };
  // Bazı telefonlar "bitti" haberini vermez: ses susmuşsa bitmiş sayılır
  const watch = setInterval(() => { idle = ended && !speechSynthesis.speaking && !speechSynthesis.pending ? idle + 1 : 0; if (idle >= 4) done(); }, 400);
  return {
    feed(full: string, end = false) {
      if (over) return;
      const rest = full.slice(at);
      let cut = end ? rest.length : 0;
      // Cümle veya satır sonuna kadar okunur; kapanmamış blok beklenir
      if (!end) for (const m of rest.matchAll(/[.!?…]["')*]*\s|\n/g)) if ((rest.slice(0, m.index).match(/```/g) ?? []).length % 2 === 0) cut = m.index + m[0].length;
      if (cut) { say(rest.slice(0, cut)); at += cut; }
      if (end) { ended = true; check(); }
    },
    stop() { over = true; clearInterval(watch); speechSynthesis.cancel(); },
  };
}
export const spoken = plain;
