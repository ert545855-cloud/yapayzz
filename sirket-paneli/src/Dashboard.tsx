import { useCallback, useEffect, useState, type ReactNode } from "react";
import { callPanel, db } from "./supabase";
import Tasks from "./Tasks";

type Snap = { source: string; ok: boolean; data: any; error: string | null; origin: "auto" | "manual"; fetched_at: string };
type Light = "green" | "yellow" | "red" | "gray";

const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–";
const fmtNum = (n: unknown) => (typeof n === "number" ? n.toLocaleString("tr-TR") : "–");
const DEPLOY_TR: Record<string, string> = {
  live: "yayında", build_failed: "derleme başarısız", update_failed: "güncelleme başarısız", canceled: "iptal",
  deactivated: "eski sürüm", build_in_progress: "derleniyor", update_in_progress: "güncelleniyor", created: "sırada",
};

function Card({ title, light, children, links }: { title: string; light: Light; children: ReactNode; links: [string, string][] }) {
  return (
    <section className="card">
      <header><span className={`dot ${light}`} /> <h2>{title}</h2></header>
      <div className="card-body">{children}</div>
      <nav className="links">{links.map(([label, href]) => <a key={href} href={href} target="_blank" rel="noreferrer">{label}</a>)}</nav>
    </section>
  );
}

function Row({ k, v, warn }: { k: string; v: ReactNode; warn?: boolean }) {
  return <div className={`row${warn ? " warn" : ""}`}><span>{k}</span><b>{v}</b></div>;
}

function Origin({ s }: { s?: Snap }) {
  if (!s) return <p className="tiny muted">Veri yok.</p>;
  if (s.origin === "manual") return <p className="tiny muted">Tek seferlik alındı: {fmtDate(s.fetched_at)}. Otomatik yenileme için bağlantı gerekli.</p>;
  return <p className="tiny muted">Güncellendi: {fmtDate(s.fetched_at)}</p>;
}

export default function Dashboard({ email }: { email: string }) {
  const [snaps, setSnaps] = useState<Record<string, Snap>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [taskStats, setTaskStats] = useState({ done: 0, total: 0 });

  const load = useCallback(async () => {
    const { data, error } = await db.from("panel_snapshots").select("*");
    if (error) { setErr(error.message); return {}; }
    const m = Object.fromEntries((data as Snap[]).map((s) => [s.source, s]));
    setSnaps(m);
    return m;
  }, []);

  const refresh = useCallback(async () => {
    setBusy(true); setErr(null);
    try { await callPanel("refresh"); await load(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }, [load]);

  useEffect(() => {
    load().then((m) => {
      const t = (m as Record<string, Snap>).config?.fetched_at;
      if (!t || Date.now() - new Date(t).getTime() > 10 * 60 * 1000) refresh();
    });
  }, [load, refresh]);

  const render = snaps.render?.data?.services as any[] | undefined;
  const svc = (name: string) => render?.find((s) => s.name === name);
  const repo = (key: string) => (snaps.github?.data?.repos as any[] | undefined)?.find((r) => r.key === key);
  const cfg = snaps.config?.data ?? {};
  const mc = snaps.metricool?.data ?? {};
  const cons = snaps.consilia?.data ?? {};
  const ce = snaps.clubempire?.data ?? {};

  const deployLight = (s: any): Light => !s ? "gray" : s.suspended ? "red" : s.lastDeploy?.status === "live" ? "green" : s.lastDeploy?.status?.includes("failed") ? "yellow" : "gray";
  const deployText = (s: any) => s?.lastDeploy ? `${DEPLOY_TR[s.lastDeploy.status] ?? s.lastDeploy.status} · ${fmtDate(s.lastDeploy.finishedAt)}` : "–";
  const prText = (r: any) => !r ? "–" : r.ok ? String(r.openPrs?.length ?? 0) : "erişim yok";

  const missing = [
    !cfg.render && "Render",
    !cfg.github && "GitHub (özel SwipeUp deposu için)",
    !cfg.metricool && "Metricool",
  ].filter(Boolean) as string[];

  const sw = svc("swipeup"), cs = svc("consilia");
  const swLight: Light = sw ? deployLight(sw) : "gray";
  const csLight: Light = !snaps.consilia?.ok ? "red" : cs && deployLight(cs) !== "green" ? "yellow" : "green";
  const ceLight: Light = !snaps.clubempire ? "gray" : ce.up ? "green" : "red";

  return (
    <div className="wrap">
      <header className="top">
        <div>
          <h1>Şirket Paneli</h1>
          <p className="tiny muted">{email} · Son yenileme: {fmtDate(snaps.config?.fetched_at)}</p>
        </div>
        <div className="actions">
          <button onClick={refresh} disabled={busy}>{busy ? "Yenileniyor…" : "Yenile"}</button>
          <button className="ghost" onClick={() => db.auth.signOut()}>Çıkış</button>
        </div>
      </header>

      {err && <p className="banner red">{err}</p>}
      {missing.length > 0 && (
        <p className="banner">
          Henüz bağlı olmayan kaynaklar: {missing.join(", ")}. Bunların anahtarları Supabase'de panel-data fonksiyonunun gizli ayarlarına eklenince sayılar saatte bir kendiliğinden yenilenir.
        </p>
      )}

      <div className="grid">
        <Card title="SwipeUp" light={swLight} links={[["Site", "https://swipeup.live"], ["Render", sw?.dashboard ?? "https://dashboard.render.com"], ["GitHub", "https://github.com/ert545855-cloud/JAHDFJLGBPOCGDRJG45222"], ["Supabase", "https://supabase.com/dashboard/project/hzdgexespetqktkekhco"]]}>
          <Row k="Sunucu (Render)" v={deployText(sw)} warn={swLight === "yellow" || swLight === "red"} />
          <Row k="Açık PR" v={prText(repo("swipeup"))} />
          <Row k="Instagram takipçi" v={fmtNum(mc.instagram)} />
          <Row k="TikTok takipçi" v={fmtNum(mc.tiktok)} />
          <Row k="Kullanıcı sayıları" v="bağlı değil" />
          <Origin s={snaps.render} />
        </Card>

        <Card title="Consilia (yapayzz)" light={csLight} links={[["Site", "https://consilia.onrender.com"], ["Render", cs?.dashboard ?? "https://dashboard.render.com"], ["GitHub", "https://github.com/ert545855-cloud/yapayzz"], ["Supabase", "https://supabase.com/dashboard/project/sdauprnbqfdikkrbcdcj"]]}>
          <Row k="Kullanıcı" v={`${fmtNum(cons.users)} (7 günde +${fmtNum(cons.users_7d)})`} />
          <Row k="Sohbet / mesaj" v={`${fmtNum(cons.conversations)} / ${fmtNum(cons.messages)}`} />
          <Row k="Son 24 saatte mesaj" v={fmtNum(cons.messages_24h)} />
          <Row k="Yapay zeka hata (7 gün)" v={`${fmtNum(cons.ai_errors_7d)} / ${fmtNum(cons.ai_calls_7d)} çağrı`} warn={(cons.ai_errors_7d ?? 0) > 0} />
          <Row k="Site (Render)" v={deployText(cs)} />
          <Row k="Açık PR" v={prText(repo("consilia"))} />
          <Origin s={snaps.consilia} />
        </Card>

        <Card title="Club Empire" light={ceLight} links={[["GitHub", "https://github.com/ert545855-cloud/clubempire"], ["Sağlık kontrolü", "https://qeprqyhtxumrmemnwmct.supabase.co/functions/v1/dynasty-api/health"]]}>
          <Row k="Oyun sunucusu" v={snaps.clubempire ? (ce.up ? "çalışıyor" : "yanıt yok") : "–"} warn={snaps.clubempire && !ce.up} />
          <Row k="Veritabanı sürümü" v={ce.schema ?? "–"} />
          <Row k="Son arka plan işi" v={fmtDate(ce.lastWorkerRun)} />
          <Row k="Oyuncu ve maç sayıları" v="bağlı değil" />
          <Row k="Açık PR" v={prText(repo("clubempire"))} />
          <Row k="Son değişiklik" v={fmtDate(repo("clubempire")?.lastCommit?.date)} />
          <Origin s={snaps.clubempire} />
        </Card>

        <Card title="Panama" light={taskStats.total && taskStats.done === taskStats.total ? "green" : "yellow"} links={[["GitHub (taslak)", "https://github.com/ert545855-cloud/PANAMA"]]}>
          <Row k="Kuruluş listesi" v={`${taskStats.done} / ${taskStats.total} tamam`} />
          <div className="bar"><i style={{ width: `${taskStats.total ? (100 * taskStats.done) / taskStats.total : 0}%` }} /></div>
          <p className="tiny muted">Satış başlayınca satış, sipariş ve stok burada görünecek.</p>
        </Card>
      </div>

      <Tasks onStats={setTaskStats} />

      <section className="card wide">
        <header><h2>Render servisleri</h2></header>
        <div className="card-body">
          {(render ?? []).map((s) => (
            <Row key={s.id} k={s.name} v={<a href={s.dashboard ?? "#"} target="_blank" rel="noreferrer">{s.suspended ? "durduruldu" : deployText(s)}</a>} warn={deployLight(s) !== "green"} />
          ))}
          {!render && <p className="muted">Veri yok.</p>}
          <Origin s={snaps.render} />
        </div>
      </section>
    </div>
  );
}
