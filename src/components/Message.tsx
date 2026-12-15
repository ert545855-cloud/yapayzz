import { memo, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Icon } from "./Icon.tsx";

const components = {
  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
  table: ({ children }: { children?: React.ReactNode }) => <div className="table-wrap"><table>{children}</table></div>,
  img: ({ alt }: { alt?: string }) => <span>{alt}</span>, // dış resim yüklenmez
};

export const Message = memo(function Message({ role, content, live }: { role: "user" | "assistant"; content: string; live?: boolean }) {
  const [copied, setCopied] = useState(false);
  if (role === "user") return <div className="msg-user"><span className="sr-only">Siz: </span>{content}</div>;
  return (
    <article className="msg-assistant">
      <div className="prose"><Markdown remarkPlugins={[remarkGfm]} components={components}>{content}</Markdown></div>
      {!live && (
        <button type="button" className="copy" onClick={async () => {
          try {
            await navigator.clipboard.writeText(content);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch { /* tarayıcı izin vermedi */ }
        }}>
          <Icon name={copied ? "check" : "copy"} size={18} />{copied ? "Kopyalandı" : "Kopyala"}
        </button>
      )}
    </article>
  );
});
