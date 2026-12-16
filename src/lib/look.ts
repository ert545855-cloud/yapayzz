// Görünüm: tema, vurgu rengi, yazı boyutu ve yazı tipi. Renkler burada, CSS yalnızca değişkenleri kullanır.
export interface Theme {
  id: string; name: string; dark: boolean;
  ground: string; panel: string; raised: string; line: string; ink: string; muted: string; accent: string; mark: string;
}
export const THEMES: Theme[] = [
  { id: "sade-koyu", name: "Sade koyu", dark: true, ground: "#202122", panel: "#161718", raised: "#2e2f31", line: "#424447", ink: "#ededee", muted: "#adafb3", accent: "#f2f2f2", mark: "#e3ee86" },
  { id: "sade-acik", name: "Sade açık", dark: false, ground: "#ffffff", panel: "#f6f7f7", raised: "#ebecee", line: "#d5d8db", ink: "#141516", muted: "#5b6066", accent: "#18191b", mark: "#2e8c86" },
  { id: "gece", name: "Consilia gece", dark: true, ground: "#06181c", panel: "#0b242a", raised: "#12343b", line: "#25525b", ink: "#ecf5f3", muted: "#9fbbba", accent: "#e3ee86", mark: "#e3ee86" },
  { id: "deniz", name: "Deniz", dark: false, ground: "#f4f9f9", panel: "#e4f0f0", raised: "#d3e5e5", line: "#b4cfcf", ink: "#0c262b", muted: "#44636a", accent: "#0f6a6b", mark: "#2e8c86" },
  { id: "okyanus", name: "Okyanus", dark: true, ground: "#0e1828", panel: "#0a1220", raised: "#1c2b43", line: "#34486a", ink: "#e9f0fa", muted: "#a3b4cd", accent: "#8ec5ff", mark: "#8ec5ff" },
  { id: "mor", name: "Mürdüm", dark: true, ground: "#1c1724", panel: "#15111c", raised: "#2e2639", line: "#4a3f5b", ink: "#f2edf8", muted: "#b8adc6", accent: "#d2b4f5", mark: "#d2b4f5" },
  { id: "orman", name: "Orman", dark: true, ground: "#131c17", panel: "#0d1511", raised: "#22312a", line: "#3b5044", ink: "#ebf3ed", muted: "#a7b9ac", accent: "#a6dcaa", mark: "#a6dcaa" },
  { id: "gul", name: "Gül", dark: false, ground: "#fffafb", panel: "#fbedf1", raised: "#f5dde4", line: "#e2bdc9", ink: "#31131d", muted: "#7a4e5d", accent: "#a32a56", mark: "#c94a77" },
];
export const ACCENTS = ["#e3ee86", "#86dad0", "#8ec5ff", "#d2b4f5", "#ff9db5", "#ffb37a", "#0f6a6b", "#2257c5", "#7a3fc0", "#a32a56", "#b3470f", "#2f7a3b"];

export interface Look { theme: string; accent: string; size: "s" | "m" | "l"; font: "onest" | "system" | "serif" }
export const DEFAULT_LOOK: Look = { theme: "cihaz", accent: "", size: "m", font: "onest" };
const FONTS = {
  onest: '"Onest Variable", "Segoe UI", sans-serif',
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  serif: 'Charter, "Iowan Old Style", Georgia, "Noto Serif", serif',
};
const KEY = "consilia-look";

export function cleanLook(value: unknown): Look {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Look>;
  return {
    theme: v.theme === "cihaz" || THEMES.some((t) => t.id === v.theme) ? v.theme! : DEFAULT_LOOK.theme,
    accent: /^#[0-9a-f]{6}$/i.test(v.accent ?? "") ? v.accent! : "",
    size: v.size === "s" || v.size === "l" ? v.size : "m",
    font: v.font === "system" || v.font === "serif" ? v.font : "onest",
  };
}
export function readLook(): Look {
  try { return cleanLook(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { return DEFAULT_LOOK; }
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const mix = (a: string, b: string, t: number) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
/** Rengi, zeminde okunana kadar yazı rengine yaklaştırır. */
function readable(color: string, on: string, ink: string, min: number) {
  for (let t = 0; t < 1; t += 0.1) { const c = mix(color, ink, t); if (contrast(c, on) >= min) return c; }
  return ink;
}

export const currentTheme = (look: Look): Theme =>
  THEMES.find((t) => t.id === look.theme) ?? THEMES[matchMedia("(prefers-color-scheme: light)").matches ? 1 : 0];

export function applyLook(look: Look, save = true) {
  const t = currentTheme(look);
  const accent = readable(look.accent || t.accent, t.ground, t.ink, 3);
  const root = document.documentElement;
  const set = (k: string, v: string) => root.style.setProperty(k, v);
  for (const k of ["ground", "panel", "raised", "line", "ink", "muted"] as const) set(`--${k}`, t[k]);
  set("--accent", accent);
  set("--on-accent", contrast(accent, "#ffffff") >= 4.5 ? "#ffffff" : "#101214");
  set("--link", readable(look.accent || (t.id.startsWith("sade") ? (t.dark ? "#86c5f5" : "#1c62b8") : t.accent), t.raised, t.ink, 4.5));
  set("--mark-a", t.ink);
  set("--mark-b", readable(look.accent || t.mark, t.ground, t.ink, 2));
  set("--danger", t.dark ? "#ffaaa0" : "#a8291f");
  set("--danger-soft", mix(t.ground, t.dark ? "#ff6a5c" : "#e2483a", t.dark ? 0.2 : 0.12));
  set("--s1", t.dark ? "#338ced" : "#257de0");
  set("--s2", t.dark ? "#e76624" : "#f47230");
  set("--s3", t.dark ? "#00a888" : "#00b894");
  for (const [k, dark, light] of [["--k1", "#c9a7f5", "#7a2fb8"], ["--k2", "#a5d6a0", "#1f6f3a"], ["--k3", "#f5b887", "#a04a00"], ["--k4", "#8cc4f8", "#1a5fb4"]]) set(k, t.dark ? dark : light);
  set("--font", FONTS[look.font]);
  root.style.fontSize = { s: "15px", m: "16px", l: "18px" }[look.size];
  root.style.colorScheme = t.dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.ground);
  if (save) try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* depolama kapalı */ }
}
