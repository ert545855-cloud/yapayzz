// Şirket paneli veri toplayıcı.
// Erişim: (1) panel_admins listesindeki giriş yapmış kullanıcı, ya da
//         (2) veritabanı kasasındaki iç anahtarla gelen zamanlanmış çağrı (pg_cron).
// Servis anahtarları yalnızca Supabase Edge Function gizli ayarlarından okunur.
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(SB_URL, SB_SERVICE, { auth: { persistSession: false } });

const ALLOWED_ORIGINS = (Deno.env.get("PANEL_ORIGINS") ?? "https://panel.swipeverse.net,http://localhost:5173").split(",");

// Herkese açık yapılandırma (gizli değil).
const REPOS = [
  { key: "swipeup", repo: "ert545855-cloud/JAHDFJLGBPOCGDRJG45222" },
  { key: "consilia", repo: "ert545855-cloud/yapayzz" },
  { key: "clubempire", repo: "ert545855-cloud/clubempire" },
  { key: "panama", repo: "ert545855-cloud/PANAMA" },
];
const CONSILIA_URL = "https://sdauprnbqfdikkrbcdcj.supabase.co";
const CONSILIA_PUBLISHABLE = "sb_publishable_0TGC6q60JnWHyTALc8m8Gw_HpMW7dNM";
const CLUBEMPIRE_HEALTH = "https://qeprqyhtxumrmemnwmct.supabase.co/functions/v1/dynasty-api/health";
const METRICOOL_USER_ID = Deno.env.get("METRICOOL_USER_ID") ?? "6854735";
const METRICOOL_BLOG_ID = Deno.env.get("METRICOOL_BLOG_ID") ?? "8656906";

function cors(origin: string | null) {
  const o = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": o,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-panel-key",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

async function secret(name: string): Promise<string | null> {
  const { data } = await admin.rpc("panel_secret", { p_name: name });
  return typeof data === "string" && data.length ? data : null;
}

async function timed<T>(p: Promise<T>, ms = 12000): Promise<T> {
  return await Promise.race([p, new Promise<T>((_, r) => setTimeout(() => r(new Error("zaman aşımı")), ms))]);
}

async function getJson(url: string, headers: Record<string, string> = {}) {
  const r = await timed(fetch(url, { headers: { Accept: "application/json", "User-Agent": "sirket-paneli", ...headers }, redirect: "follow" }));
  const text = await r.text();
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { body = text.slice(0, 200); }
  return { status: r.status, ok: r.ok, body };
}

type Result = { ok: boolean; data?: unknown; error?: string; configured?: boolean };

async function render(): Promise<Result> {
  const key = Deno.env.get("RENDER_API_KEY");
  if (!key) return { ok: false, configured: false, error: "Render API anahtarı eklenmedi" };
  const h = { Authorization: `Bearer ${key}` };
  const list = await getJson("https://api.render.com/v1/services?limit=50", h);
  if (!list.ok) return { ok: false, error: `Render ${list.status}` };
  const services = await Promise.all((list.body as any[]).map(async (x) => {
    const s = x.service;
    const d = await getJson(`https://api.render.com/v1/services/${s.id}/deploys?limit=1`, h).catch(() => null);
    const dep = d?.ok && Array.isArray(d.body) && d.body[0]?.deploy ? d.body[0].deploy : null;
    return {
      id: s.id, name: s.name, type: s.type, url: s.serviceDetails?.url ?? null,
      suspended: s.suspended === "suspended", dashboard: s.dashboardUrl ?? null,
      lastDeploy: dep ? { status: dep.status, finishedAt: dep.finishedAt ?? dep.updatedAt ?? null, commit: (dep.commit?.message ?? "").split("\n")[0].slice(0, 120) } : null,
    };
  }));
  return { ok: true, data: { services } };
}

async function github(): Promise<Result> {
  const token = Deno.env.get("GITHUB_TOKEN");
  const h: Record<string, string> = { "X-GitHub-Api-Version": "2022-11-28" };
  if (token) h.Authorization = `Bearer ${token}`;
  const repos = await Promise.all(REPOS.map(async ({ key, repo }) => {
    const [pulls, commits] = await Promise.all([
      getJson(`https://api.github.com/repos/${repo}/pulls?state=open&per_page=30`, h).catch((e) => ({ ok: false, status: 0, body: String(e) })),
      getJson(`https://api.github.com/repos/${repo}/commits?per_page=1`, h).catch((e) => ({ ok: false, status: 0, body: String(e) })),
    ]);
    if (!pulls.ok) return { key, repo, ok: false, error: pulls.status === 404 ? "Erişim yok (özel depo, GitHub anahtarı gerekli)" : `GitHub ${pulls.status}` };
    const c = commits.ok && Array.isArray(commits.body) ? (commits.body as any[])[0] : null;
    return {
      key, repo, ok: true,
      openPrs: (pulls.body as any[]).map((p) => ({ number: p.number, title: p.title, url: p.html_url, draft: p.draft, updatedAt: p.updated_at })),
      lastCommit: c ? { message: String(c.commit?.message ?? "").split("\n")[0].slice(0, 120), date: c.commit?.committer?.date ?? null, url: c.html_url } : null,
    };
  }));
  return { ok: repos.every((r) => r.ok), configured: Boolean(token), data: { repos }, error: repos.some((r) => !r.ok) ? "Bazı depolar okunamadı" : undefined };
}

function lastNumber(body: unknown): number | null {
  // Metricool zaman serisi yanıtından en son sayıyı bulur.
  let best: { t: string; v: number } | null = null;
  const walk = (n: any) => {
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n && typeof n === "object") {
      const v = n.value ?? n.y ?? n.followers;
      const t = n.dateTime ?? n.date ?? n.x ?? n.day;
      if (typeof v === "number" && t != null) { const ts = String(typeof t === "object" ? (t.dateTime ?? "") : t); if (!best || ts > best.t) best = { t: ts, v }; }
      Object.values(n).forEach(walk);
    }
  };
  walk(body);
  return best ? (best as { v: number }).v : null;
}

async function metricool(): Promise<Result> {
  const token = Deno.env.get("METRICOOL_TOKEN");
  if (!token) return { ok: false, configured: false, error: "Metricool API anahtarı eklenmedi" };
  const to = new Date(); const from = new Date(Date.now() - 14 * 864e5);
  const iso = (d: Date) => d.toISOString().slice(0, 19);
  const one = async (network: string) => {
    const u = new URL("https://app.metricool.com/api/v2/analytics/timelines");
    Object.entries({ from: iso(from), to: iso(to), timezone: "Europe/Istanbul", metric: "followers", network, subject: "account", userId: METRICOOL_USER_ID, blogId: METRICOOL_BLOG_ID })
      .forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await getJson(u.toString(), { "X-Mc-Auth": token });
    if (!r.ok) throw new Error(`Metricool ${network} ${r.status}`);
    return lastNumber(r.body);
  };
  try {
    const [instagram, tiktok] = await Promise.all([one("instagram"), one("tiktok")]);
    return { ok: true, data: { brand: "SwipeUp", instagram, tiktok } };
  } catch (e) { return { ok: false, error: String((e as Error).message ?? e) }; }
}

async function consilia(): Promise<Result> {
  const key = await secret("consilia_key");
  if (!key) return { ok: false, configured: false, error: "Consilia anahtarı yok" };
  const r = await timed(fetch(`${CONSILIA_URL}/rest/v1/rpc/panel_stats`, {
    method: "POST", headers: { apikey: CONSILIA_PUBLISHABLE, "Content-Type": "application/json" }, body: JSON.stringify({ p_key: key }),
  }));
  if (!r.ok) return { ok: false, error: `Consilia ${r.status}` };
  return { ok: true, data: await r.json() };
}

async function clubempire(): Promise<Result> {
  try {
    const r = await getJson(CLUBEMPIRE_HEALTH);
    const b = r.body as any;
    const up = r.ok && b && b.ok === true;
    return { ok: up, data: { up, status: r.status, schema: b?.schema ?? null, serverTime: b?.serverTime ?? null, lastWorkerRun: b?.lastWorkerRun ?? null, players: null }, error: up ? undefined : `Sağlık kontrolü ${r.status}` };
  } catch (e) { return { ok: false, data: { up: false }, error: String((e as Error).message ?? e) }; }
}

async function refresh() {
  const sources: Record<string, () => Promise<Result>> = { render, github, metricool, consilia, clubempire };
  const out: Record<string, Result> = {};
  await Promise.all(Object.entries(sources).map(async ([name, fn]) => {
    try { out[name] = await fn(); } catch (e) { out[name] = { ok: false, error: String((e as Error).message ?? e) }; }
  }));
  const now = new Date().toISOString();
  const { data: existing } = await admin.from("panel_snapshots").select("source, origin");
  const manual = new Set((existing ?? []).filter((r) => r.origin === "manual").map((r) => r.source));
  for (const [source, r] of Object.entries(out)) {
    // Anahtar henüz eklenmemişse elle alınmış son veriyi silme.
    if (r.configured === false && manual.has(source)) continue;
    await admin.from("panel_snapshots").upsert({ source, ok: r.ok, data: r.data ?? {}, error: r.error ?? null, origin: "auto", fetched_at: now });
  }
  const config = { render: Boolean(Deno.env.get("RENDER_API_KEY")), github: Boolean(Deno.env.get("GITHUB_TOKEN")), metricool: Boolean(Deno.env.get("METRICOOL_TOKEN")), consilia: out.consilia?.configured !== false };
  await admin.from("panel_snapshots").upsert({ source: "config", ok: true, data: config, error: null, origin: "auto", fetched_at: now });
  return { refreshedAt: now, config, summary: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { ok: v.ok, error: v.error ?? null }])) };
}

async function authorize(req: Request): Promise<"admin" | "internal" | null> {
  const k = req.headers.get("x-panel-key");
  if (k) { const s = await secret("internal_key"); return s && k === s ? "internal" : null; }
  const auth = req.headers.get("authorization") ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!jwt) return null;
  const { data, error } = await admin.auth.getUser(jwt);
  const email = data?.user?.email?.toLowerCase();
  if (error || !email || !data.user.email_confirmed_at) return null;
  const { data: row } = await admin.from("panel_admins").select("email").eq("email", email).maybeSingle();
  return row ? "admin" : null;
}

Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "method" }), { status: 405, headers: h });
  const who = await authorize(req);
  if (!who) return new Response(JSON.stringify({ error: "yetkisiz" }), { status: 401, headers: h });
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action ?? "refresh");
  try {
    if (action === "refresh") return new Response(JSON.stringify(await refresh()), { headers: h });
    if (who === "internal" && action === "invite") {
      // Yalnızca panel_admins listesindeki adrese davet gönderir.
      const email = String(body?.email ?? "").toLowerCase();
      const { data: row } = await admin.from("panel_admins").select("email").eq("email", email).maybeSingle();
      if (!row) return new Response(JSON.stringify({ error: "listede yok" }), { status: 400, headers: h });
      // Davet bağlantısının döneceği panel adresi; yalnızca izinli kökenlerden biri olabilir.
      const target = String(body?.redirectTo ?? ALLOWED_ORIGINS[0] + "/");
      if (!ALLOWED_ORIGINS.some((o) => target === o + "/" || target.startsWith(o + "/"))) return new Response(JSON.stringify({ error: "adres izinli değil" }), { status: 400, headers: h });
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: target });
      return new Response(JSON.stringify({ invited: !error, error: error?.message ?? null, userId: data?.user?.id ?? null }), { headers: h });
    }
    if (who === "internal" && action === "probe") {
      // Davet bağlantısının nereye döndüğünü öğrenmek için (gizli bilgi içermez).
      const target = String(body?.redirectTo ?? ALLOWED_ORIGINS[0] + "/");
      const r = await fetch(`${SB_URL}/auth/v1/verify?type=invite&token=x&redirect_to=${encodeURIComponent(target)}`, { redirect: "manual" });
      const r2 = await fetch(`${SB_URL}/auth/v1/verify?type=invite&token=x`, { redirect: "manual" });
      const strip = (l: string | null) => (l ?? "").split("#")[0].split("?")[0];
      return new Response(JSON.stringify({ withRedirect: strip(r.headers.get("location")), siteUrl: strip(r2.headers.get("location")), s1: r.status, s2: r2.status }), { headers: h });
    }
    return new Response(JSON.stringify({ error: "bilinmeyen işlem" }), { status: 400, headers: h });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message ?? e) }), { status: 500, headers: h });
  }
});
