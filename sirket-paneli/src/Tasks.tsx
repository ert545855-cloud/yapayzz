import { useEffect, useState, type FormEvent } from "react";
import { db } from "./supabase";

type Task = { id: string; title: string; done: boolean; note: string | null; due_date: string | null; sort: number };

export default function Tasks({ onStats }: { onStats: (s: { done: number; total: number }) => void }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  async function load() {
    const { data, error } = await db.from("panel_tasks").select("id,title,done,note,due_date,sort").eq("project", "panama").order("sort").order("created_at");
    if (error) { setErr(error.message); return; }
    setTasks(data as Task[]);
  }
  useEffect(() => { load(); }, []);
  useEffect(() => { onStats({ done: tasks.filter((t) => t.done).length, total: tasks.length }); }, [tasks, onStats]);

  async function patch(id: string, p: Partial<Task>) {
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));
    const { error } = await db.from("panel_tasks").update(p).eq("id", id);
    if (error) { setErr(error.message); load(); }
  }
  async function add(e: FormEvent) {
    e.preventDefault();
    const t = title.trim(); if (!t) return;
    const sort = Math.max(0, ...tasks.map((x) => x.sort)) + 1;
    const { error } = await db.from("panel_tasks").insert({ project: "panama", title: t, sort });
    if (error) { setErr(error.message); return; }
    setTitle(""); load();
  }
  async function remove(id: string) {
    if (!confirm("Bu madde silinsin mi?")) return;
    const { error } = await db.from("panel_tasks").delete().eq("id", id);
    if (error) setErr(error.message); else setTasks((ts) => ts.filter((t) => t.id !== id));
  }

  return (
    <section className="card wide">
      <header><h2>Panama kuruluş listesi</h2></header>
      <div className="card-body">
        {err && <p className="note">{err}</p>}
        <ul className="tasks">
          {tasks.map((t) => (
            <li key={t.id} className={t.done ? "done" : ""}>
              <div className="task-line">
                <input type="checkbox" checked={t.done} onChange={(e) => patch(t.id, { done: e.target.checked })} aria-label="Tamamlandı" />
                <button className="link title" onClick={() => setOpen(open === t.id ? null : t.id)}>{t.title}</button>
                {t.due_date && <span className="tiny muted">{new Date(t.due_date).toLocaleDateString("tr-TR")}</span>}
              </div>
              {open === t.id && (
                <div className="task-edit">
                  <label>Not<textarea defaultValue={t.note ?? ""} onBlur={(e) => e.target.value !== (t.note ?? "") && patch(t.id, { note: e.target.value || null })} /></label>
                  <label>Tarih<input type="date" defaultValue={t.due_date ?? ""} onChange={(e) => patch(t.id, { due_date: e.target.value || null })} /></label>
                  <button className="ghost danger" onClick={() => remove(t.id)}>Sil</button>
                </div>
              )}
              {open !== t.id && t.note && <p className="tiny muted indent">{t.note}</p>}
            </li>
          ))}
        </ul>
        <form className="add" onSubmit={add}>
          <input placeholder="Yeni madde" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} />
          <button>Ekle</button>
        </form>
      </div>
    </section>
  );
}
