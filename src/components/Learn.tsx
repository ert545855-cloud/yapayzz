import { useEffect, useState } from "react";
import type { Backend, Board, Growth } from "../lib/backend.ts";
import { Icon } from "./Icon.tsx";
import { dateOf } from "./Plans.tsx";

/** Yalnızca site yöneticisi görür: geri bildirimler, yapay zekanın önerdiği kurallar ve onay. */
export function Learn({ backend }: { backend: Backend }) {
  const [data, setData] = useState<Board | null>(null);
  const [rule, setRule] = useState("");
  const [busy, setBusy] = useState("");
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async (name: string, work: () => Promise<string | void>) => {
    setBusy(name);
    setState(null);
    try { const text = await work(); if (text) setState({ ok: true, text }); } catch (e) { setState({ ok: false, text: e instanceof Error ? e.message : "Tamamlanamadı." }); } finally { setBusy(""); }
  };
  const load = async () => { setData(await backend.learn("board") as Board); };
  useEffect(() => { run("load", load); }, [backend]); // eslint-disable-line
  const decide = (id: string, status: "active" | "rejected", done: string) => run(id, async () => { setData(await backend.learn("decide", { id, status }) as Board); return done; });
  const pending = data?.rules.filter((r) => r.status === "pending") ?? [], active = data?.rules.filter((r) => r.status === "active") ?? [];
  return (
    <div className="page learn">
      <header className="page-head">
        <div><h1>Gelişim</h1><p className="muted">Consilia beğenilmeyen yanıtlara yazılan notlardan kural önerir. Onayladığınız kural bütün sohbetlerde uygulanır. Bu sayfayı yalnızca siz görürsünüz.</p></div>
        <button type="button" className="button" disabled={!!busy || !data?.waiting} onClick={() => run("suggest", async () => {
          const { found } = await backend.learn("suggest") as { found: number };
          await load();
          return found ? `${found} yeni öneri çıktı.` : "Bu notlardan herkese uyan bir kural çıkmadı.";
        })}>{busy === "suggest" ? "Notlar okunuyor…" : "Şimdi öneri çıkar"}</button>
      </header>
      {state && <p className={state.ok ? "notice" : "error"} role="status">{state.text}</p>}
      {!data && !state && <p className="muted">Yükleniyor…</p>}
      {data && <>
        <h2>Onayınızı bekleyenler</h2>
        {!pending.length && <p className="muted">{data.waiting ? `${data.waiting} okunmamış not var. ${data.enough} nota ulaşınca öneri kendiliğinden çıkar.` : "Yeni öneri yok."}</p>}
        <ul className="rules">{pending.map((r) => (
          <li key={r.id}><div><strong>{r.rule}</strong><small>{r.why}</small></div>
            <span><button type="button" className="act main" disabled={!!busy} onClick={() => decide(r.id, "active", "Kural açıldı. Bir dakika içinde bütün sohbetlere uygulanır.")}>Onayla</button>
              <button type="button" className="act" disabled={!!busy} onClick={() => decide(r.id, "rejected", "Öneri reddedildi, benzeri yeniden önerilmez.")}>Reddet</button></span></li>
        ))}</ul>

        <h2>Uygulanan kurallar</h2>
        {!active.length && <p className="muted">Henüz kural yok.</p>}
        <ul className="rules">{active.map((r) => (
          <li key={r.id}><div><strong>{r.rule}</strong></div><button type="button" className="act danger" disabled={!!busy} onClick={() => decide(r.id, "rejected", "Kural kaldırıldı.")}>Kaldır</button></li>
        ))}</ul>
        <form className="add-row" onSubmit={(e) => { e.preventDefault(); run("add", async () => { setData(await backend.learn("add", { rule }) as Board); setRule(""); return "Kural eklendi."; }); }}>
          <input value={rule} maxLength={240} onChange={(e) => setRule(e.target.value)} placeholder="Kendi kuralınızı yazın" aria-label="Yeni kural" /><button className="act main" disabled={!rule.trim() || !!busy}>Ekle</button>
        </form>

        {data.growth && <Models growth={data.growth} />}

        <h2>Beceri karnesi</h2>
        {!data.skills.length ? <p className="muted">Henüz oy yok. Yanıtların altındaki beğeni düğmeleriyle dolacak.</p> : (
          <div className="table-wrap"><table><thead><tr><th>Beceri</th><th>Beğenilen</th><th>Beğenilmeyen</th></tr></thead><tbody>
            {data.skills.map((s) => <tr key={s.name}><td>{s.name}</td><td>{s.good}</td><td>{s.bad}</td></tr>)}
          </tbody></table></div>
        )}

        {data.notes.length > 0 && <><h2>Son notlar</h2><ul className="rules">{data.notes.map((n, i) => (
          <li key={i}><div><strong>{n.note || n.reason}</strong><small>{[n.skill ?? "Genel sohbet", n.note && n.reason, dateOf(n.created_at)].filter(Boolean).join(", ")}</small></div></li>
        ))}</ul></>}
      </>}
    </div>
  );
}

const LANES = { genel: "Genel sohbet", kod: "Kod ve tablo", foto: "Fotoğraf" } as const;
const when = (at?: string | null) => at ? dateOf(at) : "henüz çalışmadı";

/** Kendi kendine gelişme: hangi ücretsiz modeller var, hangisi hangi işte önde, işler en son ne zaman çalıştı. */
function Models({ growth }: { growth: Growth }) {
  const scan = growth.tasks.kesif, week = growth.tasks.haftalik;
  const added = (scan?.note?.added as string[] | undefined)?.length ?? 0, removed = (scan?.note?.removed as string[] | undefined)?.length ?? 0;
  return (
    <>
      <h2>Modeller</h2>
      {!growth.on ? <p className="muted">Kendi kendine gelişme kapalı. Açmak için Secrets bölümünden KENDINI_GELISTIR ayarını silin.</p> : <>
        <p className="muted">
          Consilia her gün ücretsiz modelleri tarar, yenileri ekler, kaldırılanları çıkarır. Şu an {growth.total} model kullanılabilir, {growth.vision} tanesi fotoğraf okuyabiliyor.
          {" "}Son tarama: {when(scan?.at)}{scan?.at && (added || removed) ? `, ${added} yeni, ${removed} kaldırıldı` : ""}.
          {" "}Haftalık değerlendirme: {when(week?.at)}.
        </p>
        <div className="table-wrap"><table><thead><tr><th>İş</th><th>Öndeki model</th><th>Puan</th><th>Yanıt</th><th>Beğeni</th></tr></thead><tbody>
          {growth.lanes.map((l) => l.top.length ? l.top.slice(0, 3).map((m, i) => (
            <tr key={l.lane + m.model}><td>{i === 0 ? LANES[l.lane] : ""}</td><td>{m.model}</td><td>{m.score}</td><td>{m.answers}</td><td>{m.up} / {m.down}</td></tr>
          )) : <tr key={l.lane}><td>{LANES[l.lane]}</td><td colSpan={4} className="muted">Puan için en az 5 yanıt gerekiyor{l.trying ? `, ${l.trying} model deneniyor` : ""}.</td></tr>)}
        </tbody></table></div>
        {growth.newest.length > 0 && <p className="muted">Son eklenenler: {growth.newest.map((n) => n.name).join(", ")}</p>}
      </>}
    </>
  );
}

const REASONS = ["Yanlış bilgi", "İstediğim bu değildi", "Çok uzun", "Çok kısa", "Türkçesi bozuk", "Çalışmadı"];
export type VoteExtra = { reason?: string; note?: string; remember?: boolean };

/** Beğen / beğenme düğmeleri ve beğenilmeyince açılan kısa form. */
export function Vote({ value, onVote, onAgain }: { value?: number; onVote: (vote: number, extra?: VoteExtra) => Promise<{ learned?: string }>; onAgain?: () => void }) {
  const [vote, setVote] = useState(value ?? 0);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [remember, setRemember] = useState(true);
  const [state, setState] = useState("");
  const [busy, setBusy] = useState(false);
  async function cast(next: number) {
    const before = vote, target = vote === next ? 0 : next;
    setVote(target);
    setState("");
    setOpen(target === -1);
    try { await onVote(target); } catch (e) { setVote(before); setOpen(false); setState(e instanceof Error ? e.message : "Kaydedilemedi."); }
  }
  async function tell(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { learned } = await onVote(-1, { reason, note: note.trim(), remember });
      setOpen(false);
      setState(learned ? "Öğrendi, sonraki yanıtlarda buna uyacak." : "Teşekkürler, notunuz iletildi.");
    } catch (x) { setState(x instanceof Error ? x.message : "Kaydedilemedi."); } finally { setBusy(false); }
  }
  return (
    <>
      <button type="button" className="act bare" aria-pressed={vote === 1} onClick={() => cast(1)} aria-label="Beğendim" title="Beğendim"><Icon name="up" size={18} /></button>
      <button type="button" className="act bare" aria-pressed={vote === -1} onClick={() => cast(-1)} aria-label="Beğenmedim" title="Beğenmedim"><Icon name="thumbDown" size={18} /></button>
      {(open || state) && (
        <div className="vote">
          {open ? (
            <form onSubmit={tell}>
              <p>Neyi beğenmediniz?</p>
              <div className="chips">{REASONS.map((r) => <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(reason === r ? "" : r)}>{r}</button>)}</div>
              <input value={note} maxLength={240} onChange={(e) => setNote(e.target.value)} placeholder="Nasıl olmalıydı?" aria-label="Nasıl olmalıydı?" />
              {note.trim() && <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Bundan sonra bana hep böyle yanıt ver</label>}
              <small>Notunuz Consilia'yı geliştirmek için site yöneticisine de gider. Sohbetiniz gitmez.</small>
              <div className="vote-go"><button className="act main" disabled={busy || !(reason || note.trim())}>Gönder</button><button type="button" className="act" onClick={() => setOpen(false)}>Kapat</button></div>
            </form>
          ) : <p role="status">{state}{vote === -1 && onAgain && <button type="button" className="act" onClick={onAgain}>Yeniden yanıtla</button>}</p>}
        </div>
      )}
    </>
  );
}
