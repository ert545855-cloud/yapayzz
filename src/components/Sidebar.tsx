import { useEffect, useMemo, useState } from "react";
import type { Conversation, Project } from "../lib/backend.ts";
import { Icon } from "./Icon.tsx";
import { Logo } from "./Mark.tsx";

export type View = "chat" | "skills" | "apps" | "project" | "plans" | "learn" | "studio" | "health";
interface Props {
  open: boolean;
  view: View;
  list: Conversation[] | null;
  activeId: string | null;
  name: string;
  email: string;
  admin: boolean;
  premium: boolean | null; // null: henüz bilinmiyor
  onClose: () => void;
  onNew: () => void;
  onView: (v: View) => void;
  onSelect: (id: string) => void;
  projects: Project[];
  projectId: string | null;
  onProject: (id: string) => void;
  onNewProject: () => void;
  onMove: (c: Conversation) => void;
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

export const useNarrow = () => {
  const query = "(max-width: 860px)";
  const [narrow, setNarrow] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
};

export function Sidebar(p: Props) {
  const [query, setQuery] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const narrow = useNarrow();

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!(e.target as Element).closest?.(".row-menu, .row-more")) setMenu(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(null); if (narrow && p.open) p.onClose(); } };
    document.addEventListener("click", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", key); };
  });

  const groups = useMemo(() => {
    const q = (query ?? "").trim().toLocaleLowerCase("tr");
    return group((p.list ?? []).filter((c) => c.title.toLocaleLowerCase("tr").includes(q)));
  }, [p.list, query]);

  return (
    <>
      {p.open && narrow && <div className="scrim" onClick={p.onClose} />}
      <aside className={`sidebar ${p.open ? "open" : ""}`} inert={!p.open} aria-label="Menü">
        <div className="sidebar-top">
          <Logo />
          <button type="button" className="icon-button" onClick={p.onClose} aria-label="Menüyü kapat"><Icon name="panel" size={22} /></button>
        </div>
        <nav className="nav">
          <button type="button" onClick={p.onNew}><Icon name="compose" />Yeni sohbet</button>
          <button type="button" aria-expanded={query !== null} onClick={() => setQuery(query === null ? "" : null)}><Icon name="search" />Sohbetlerde ara</button>
          {query !== null && <input type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Başlık yazın" aria-label="Sohbetlerde ara" />}
          <button type="button" aria-current={p.view === "skills" ? "page" : undefined} onClick={() => p.onView("skills")}><Icon name="spark" />Beceriler</button>
          <button type="button" aria-current={p.view === "studio" ? "page" : undefined} onClick={() => p.onView("studio")}><Icon name="layers" />Consilia Studio</button>
          {p.admin && <button type="button" aria-current={p.view === "health" ? "page" : undefined} onClick={() => p.onView("health")}><Icon name="chart" />Sistem durumu</button>}
          <button type="button" aria-current={p.view === "apps" ? "page" : undefined} onClick={() => p.onView("apps")}><Icon name="plug" />Eklentiler</button>
          {p.admin && <button type="button" aria-current={p.view === "learn" ? "page" : undefined} onClick={() => p.onView("learn")}><Icon name="chart" />Gelişim</button>}
        </nav>
        <div className="history">
          <section>
            <h2 className="with-add">Projeler<button type="button" onClick={p.onNewProject} aria-label="Yeni proje" title="Yeni proje"><Icon name="plus" size={18} /></button></h2>
            <ul>{p.projects.map((x) => (
              <li key={x.id} className={p.view === "project" && p.projectId === x.id ? "active" : ""}><button type="button" className="row folder" onClick={() => p.onProject(x.id)}><Icon name="folder" size={18} /><span>{x.name}</span></button></li>
            ))}</ul>
          </section>
          {p.list === null && <p className="muted">Sohbetler yükleniyor…</p>}
          {p.list?.length === 0 && <p className="muted">Sohbetleriniz burada birikecek.</p>}
          {p.list && p.list.length > 0 && groups.length === 0 && <p className="muted">“{query}” ile eşleşen sohbet yok.</p>}
          {groups.map(([label, items]) => (
            <section key={label}>
              <h2>{label}</h2>
              <ul>
                {items.map((c) => {
                  const active = p.view === "chat" && c.id === p.activeId;
                  return (
                    <li key={c.id} className={active ? "active" : ""}>
                      <button type="button" className="row" onClick={() => p.onSelect(c.id)} aria-current={active ? "page" : undefined}>{c.title}</button>
                      <button type="button" className="row-more" onClick={() => setMenu(menu === c.id ? null : c.id)}
                        aria-label={`${c.title} seçenekleri`} aria-expanded={menu === c.id}><Icon name="more" /></button>
                      {menu === c.id && (
                        <div className="row-menu">
                          <button type="button" onClick={() => { setMenu(null); p.onRename(c); }}><Icon name="edit" size={18} />Adını değiştir</button>
                          {p.projects.length > 0 && <button type="button" onClick={() => { setMenu(null); p.onMove(c); }}><Icon name="folder" size={18} />Projeye taşı</button>}
                          <button type="button" className="danger" onClick={() => { setMenu(null); p.onDelete(c); }}><Icon name="trash" size={18} />Sil</button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        {p.premium === false && <button type="button" className="upgrade" aria-current={p.view === "plans" ? "page" : undefined} onClick={() => p.onView("plans")}><Icon name="spark" />Premium'a geç</button>}
        <button type="button" className="account" onClick={p.onSettings}>
          <span className="avatar" aria-hidden="true">{(p.name || p.email || "?").trim().charAt(0).toLocaleUpperCase("tr")}</span>
          <span className="account-text"><strong>{p.name || "Hesabım"}{p.premium && <em>Premium</em>}</strong><small>{p.email}</small></span>
          <Icon name="settings" />
          <span className="sr-only">Ayarları aç</span>
        </button>
      </aside>
    </>
  );
}
