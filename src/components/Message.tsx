import { isValidElement, memo, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { fenceHtml } from "../../supabase/functions/_shared/text.ts";
import type { FileRef, Meta } from "../lib/backend.ts";
import { savePdf } from "../lib/pdf.ts";
import { canSpeak, hush, speak } from "../lib/voice.ts";
import { Block, CopyButton } from "./Blocks.tsx";
import { Icon } from "./Icon.tsx";
import { Vote, type VoteExtra } from "./Learn.tsx";
import { FileContext } from "./FileContext.ts";

const components = {
  pre: ({ children }: { children?: ReactNode }) => {
    const code = isValidElement<{ className?: string; children?: ReactNode }>(children) ? children.props : {};
    const lang = code.className?.match(/language-(\S+)/)?.[1] ?? "";
    return <Block lang={lang.toLowerCase()} text={String(code.children ?? "").trimEnd()} />;
  },
  a: ({ href, children }: { href?: string; children?: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
  table: ({ children }: { children?: ReactNode }) => <div className="table-wrap"><table>{children}</table></div>,
  img: ({ alt }: { alt?: string }) => <span>{alt}</span>, // dış resim yüklenmez
};
const Text = memo(({ children }: { children: string }) => <Markdown remarkPlugins={[remarkGfm]} components={components}>{fenceHtml(children)}</Markdown>);

export function FileChip({ file }: { file: FileRef }) {
  const open = useContext(FileContext);
  const [url, setUrl] = useState("");
  useEffect(() => {
    let on = true;
    if (file.kind === "image" && file.path) open(file.path).then((u) => { if (on) setUrl(u); }).catch(() => {});
    return () => { on = false; };
  }, [file.id]); // eslint-disable-line
  if (url) return <a className="thumb" href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={file.name} /></a>;
  return <span className="file"><Icon name={file.kind === "image" ? "image" : "doc"} size={18} /><span>{file.name}</span></span>;
}

function Speak({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => () => { if (on) hush(); }, [on]);
  return (
    <button type="button" className="act bare" aria-pressed={on} aria-label={on ? "Okumayı durdur" : "Sesli oku"} title={on ? "Okumayı durdur" : "Sesli oku"}
      onClick={() => { if (on) { hush(); setOn(false); } else { setOn(true); speak(text, () => setOn(false)); } }}><Icon name={on ? "stop" : "speaker"} size={18} /></button>
  );
}

/** Modelin yanıttan önceki ham düşünceleri. Kapalı başlar. */
export function Think({ text, seconds }: { text: string; seconds?: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!seconds && box.current) box.current.scrollTop = box.current.scrollHeight; }, [text, seconds]);
  return (
    <details className="think">
      <summary><Icon name="brain" size={18} />{seconds ? `${seconds} saniye düşündü` : "Düşüncesini göster"}<Icon name="chevron" size={18} /></summary>
      <small>Modelin ham notları. Çoğu zaman İngilizce olur ve son yanıttan farklı olabilir.</small>
      <div ref={box} tabIndex={0}>{text}</div>
    </details>
  );
}

function PdfButton({ text }: { text: string }) {
  const [busy, setBusy] = useState(false);
  return <button type="button" className="act bare" disabled={busy} aria-label="PDF olarak indir" title="PDF olarak indir" onClick={async () => { setBusy(true); try { await savePdf(text); } catch (e) { console.error(e); } finally { setBusy(false); } }}><Icon name="doc" size={18} /></button>;
}

interface Props { role: "user" | "assistant"; content: string; meta?: Meta; live?: boolean; onAgain?: () => void; onMore?: () => void; onMemory?: () => void; id?: string; vote?: number; onVote?: (id: string, vote: number, extra?: VoteExtra) => Promise<{ learned?: string }>; onAsk?: (text: string) => void; onEdit?: (id: string, text: string) => void }

export const Message = memo(function Message({ role, content, meta, live, onAgain, onMore, onMemory, id, vote, onVote, onAsk, onEdit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  if (role === "user") {
    if (draft !== null) {
      return (
        <form className="msg-edit" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); setDraft(null); if (t && t !== content) onEdit?.(id!, t); }}>
          <textarea autoFocus value={draft} maxLength={12000} rows={Math.min(8, Math.max(2, Math.ceil(draft.length / 40)))} onChange={(e) => setDraft(e.target.value)} aria-label="Mesajı düzenle" onKeyDown={(e) => { if (e.key === "Escape") setDraft(null); }} />
          <small>Bu mesajdan sonraki yanıtlar silinir ve yeniden sorulur.</small>
          <div><button type="button" className="act" onClick={() => setDraft(null)}>Vazgeç</button><button className="act main" disabled={!draft.trim() || draft.trim() === content}>Yeniden sor</button></div>
        </form>
      );
    }
    return (
      <div className="from-user">
        {meta?.files && <div className="files">{meta.files.map((f) => <FileChip key={f.id} file={f} />)}</div>}
        <div className="msg-user"><span className="sr-only">Siz: </span>{content}</div>
        {onEdit && id && <button type="button" className="act bare" onClick={() => setDraft(content)} aria-label="Mesajı düzenle" title="Mesajı düzenle"><Icon name="edit" size={17} /></button>}
      </div>
    );
  }
  return (
    <article className="msg-assistant">
      <span className="sr-only">Consilia: </span>
      {meta?.think && <Think {...meta.think} />}
      {meta?.council && (
        <div className="council">
          <p><Icon name="council" size={18} />{meta.council.length} danışmanın görüşü</p>
          {meta.council.map((o) => <details key={o.model}><summary>{o.model}<Icon name="chevron" size={18} /></summary><div className="prose"><Text>{o.text}</Text></div></details>)}
        </div>
      )}
      <div className="prose"><Text>{content}</Text></div>
      {!live && meta?.cut && onMore && <p className="more"><button type="button" className="act" onClick={onMore}>Kaldığı yerden devam et</button></p>}
      {!live && (
        <div className="msg-foot">
          <CopyButton bare text={() => content} label="Yanıtı kopyala" />
          <PdfButton text={content} />
          {canSpeak && <Speak text={content} />}
          {onAgain && <button type="button" className="act bare" onClick={onAgain} aria-label="Yeniden yanıtla" title="Yeniden yanıtla"><Icon name="refresh" size={18} /></button>}
          {id && onVote && <Vote value={vote} onVote={(v, extra) => onVote(id, v, extra)} onAgain={onAgain} />}
          {meta?.skill && <span className="used"><Icon name="spark" size={16} />{meta.skill}</span>}
          {meta?.sources?.map((s) => <span key={s.id} className={s.ok ? "used" : "used off"}><Icon name={s.ok ? "check" : "close"} size={16} />{s.name}{!s.ok && `: ${s.note}`}</span>)}
          {meta?.memory && <button type="button" className="used" onClick={onMemory}><Icon name="brain" size={16} />Hafızaya eklendi</button>}
          {meta?.model && <span className="used">{meta.model}</span>}
        </div>
      )}
      {!live && onAsk && meta?.next && <div className="next">{meta.next.map((q) => <button key={q} type="button" onClick={() => onAsk(q)}>{q}</button>)}</div>}
    </article>
  );
});
