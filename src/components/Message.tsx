import { memo, useRef, useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Icon } from "./Icon.tsx";
import { Mark } from "./Mark.tsx";

function CopyButton({ text, label = "Kopyala" }: { text: () => string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="copy" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text());
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch { /* tarayıcı izin vermedi */ }
    }}>
      <Icon name={copied ? "check" : "copy"} size={17} />{copied ? "Kopyalandı" : label}
    </button>
  );
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  return (
    <div className="code-block">
      <pre ref={ref}>{children}</pre>
      <CopyButton text={() => ref.current?.innerText.trimEnd() ?? ""} />
    </div>
  );
}

const components = {
  pre: CodeBlock,
  a: ({ href, children }: { href?: string; children?: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
  table: ({ children }: { children?: ReactNode }) => <div className="table-wrap"><table>{children}</table></div>,
  img: ({ alt }: { alt?: string }) => <span>{alt}</span>, // dış resim yüklenmez
};

export const Message = memo(function Message({ role, content, live }: { role: "user" | "assistant"; content: string; live?: boolean }) {
  if (role === "user") return <div className="msg-user"><span className="sr-only">Siz: </span>{content}</div>;
  return (
    <article className="msg-assistant">
      <span className="msg-face"><Mark size={24} state={live ? "thinking" : "still"} /></span>
      <div className="msg-body">
        <div className="prose"><Markdown remarkPlugins={[remarkGfm]} components={components}>{content}</Markdown></div>
        {!live && <CopyButton text={() => content} />}
      </div>
    </article>
  );
});
