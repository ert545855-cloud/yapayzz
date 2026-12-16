// Yüklenen dosyayı tarayıcıda okur: metni çıkarır, fotoğrafı küçültür. Dosyanın aslı sunucuya gitmez.
import { isTable } from "../../supabase/functions/_shared/tables.ts";
export interface ReadFile { name: string; kind: "text" | "image"; content: string; blob?: Blob; note?: string }
export const ACCEPT = "image/*,.pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.tsv,.json,.xml,.html,.css,.js,.jsx,.ts,.tsx,.py,.java,.cs,.c,.cpp,.h,.go,.rs,.php,.rb,.sql,.sh,.yml,.yaml,.log,.srt";
const MAX_TEXT = 200_000, MAX_TABLE = 1_000_000; // tablolar Python ile hesaplandığı için daha uzun saklanır

export async function shrink(source: Blob, max = 1600): Promise<Blob> {
  const img = await createImageBitmap(source, { imageOrientation: "from-image" }).catch(() => { throw new Error("Bu fotoğraf açılamadı. JPG veya PNG olarak deneyin."); });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Fotoğraf hazırlanamadı."))), "image/jpeg", 0.84));
}

async function pdf(file: File): Promise<ReadFile[]> {
  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise.catch((e) => {
    throw new Error(e?.name === "PasswordException" ? "Bu PDF şifreli. Şifresini kaldırıp yeniden ekleyin." : "PDF açılamadı.");
  });
  let text = "";
  for (let n = 1; n <= doc.numPages && text.length < MAX_TEXT; n++) {
    const items = (await (await doc.getPage(n)).getTextContent()).items;
    text += `\n[Sayfa ${n}]\n${items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : " ") : "")).join("")}`;
  }
  if (text.replace(/\[Sayfa \d+\]|\s/g, "").length >= 40 * Math.min(doc.numPages, 5)) return [{ name: file.name, kind: "text", content: text.trim() }];
  // Taranmış PDF: ilk sayfaları fotoğraf olarak gönder
  const out: ReadFile[] = [];
  for (let n = 1; n <= Math.min(3, doc.numPages); n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const view = page.getViewport({ scale: 1500 / Math.max(base.width, base.height) });
    const canvas = document.createElement("canvas");
    canvas.width = view.width;
    canvas.height = view.height;
    await page.render({ canvas, viewport: view }).promise;
    const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("PDF sayfası okunamadı."))), "image/jpeg", 0.85));
    out.push({ name: `${file.name}, sayfa ${n}.jpg`, kind: "image", content: "", blob });
  }
  return out;
}

async function slides(file: File) {
  const { default: Zip } = await import("jszip");
  const zip = await Zip.loadAsync(await file.arrayBuffer());
  const names = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.slice(16)) - parseInt(b.slice(16)));
  const parts = await Promise.all(names.map(async (n, i) => {
    const xml = new DOMParser().parseFromString(await zip.files[n].async("text"), "application/xml");
    const lines = [...xml.getElementsByTagName("a:p")].map((p) => [...p.getElementsByTagName("a:t")].map((t) => t.textContent).join("")).filter(Boolean);
    return `[Slayt ${i + 1}]\n${lines.join("\n")}`;
  }));
  return parts.join("\n\n");
}

async function sheets(file: File) {
  const { default: read } = await import("read-excel-file/browser");
  const all = await read(file);
  return all.map(({ sheet, data }) => `[Sayfa: ${sheet}]\n${data.map((r) => r.map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : String(c ?? "").replace(/\s+/g, " ").replaceAll("|", "/"))).join(" | ")).join("\n")}`).join("\n\n");
}

export async function readFile(file: File): Promise<ReadFile[]> {
  if (file.size > 20_000_000) throw new Error("Dosya 20 MB'tan büyük. Daha küçük bir dosya ekleyin.");
  const ext = file.name.split(".").pop()!.toLowerCase();
  if (file.type.startsWith("image/") && ext !== "svg") return [{ name: file.name || "fotoğraf.jpg", kind: "image", content: "", blob: await shrink(file) }];
  if (ext === "pdf") return pdf(file);
  let content: string;
  if (ext === "docx") content = (await (await import("mammoth")).extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  else if (ext === "xlsx") content = await sheets(file);
  else if (ext === "pptx") content = await slides(file);
  else if (["doc", "xls", "ppt"].includes(ext)) throw new Error(`Eski .${ext} biçimi okunamıyor. .${ext}x olarak kaydedip yeniden ekleyin.`);
  else {
    content = await file.text();
    if (content.slice(0, 4000).includes("\0")) throw new Error("Bu dosya türü okunamıyor. PDF, Word, Excel, PowerPoint, yazı veya fotoğraf ekleyin.");
  }
  if (!content.trim()) throw new Error("Dosyada okunacak yazı bulunamadı.");
  content = content.replaceAll("\0", "");
  if (!isTable(file.name) || content.length <= MAX_TABLE) return [{ name: file.name, kind: "text", content: content.slice(0, isTable(file.name) ? MAX_TABLE : MAX_TEXT) }];
  content = content.slice(0, content.lastIndexOf("\n", MAX_TABLE));
  return [{ name: file.name, kind: "text", content, note: `Tablo çok büyük, yalnızca ilk ${content.split("\n").length.toLocaleString("tr-TR")} satırı okundu. Toplamlar eksik çıkabilir.` }];
}
