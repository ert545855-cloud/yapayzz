import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { parseChart, parseMail, parseSkill, parseSlides, parseTable, toNumber, saveCsv, saveDocx, savePptx, type Chart } from "../lib/blocks.ts";
import type { Ratio } from "../lib/film.ts";
import { savePdf, saveSlidesPdf, saveTablePdf } from "../lib/pdf.ts";
import { CodeBlock } from "./Code.tsx";
import { Icon, type IconName } from "./Icon.tsx";
import { SongBlock } from "./Song.tsx";
import { ImageBlock, VideoBlock } from "./Media.tsx";

export interface BlockTools {
  /** Yanıt hâlâ yazılıyor, dosya düğmeleri kapalı. */
  live: boolean;
  /** Yanıt az önce geldi: görseller kendiliğinden çizilir. */
  fresh?: boolean;
  addSkill?: (s: { name: string; description: string; instructions: string }) => Promise<void>;
  ask?: (text: string) => void;
  /** Yeni gelen uygulama hata verirse düzeltmeyi kendisi ister (bir kez). */
  autoFix?: boolean;
  /** Sohbetteki tablolar, Python'un okuyacağı dosyalar olarak */
  tables?: () => Promise<{ file: string; csv: string }[]>;
  /** Gerçek sesle söyletme açıksa */
  sing?: (lyrics: string, style: string, make: boolean) => Promise<string | null>;
  images?: {
    saved(prompt: string, ratio: Ratio): Promise<{ url: string; version: number } | null>;
    make(prompt: string, ratio: Ratio, version: number, onWait: (seconds: number) => void): Promise<string>;
  };
}
export const BlockContext = createContext<BlockTools>({ live: false });

export function CopyButton({ text, label = "Kopyala", bare }: { text: () => string; label?: string; bare?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className={bare ? "act bare" : "act"} aria-label={bare ? label : undefined} title={bare ? label : undefined} onClick={async () => {
      try {
        await navigator.clipboard.writeText(text());
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch { /* tarayıcı izin vermedi */ }
    }}>
      <Icon name={copied ? "check" : "copy"} size={18} />{!bare && (copied ? "Kopyalandı" : label)}
      {bare && <span className="sr-only" role="status">{copied ? "Kopyalandı" : ""}</span>}
    </button>
  );
}

export function Download({ label, run, minor }: { label: string; run: () => Promise<void> | void; minor?: boolean }) {
  const { live } = useContext(BlockContext);
  const [state, setState] = useState<"" | "busy" | "error">("");
  return (
    <button type="button" className={minor ? "act" : "act main"} disabled={live || state === "busy"} onClick={async () => {
      setState("busy");
      try { await run(); setState(""); } catch (e) { console.error(e); setState("error"); }
    }}>
      <Icon name="download" size={18} />{state === "busy" ? "Hazırlanıyor…" : state === "error" ? "İndirilemedi, yeniden deneyin" : label}
    </button>
  );
}

export function Card({ icon, title, actions, children }: { icon: IconName; title: string; actions: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <header><Icon name={icon} size={18} /><strong>{title}</strong></header>
      {children}
      <footer>{actions}</footer>
    </section>
  );
}

const format = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

function ChartPlot({ c }: { c: Chart }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [hot, setHot] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const H = 240, top = 22, bottom = 30, left = 44, n = c.rows.length, k = c.rows[0].values.length;
  const all = c.rows.flatMap((r) => r.values);
  const max0 = Math.max(0, ...all), min0 = Math.min(0, ...all);
  const raw = (max0 - min0 || 1) / 4, pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const lo = Math.floor(min0 / step) * step, hi = Math.ceil(max0 / step) * step || step;
  const y = (v: number) => top + (H - top - bottom) * (1 - (v - lo) / (hi - lo));
  const slot = Math.max(0, w - left - 8) / n;
  const x = (i: number) => left + slot * (i + 0.5);
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const bar = Math.min(44, (slot * 0.68) / k - 2);
  const every = Math.ceil(Math.max(...c.rows.map((r) => Math.min(r.label.length, 10))) * 7.2 / (slot || 1));
  const short = (n: number) => n.toLocaleString("tr-TR", { notation: Math.abs(hi) >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 });
  const labels = k === 1 && n <= 8;
  return (
    <div className="plot" ref={box} onPointerLeave={() => setHot(null)}>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={`${c.title}. ${c.rows.map((r) => `${r.label}: ${r.values.map(format).join(", ")}`).join("; ")}`}>
          {ticks.map((t) => (
            <g key={t}><line x1={left} x2={w} y1={y(t)} y2={y(t)} className={t === 0 ? "axis" : "grid"} /><text x={left - 8} y={y(t) + 4} textAnchor="end">{short(t)}</text></g>
          ))}
          {c.rows.map((r, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor="middle">{r.label.length > 10 ? `${r.label.slice(0, 9)}…` : r.label}</text>)}
          {c.kind === "bar" ? c.rows.map((r, i) => r.values.map((v, s) => {
            const bx = x(i) - (k * (bar + 2)) / 2 + s * (bar + 2) + 1, h = Math.abs(y(v) - y(0)), q = Math.min(4, h, bar / 2);
            const d = v >= 0
              ? `M${bx} ${y(0)}V${y(v) + q}q0 ${-q} ${q} ${-q}h${bar - 2 * q}q${q} 0 ${q} ${q}V${y(0)}z`
              : `M${bx} ${y(0)}V${y(v) - q}q0 ${q} ${q} ${q}h${bar - 2 * q}q${q} 0 ${q} ${-q}V${y(0)}z`;
            return <path key={`${i}-${s}`} d={d} fill={`var(--s${s + 1})`} opacity={hot === null || hot === i ? 1 : 0.45} />;
          })) : Array.from({ length: k }, (_, s) => (
            <g key={s}>
              <polyline points={c.rows.map((r, i) => `${x(i)},${y(r.values[s])}`).join(" ")} fill="none" stroke={`var(--s${s + 1})`} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              {c.rows.map((r, i) => (n <= 12 || hot === i) && <circle key={i} cx={x(i)} cy={y(r.values[s])} r={hot === i ? 6 : 4} fill={`var(--s${s + 1})`} stroke="var(--panel)" strokeWidth="2" />)}
            </g>
          ))}
          {labels && c.rows.map((r, i) => hot !== i && <text key={i} className="value" x={x(i)} y={y(Math.max(0, r.values[0])) - 8} textAnchor="middle">{format(r.values[0])}</text>)}
          {c.rows.map((_, i) => <rect key={i} x={left + slot * i} y={0} width={slot} height={H} fill="transparent" onPointerEnter={() => setHot(i)} onClick={() => setHot(i)} />)}
        </svg>
      )}
      {hot !== null && (
        <div className="tip" style={{ left: Math.min(Math.max(x(hot), 80), w - 80) }}>
          <strong>{c.rows[hot].label}</strong>
          {c.rows[hot].values.map((v, s) => <span key={s}><i style={{ background: `var(--s${s + 1})` }} />{k > 1 ? `${c.series[s]}: ` : ""}{format(v)} {c.unit}</span>)}
        </div>
      )}
    </div>
  );
}

function ChartBlock({ text }: { text: string }) {
  const { live } = useContext(BlockContext);
  const c = useMemo(() => parseChart(text), [text]);
  const [table, setTable] = useState(false);
  if (!c) return <Card icon="chart" title={live ? "Grafik çiziliyor" : "Grafik okunamadı"} actions={<CopyButton text={() => text} />}><p className="card-pad muted">{live ? "Veriler geliyor…" : "Sayıları yeniden yazmasını isteyin."}</p></Card>;
  const rows = [["", ...(c.series.length ? c.series : [c.unit || "Değer"])], ...c.rows.map((r) => [r.label, ...r.values.map(String)])];
  return (
    <Card icon="chart" title={c.title || "Grafik"} actions={<>
      <button type="button" className="act" onClick={() => setTable(!table)}><Icon name={table ? "chart" : "table"} size={18} />{table ? "Grafiği göster" : "Tabloyu göster"}</button>
      <Download label="Verileri indir" run={() => saveCsv(rows, c.title)} />
    </>}>
      {c.series.length > 1 && <div className="legend">{c.series.map((s, i) => <span key={s}><i style={{ background: `var(--s${i + 1})` }} />{s}</span>)}</div>}
      {c.unit && !table && <p className="unit">{c.unit}</p>}
      {table ? <Grid rows={rows} /> : <ChartPlot c={c} />}
    </Card>
  );
}

function Grid({ rows }: { rows: string[][] }) {
  const numeric = (c: string) => Number.isFinite(toNumber(c));
  return (
    <div className="table-wrap"><table>
      <thead><tr>{rows[0].map((c, i) => <th key={i} className={rows[1] && numeric(rows[1][i] ?? "") ? "num" : ""}>{c}</th>)}</tr></thead>
      <tbody>{rows.slice(1).map((r, n) => <tr key={n} className={/^toplam/i.test(r[0]) ? "sum" : ""}>{r.map((c, i) => <td key={i} className={numeric(c) ? "num" : ""}>{numeric(c) ? format(toNumber(c)) : c}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

function TableBlock({ text }: { text: string }) {
  const rows = parseTable(text);
  const [title] = useState("Tablo");
  return (
    <Card icon="table" title={title} actions={<><Download label="Excel için indir" run={() => saveCsv(rows, title)} /><Download minor label="PDF" run={() => saveTablePdf(rows, title)} /><CopyButton text={() => rows.map((r) => r.join("\t")).join("\n")} /></>}>
      {rows.length ? <Grid rows={rows} /> : <p className="card-pad muted">Tablo hazırlanıyor…</p>}
    </Card>
  );
}

function SlidesBlock({ text }: { text: string }) {
  const slides = parseSlides(text);
  return (
    <Card icon="slides" title={`Sunum, ${slides.length} slayt`} actions={<><Download label="PowerPoint indir" run={() => savePptx(slides)} /><Download minor label="PDF" run={() => saveSlidesPdf(slides)} /><CopyButton text={() => text} /></>}>
      <div className="slides" tabIndex={0} aria-label="Slaytlar">
        {slides.map((s, i) => (
          <article key={i} className={i ? "" : "cover"}>
            <h4>{s.title}</h4>
            <ul>{s.points.map((p, n) => <li key={n}>{p}</li>)}</ul>
            {i > 0 && <small>{i + 1}</small>}
          </article>
        ))}
      </div>
    </Card>
  );
}

function DocBlock({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const title = text.match(/^#\s+(.+)/m)?.[1] ?? "Belge";
  return (
    <Card icon="doc" title={title} actions={<>
      <Download label="PDF indir" run={() => savePdf(text)} /><Download minor label="Word" run={() => saveDocx(text)} /><CopyButton text={() => text} />
      <button type="button" className="act" onClick={() => setOpen(!open)}>{open ? "Daralt" : "Tamamını göster"}</button>
    </>}>
      <div className={`paper prose ${open ? "open" : ""}`}><Markdown remarkPlugins={[remarkGfm]}>{text}</Markdown></div>
    </Card>
  );
}

function MailBlock({ text }: { text: string }) {
  const m = parseMail(text);
  const q = `${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
  return (
    <Card icon="mail" title={m.subject || "E-posta taslağı"} actions={<>
      <a className="act main" href={`https://mail.google.com/mail/?view=cm&fs=1&su=${q}`} target="_blank" rel="noopener noreferrer"><Icon name="external" size={18} />Gmail'de aç</a>
      <a className="act" href={`mailto:?subject=${q}`}><Icon name="mail" size={18} />E-posta uygulaması</a>
      <CopyButton text={() => m.body} />
    </>}>
      <p className="mail">{m.body}</p>
    </Card>
  );
}

function SkillBlock({ text }: { text: string }) {
  const { live, addSkill } = useContext(BlockContext);
  const s = parseSkill(text);
  const [state, setState] = useState("");
  return (
    <Card icon="spark" title={s.name || "Yeni beceri"} actions={<>
      <button type="button" className="act main" disabled={live || !addSkill || !s.name || !s.instructions || state === "ok"} onClick={async () => {
        try { await addSkill?.(s); setState("ok"); } catch (e) { setState(e instanceof Error ? e.message : "Eklenemedi"); }
      }}><Icon name={state === "ok" ? "check" : "plus"} size={18} />{state === "ok" ? "Becerilerime eklendi" : "Becerilerime ekle"}</button>
      <CopyButton text={() => text} />
    </>}>
      <div className="card-pad"><p>{s.description}</p><p className="mail muted">{s.instructions}</p>{state && state !== "ok" && <p className="error" role="alert">{state}</p>}</div>
    </Card>
  );
}

export function Block({ lang, text }: { lang: string; text: string }) {
  switch (lang) {
    case "grafik": return <ChartBlock text={text} />;
    case "tablo": return <TableBlock text={text} />;
    case "sunum": return <SlidesBlock text={text} />;
    case "belge": return <DocBlock text={text} />;
    case "eposta": case "e-posta": return <MailBlock text={text} />;
    case "gorsel": case "görsel": return <ImageBlock text={text} />;
    case "video": return <VideoBlock text={text} />;
    case "sarki": case "şarkı": return <SongBlock text={text} />;
    case "beceri": return <SkillBlock text={text} />;
  }
  return <CodeBlock lang={lang} text={text} />;
}
