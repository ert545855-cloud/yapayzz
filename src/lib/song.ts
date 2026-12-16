// Şarkı bloğunu okur, besteler ve tarayıcıda seslendirir. Hiçbir servise gitmez, telifsizdir.
// Melodi sözlerin hecelerinden kurulur: her hece bir nota, heceye ait ünlü de mırıldanan sesin rengi olur.
export interface Section { name: string; chords: string[]; lines: string[] }
export interface Song { title: string; genre: string; tempo: number; key: string; style: string; sections: Section[] }

export function parseSong(text: string): Song {
  const s: Song = { title: "", genre: "pop", tempo: 96, key: "", style: "", sections: [] };
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\*\*/g, "").trim();
    if (!line || /^-{3,}$/.test(line)) continue;
    const name = line.match(/^\[(.+?)\]:?$/)?.[1];
    const pair = line.match(/^(başlık|tarz|tempo|ton|stil|akor(?:lar)?)\s*:\s*(.*)$/i);
    const last = s.sections.at(-1);
    if (name) s.sections.push({ name, chords: [], lines: [] });
    else if (pair) {
      const [, k, v] = pair, key = k.toLocaleLowerCase("tr");
      if (key === "başlık") s.title = v;
      else if (key === "tarz") s.genre = v.toLocaleLowerCase("tr").trim();
      else if (key === "tempo") s.tempo = Math.min(160, Math.max(55, parseInt(v) || 96));
      else if (key === "ton") s.key = v.trim();
      else if (key === "stil") s.style = v;
      else last?.chords.push(...v.split(/[\s,|-]+/).filter((c) => /^[A-G]/.test(c)));
    } else if (last) last.lines.push(line);
  }
  return s;
}
export const lyricsOf = (s: Song) => s.sections.map((x) => `[${x.name}]\n${x.lines.join("\n")}`).join("\n\n").trim();

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function chord(name: string) {
  const m = name.match(/^([A-G])([#b]?)(m(?!aj))?(maj7|7)?/);
  const root = m ? (STEP[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? 11 : 0)) % 12 : 0;
  return { root, minor: Boolean(m?.[3]), notes: [0, m?.[3] ? 3 : 4, 7, ...(m?.[4] ? [m[4] === "maj7" ? 11 : 10] : [])].map((n) => (root + n) % 12) };
}
const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (s: string) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261);

interface Beat { kick: string; snare: string; hat: string }
interface Kit { beat: Beat | null; chord: "pad" | "strum" | "arp" | "saz" | "stab"; bass: "long" | "pulse" | "deep"; swing?: number }
const KITS: [RegExp, Kit][] = [
  [/rock|metal/, { beat: { kick: "x.......x.x.....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." }, chord: "strum", bass: "pulse" }],
  [/rap|hip|trap/, { beat: { kick: "x..x......x.....", snare: "........x.......", hat: "x.x.x.xxx.x.x.xx" }, chord: "arp", bass: "deep" }],
  [/elektronik|dans|house|edm/, { beat: { kick: "x...x...x...x...", snare: "....x.......x...", hat: "..x...x...x...x." }, chord: "stab", bass: "pulse" }],
  [/türkü|halk|anadolu/, { beat: { kick: "x.....x.x.......", snare: "..x.x.......x.x.", hat: "" }, chord: "saz", bass: "long" }],
  [/arabesk|fantezi/, { beat: { kick: "x..x..x.x.......", snare: "....x.......x.x.", hat: "..x...x...x...x." }, chord: "saz", bass: "long" }],
  [/balad|slow|ninni|akustik/, { beat: null, chord: "arp", bass: "long" }],
  [/caz|jazz|blues/, { beat: { kick: "x.......x.......", snare: "....x.......x..x", hat: "x...x..xx...x..x" }, chord: "stab", bass: "pulse", swing: 0.16 }],
  [/./, { beat: { kick: "x.....x.x.......", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." }, chord: "strum", bass: "pulse" }],
];

interface Note { at: number; len: number; midi: number; vowel: string; hard: boolean }
export interface Cue { at: number; end: number; section: number; line: number }
export interface Score { length: number; bar: number; bars: { at: number; chord: ReturnType<typeof chord>; loud: boolean; last: boolean }[]; notes: Note[]; cues: Cue[]; kit: Kit }

export function compose(s: Song, version = 1): Score {
  const beat = 60 / s.tempo, bar = beat * 4, kit = KITS.find(([r]) => r.test(s.genre || "pop"))![1];
  const fallback = s.sections.find((x) => x.chords.length)?.chords ?? ["Am", "F", "C", "G"];
  const tonic = chord(s.key || fallback[0]), scale = (tonic.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((n) => (n + tonic.root) % 12);
  const score: Score = { length: 0, bar, bars: [], notes: [], cues: [], kit };
  const inScale = (m: number) => scale.includes(((m % 12) + 12) % 12);
  let t = 0;
  s.sections.forEach((sec, si) => {
    const chords = (sec.chords.length ? sec.chords : fallback).map(chord), chorus = /nakarat|chorus/i.test(sec.name);
    const loud = chorus || /köprü|solo/i.test(sec.name), count = sec.lines.length ? sec.lines.length * 2 : Math.max(2, Math.min(4, chords.length));
    if (t + count * bar > 200) return; // çok uzun metinler
    for (let b = 0; b < count; b++) score.bars.push({ at: t + b * bar, chord: chords[b % chords.length], loud, last: false });
    sec.lines.forEach((line, li) => {
      const start = t + li * 2 * bar;
      // Aynı bölüm türünün 1. ve 3. satırı aynı ezgiyi taşır, nakarat her seferinde aynı gelir
      const rnd = random(hash(`${s.title}|${chorus ? "nakarat" : sec.name.replace(/\d+/g, "").trim()}|${li % 2}|${version}`));
      const syllables = line.toLocaleLowerCase("tr").match(/[^aeıioöuüâîû]*[aeıioöuüâîû]/g) ?? [];
      const n = Math.min(syllables.length, 26), room = n > 13 ? 28 : 13, unit = n > 13 ? beat / 4 : beat / 2;
      const low = chorus ? 62 : 57, high = chorus ? 76 : 70;
      let midi = low + 5 + Math.floor(rnd() * 4);
      let before = -1;
      const slots = Array.from({ length: n }, (_, i) => { before = Math.max(before + 1, Math.floor((i * room) / Math.max(1, n))); return before; });
      syllables.slice(0, n).forEach((syl, i) => {
        const at = slots[i] * unit, next = i + 1 < n ? slots[i + 1] * unit : at + unit * (n > 13 ? 4 : 2.6);
        const c = chords[(li * 2 + (at >= bar ? 1 : 0)) % chords.length], strong = slots[i] % (n > 13 ? 8 : 4) === 0 || i === n - 1;
        midi += [-3, -2, -2, 0, 0, 2, 2, 3][Math.floor(rnd() * 8)] + (li % 2 && i > n * 0.6 ? -1 : 0);
        midi = Math.min(high, Math.max(low, midi));
        const fits = (m: number) => (strong ? c.notes.includes(((m % 12) + 12) % 12) : inScale(m));
        const side = rnd() < 0.5 ? 1 : -1;
        for (let d = 0; d < 7; d++) { if (fits(midi + d * side)) { midi += d * side; break; } if (fits(midi - d * side)) { midi -= d * side; break; } }
        score.notes.push({ at: start + at, len: Math.max(0.12, (next - at) * 0.94), midi, vowel: syl.at(-1)!.replace("â", "a").replace("î", "i").replace("û", "u"), hard: /^[sşçtkpfhz]/.test(syl) });
      });
      score.cues.push({ at: start, end: start + 2 * bar, section: si, line: li });
    });
    t += count * bar;
  });
  if (score.bars.length) { const end = score.bars[0].chord; score.bars.push({ at: t, chord: s.key ? tonic : end, loud: false, last: true }); }
  score.length = t + bar + 1.2;
  return score;
}

const FORMANTS: Record<string, [number, number, number]> = { a: [850, 1350, 2800], e: [560, 1850, 2600], ı: [400, 1400, 2500], i: [330, 2300, 3000], o: [500, 900, 2600], ö: [480, 1550, 2400], u: [360, 800, 2500], ü: [330, 1750, 2400] };
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export interface Sound { left: Float32Array; right: Float32Array; rate: number }
const pause = () => new Promise((ok) => setTimeout(ok));

/**
 * Besteyi sese dönüştürür. Ses örnekleri tek tek hesaplanır: tarayıcının ses motorunda binlerce nota telefonda dakikalar sürüyordu.
 * Sayfa donmasın diye arada bir nefes verir.
 */
export async function render(score: Score, lead: "ses" | "piyano"): Promise<Sound> {
  const rate = 44100, size = Math.ceil(score.length * rate), left = new Float32Array(size), right = new Float32Array(size), send = new Float32Array(size), rnd = random(7);
  const noise = Float32Array.from({ length: rate }, () => rnd() * 2 - 1);
  interface Bus { gain: number; pan: number; wet: number }
  const drums: Bus = { gain: 0.85, pan: 0, wet: 0.08 }, bass: Bus = { gain: 0.62, pan: 0, wet: 0 }, sideL: Bus = { gain: 0.42, pan: -0.4, wet: 0.35 }, sideR: Bus = { gain: 0.42, pan: 0.4, wet: 0.35 }, voice: Bus = { gain: 1, pan: 0, wet: 0.4 };
  /** Sesin yükselip sönmesi: up sürede açılır, hold'a kadar durur, down sürede söner */
  const run = (bus: Bus, at: number, vol: number, up: number, hold: number, down: number, make: (i: number) => number) => {
    const from = Math.max(0, Math.floor(at * rate)), rise = Math.max(1, up * rate), stay = Math.max(up, hold) * rate, fall = Math.exp(-6.2 / (down * rate)), n = Math.min(size - from, Math.ceil(stay + down * rate));
    const l = bus.gain * Math.min(1, 1 - bus.pan), r = bus.gain * Math.min(1, 1 + bus.pan), w = bus.gain * bus.wet;
    let env = vol;
    for (let i = 0; i < n; i++) {
      if (i > stay) env *= fall;
      const x = make(i) * (i < rise ? (vol * i) / rise : env), k = from + i;
      left[k] += x * l; right[k] += x * r; send[k] += x * w;
    }
  };
  /** Köşeleri yumuşatılmış testere dişi (cızırtıyı önler) */
  const saw = (f: number, start = 0) => {
    let p = start;
    const d = f / rate;
    return (bend = 1) => {
      const step = d * bend;
      p += step; if (p >= 1) p -= 1;
      let y = 2 * p - 1;
      if (p < step) { const t = p / step; y -= t + t - t * t - 1; } else if (p > 1 - step) { const t = (p - 1) / step; y -= t * t + t + t + 1; }
      return y;
    };
  };
  const tone = (bus: Bus, type: "sine" | "triangle" | "sawtooth" | "square", f: number, at: number, vol: number, up: number, hold: number, down: number, cut = 0, detune = 0) => {
    const hzs = f * 2 ** (detune / 1200), w = (2 * Math.PI * hzs) / rate, osc = saw(hzs, rnd()), osc2 = saw(hzs, 0.5);
    const total = (Math.max(up, hold) + down) * rate, end = Math.max(200, cut * 0.4);
    let a = 0, b = 0, k = 0;
    run(bus, at, vol, up, hold, down, (i) => {
      let y: number;
      if (type === "sine") y = Math.sin(w * i);
      else if (type === "triangle") { const q = (hzs * i) / rate + 0.25, t = q - Math.floor(q); y = 1 - 4 * Math.abs(t - 0.5); }
      else if (type === "square") y = (osc() - osc2()) * 0.7;
      else y = osc();
      if (cut) { if (i % 32 === 0) k = 1 - Math.exp((-2 * Math.PI * cut * (end / cut) ** (i / total)) / rate); a += k * (y - a); b += k * (a - b); y = b * 1.25; }
      return y;
    });
  };
  /** İkinci derece süzgeç */
  const filter = (type: "band" | "high" | "low", f: number, q: number) => {
    const w = (2 * Math.PI * Math.min(f, rate * 0.45)) / rate, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
    const b0 = (type === "band" ? al : type === "high" ? (1 + c) / 2 : (1 - c) / 2) / a0, b1 = (type === "band" ? 0 : type === "high" ? -(1 + c) : 1 - c) / a0, b2 = (type === "band" ? -al : b0 * a0) / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x: number) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  };
  const hiss = (bus: Bus, at: number, vol: number, down: number, type: "band" | "high", f: number) => {
    const g = filter(type, f, type === "band" ? 0.8 : 0.7), o = Math.floor(rnd() * rate);
    run(bus, at, vol, 0.002, 0.004, down, (i) => g(noise[(i + o) % rate]));
  };
  const { kit, bar } = score, six = bar / 16;
  const swing = (k: number) => k * six + (kit.swing && k % 4 === 2 ? six * kit.swing * 4 : 0);
  const up = (pc: number, floor: number) => floor + ((pc - (floor % 12) + 12) % 12);
  for (let n = 0; n < score.bars.length; n++) {
    const { at, chord: c, loud, last } = score.bars[n], low = up(c.root, 36), notes = c.notes.map((p) => up(p, 55)).sort((a, b) => a - b), side = (i: number) => (i % 2 ? sideL : sideR);
    if (n % 4 === 3) await pause();
    if (last) { // bitiş akoru
      notes.forEach((m, i) => tone(side(i), "triangle", hz(m), at + i * 0.03, 0.3, 0.01, 0.2, bar * 0.9));
      tone(bass, "triangle", hz(low), at, 0.6, 0.01, 0.3, bar * 0.8);
      break;
    }
    const saz = kit.chord === "saz";
    if (kit.beat && (loud || n > 1)) for (let k = 0; k < 16; k++) {
      const x = at + swing(k);
      if (kit.beat.kick[k] === "x") { let p = 0; run(drums, x, 0.95, 0.002, 0.03, 0.22, (i) => { p += (2 * Math.PI * (44 + 100 * Math.exp(-i / (rate * 0.028)))) / rate; return Math.sin(p); }); }
      if (kit.beat.snare[k] === "x") { hiss(drums, x, saz ? 0.5 : 0.75, saz ? 0.08 : 0.17, "band", saz ? 2600 : 1900); if (!saz) tone(drums, "triangle", 190, x, 0.25, 0.002, 0.01, 0.09); }
      if (kit.beat.hat[k] === "x") hiss(drums, x, loud ? 0.2 : 0.13, 0.045, "high", 7800);
    }
    if (kit.beat && loud && n && !score.bars[n - 1].loud) hiss(drums, at, 0.3, 1.4, "high", 5200); // bölüm geçişi
    if (kit.bass === "long") { tone(bass, "triangle", hz(low), at, 0.6, 0.01, bar * 0.4, 0.2); tone(bass, "triangle", hz(low + 7), at + bar / 2, 0.45, 0.01, bar * 0.35, 0.2); }
    else if (kit.bass === "deep") [[0, 0.35, 0.5], [10, 0.2, 0.2]].forEach(([k, hold, down]) => tone(bass, "sine", hz(low - (low > 40 ? 12 : 0)), at + six * k, 0.6, 0.01, bar * hold, down));
    else for (let k = 0; k < 8; k++) tone(bass, "sawtooth", hz(low + (k === 7 ? 7 : 0)), at + swing(k * 2), 0.5, 0.005, six * 1.1, 0.08, 620);
    if (loud || kit.chord === "pad") notes.forEach((m, i) => tone(side(i), "sawtooth", hz(m), at, 0.07, 0.25, bar * 0.85, 0.35, 1500, i % 2 ? 7 : -7));
    if (kit.chord === "strum") [0, 4, 6, 10, 12].forEach((k) => notes.forEach((m, i) => tone(side(i), "sawtooth", hz(m), at + swing(k) + i * 0.012, k ? 0.12 : 0.16, 0.003, 0.05, six * 3, 2600, (i - 1) * 4)));
    if (kit.chord === "arp") for (let k = 0; k < 8; k++) tone(side(k), "triangle", hz(notes[[0, 1, 2, 1, 0, 2, 1, 2][k] % notes.length] + (k > 3 ? 12 : 0)), at + k * six * 2, 0.26, 0.004, 0.05, 0.7);
    if (kit.chord === "stab") [0, 6, 12].forEach((k) => notes.forEach((m, i) => tone(side(i), "square", hz(m), at + swing(k), 0.12, 0.004, 0.08, 0.16, 2200)));
    if (saz) for (let k = 0; k < 16; k += k % 4 === 0 ? 2 : 1) tone(side(k), "sawtooth", hz((k % 4 === 3 ? notes[1] : up(c.root, 50)) + (k % 8 === 6 ? 12 : 0)), at + k * six, k % 4 ? 0.15 : 0.24, 0.002, 0.02, 0.28, 3400);
  }
  let end = -1;
  for (let j = 0; j < score.notes.length; j++) {
    const n = score.notes[j], f = hz(n.midi);
    if (j % 12 === 11) await pause();
    if (lead === "piyano") { tone(voice, "triangle", f, n.at, 0.42, 0.004, 0.06, Math.max(0.5, n.len * 1.4)); tone(voice, "sine", f * 2, n.at, 0.14, 0.004, 0.03, 0.4); continue; }
    const one = saw(f, rnd()), two = saw(f * 1.005, rnd()), low = filter("low", 420, 0.7), bands = (FORMANTS[n.vowel] ?? FORMANTS.a).map((x, i) => filter("band", x, [5, 8, 10][i]));
    const bend = end >= 0 && n.at - end < 0.4 ? 0.03 : 0.015, deep = n.len > 0.35 ? 0.0095 : 0.003, wait = Math.min(0.45, n.len) * rate;
    run(voice, n.at, 0.62, n.hard ? 0.05 : 0.035, n.len * 0.82, 0.11, (i) => {
      const pitch = 1 - bend * Math.exp(-i / (rate * 0.02)) + deep * Math.min(1, i / wait) * Math.sin((2 * Math.PI * 5.3 * i) / rate);
      const x = one(pitch) + two(pitch);
      return low(x) * 0.3 + bands[0](x) * 1.25 + bands[1](x) * 1.2 + bands[2](x) * 0.9;
    });
    if (n.hard) hiss(voice, Math.max(0, n.at - 0.015), 0.1, 0.05, "high", 4200);
    end = n.at + n.len;
  }
  await pause();
  // Küçük bir oda yankısı
  const combs = [1557, 1617, 1491, 1422].map((n) => ({ b: new Float32Array(n), i: 0, s: 0 })), passes = [[225, 0], [556, 0]].map(([n]) => ({ b: new Float32Array(n), i: 0 })), late = 337, tail = new Float32Array(late);
  for (let i = 0; i < size; i++) {
    let y = 0;
    for (const c of combs) { const o = c.b[c.i]; c.s = o * 0.72 + c.s * 0.28; c.b[c.i] = send[i] + c.s * 0.8; c.i = (c.i + 1) % c.b.length; y += o; }
    y *= 0.2;
    for (const p of passes) { const o = p.b[p.i], v = y + o * 0.5; p.b[p.i] = v; p.i = (p.i + 1) % p.b.length; y = o - v * 0.5; }
    const z = tail[i % late];
    tail[i % late] = y;
    left[i] = Math.tanh((left[i] + y) * 0.85); // tepeleri yumuşak kırpar
    right[i] = Math.tanh((right[i] + z) * 0.85);
    if (i % 900_000 === 899_999) await pause();
  }
  return { left, right, rate };
}

const loudest = (s: Sound) => { let m = 0.01; for (const d of [s.left, s.right]) for (let i = 0; i < d.length; i += 3) m = Math.max(m, Math.abs(d[i])); return (0.94 / m) * 32767; };
const clip = (x: number) => Math.max(-32768, Math.min(32767, x));

/** Hemen dinlemek için sıkıştırılmamış ses */
export function toWav(s: Sound): Blob {
  const n = s.left.length, out = new DataView(new ArrayBuffer(44)), k = loudest(s), data = new Int16Array(n * 2);
  const word = (at: number, t: string) => [...t].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); out.setUint32(4, 36 + n * 4, true); word(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, s.rate, true); out.setUint32(28, s.rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); word(36, "data"); out.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { data[i * 2] = clip(s.left[i] * k); data[i * 2 + 1] = clip(s.right[i] * k); }
  return new Blob([out, data], { type: "audio/wav" });
}

/** MP3'e çevirir. Sayfa donmasın diye parça parça çalışır. */
export async function toMp3({ left, right, rate }: Sound): Promise<Blob> {
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const enc = new Mp3Encoder(2, rate, 128), N = 1152, out: BlobPart[] = [];
  const raw = [left, right];
  const k = loudest({ left, right, rate });
  const part = (d: Float32Array, at: number) => Int16Array.from(d.subarray(at, at + N), (x) => clip(x * k));
  for (let at = 0, n = 0; at < left.length; at += N, n++) {
    const b = enc.encodeBuffer(part(raw[0], at), part(raw[1], at));
    if (b.length) out.push(new Uint8Array(b));
    if (n % 220 === 0) await new Promise((ok) => setTimeout(ok));
  }
  const end = enc.flush();
  if (end.length) out.push(new Uint8Array(end));
  return new Blob(out, { type: "audio/mpeg" });
}
