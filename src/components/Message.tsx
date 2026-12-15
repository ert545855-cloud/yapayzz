import { memo, isValidElement, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Meta } from "../lib/backend.ts";
import { Block, CopyButton } from "./Blocks.tsx";
import { Icon } from "./Icon.tsx";

const components = {
  pre: ({ children }: { children?: ReactNode }) => {
    const code = isValidElement<{ className?: string; children?: ReactNode }>(children) ? children.props : {};
    const lang = code.className?.match(/language-(\S+)/)?.[1]?.toLowerCase() ?? "";
    return <Block lang={lang} text={String(code.children ?? "").trimEnd()}>{children}</Block>;
  },
  a: ({ href, children }: { href?: string; children?: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
  table: ({ children }: { children?: ReactNode }) => <div className="table-wrap"><table>{children}</table></div>,
  img: ({ alt }: { alt?: string }) => <span>{alt}</span>, // dış resim yüklenmez
};

interface Props { role: "user" | "assistant"; content: string; meta?: Meta; live?: boolean; onAgain?: () => void }

export const Message = memo(function Message({ role, content, meta, live, onAgain }: Props) {
  if (role === "user") return <div className="msg-user"><span className="sr-only">Siz: </span>{content}</div>;
  return (
    <article className="msg-assistant">
      <span className="sr-only">Consilia: </span>
      <div className="prose"><Markdown remarkPlugins={[remarkGfm]} components={components}>{content}</Markdown></div>
      {!live && (
        <div className="msg-foot">
          <CopyButton bare text={() => content} label="Yanıtı kopyala" />
          {onAgain && <button type="button" className="act bare" onClick={onAgain} aria-label="Yeniden yanıtla" title="Yeniden yanıtla"><Icon name="refresh" size={18} /></button>}
          {meta?.skill && <span className="used"><Icon name="spark" size={16} />{meta.skill}</span>}
          {meta?.sources?.map((s) => <span key={s.id} className={s.ok ? "used" : "used off"}><Icon name={s.ok ? "check" : "close"} size={16} />{s.name}{!s.ok && `: ${s.note}`}</span>)}
        </div>
      )}
    </article>
  );
});
