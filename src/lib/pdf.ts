// Belge, yanıt, tablo ve sunumları PDF yapar. Kitaplık yalnızca gerektiğinde iner.
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { fileName, parseChart, parseTable, save, type Slide } from "./blocks.ts";

async function write(doc: TDocumentDefinitions, title: string) {
  const [{ default: pdf }, { default: fonts }] = await Promise.all([import("pdfmake/build/pdfmake"), import("pdfmake/build/vfs_fonts")]);
  pdf.addVirtualFileSystem(fonts);
  save(fileName(title, "pdf"), await pdf.createPdf({ info: { title, creator: "Consilia" }, ...doc }).getBlob());
}

const INK = "#1d2f33", HEAD = "#123c42", LINE = "#d5dede";
// Yazı tipinde olmayan simgeler (emoji) kutu çıkmasın
const tidy = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replaceAll("→", "->").replaceAll("✓", "+");
const inline = (line: string): Content => ({
  text: tidy(line).split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:[^)\s]+\)|(?<![*\w])\*[^*\s][^*]*\*(?!\w))/).filter(Boolean).map((t) => {
    const link = t.match(/^\[([^\]]+)\]\((.+)\)$/);
    if (link) return { text: link[1], link: link[2], color: "#1a6f78", decoration: "underline" as const };
    if (t.startsWith("**") && t.length > 4) return { text: t.slice(2, -2), bold: true };
    if (t.startsWith("`") && t.length > 2) return { text: t.slice(1, -1), background: "#eef2f2" };
    if (t.startsWith("*") && t.length > 2 && t.endsWith("*")) return { text: t.slice(1, -1), italics: true };
    return { text: t };
  }),
});
const table = (rows: string[][]): Content => {
  const n = Math.max(...rows.map((r) => r.length));
  return {
    margin: [0, 4, 0, 10], fontSize: n > 6 ? 8 : 10,
    layout: { hLineWidth: () => 0.5, vLineWidth: () => 0, hLineColor: () => LINE, paddingTop: () => 5, paddingBottom: () => 5, fillColor: (i) => (i === 0 ? "#eef4f4" : null) },
    table: { headerRows: 1, widths: Array.from({ length: n }, () => (n > 6 ? "auto" : "*")), body: rows.map((r, i) => Array.from({ length: n }, (_, c) => ({ ...(inline(r[c] ?? "") as object), bold: i === 0 }) as Content)) },
  } as Content;
};

/** Markdown metnini sayfaya döker. Özel bloklar (grafik, tablo, e-posta) okunur hale getirilir. */
function body(text: string): { content: Content[]; title: string } {
  const out: Content[] = [], lines = text.split("\n");
  let title = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const fence = line.match(/^```(\S*)/);
    if (fence) {
      const code: string[] = [];
      while (++i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i]);
      const inner = code.join("\n"), kind = fence[1].toLowerCase();
      if (kind === "belge") { const b = body(inner); out.push(...b.content); title ||= b.title; }
      else if (kind === "tablo") { const rows = parseTable(inner); if (rows.length) out.push(table(rows)); }
      else if (kind === "grafik") { const c = parseChart(inner); if (c) out.push({ text: tidy(c.title), bold: true, margin: [0, 6, 0, 2] }, table([["", ...(c.series.length ? c.series : [c.unit || "Değer"])], ...c.rows.map((r) => [r.label, ...r.values.map((v) => v.toLocaleString("tr-TR"))])])); }
      else if (!["gorsel", "görsel", "video"].includes(kind)) out.push({ margin: [0, 4, 0, 10], layout: "noBorders", table: { widths: ["*"], body: [[{ text: tidy(inner), fontSize: 9, preserveLeadingSpaces: true, fillColor: "#f3f6f6", margin: [8, 6, 8, 6] }]] } });
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line)) { out.push({ canvas: [{ type: "line", x1: 0, y1: 0, x2: 483, y2: 0, lineWidth: 0.5, lineColor: LINE }], margin: [0, 8, 0, 8] }); continue; }
    const head = line.match(/^(#{1,6})\s+(.*)/);
    if (head) {
      const level = Math.min(3, head[1].length), words = tidy(head[2].replace(/\*\*/g, ""));
      title ||= words;
      out.push({ text: words, bold: true, color: HEAD, fontSize: [22, 15, 12.5][level - 1], margin: [0, level === 1 ? 0 : 12, 0, level === 1 ? 12 : 5], headlineLevel: level });
      continue;
    }
    if (line.startsWith("|")) {
      const block = [];
      while (lines[i]?.trim().startsWith("|")) block.push(lines[i++]);
      i--;
      const rows = parseTable(block.join("\n"));
      if (rows.length) out.push(table(rows));
      continue;
    }
    const item = /^\s*([-*•]|\d+[.)])\s+(.*)/;
    if (item.test(lines[i])) {
      const ordered = /^\s*\d/.test(lines[i]), start = parseInt(line) || 1, items: Content[] = [];
      while (i < lines.length && (item.test(lines[i]) || (!lines[i].trim() && item.test(lines[i + 1] ?? "")))) {
        const m = lines[i].match(item);
        if (m) { if (/^\s*\d/.test(lines[i]) !== ordered && !/^\s{2,}/.test(lines[i])) break; items.push({ ...(inline(m[2]) as object), margin: [/^\s{2,}/.test(lines[i]) ? 14 : 0, 1.5, 0, 1.5] } as Content); }
        i++;
      }
      i--;
      out.push({ ...(ordered ? { ol: items, start } : { ul: items }), margin: [0, 2, 0, 8] } as Content);
      continue;
    }
    out.push({ ...(inline(line.replace(/^>\s*/, "")) as object), margin: [line.startsWith(">") ? 12 : 0, 0, 0, 7] } as Content);
  }
  return { content: out, title };
}

export async function savePdf(text: string, name = "") {
  const { content, title } = body(text);
  await write({
    pageSize: "A4", pageMargins: [56, 56, 56, 56], content, defaultStyle: { fontSize: 11, lineHeight: 1.3, color: INK },
    footer: (page, count) => ({ text: count > 1 ? `${page} / ${count}` : "", alignment: "center", fontSize: 9, color: "#7b8c8e", margin: [0, 18, 0, 0] }),
    pageBreakBefore: (node, after) => Boolean(node.headlineLevel) && after.getFollowingNodesOnPage().length === 0,
  }, name || title || "Consilia yanıtı");
}
export const saveTablePdf = (rows: string[][], title: string) => write({
  pageSize: "A4", pageOrientation: (rows[0]?.length ?? 0) > 6 ? "landscape" : "portrait", pageMargins: [40, 44, 40, 44], defaultStyle: { fontSize: 11, color: INK }, content: [table(rows)],
}, title);
export const saveSlidesPdf = (slides: Slide[]) => write({
  pageSize: { width: 960, height: 540 }, pageMargins: [64, 56, 64, 44], defaultStyle: { color: "#22363a" },
  background: (page) => ({ canvas: [{ type: "rect", x: 0, y: 0, w: 960, h: 540, color: page === 1 ? HEAD : "#ffffff" }] }),
  content: slides.flatMap((s, i): Content[] => [{
    ...(i && { pageBreak: "before" as const }),
    stack: i === 0
      ? [{ text: tidy(s.title), fontSize: 44, bold: true, color: "#ffffff", margin: [0, 130, 0, 18] }, ...s.points.map((p) => ({ text: tidy(p), fontSize: 20, color: "#dde58a", margin: [0, 2, 0, 2] as [number, number, number, number] }))]
      : [{ text: tidy(s.title), fontSize: 30, bold: true, color: HEAD, margin: [0, 0, 0, 22] }, { ul: s.points.map((p) => ({ text: tidy(p), margin: [0, 5, 0, 5] as [number, number, number, number] })), fontSize: 20, lineHeight: 1.2 }],
  }]),
}, slides[0]?.title ?? "Sunum");
