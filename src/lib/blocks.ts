// Yanıt içindeki özel blokların okunması ve dosyaya çevrilmesi.

/** "18.000", "18.000,5", "12,5" ve "12.5" yazımlarını sayıya çevirir, sayı değilse NaN. */
export function toNumber(text: string) {
  const t = text.trim();
  if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replaceAll(".", "").replace(",", "."));
  return /^-?\d+([.,]\d+)?$/.test(t) ? Number(t.replace(",", ".")) : NaN;
}

export interface Chart { kind: "bar" | "line"; title: string; unit: string; series: string[]; rows: { label: string; values: number[] }[] }
export function parseChart(text: string): Chart | null {
  const c: Chart = { kind: "bar", title: "", unit: "", series: [], rows: [] };
  for (const line of text.split("\n")) {
    const at = line.lastIndexOf(":");
    if (at < 1) continue;
    const head = line.slice(0, line.indexOf(":")).trim().toLocaleLowerCase("tr");
    const rest = line.slice(line.indexOf(":") + 1).trim();
    if (head === "tür") c.kind = /çizgi|line/.test(rest.toLowerCase()) ? "line" : "bar";
    else if (head === "başlık") c.title = rest;
    else if (head === "birim") c.unit = rest;
    else if (head === "seriler") c.series = rest.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
    else {
      const values = line.slice(at + 1).split(",").map((v) => toNumber(v.replace(/[^\d.-]/g, "")));
      if (line.slice(at + 1).trim() && values.every(Number.isFinite)) c.rows.push({ label: line.slice(0, at).trim().replace(/^- /, ""), values });
    }
  }
  const n = Math.min(3, Math.max(0, ...c.rows.map((r) => r.values.length)));
  c.rows = c.rows.filter((r) => r.values.length >= n).slice(0, 24).map((r) => ({ ...r, values: r.values.slice(0, n) }));
  if (n > 1) c.series = Array.from({ length: n }, (_, i) => c.series[i] ?? `Seri ${i + 1}`);
  return c.rows.length ? c : null;
}

export interface Slide { title: string; points: string[]; note: string }
export const parseSlides = (text: string): Slide[] => text.split(/^\s*---+\s*$/m).map((part) => {
  const s: Slide = { title: "", points: [], note: "" };
  for (const raw of part.split("\n")) {
    const line = raw.trim().replace(/\*\*/g, "");
    if (!line) continue;
    if (line.startsWith("#") && !s.title) s.title = line.replace(/^#+\s*/, "");
    else if (/^not:/i.test(line)) s.note = line.slice(4).trim();
    else s.points.push(line.replace(/^([-*•]|\d+\.)\s*/, ""));
  }
  return s;
}).filter((s) => s.title || s.points.length);

export const parseTable = (text: string): string[][] => text.split("\n")
  .filter((l) => l.includes("|") && !/^[\s|:-]+$/.test(l))
  .map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));

export function parseMail(text: string) {
  const m = text.match(/^\s*Konu:\s*(.*)\n?([\s\S]*)$/i);
  return { subject: m?.[1].trim() ?? "", body: (m?.[2] ?? text).trim() };
}
export function parseSkill(text: string) {
  const name = text.match(/^Ad:\s*(.+)$/im)?.[1].trim() ?? "";
  const description = text.match(/^Açıklama:\s*(.+)$/im)?.[1].trim() ?? "";
  const instructions = text.replace(/^Ad:.*$/im, "").replace(/^Açıklama:.*$/im, "").replace(/^Talimat(lar| metni)?:\s*/im, "").trim();
  return { name: name.slice(0, 60), description: description.slice(0, 200), instructions: instructions.slice(0, 6000) };
}

export function save(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
export const fileName = (title: string, ext: string) =>
  `${title.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 60) || "Consilia"}.${ext}`;

export function saveCsv(rows: string[][], title: string) {
  // Türkçe Excel noktalı virgül bekler. Formül gibi başlayan hücreler metin olarak yazılır.
  const cell = (c: string) => {
    const n = toNumber(c);
    const safe = Number.isFinite(n) ? String(n).replace(".", ",") : /^[=+@-]/.test(c) ? `'${c}` : c;
    return /[";\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  save(fileName(title, "csv"), new Blob([`﻿${rows.map((r) => r.map(cell).join(";")).join("\r\n")}`], { type: "text/csv;charset=utf-8" }));
}

export async function savePptx(slides: Slide[]) {
  const { default: Pptx } = await import("pptxgenjs");
  const p = new Pptx();
  p.layout = "LAYOUT_WIDE";
  slides.forEach((s, i) => {
    const slide = p.addSlide();
    const cover = i === 0;
    slide.background = { color: cover ? "123C42" : "FFFFFF" };
    slide.addText(s.title, {
      x: 0.8, y: cover ? 2.2 : 0.6, w: 11.7, h: cover ? 1.8 : 1.2, fontFace: "Calibri", fontSize: cover ? 44 : 32, bold: true,
      color: cover ? "FFFFFF" : "123C42", valign: cover ? "bottom" : "middle", fit: "shrink",
    });
    if (s.points.length) {
      slide.addText(s.points.map((text) => ({ text, options: { bullet: !cover, breakLine: true } })), {
        x: 0.8, y: cover ? 4.2 : 2.1, w: 11.7, h: cover ? 1.6 : 4.6, fontFace: "Calibri", fontSize: cover ? 22 : 24,
        color: cover ? "DDE58A" : "22363A", valign: "top", paraSpaceAfter: 12, fit: "shrink",
      });
    }
    if (s.note) slide.addNotes(s.note);
  });
  save(fileName(slides[0]?.title ?? "Sunum", "pptx"), await p.write({ outputType: "blob" }) as Blob);
}

export async function saveDocx(text: string) {
  const d = await import("docx");
  const runs = (line: string, bold = false) => line.split(/(\*\*[^*]+\*\*)/).filter(Boolean)
    .map((t) => new d.TextRun({ text: t.replace(/^\*\*|\*\*$/g, ""), bold: bold || t.startsWith("**") }));
  const children: (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] = [];
  const lines = text.split("\n");
  let title = "";
  let list = 0; // her numaralı liste 1'den başlasın
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || /^---+$/.test(line)) continue;
    const head = line.match(/^(#{1,3})\s+(.*)/);
    const number = line.match(/^\d+[.)]\s+(.*)/);
    if (head) {
      title ||= head[2];
      children.push(new d.Paragraph({ children: runs(head[2]), heading: [d.HeadingLevel.TITLE, d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2][head[1].length - 1] }));
    } else if (number) {
      if (!/^\d+[.)]\s/.test(lines[i - 1]?.trim() ?? "")) list++;
      children.push(new d.Paragraph({ children: runs(number[1]), numbering: { reference: "n", level: 0, instance: list } }));
    } else if (/^[-*•]\s/.test(line)) children.push(new d.Paragraph({ children: runs(line.slice(2)), bullet: { level: 0 } }));
    else if (line.startsWith("|")) {
      const block = [];
      while (lines[i]?.trim().startsWith("|")) block.push(lines[i++]);
      i--;
      const rows = parseTable(block.join("\n"));
      if (rows.length) children.push(new d.Table({
        width: { size: 100, type: d.WidthType.PERCENTAGE },
        rows: rows.map((r, n) => new d.TableRow({ children: r.map((c) => new d.TableCell({ children: [new d.Paragraph({ children: runs(c, n === 0) })] })) })),
      }));
    } else children.push(new d.Paragraph({ children: runs(line.replace(/^>\s*/, "")), spacing: { after: 160 } }));
  }
  const font = { font: "Calibri", color: "123C42", bold: true };
  const doc = new d.Document({
    styles: { default: {
      document: { run: { font: "Calibri", size: 23 } },
      title: { run: { ...font, size: 44 }, paragraph: { spacing: { after: 240 } } },
      heading1: { run: { ...font, size: 30 }, paragraph: { spacing: { before: 320, after: 120 } } },
      heading2: { run: { ...font, size: 26 }, paragraph: { spacing: { before: 240, after: 100 } } },
    } },
    numbering: { config: [{ reference: "n", levels: [{ level: 0, format: d.LevelFormat.DECIMAL, text: "%1.", alignment: d.AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }] },
    sections: [{ children }],
  });
  save(fileName(title || "Belge", "docx"), await d.Packer.toBlob(doc));
}
