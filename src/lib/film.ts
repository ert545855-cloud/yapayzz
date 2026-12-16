// Kısa videolar: sahneler tuvale çizilir, müzik tarayıcıda üretilir, MediaRecorder ile kaydedilir.
import { contrast } from "./look.ts";

export type Ratio = "kare" | "yatay" | "dikey";
export interface Scene { seconds: number; text: string; sub: string; image: string }
export interface Film { title: string; ratio: Ratio; colors: [string, string]; music: "sakin" | "enerjik" | "yok"; scenes: Scene[] }
export const SIZE: Record<Ratio, [number, number]> = { kare: [960, 960], yatay: [1280, 720], dikey: [720, 1280] };
export const toRatio = (v: string): Ratio => (/dikey|9:16|portrait/i.test(v) ? "dikey" : /yatay|16:9|landscape/i.test(v) ? "yatay" : "kare");

export function parseFilm(text: string): Film {
  const f: Film = { title: "Video", ratio: "dikey", colors: ["#123c42", "#e3ee86"], music: "sakin", scenes: [] };
  for (const part of text.split(/^\s*---+\s*$/m)) {
    const s: Scene = { seconds: 3, text: "", sub: "", image: "" };
    for (const line of part.split("\n")) {
      const m = line.match(/^\s*[-*]*\s*([\p{L} ]+?)\s*:\s*(.*?)\s*$/u);
      if (!m) continue;
      const key = m[1].toLocaleLowerCase("tr"), v = m[2].replace(/^["“]|["”]$/g, "");
      if (key === "başlık") f.title = v;
      else if (key === "oran") f.ratio = toRatio(v);
      else if (key === "müzik") f.music = /yok/i.test(v) ? "yok" : /enerji|hızlı|hareket/i.test(v) ? "enerjik" : "sakin";
      else if (key === "renk" || key === "renkler") { const c = v.match(/#[0-9a-f]{6}\b/gi); if (c) f.colors = [c[0], c[1] ?? (contrast(c[0], "#ffffff") > 4 ? "#ffffff" : "#111111")]; }
      else if (key === "süre") s.seconds = Math.min(8, Math.max(1.5, parseFloat(v.replace(",", ".")) || 3));
      else if (key === "metin") s.text = v;
      else if (key === "alt") s.sub = v;
      else if (key === "görsel") s.image = v;
    }
    if (s.text || s.image) f.scenes.push(s);
  }
  f.scenes = f.scenes.slice(0, 12);
  return f;
}
export const duration = (f: Film) => f.scenes.reduce((n, s) => n + s.seconds, 0);

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const FONT = '"Onest Variable", "Segoe UI", sans-serif';

function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[][] = [[]];
  for (const w of text.split(/\s+/)) {
    const line = lines[lines.length - 1];
    if (line.length && g.measureText([...line, w].join(" ")).width > width) lines.push([w]); else line.push(w);
  }
  return lines;
}

export function drawFilm(g: CanvasRenderingContext2D, f: Film, images: (CanvasImageSource & { width: number; height: number } | null)[], time: number) {
  const [W, H] = SIZE[f.ratio], [bg, accent] = f.colors, u = Math.min(W, H) / 100;
  let i = 0, at = 0;
  while (i < f.scenes.length - 1 && time >= at + f.scenes[i].seconds) at += f.scenes[i++].seconds;
  const s = f.scenes[i], t = time - at, p = Math.min(1, t / s.seconds), img = images[i];
  const onBg = contrast(bg, "#ffffff") >= contrast(bg, "#101214") ? "#ffffff" : "#101214";
  const ink = img ? "#ffffff" : onBg;
  const mark = img || contrast(accent, bg) >= 2 ? accent : onBg;
  g.save();
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  if (img) {
    // Fotoğraf yavaşça yaklaşır, yazının altı koyulaşır
    const k = Math.max(W / img.width, H / img.height) * (1.04 + 0.1 * (i % 2 ? 1 - p : p)), w = img.width * k, h = img.height * k;
    g.drawImage(img, (W - w) / 2 + (i % 2 ? 1 : -1) * p * u * 1.5, (H - h) / 2, w, h);
    if (s.text) {
      const shade = g.createLinearGradient(0, H * 0.3, 0, H);
      shade.addColorStop(0, "rgb(0 0 0 / 0)");
      shade.addColorStop(1, "rgb(0 0 0 / 0.82)");
      g.fillStyle = shade;
      g.fillRect(0, 0, W, H);
    }
  } else {
    // İç içe iki yay: sahneden sahneye yer değiştirir
    const cx = W * [0.86, 0.12, 0.74, 0.2][i % 4], cy = H * [0.2, 0.16, 0.82, 0.84][i % 4], r = u * (42 + 5 * ease(p));
    g.lineCap = "round";
    g.strokeStyle = accent;
    for (const [radius, width, alpha, turn] of [[r, u * 9, 0.95, 1], [r * 0.58, u * 7, 0.45, -1.4]] as const) {
      g.globalAlpha = alpha * ease(t / 0.5);
      g.lineWidth = width;
      g.beginPath();
      g.arc(cx, cy, radius, turn * (0.6 + p * 0.9) + i, turn * (0.6 + p * 0.9) + i + Math.PI * 1.25 * ease(t / 0.9));
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  const left = u * 8, width = W - left * 2;
  let size = u * (s.text.length > 34 ? 9.5 : s.text.length > 18 ? 11.5 : 14);
  g.textBaseline = "alphabetic";
  let lines: string[][] = [];
  for (; size > u * 5; size *= 0.92) {
    g.font = `750 ${size}px ${FONT}`;
    lines = wrap(g, s.text, width);
    if (lines.length <= 4 && lines.every((l) => g.measureText(l.join(" ")).width <= width)) break;
  }
  const subSize = u * 4.6;
  g.font = `500 ${subSize}px ${FONT}`;
  const subs = s.sub ? wrap(g, s.sub, width) : [];
  const block = lines.length * size * 1.08 + (subs.length ? subs.length * subSize * 1.35 + u * 4 : 0);
  let y = img || i % 4 < 2 ? H - u * 11 - block : i % 4 === 2 ? u * 14 : H * 0.42 - block / 2;
  let n = 0;
  for (const line of lines) {
    y += size * 1.08;
    let x = left;
    g.font = `750 ${size}px ${FONT}`;
    for (const word of line) {
      const a = ease((t - 0.12 - n++ * 0.09) / 0.45);
      g.globalAlpha = a;
      g.fillStyle = ink;
      g.fillText(word, x, y + (1 - a) * size * 0.45);
      x += g.measureText(`${word} `).width;
    }
  }
  y += u * 4;
  const b = ease((t - 0.3 - n * 0.09) / 0.5);
  g.font = `500 ${subSize}px ${FONT}`;
  g.globalAlpha = b;
  g.fillStyle = contrast(mark, img ? "#000000" : bg) >= 4.5 ? mark : ink;
  for (const line of subs) { y += subSize * 1.35; g.fillText(line.join(" "), left, y); }
  g.globalAlpha = 1;
  // Sahne geçişi: vurgu rengi aşağıdan süpürür
  const cut = 0.28, out = i < f.scenes.length - 1 ? Math.max(0, 1 - (s.seconds - t) / cut) : 0, into = i ? Math.max(0, 1 - t / cut) : 0;
  g.fillStyle = accent;
  if (out > 0) g.fillRect(0, H * (1 - ease(out)), W, H);
  if (into > 0) g.fillRect(0, 0, W, H * ease(into));
  g.restore();
}

/** Basit, telifsiz fon müziği: yumuşak akorlar ve üstünde tek tek notalar. */
function score(ctx: BaseAudioContext, to: AudioNode, kind: Film["music"], length: number) {
  if (kind === "yok") return;
  const t0 = ctx.currentTime + 0.05, fast = kind === "enerjik", beat = fast ? 60 / 116 : 60 / 76;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, t0);
  master.gain.linearRampToValueAtTime(0.95, t0 + 0.4);
  master.gain.setValueAtTime(0.95, t0 + Math.max(0.5, length - 1.2));
  master.gain.linearRampToValueAtTime(0, t0 + length);
  master.connect(to);
  const note = (midi: number, at: number, len: number, vol: number, type: OscillatorType) => {
    if (at > length) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    g.gain.setValueAtTime(0, t0 + at);
    g.gain.linearRampToValueAtTime(vol, t0 + at + Math.min(0.35, len / 6));
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + at + len);
    o.connect(g).connect(master);
    o.start(t0 + at);
    o.stop(t0 + at + len + 0.05);
  };
  const chords = fast ? [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]] : [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]];
  const bar = beat * 4;
  for (let b = 0; b * bar < length; b++) {
    const c = chords[b % chords.length];
    c.forEach((m) => note(m, b * bar, bar * 1.15, 0.07, "sine"));
    note(c[0] - 12, b * bar, bar, 0.14, "triangle");
    const steps = fast ? 8 : 4;
    for (let k = 0; k < steps; k++) note(c[(k * 2 + b) % c.length] + 12, b * bar + (k * bar) / steps, beat * (fast ? 0.7 : 1.6), fast ? 0.07 : 0.06, "triangle");
    if (fast) for (let k = 0; k < 4; k++) {
      const at = b * bar + k * beat;
      if (at > length) break;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(130, t0 + at);
      o.frequency.exponentialRampToValueAtTime(42, t0 + at + 0.14);
      g.gain.setValueAtTime(0.32, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + at + 0.22);
      o.connect(g).connect(master);
      o.start(t0 + at);
      o.stop(t0 + at + 0.25);
    }
  }
}

/** Videoyu oynatır. record: true ise dosya da döner. */
export function playFilm(canvas: HTMLCanvasElement, f: Film, images: Parameters<typeof drawFilm>[2], record: boolean, onTime: (t: number) => void) {
  const g = canvas.getContext("2d")!, total = duration(f);
  const audio = new AudioContext();
  const sink = audio.createMediaStreamDestination();
  const bus = audio.createGain();
  if (record) bus.connect(sink); else bus.connect(audio.destination);
  let stopped = false, recorder: MediaRecorder | null = null;
  const chunks: Blob[] = [];
  const finished = (async () => {
    await audio.resume();
    const lock = record ? await navigator.wakeLock?.request("screen").catch(() => null) : null;
    let type = "";
    let saved: Promise<void> | null = null;
    drawFilm(g, f, images, 0);
    if (record) {
      type = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((x) => MediaRecorder.isTypeSupported(x)) ?? "";
      const stream = canvas.captureStream(30);
      if (f.music !== "yok") stream.addTrack(sink.stream.getAudioTracks()[0]);
      recorder = new MediaRecorder(stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 6_000_000 });
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      saved = new Promise((ok) => { recorder!.onstop = () => ok(); });
      recorder.start(500);
    }
    score(audio, bus, f.music, total);
    const start = performance.now();
    await new Promise<void>((ok) => {
      const frame = () => {
        const t = Math.min(total, (performance.now() - start) / 1000);
        drawFilm(g, f, images, Math.min(t, total - 0.001));
        onTime(t);
        if (stopped || t >= total) ok(); else requestAnimationFrame(frame);
      };
      frame();
    });
    if (recorder) { recorder.stop(); await saved; }
    lock?.release().catch(() => {});
    await audio.close();
    if (!record || stopped) return null;
    const mime = (recorder!.mimeType || type || "video/webm").split(";")[0];
    return { blob: new Blob(chunks, { type: mime }), ext: mime.includes("mp4") ? "mp4" : "webm" };
  })();
  return { finished, stop: () => { stopped = true; } };
}
