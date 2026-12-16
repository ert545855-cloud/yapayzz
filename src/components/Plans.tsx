import { useEffect, useState } from "react";
import type { Backend, Member, Plan } from "../lib/backend.ts";
import { Icon } from "./Icon.tsx";

export const dateOf = (d: string) => new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
const DURATIONS: [string, number | null][] = [["1 ay", 1], ["3 ay", 3], ["1 yıl", 12], ["Süresiz", null]];

export function Plans({ backend, plan, onChange }: { backend: Backend; plan: Plan | null; onChange: () => void }) {
  if (!plan) return <div className="page"><h1>Planlar</h1><p className="muted">Plan bilgisi yükleniyor…</p></div>;
  const { free, premium } = plan.limits;
  const lines = (items: string[]) => <ul>{items.map((x) => <li key={x}><Icon name="check" size={18} />{x}</li>)}</ul>;
  return (
    <div className="page">
      <header className="page-head"><div><h1>Planlar</h1><p className="muted">{plan.premium ? `Premium üyesiniz${plan.until ? `, ${dateOf(plan.until)} gününe kadar` : ", süresiz"}.` : `Bugün ${plan.used.messages} / ${free.messages} mesaj kullandınız.`}</p></div></header>
      <div className="plans">
        <section>
          <h2>Ücretsiz</h2>
          <p className="price">0 TL</p>
          {lines([`Günde ${free.messages} mesaj`, `Günde ${free.images} görsel`, "Bütün beceriler ve eklentiler", "Derin düşünme ve danışma kurulu"])}
          {!plan.premium && <p className="plan-now">Şu anki planınız</p>}
        </section>
        <section className="best">
          <h2>Premium</h2>
          <p className="price">{plan.price || "Fiyat yakında"}</p>
          {lines([`Günde ${premium.messages} mesaj`, `Günde ${premium.images} görsel`, "Consilia Epos'u her soruda seçebilme", ...(plan.songs ? [`Günde ${plan.songs} şarkıyı gerçek sesle söyletme`] : []), "Ücretsiz plandaki her şey"])}
          {plan.premium ? <p className="plan-now">Şu anki planınız</p>
            : backend.demo ? <p className="plan-now">Premium için önce hesap açın.</p>
            : plan.link ? <><a className="button" href={plan.link} target="_blank" rel="noopener noreferrer">Premium'a geç</a><small>Ödeme sayfasına Consilia hesabınızın e-postasını yazın. Ödemeniz görülünce Premium elle açılır.</small></>
            : <p className="plan-now">Satış henüz açılmadı.</p>}
        </section>
      </div>
      {plan.admin && <Members backend={backend} onChange={onChange} />}
    </div>
  );
}

function Members({ backend, onChange }: { backend: Backend; onChange: () => void }) {
  const [list, setList] = useState<Member[] | null>(null);
  const [email, setEmail] = useState("");
  const [months, setMonths] = useState<number | null>(1);
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(""); // kaldırma ikinci dokunuşta olur
  const run = async (action: string, to: string, done: string) => {
    setBusy(true);
    setState(null);
    try {
      if (action !== "list") await backend.members(action, { email: to, ...(action === "grant" && { months }) });
      setList((await backend.members("list")).members ?? []);
      if (done) { setState({ ok: true, text: done }); onChange(); }
      if (action === "grant") setEmail("");
    } catch (e) { setState({ ok: false, text: e instanceof Error ? e.message : "Tamamlanamadı." }); } finally { setBusy(false); setSure(""); }
  };
  useEffect(() => { run("list", "", ""); }, [backend]); // eslint-disable-line
  return (
    <section className="members">
      <h2>Premium üyeler</h2>
      <p className="muted">Bu bölümü yalnızca site yöneticisi görür.</p>
      <form onSubmit={(e) => { e.preventDefault(); run("grant", email.trim(), `${email.trim()} artık Premium.`); }}>
        <label className="field"><span>Üyenin e-postası</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Süre</span><select value={String(months)} onChange={(e) => setMonths(e.target.value === "null" ? null : Number(e.target.value))}>{DURATIONS.map(([name, m]) => <option key={name} value={String(m)}>{name}</option>)}</select></label>
        <button className="button" disabled={busy}>Premium ver</button>
      </form>
      {state && <p className={state.ok ? "notice" : "error"} role="status">{state.text}</p>}
      {list?.length === 0 && <p className="muted">Henüz Premium üye yok.</p>}
      <ul className="plain-list">{list?.map((m) => {
        const over = m.until !== null && Date.parse(m.until) < Date.now();
        return (
          <li key={m.email}><span className="member"><strong>{m.email}</strong><small>{m.until === null ? "Süresiz" : over ? `${dateOf(m.until)} günü bitti` : `${dateOf(m.until)} gününe kadar`}</small></span>
            <button type="button" className="act danger" disabled={busy} onClick={() => (sure === m.email ? run("revoke", m.email, `${m.email} ücretsiz plana geçti.`) : setSure(m.email))}>{sure === m.email ? "Evet, kaldır" : "Kaldır"}</button></li>
        );
      })}</ul>
    </section>
  );
}
