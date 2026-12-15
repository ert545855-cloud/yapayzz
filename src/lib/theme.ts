export type Theme = "system" | "light" | "dark";

// Sayfayı barındıran yer temayı zaten seçtiyse "Cihaza uy" ona döner.
const initial = document.documentElement.dataset.theme;

export function readTheme(): Theme {
  try {
    const t = localStorage.getItem("consilia-gorunum");
    if (t === "light" || t === "dark" || t === "system") return t;
  } catch { /* depolama kapalı */ }
  return "dark";
}
export function applyTheme(t: Theme) {
  if (t !== "system") document.documentElement.dataset.theme = t;
  else if (initial) document.documentElement.dataset.theme = initial;
  else delete document.documentElement.dataset.theme;
  try { localStorage.setItem("consilia-gorunum", t); } catch { /* depolama kapalı */ }
}
