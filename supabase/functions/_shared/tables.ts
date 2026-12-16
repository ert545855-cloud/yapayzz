// Eklenen tabloları (Excel, CSV) Python'un okuyacağı CSV dosyalarına çevirir. Site ve sunucu aynı adları kullanır.
export interface Table { file: string; rows: string[][] }
export const isTable = (name: string) => /\.(xlsx|csv|tsv)$/i.test(name);

const clean = (s: string) => s.replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "tablo";

function parseCsv(text: string) {
  const first = text.split("\n", 1)[0];
  const mark = [";", "\t", ","].map((m) => ({ m, n: first.split(m).length })).sort((a, b) => b.n - a.n)[0].m;
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === mark) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  // Noktalı virgüllü dosyalar Türkçe Excel'den gelir: 1.250,50 -> 1250.50
  const number = (x: string) => (/^-?(\d{1,3}(\.\d{3})+|\d+),\d+$/.test(x) || (mark === ";" && /^-?\d{1,3}(\.\d{3})+$/.test(x)) ? x.replaceAll(".", "").replace(",", ".") : x);
  return rows.map((r) => r.map((x) => number(x.trim()))).filter((r) => r.some(Boolean));
}

export function tablesOf(name: string, content: string): Table[] {
  const base = clean(name.replace(/\.[^.]+$/, ""));
  if (!/\.xlsx$/i.test(name)) return [{ file: `${base}.csv`, rows: parseCsv(content.replace(/^\uFEFF/, "")) }].filter((t) => t.rows.length);
  const parts = content.split(/^\[Sayfa: (.*)\]$/m).slice(1);
  const out: Table[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const rows = parts[i + 1].split("\n").map((l) => l.split("|").map((c) => c.trim())).filter((r) => r.some(Boolean));
    if (rows.length) out.push({ file: parts.length > 2 ? `${base}_${clean(parts[i])}.csv` : `${base}.csv`, rows });
  }
  return out;
}
export const toCsv = (rows: string[][]) => rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(",")).join("\n");
