import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { save } from "../lib/blocks.ts";
import { BlockContext, CopyButton } from "./Blocks.tsx";
import { Icon } from "./Icon.tsx";

const EXT: Record<string, string> = { javascript: "js", typescript: "ts", python: "py", csharp: "cs", "c++": "cpp", bash: "sh", shell: "sh", markdown: "md", text: "txt", yaml: "yml", rust: "rs", ruby: "rb" };
const NAMES: Record<string, string> = { js: "JavaScript", javascript: "JavaScript", ts: "TypeScript", typescript: "TypeScript", py: "Python", python: "Python", html: "HTML", css: "CSS", sql: "SQL", json: "JSON", jsx: "React", tsx: "React", sh: "Terminal", bash: "Terminal", xml: "XML", java: "Java", php: "PHP", cs: "C#", csharp: "C#" };
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.js";

// Tek satırdır ki hata satır numaraları kodla aynı kalsın.
// Çalışan kod kapalı bir çerçevede durur: siteye, hesaba ve çerezlere erişemez.
const reporter = (id: string) => `<script>(()=>{const send=(k,v)=>parent.postMessage({consilia:${JSON.stringify(id)},kind:k,text:String(v).slice(0,k==="image"?3e6:4000)},"*");window.__resim=(v)=>send("image",v);
const show=(a)=>a.map((x)=>{if(x instanceof Error)return x.stack||x.message;if(typeof x==="object"&&x)try{return JSON.stringify(x)}catch{}return String(x)}).join(" ");
for(const k of ["log","info","warn","error"]){const o=console[k];console[k]=(...a)=>{send(k==="error"?"error":"log",show(a));o.apply(console,a)}}
addEventListener("error",(e)=>send("error",e.message?e.message+(e.lineno?" (satır "+e.lineno+")":""):"Bir dosya yüklenemedi: "+(e.target.src||e.target.href||"")),true);
addEventListener("unhandledrejection",(e)=>send("error",e.reason&&e.reason.message||e.reason));window.__bitti=()=>send("done","")})()<\/script>`.replaceAll("\n", "");

// Grafikler pencere yerine resim olarak alınır
const BEFORE = "import os, warnings\nos.environ['MPLBACKEND'] = 'AGG'\nwarnings.filterwarnings('ignore')";
const AFTER = `import sys
if 'matplotlib.pyplot' in sys.modules:
    import io, base64, js
    import matplotlib.pyplot as _p
    for _n in _p.get_fignums()[:6]:
        _b = io.BytesIO()
        _p.figure(_n).savefig(_b, format='png', dpi=130, bbox_inches='tight')
        js.window.__resim(base64.b64encode(_b.getvalue()).decode())`;

function wrap(kind: "html" | "js" | "py", code: string, id: string, files: { file: string; csv: string }[] = []) {
  if (kind === "html") return /<head[^>]*>/i.test(code) ? code.replace(/<head[^>]*>/i, (m) => m + reporter(id)) : reporter(id) + code;
  const source = JSON.stringify(code).replaceAll("<", "\\u003c");
  if (kind === "js") return `<!doctype html><meta charset="utf-8">${reporter(id)}<body><script>(async()=>{try{await (0,eval)("(async()=>{"+${source}+"\\n})()")}catch(e){console.error(e.name+": "+e.message)}__bitti()})()<\/script>`;
  return `<!doctype html><meta charset="utf-8">${reporter(id)}<script src="${PYODIDE}"><\/script><script>(async()=>{try{const py=await loadPyodide({stdout:(t)=>console.log(t),stderr:(t)=>console.log(t)});const c=${source};for(const f of ${JSON.stringify(files).replaceAll("<", "\\u003c")})py.FS.writeFile(f.file,f.csv);await py.loadPackagesFromImports(c);await py.runPythonAsync(${JSON.stringify(BEFORE)});await py.runPythonAsync(c);await py.runPythonAsync(${JSON.stringify(AFTER)})}catch(e){const m=String(e.message||e).trim().split("\\n");console.error(m.slice(-4).join("\\n"))}__bitti()})()<\/script>`;
}

export function CodeBlock({ lang, text }: { lang: string; text: string }) {
  const { live, fresh, ask, autoFix, tables } = useContext(BlockContext);
  const id = useId();
  const l = lang.toLowerCase();
  const kind = l === "html" || (!l && /^\s*<!doctype html/i.test(text)) ? "html" : ["js", "javascript", "mjs"].includes(l) ? "js" : ["py", "python"].includes(l) ? "py" : null;
  const page = kind === "html" && /<(body|main|div|canvas|svg|button|h1|script)/i.test(text);
  const [view, setView] = useState<"code" | "run">("code");
  const [full, setFull] = useState(false);
  const [run, setRun] = useState(0); // her çalıştırma yeni bir çerçeve açar
  const [logs, setLogs] = useState<{ kind: string; text: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [html, setHtml] = useState("");
  const [files, setFiles] = useState<{ file: string; csv: string }[]>([]);
  const onTables = kind === "py" && Boolean(tables) && /read_csv|\.csv/.test(text); // sohbete eklenen tabloyu hesaplıyor
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (live || text.length > 120_000) return;
    let on = true;
    import("../lib/highlight.ts").then(({ highlight }) => { if (on) setHtml(highlight(text, l)); }).catch(() => {});
    return () => { on = false; };
  }, [text, live, l]);
  useEffect(() => { // yazımı biten sayfa kendiliğinden gösterilir
    if (fresh && !live && (page || onTables)) start();
  }, []); // eslint-disable-line
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.consilia !== id) return;
      if (e.data.kind === "done") setBusy(false);
      else setLogs((x) => (x.length < 400 ? [...x, { kind: e.data.kind, text: String(e.data.text) }] : x));
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, [id]);
  useEffect(() => {
    if (!full) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [full]);

  async function start() {
    setLogs([]);
    setBusy(kind !== "html");
    setView("run");
    if (onTables && !files.length) {
      try { setFiles(await tables!()); } catch (e) { setLogs([{ kind: "error", text: e instanceof Error ? e.message : "Tablo okunamadı." }]); setBusy(false); }
    }
    setRun((n) => n + 1);
  }
  const doc = useMemo(() => (run && kind ? wrap(kind, text, id, files) : ""), [run]); // eslint-disable-line
  const errors = logs.filter((x) => x.kind === "error");
  const ext = kind === "html" ? "html" : EXT[l] ?? (/^[a-z0-9]{1,5}$/.test(l) ? l : "txt");
  const named = text.split("\n", 1)[0].match(/([\w-]+\.[a-z]{1,5})\b/i)?.[1];
  const title = kind === "html" ? text.match(/<title>([^<]{1,50})/i)?.[1]?.trim() ?? "Uygulama" : named ?? NAMES[l] ?? (lang || "Metin");

  const repair = () => { setFull(false); ask?.(`"${title}" çalışırken şu hatayı verdi:\n\n${errors.slice(0, 3).map((e) => e.text).join("\n")}\n\nNedenini bul ve düzeltilmiş kodun tamamını ver.`); };
  const repairing = Boolean(fresh && autoFix && (page || onTables) && ask && run === 1 && errors.length);
  useEffect(() => { // açılışta gelen hataların hepsi toplansın diye biraz beklenir
    if (!repairing) return;
    const t = setTimeout(repair, 1500);
    return () => clearTimeout(t);
  }, [repairing]); // eslint-disable-line

  return (
    <div className={`code ${full ? "full" : ""}`}>
      <header>
        <strong>{title}</strong>
        {kind && !live && (
          <div className="toggle" role="group" aria-label="Görünüm">
            <button type="button" aria-pressed={view === "code"} onClick={() => setView("code")}>Kod</button>
            <button type="button" aria-pressed={view === "run"} onClick={() => (run ? setView("run") : start())}>{page ? "Önizleme" : "Çalıştır"}</button>
          </div>
        )}
        <span className="grow" />
        {view === "run" && <button type="button" className="act bare" onClick={start} aria-label="Yeniden başlat" title="Yeniden başlat"><Icon name="refresh" size={18} /></button>}
        {!live && <button type="button" className="act bare" onClick={() => save(named ?? `${title.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "kod"}.${ext}`, new Blob([text], { type: "text/plain;charset=utf-8" }))} aria-label="Dosyayı indir" title="Dosyayı indir"><Icon name="download" size={18} /></button>}
        <CopyButton bare text={() => text} label="Kodu kopyala" />
        <button type="button" className="act bare" onClick={() => setFull(!full)} aria-label={full ? "Küçült" : "Tam ekran"} title={full ? "Küçült" : "Tam ekran"}><Icon name={full ? "close" : "expand"} size={18} /></button>
      </header>
      <pre hidden={view !== "code"}>{html && !live ? <code dangerouslySetInnerHTML={{ __html: html }} /> : <code>{text}</code>}</pre>
      {run > 0 && (
        <div className="runner" hidden={view !== "run"}>
          <iframe key={run} ref={frame} srcDoc={doc} sandbox="allow-scripts allow-modals allow-forms" title={`${title} önizlemesi`} className={kind === "html" ? "" : "unseen"} />
          {(kind !== "html" || errors.length > 0) && (
            <div className="console" role="log">
              {(kind === "html" ? errors : logs).slice(0, 200).map((x, i) => (x.kind === "image" ? /^[A-Za-z0-9+/=]+$/.test(x.text) && <img key={i} src={`data:image/png;base64,${x.text}`} alt="Koddan çıkan grafik" /> : <p key={i} className={x.kind === "error" ? "bad" : ""}>{x.text}</p>))}
              {busy && <p className="muted">{kind === "py" && !logs.length ? (onTables ? "Tablo hesaplanıyor, ilk seferde yarım dakika sürebilir…" : "Python hazırlanıyor, ilk açılışta biraz sürer…") : "Çalışıyor…"}</p>}
              {!busy && !logs.length && <p className="muted">Kod çalıştı, ekrana bir şey yazmadı.</p>}
            </div>
          )}
          {onTables && !busy && !errors.length && logs.length > 0 && ask && (
            <div className="code-fix"><button type="button" className="act main" onClick={() => ask(`Kodun çıktısı:\n\n${logs.filter((x) => x.kind !== "image").map((x) => x.text).join("\n").slice(0, 6000)}\n\nBu sonucu yorumla: en önemli bulguyu ve ne yapmam gerektiğini söyle. Yeniden kod yazma.`)}><Icon name="spark" size={18} />Sonucu yorumlat</button></div>
          )}
          {errors.length > 0 && ask && (
            <div className="code-fix">{repairing ? <p role="status"><Icon name="spark" size={18} />Hata buldu, kendisi düzeltiyor…</p> : <button type="button" className="act main" onClick={repair}><Icon name="spark" size={18} />Hatayı düzelttir</button>}</div>
          )}
        </div>
      )}
    </div>
  );
}
