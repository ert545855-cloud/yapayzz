import { useEffect, useState } from "react";
import { readShare, type Shared as Data } from "../lib/backend.ts";
import { Logo, Mark } from "./Mark.tsx";
import { Message } from "./Message.tsx";

/** Bağlantıyla paylaşılan sohbet. Yalnızca okunur, giriş gerekmez. */
export function Shared({ token }: { token: string }) {
  const [data, setData] = useState<Data | null | undefined>(undefined);
  const [error, setError] = useState("");
  useEffect(() => { readShare(token).then(setData).catch((e) => setError(e.message)); }, [token]);
  useEffect(() => { if (data) document.title = `${data.title} | Consilia`; }, [data]);
  return (
    <div className="shared">
      <header className="chat-top"><Logo /><span className="grow" /><a className="act main" href="/">Consilia'yı dene</a></header>
      <div className="scroller">
        <div className="thread">
          {data === undefined && !error && <div className="thinking" role="status"><Mark size={26} state="thinking" /><span>Sohbet açılıyor</span></div>}
          {error && <p className="error" role="alert">{error}</p>}
          {data === null && <div className="home"><h1>Bu bağlantı artık açık değil</h1><p className="muted">Sohbetin sahibi paylaşımı kapatmış veya sohbeti silmiş olabilir.</p></div>}
          {data && <>
            <header><h1>{data.title}</h1><p className="muted">{new Date(data.created_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })} tarihinde paylaşıldı. Yanıtları yapay zeka yazdı, hata içerebilir.</p></header>
            {data.messages.map((m, i) => <Message key={i} role={m.role} content={m.content} />)}
          </>}
        </div>
      </div>
    </div>
  );
}
