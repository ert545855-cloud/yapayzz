import { useEffect, useMemo, useState } from "react";
import type { Conversation } from "../lib/backend.ts";
import { Icon } from "./Icon.tsx";
import { Logo } from "./Mark.tsx";

interface Props {
  open: boolean;
  list: Conversation[] | null;
  activeId: string | null;
  name: string;
  email: string;
  onClose: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onRename: (c: Conversation) => void;
  onDelete: (c: Conversation) => void;
  onSettings: () => void;
}

function group(list: Conversation[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const week = today.getTime() - 6 * 864e5;
  const out: [string, Conversation[]][] = [["Bugün", []], ["Son 7 gün", []], ["Daha eski", []]];
  for (const c of list) {
    const t = new Date(c.updated_at).getTime();
    out[t >= today.getTime() ? 0 : t >= week ? 1 : 2][1].push(c);
  }
  return out.filter(([, items]) => items.length);
}

export function Sidebar(p: Props) {
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 860px)").matches);

  useEffect(() => {
    const mq = matchMedia("(max-width: 860px)");
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!(e.target as Element).closest?.(".row-menu, .row-more")) setMenu(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(null); if (narrow && p.open) p.onClose(); } };
    document.addEventListener("click", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", key); };
  });

  const groups = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    return group((p.list ?? []).filter((c) => c.title.toLocaleLowerCase("tr").includes(q)));
  }, [p.list, query]);

  return (
    <>
      {p.open && <div className="scrim" onClick={p.onClose} />}
      <aside className={`sidebar ${p.open ? "open" : ""}`} inert={narrow && !p.open} aria-label="Sohbetler">
        <div className="sidebar-top">
          <Logo />
          <button type="button" className="icon-button only-narrow" onClick={p.onClose} aria-label="Menüyü kapat"><Icon name="close" /></button>
        </div>
        <button type="button" className="button new-chat" onClick={p.onNew}><Icon name="plus" size={20} />Yeni sohbet</button>
        {(p.list?.length ?? 0) > 0 && (
          <label className="search">
            <Icon name="search" size={18} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sohbetlerde ara" aria-label="Sohbetlerde ara" />
          </label>
        )}
        <nav className="history">
          {p.list === null && <p className="muted">Sohbetler yükleniyor…</p>}
          {p.list?.length === 0 && <p className="muted">Sohbetleriniz burada birikecek.</p>}
          {p.list && p.list.length > 0 && groups.length === 0 && <p className="muted">“{query}” ile eşleşen sohbet yok.</p>}
          {groups.map(([label, items]) => (
            <section key={label}>
              <h2>{label}</h2>
              <ul>
                {items.map((c) => (
                  <li key={c.id} className={c.id === p.activeId ? "active" : ""}>
                    <button type="button" className="row" onClick={() => p.onSelect(c.id)} aria-current={c.id === p.activeId ? "page" : undefined}>{c.title}</button>
                    <button type="button" className="row-more" onClick={() => setMenu(menu === c.id ? null : c.id)}
                      aria-label={`${c.title} seçenekleri`} aria-expanded={menu === c.id}><Icon name="more" size={20} /></button>
                    {menu === c.id && (
                      <div className="row-menu">
                        <button type="button" onClick={() => { setMenu(null); p.onRename(c); }}><Icon name="edit" size={18} />Adını değiştir</button>
                        <button type="button" className="danger" onClick={() => { setMenu(null); p.onDelete(c); }}><Icon name="trash" size={18} />Sil</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        <button type="button" className="account" onClick={p.onSettings}>
          <span className="avatar" aria-hidden="true">{(p.name || p.email || "?").trim().charAt(0).toLocaleUpperCase("tr")}</span>
          <span className="account-text"><strong>{p.name || "Hesabım"}</strong><small>{p.email}</small></span>
          <Icon name="settings" size={20} />
          <span className="sr-only">Ayarları aç</span>
        </button>
      </aside>
    </>
  );
}
