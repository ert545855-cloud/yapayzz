import { Fragment, useState } from "react";
import { GROUPS, SKILLS, type Skill } from "../../supabase/functions/_shared/skills.ts";
import type { OwnSkill } from "../lib/backend.ts";
import { Dialog } from "./Dialog.tsx";
import { Icon, type IconName } from "./Icon.tsx";

type Draft = { id?: string; name: string; description: string; instructions: string };
interface Props {
  own: OwnSkill[];
  off: string[];
  onToggle: (id: string) => void;
  onUse: (id: string, example?: string) => void;
  onSave: (s: Draft) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

export function Skills({ own, off, onToggle, onUse, onSave, onRemove }: Props) {
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<Skill | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const q = query.trim().toLocaleLowerCase("tr");
  const match = (s: { name: string; description: string }) => `${s.name} ${s.description}`.toLocaleLowerCase("tr").includes(q);
  const edit = (d: Draft) => { setError(""); setDraft(d); };
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await work(); setDraft(null); } catch (e) { setError(e instanceof Error ? e.message : "Kaydedilemedi."); } finally { setBusy(false); }
  };
  const mine = own.filter(match), ready = SKILLS.filter(match);

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Beceriler</h1><p className="muted">Consilia'ya bir işi nasıl yapacağını öğreten talimatlar. Sohbette / yazarak çağırın ya da açık bırakın, uygun olunca kendiliğinden kullanılır.</p></div>
        <button type="button" className="button" onClick={() => edit({ name: "", description: "", instructions: "" })}><Icon name="plus" />Beceri ekle</button>
      </header>
      <label className="search"><Icon name="search" size={18} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Becerilerde ara" aria-label="Becerilerde ara" /></label>

      <h2>Sizin becerileriniz</h2>
      {mine.length === 0 && <p className="muted empty">{q ? "Eşleşen beceriniz yok." : "Henüz beceri eklemediniz. Sık tekrarladığınız bir işi talimata dönüştürün."}</p>}
      <ul className="tiles">
        {mine.map((s) => (
          <li key={s.id}>
            <button type="button" className="tile" onClick={() => edit(s)}><span className="tile-icon"><Icon name="spark" /></span><span><strong>{s.name}</strong><small>{s.description || "Açıklama yok"}</small></span></button>
            <button type="button" className="act" onClick={() => onUse(s.id)}>Kullan</button>
          </li>
        ))}
      </ul>

      {ready.length === 0 && <p className="muted empty">“{query}” ile eşleşen hazır beceri yok.</p>}
      {GROUPS.filter((g) => ready.some((s) => s.group === g)).map((g) => <Fragment key={g}><h2>{g}</h2><ul className="tiles">
        {ready.filter((s) => s.group === g).map((s) => (
          <li key={s.id}>
            <button type="button" className="tile" onClick={() => setDetail(s)}><span className="tile-icon"><Icon name={s.icon as IconName} /></span><span><strong>{s.name}</strong><small>{s.description}</small></span></button>
            <button type="button" className="switch-button" role="switch" aria-checked={!off.includes(s.id)} aria-label={`${s.name}: kendiliğinden kullan`} title="Kendiliğinden kullan" onClick={() => onToggle(s.id)}><i className="switch-dot" /></button>
          </li>
        ))}
      </ul></Fragment>)}

      {detail && (
        <Dialog title={detail.name} onClose={() => setDetail(null)}>
          <p>{detail.description}</p>
          <div className="instructions"><h3>Talimat</h3><p>{detail.instructions}</p></div>
          <div className="actions">
            <button type="button" className="button secondary" onClick={() => { edit({ name: `${detail.name} (benim)`, description: detail.description, instructions: detail.instructions }); setDetail(null); }}>Kopyasını düzenle</button>
            <button type="button" className="button" onClick={() => onUse(detail.id, detail.example)}>Sohbette dene</button>
          </div>
        </Dialog>
      )}
      {draft && (
        <Dialog title={draft.id ? "Beceriyi düzenle" : "Beceri ekle"} onClose={() => setDraft(null)}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => onSave({ ...draft, name: draft.name.trim(), description: draft.description.trim(), instructions: draft.instructions.trim() })); }}>
            <label className="field"><span>Ad</span><input value={draft.name} maxLength={60} required pattern=".*\S.*" onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Yorum cevabı" /><small>Bu adı sohbette yazınca beceri devreye girer.</small></label>
            <label className="field"><span>Ne zaman kullanılır?</span><input value={draft.description} maxLength={200} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Müşteri yorumlarına cevap yazarken" /></label>
            <label className="field"><span>Talimat</span><textarea rows={7} value={draft.instructions} maxLength={6000} required onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} placeholder="Önce yorumdaki somut noktaya değin. En fazla üç cümle yaz…" /></label>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="actions">
              {draft.id
                ? <button type="button" className="button secondary danger" disabled={busy} onClick={() => run(() => onRemove(draft.id!))}>Beceriyi sil</button>
                : <button type="button" className="button secondary" onClick={() => setDraft(null)}>Vazgeç</button>}
              <button className="button" disabled={busy}>Beceriyi kaydet</button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
