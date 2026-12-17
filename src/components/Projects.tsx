import { useEffect, useRef, useState } from "react";
import type { Backend, Conversation, FileRef, Project } from "../lib/backend.ts";
import { ACCEPT, readFile } from "../lib/files.ts";
import { Dialog } from "./Dialog.tsx";
import { Icon } from "./Icon.tsx";

export function ProjectForm({ project, onSave, onRemove, onClose }: { project: Project | null; onSave: (p: Omit<Project, "id"> & { id?: string }) => Promise<void>; onRemove?: () => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(project?.name ?? "");
  const [instructions, setInstructions] = useState(project?.instructions ?? "");
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);
  const run = async (work: () => Promise<void>) => { setError(""); try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "Kaydedilemedi."); } };
  return (
    <Dialog title={project ? "Projeyi düzenle" : "Yeni proje"} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => onSave({ id: project?.id, name: name.trim(), instructions: instructions.trim() })); }}>
        <label className="field"><span>Ad</span><input value={name} maxLength={80} required pattern=".*\S.*" autoFocus onChange={(e) => setName(e.target.value)} placeholder="Kafe açılışı" /></label>
        <label className="field"><span>Proje talimatı</span><textarea rows={5} maxLength={6000} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Bütçemiz 800 bin TL, Kadıköy'de açacağız. Yanıtları bu bilgilere göre ver." /><small>Bu projedeki her sohbette geçerli olur.</small></label>
        {error && <p className="error" role="alert">{error}</p>}
        {sure && <p>Proje ve dosyaları silinir, sohbetler kalır. Emin misiniz?</p>}
        <div className="actions">
          {project && onRemove
            ? <button type="button" className="button secondary danger" onClick={() => (sure ? run(onRemove) : setSure(true))}>{sure ? "Evet, sil" : "Projeyi sil"}</button>
            : <button type="button" className="button secondary" onClick={onClose}>Vazgeç</button>}
          <button className="button">{project ? "Değişiklikleri kaydet" : "Projeyi oluştur"}</button>
        </div>
      </form>
    </Dialog>
  );
}

interface Props { backend: Backend; project: Project; chats: Conversation[]; onEdit: () => void; onOpen: (id: string) => void; onNew: () => void }

export function ProjectPage({ backend, project, chats, onEdit, onOpen, onNew }: Props) {
  const [files, setFiles] = useState<FileRef[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const [noteTitle,setNoteTitle]=useState("");
  const [noteBody,setNoteBody]=useState("");
  const [search,setSearch]=useState("");
  useEffect(() => {
    let on = true;
    setFiles(null);
    backend.projectFiles(project.id).then((f) => { if (on) setFiles(f); }).catch((e) => { if (on) { setFiles([]); setError(e.message); } });
    return () => { on = false; };
  }, [backend, project.id]);
  async function add(list: File[]) {
    setBusy(true);
    setError("");
    for (const file of list.slice(0, 10)) {
      try {
        for (const part of await readFile(file)) {
          const row = await backend.addFile(part, project.id);
          setFiles((f) => [...(f ?? []), row]);
        }
      } catch (e) { setError(`${file.name}: ${e instanceof Error ? e.message : "eklenemedi"}`); }
    }
    setBusy(false);
  }
  return (
    <div className="page">
      <header className="page-head">
        <div><h1>{project.name}</h1><p className="muted">{project.instructions || "Henüz proje talimatı yok. Düzenleyip bu projedeki tüm sohbetlerde geçerli olacak bilgileri yazın."}</p></div>
        <div className="page-actions"><button type="button" className="button secondary" onClick={onEdit}><Icon name="edit" />Düzenle</button><button type="button" className="button" onClick={onNew}><Icon name="compose" />Sohbet aç</button></div>
      </header>
      <h2>Proje bilgi bankası</h2>
      <p className="muted">Metin dosyaları ilgili bölümlere ayrılır; sohbet sırasında soruyla eşleşen bölümler kullanılır. Yalnızca bu projeye özeldir.</p>
      <form className="studio-panel" onSubmit={async e=>{e.preventDefault();if(busy||!noteTitle.trim()||!noteBody.trim())return;setBusy(true);setError("");try{const row=await backend.addFile({name:noteTitle.trim()+".txt",kind:"text",content:noteBody.trim()},project.id);setFiles(old=>[...(old??[]),row]);setNoteTitle("");setNoteBody("");}catch(e){setError(e instanceof Error?e.message:"Not kaydedilemedi.");}finally{setBusy(false);}}}>
       <h3>Bilgi notu ekle</h3><label className="field">Not adı<input required maxLength={100} value={noteTitle} onChange={e=>setNoteTitle(e.target.value)}/></label><label className="field">Proje bilgisi<textarea required rows={5} maxLength={20000} value={noteBody} onChange={e=>setNoteBody(e.target.value)}/></label><button className="button" disabled={busy||!noteTitle.trim()||!noteBody.trim()}>Bilgi bankasına kaydet</button></form>
      <label className="field">Dosyalarda ara<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Dosya adı"/></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="files project-files">
        {files?.filter(f=>f.name.toLocaleLowerCase("tr").includes(search.toLocaleLowerCase("tr"))).map((f) => (
          <span key={f.id} className="file"><Icon name={f.kind === "image" ? "image" : "doc"} size={18} /><span>{f.name}</span>
            <button type="button" aria-label={`${f.name} dosyasını sil`} onClick={async () => { try { await backend.removeFile(f); setFiles((x) => x!.filter((y) => y.id !== f.id)); } catch (e) { setError(e instanceof Error ? e.message : "Silinemedi."); } }}><Icon name="close" size={16} /></button></span>
        ))}
        <button type="button" className="act" disabled={busy || !files} onClick={() => picker.current?.click()}><Icon name="plus" size={18} />{busy ? "Okunuyor…" : "Dosya ekle"}</button>
        <input ref={picker} type="file" hidden multiple accept={ACCEPT} onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </div>
      <h2>Sohbetler</h2>
      {chats.length === 0 && <p className="muted empty">Bu projede sohbet yok. Yeni bir sohbet açın veya var olan birini ••• menüsünden buraya taşıyın.</p>}
      <ul className="plain-list">{chats.map((c) => <li key={c.id}><button type="button" onClick={() => onOpen(c.id)}>{c.title}<small>{new Date(c.updated_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}</small></button></li>)}</ul>
    </div>
  );
}
