// Yanıttan önce okunan kaynaklar. Hepsi yalnızca okur, hiçbir yere yazmaz.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { seal, unseal } from "../_shared/vault.ts";

export interface Found { id: string; name: string; ok: boolean; text: string }
const UA = { "User-Agent": "Consilia/1.0 (https://consilia.onrender.com)" };
interface GoogleSecret { refresh: string; access: string; expires: number }
class Say extends Error {} // kullanıcıya gösterilebilecek hata

const STOP = new Set("acaba ama ancak bana ben beni benim bir biraz bu bunu çok da daha de diye en gibi göre hangi hani her için ile ise kadar ki kim mi mı mu mü nasıl ne neden neler nerede niye o olan olarak onu sana şey şu şunu tüm var ve veya ya yok bak bul göster getir listele özetle oku yaz söyle ver hakkında ilgili gmail notion mail maillerim mailleri e-posta takvim takvimim not notlarım notlarımda notlar sayfa vikipedi haber haberler haberleri son güncel internette internetten web ara araştır drive dosya dosyalarım github repo todoist görev görevlerim airtable linear bugün yarın".split(" "));
export function keywords(q: string) {
  return [...new Set(q.replace(/https?:\/\/\S+/g, " ").toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))].slice(0, 5);
}
const get = async (url: string, init: RequestInit = {}) => {
  const res = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(9000) });
  if (res.status === 403 && url.includes("googleapis")) throw new Say("okuma izni verilmemiş, yeniden bağlanıp izni işaretleyin");
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
  return res;
};
const day = (d: string | number) =>
  new Date(d).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", weekday: "long", hour: "2-digit", minute: "2-digit" });

async function secret<T>(db: SupabaseClient, user: string, provider: string) {
  const { data } = await db.from("connections").select("secret").eq("user_id", user).eq("provider", provider).maybeSingle();
  if (!data) throw new Say("bağlı değil");
  return await unseal<T>(data.secret, `${user}:${provider}`);
}

async function googleToken(db: SupabaseClient, user: string) {
  const s = await secret<GoogleSecret>(db, user, "google");
  if (s.expires > Date.now() + 60_000) return s.access;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token", refresh_token: s.refresh,
      client_id: Deno.env.get("GOOGLE_CLIENT_ID") ?? "", client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "",
    }),
    signal: AbortSignal.timeout(9000),
  });
  const j = await res.json();
  if (!j.access_token) throw new Say("bağlantının süresi dolmuş, yeniden bağlanması gerekiyor");
  const next = { ...s, access: j.access_token, expires: Date.now() + j.expires_in * 1000 };
  await db.from("connections").update({ secret: await seal(next, `${user}:google`) }).eq("user_id", user).eq("provider", "google");
  return next.access as string;
}

async function gmail(db: SupabaseClient, user: string, q: string) {
  const headers = { Authorization: `Bearer ${await googleToken(db, user)}` };
  const api = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
  const list = async (query: string, n: number) =>
    ((await (await get(`${api}?maxResults=${n}&q=${encodeURIComponent(query)}`, { headers })).json()).messages ?? []) as { id: string }[];
  const words = keywords(q);
  const [hits, recent] = await Promise.all([words.length ? list(`{${words.join(" ")}} newer_than:1y`, 5) : [], list("in:inbox newer_than:7d", 8)]);
  const ids = [...new Set([...hits, ...recent].map((m) => m.id))].slice(0, 12);
  const rows = await Promise.all(ids.map(async (id) => {
    const m = await (await get(`${api}/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, { headers })).json();
    const h = (n: string) => m.payload?.headers?.find((x: { name: string }) => x.name === n)?.value ?? "";
    return `- ${day(Number(m.internalDate))} | Kimden: ${h("From")} | Konu: ${h("Subject")}${m.labelIds?.includes("UNREAD") ? " | okunmamış" : ""}\n  ${m.snippet ?? ""}`;
  }));
  return rows.join("\n") || "Son 7 günde e-posta yok.";
}

async function takvim(db: SupabaseClient, user: string) {
  const headers = { Authorization: `Bearer ${await googleToken(db, user)}` };
  const p = new URLSearchParams({
    timeMin: new Date(Date.now() - 864e5).toISOString(), timeMax: new Date(Date.now() + 14 * 864e5).toISOString(),
    singleEvents: "true", orderBy: "startTime", maxResults: "30",
  });
  const j = await (await get(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${p}`, { headers })).json();
  return (j.items ?? []).map((e: any) =>
    `- ${e.start?.dateTime ? day(e.start.dateTime) : `${e.start?.date} (tüm gün)`}: ${e.summary ?? "Adsız"}${e.location ? `, ${e.location}` : ""}`).join("\n") || "Önümüzdeki 14 günde etkinlik yok.";
}

async function notion(db: SupabaseClient, user: string, q: string) {
  const { token } = await secret<{ token: string }>(db, user, "notion");
  const headers = { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
  const search = async (query: string) => (await (await get("https://api.notion.com/v1/search", {
    method: "POST", headers,
    body: JSON.stringify({ query, page_size: 4, filter: { property: "object", value: "page" }, sort: { direction: "descending", timestamp: "last_edited_time" } }),
  })).json()).results as any[];
  let pages = await search(keywords(q).join(" "));
  if (!pages.length) pages = await search("");
  const plain = (r: any[] = []) => r.map((x) => x.plain_text).join("");
  const rows = await Promise.all(pages.slice(0, 4).map(async (page) => {
    const title = plain(Object.values<any>(page.properties ?? {}).find((x) => x.type === "title")?.title) || "Adsız";
    const j = await (await get(`https://api.notion.com/v1/blocks/${page.id}/children?page_size=60`, { headers })).json();
    const body = (j.results ?? []).map((b: any) => {
      const line = plain(b[b.type]?.rich_text);
      return line && (b.type === "to_do" ? `[${b.to_do.checked ? "x" : " "}] ${line}` : line);
    }).filter(Boolean).join("\n");
    return `## ${title} (${page.url})\n${body.slice(0, 1800)}`;
  }));
  return rows.join("\n\n") || "Paylaşılan sayfa yok. Notion'da sayfayı bağlantıyla paylaşmak gerekiyor.";
}

async function drive(db: SupabaseClient, user: string, q: string) {
  const headers = { Authorization: `Bearer ${await googleToken(db, user)}` };
  const api = "https://www.googleapis.com/drive/v3/files";
  const words = keywords(q).map((w) => w.replace(/['\\]/g, ""));
  const list = async (query: string) => ((await (await get(`${api}?${new URLSearchParams({
    q: query, pageSize: "8", fields: "files(id,name,mimeType,modifiedTime,webViewLink)", ...(!query.includes("fullText") && { orderBy: "modifiedTime desc" }),
  })}`, { headers })).json()).files ?? []) as any[];
  let files = words.length ? await list(`trashed=false and (${words.map((w) => `fullText contains '${w}'`).join(" or ")})`) : [];
  if (!files.length) files = await list("trashed=false");
  const rows = await Promise.all(files.map(async (f, i) => {
    const head = `## ${f.name} (${f.webViewLink}), ${day(f.modifiedTime)}`;
    const type = ({ "application/vnd.google-apps.document": "text/plain", "application/vnd.google-apps.spreadsheet": "text/csv", "application/vnd.google-apps.presentation": "text/plain" } as Record<string, string>)[f.mimeType];
    if (i > 2 || !type) return head;
    const text = await get(`${api}/${f.id}/export?mimeType=${encodeURIComponent(type)}`, { headers }).then((x) => x.text()).catch(() => "");
    return `${head}\n${text.slice(0, 1900)}`;
  }));
  return rows.join("\n\n") || "Drive'da dosya yok.";
}

async function github(db: SupabaseClient, user: string, q: string) {
  const { token } = await secret<{ token: string }>(db, user, "github");
  const headers = { ...UA, Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
  const api = async (path: string) => await (await get(`https://api.github.com${path}`, { headers })).json();
  const [repos, issues] = await Promise.all([api("/user/repos?sort=pushed&per_page=15"), api("/issues?filter=all&state=open&per_page=15").catch(() => [])]);
  const lower = q.toLowerCase();
  const focus = repos.find((r: any) => lower.includes(r.name.toLowerCase()));
  const detail = focus && await Promise.all([
    api(`/repos/${focus.full_name}/commits?per_page=10`).catch(() => []),
    get(`https://api.github.com/repos/${focus.full_name}/readme`, { headers: { ...headers, Accept: "application/vnd.github.raw+json" } }).then((x) => x.text()).catch(() => ""),
  ]);
  return [
    "Depolar:", ...repos.map((r: any) => `- ${r.full_name} (${r.html_url}): ${r.description ?? ""} ${r.language ?? ""}, son değişiklik ${day(r.pushed_at)}`),
    "Açık iş kayıtları:", ...(issues.length ? issues.map((i: any) => `- ${i.repository?.full_name ?? ""} #${i.number} ${i.title} (${i.html_url})`) : ["yok"]),
    ...(detail ? [`${focus.full_name} son değişiklikler:`, ...detail[0].map((c: any) => `- ${day(c.commit.author.date)}: ${c.commit.message.split("\n")[0]}`), `README:\n${detail[1].slice(0, 2500)}`] : []),
  ].join("\n");
}

async function todoist(db: SupabaseClient, user: string) {
  const { token } = await secret<{ token: string }>(db, user, "todoist");
  const headers = { Authorization: `Bearer ${token}` };
  const api = async (path: string) => (await (await get(`https://api.todoist.com/api/v1${path}`, { headers })).json()).results ?? [];
  const [tasks, projects] = await Promise.all([api("/tasks?limit=80"), api("/projects?limit=100").catch(() => [])]);
  const name = new Map(projects.map((p: any) => [p.id, p.name]));
  return tasks.map((t: any) => `- ${t.content}${t.due?.date ? `, tarih: ${t.due.date}` : ""}${t.priority > 1 ? `, öncelik ${5 - t.priority}` : ""} [${name.get(t.project_id) ?? "Gelen kutusu"}]`).join("\n") || "Açık görev yok.";
}

async function airtable(db: SupabaseClient, user: string, q: string) {
  const { token } = await secret<{ token: string }>(db, user, "airtable");
  const headers = { Authorization: `Bearer ${token}` };
  const api = async (path: string) => await (await get(`https://api.airtable.com/v0/${path}`, { headers })).json();
  const words = keywords(q);
  const rank = (list: any[]) => [...list].sort((a, b) => Number(words.some((w) => b.name.toLocaleLowerCase("tr").includes(w))) - Number(words.some((w) => a.name.toLocaleLowerCase("tr").includes(w))));
  const { bases = [] } = await api("meta/bases");
  const parts = await Promise.all(rank(bases).slice(0, 2).map(async (b) => {
    const { tables = [] } = await api(`meta/bases/${b.id}/tables`);
    const rows = await Promise.all(rank(tables).slice(0, 3).map(async (t) => {
      const { records = [] } = await api(`${b.id}/${t.id}?maxRecords=25`);
      return `### ${t.name}\n${records.map((x: any) => `- ${Object.entries(x.fields).slice(0, 8).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v).slice(0, 60) : v}`).join(" | ")}`).join("\n")}`;
    }));
    return `## ${b.name}\n${rows.join("\n")}`;
  }));
  return `Tabanlar: ${bases.map((b: any) => b.name).join(", ")}\n${parts.join("\n")}`;
}

async function linear(db: SupabaseClient, user: string) {
  const { token } = await secret<{ token: string }>(db, user, "linear");
  const j = await (await get("https://api.linear.app/graphql", {
    method: "POST", headers: { Authorization: token, "Content-Type": "application/json" },
    body: JSON.stringify({ query: "{ issues(first: 40, orderBy: updatedAt) { nodes { identifier title url dueDate priorityLabel state { name } assignee { name } } } }" }),
  })).json();
  return (j.data?.issues?.nodes ?? []).map((i: any) =>
    `- ${i.identifier} ${i.title} (${i.url}) | ${i.state?.name} | ${i.assignee?.name ?? "atanmamış"}${i.dueDate ? ` | ${i.dueDate}` : ""} | ${i.priorityLabel}`).join("\n") || "İş kaydı yok.";
}

async function vikipedi(q: string) {
  const p = new URLSearchParams({
    action: "query", generator: "search", gsrsearch: keywords(q).join(" ") || q.slice(0, 100), gsrlimit: "3",
    prop: "extracts|info", inprop: "url", exintro: "1", explaintext: "1", exlimit: "3", format: "json",
  });
  const j = await (await get(`https://tr.wikipedia.org/w/api.php?${p}`, { headers: UA })).json();
  return Object.values<any>(j.query?.pages ?? {}).sort((a, b) => a.index - b.index)
    .map((x) => `## ${x.title} (${x.fullurl})\n${(x.extract ?? "").slice(0, 1500)}`).join("\n\n") || "Eşleşen madde yok.";
}

async function doviz() {
  const xml = await (await get("https://www.tcmb.gov.tr/kurlar/today.xml")).text();
  const date = xml.match(/Tarih="([^"]+)"/)?.[1] ?? "";
  const rows = [...xml.matchAll(/<Currency [^>]*Kod="(USD|EUR|GBP|CHF|JPY|SAR)"[\s\S]*?<Unit>(\d+)<\/Unit>[\s\S]*?<ForexBuying>([\d.]+)<\/ForexBuying>\s*<ForexSelling>([\d.]+)</g)];
  if (!rows.length) throw new Error("kur okunamadı");
  return `TCMB gösterge kurları, ${date} (https://www.tcmb.gov.tr)\n` + rows.map((r) => `- ${r[2]} ${r[1]}: alış ${r[3]} TL, satış ${r[4]} TL`).join("\n");
}

const xml = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
/** deep: araştırma becerisi için daha çok ve daha ayrıntılı sonuç (iki arama hakkı harcar) */
async function web(q: string, topic = "general", deep = false) {
  const key = (Deno.env.get("TAVILY_API_KEY") ?? "").trim();
  if (!key) throw new Say("internet araması henüz kurulmadı");
  const j = await (await get("https://api.tavily.com/search", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: q.slice(0, 380), max_results: deep ? 10 : 6, topic, ...(deep && { search_depth: "advanced" }) }),
    ...(deep && { signal: AbortSignal.timeout(20_000) }),
  })).json();
  return (j.results ?? []).map((x: any) => `## ${x.title} (${x.url})${x.published_date ? `, ${x.published_date}` : ""}\n${(x.content ?? "").slice(0, 1000)}`).join("\n\n") || "Sonuç yok.";
}

// Haber sitelerinin herkese açık akışları. Yalnızca başlık ve bağlantı alınır.
const FEEDS = ["https://www.trthaber.com/sondakika.rss", "https://www.trthaber.com/ekonomi.rss", "https://www.aa.com.tr/tr/rss/default?cat=guncel", "https://feeds.bbci.co.uk/turkce/rss.xml", "https://webrazzi.com/feed/"];
async function haber(q: string) {
  if (Deno.env.get("TAVILY_API_KEY")) return web(q, "news");
  const words = keywords(q);
  const items = (await Promise.all(FEEDS.map(async (feed) => {
    const text = await get(feed, { headers: UA }).then((r) => r.text()).catch((e) => { console.error("akış", e.message); return ""; });
    const tag = (e: string, t: string) => xml((e.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? "").replace(/<!\[CDATA\[|\]\]>/g, ""));
    return text.split(/<item[\s>]/).slice(1).map((e) => ({ title: tag(e, "title"), link: tag(e, "link"), at: Date.parse(tag(e, "pubDate")) || 0, about: tag(e, "description").slice(0, 160) }));
  }))).flat().filter((x) => x.title && x.link.startsWith("http"));
  if (!items.length) throw new Error("akışlar okunamadı");
  const score = (x: { title: string; about: string }) => words.filter((w) => `${x.title} ${x.about}`.toLocaleLowerCase("tr").includes(w)).length;
  const hits = words.length ? items.filter(score) : [];
  const pick = [...new Map((hits.length ? hits : items).sort((a, b) => (hits.length ? score(b) - score(a) : 0) || b.at - a.at).map((x) => [x.title, x])).values()].slice(0, 12);
  return (words.length && !hits.length ? "Bu konuda eşleşen haber yok, son başlıklar:\n" : "") + pick.map((x) => `- ${x.title} (${x.link})${x.at ? `, ${day(x.at)}` : ""}`).join("\n");
}

const WEATHER = new Set("hava durumu havası havalar nasıl olacak yağmur yağacak yağmurlu kar sıcaklık sıcak soğuk derece kaç hafta sonu haftaya gün günlük şemsiye giymeliyim saat akşam sabah".split(" "));
async function hava(q: string) {
  const words = keywords(q.replace(/['’]\p{L}+/gu, "")).filter((w) => !WEATHER.has(w));
  if (!words.length) throw new Say("hangi şehir olduğunu yazın, örneğin: Ankara hava durumu");
  // Yerin konumu Vikipedi maddesinden alınır (Türkçe maddelerde koordinat çoğunlukla yok)
  const find = async (name: string) => {
    const j = await (await get(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", generator: "search", gsrsearch: name, gsrlimit: "5", prop: "coordinates", colimit: "5", format: "json" })}`, { headers: UA })).json();
    return Object.values<any>(j.query?.pages ?? {}).sort((a, b) => a.index - b.index).find((p) => p.coordinates);
  };
  const place = await find(words.join(" ")) ?? await find(words.map((w) => w.replace(/[dt][ae]$/, "")).join(" "));
  if (!place) throw new Say("bu yer bulunamadı, şehir adını yazın");
  const j = await (await get(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${place.coordinates[0].lat.toFixed(3)}&lon=${place.coordinates[0].lon.toFixed(3)}`, { headers: UA })).json();
  const series = j.properties.timeseries as any[];
  const days = new Map<string, { t: number[]; wind: number[]; rain: number; sky: string }>();
  for (const x of series) {
    const key = new Date(x.time).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", weekday: "long", day: "numeric", month: "long" });
    const d = days.get(key) ?? { t: [], wind: [], rain: 0, sky: "" };
    const next = x.data.next_1_hours ?? x.data.next_6_hours;
    d.t.push(x.data.instant.details.air_temperature);
    d.wind.push(x.data.instant.details.wind_speed);
    d.rain += next?.details?.precipitation_amount ?? 0;
    if (next && (!d.sky || new Date(x.time).getUTCHours() === 9)) d.sky = next.summary.symbol_code;
    days.set(key, d);
  }
  const now = series[0].data.instant.details;
  return `${place.title}\nŞu an: ${now.air_temperature}°C, nem %${Math.round(now.relative_humidity)}, rüzgâr ${Math.round(now.wind_speed * 3.6)} km/s\n` +
    [...days].slice(0, 6).map(([k, d]) => `- ${k}: ${Math.round(Math.min(...d.t))} ile ${Math.round(Math.max(...d.t))}°C, gökyüzü ${d.sky}, yağış ${d.rain.toFixed(1)} mm, rüzgâr en çok ${Math.round(Math.max(...d.wind) * 3.6)} km/s`).join("\n") +
    "\nKaynak: MET Norway (https://www.met.no)";
}

async function kripto() {
  const names: Record<string, string> = { bitcoin: "Bitcoin", ethereum: "Ethereum", solana: "Solana", ripple: "XRP", binancecoin: "BNB", dogecoin: "Dogecoin", cardano: "Cardano", "avalanche-2": "Avalanche", tether: "Tether" };
  const j = await (await get(`https://api.coingecko.com/api/v3/simple/price?ids=${Object.keys(names).join(",")}&vs_currencies=usd,try&include_24hr_change=true`, { headers: UA })).json();
  return `CoinGecko (https://www.coingecko.com), ${day(Date.now())}\n` + Object.entries(names).filter(([id]) => j[id])
    .map(([id, name]) => `- ${name}: ${j[id].usd} USD, ${j[id].try} TL, 24 saat %${j[id].usd_24h_change?.toFixed(1)}`).join("\n");
}

async function makale(q: string) {
  const words = keywords(q);
  const text = await (await get(`https://export.arxiv.org/api/query?${new URLSearchParams({ search_query: words.map((w) => `all:${w}`).join(" AND "), max_results: "6", sortBy: "relevance" })}`, { headers: UA })).text();
  const tag = (e: string, t: string) => xml(e.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1] ?? "");
  return text.split("<entry>").slice(1).map((e) =>
    `## ${tag(e, "title")} (${tag(e, "id")}), ${tag(e, "published").slice(0, 10)}\nYazarlar: ${[...e.matchAll(/<name>([^<]*)/g)].slice(0, 4).map((m) => m[1]).join(", ")}\n${tag(e, "summary").slice(0, 800)}`).join("\n\n") ||
    "Eşleşen makale yok. arXiv İngilizce anahtar kelimelerle arar.";
}

async function stackoverflow(q: string) {
  const j = await (await get(`https://api.stackexchange.com/2.3/search/advanced?${new URLSearchParams({ order: "desc", sort: "relevance", q: keywords(q).join(" ") || q.slice(0, 100), site: "stackoverflow", pagesize: "5", answers: "1", filter: "withbody" })}`, { headers: UA })).json();
  return (j.items ?? []).map((x: any) => `## ${xml(x.title)} (${x.link}), ${x.score} oy, ${x.answer_count} cevap\n${xml(x.body ?? "").slice(0, 900)}`).join("\n\n") || "Eşleşen soru yok. İngilizce anahtar kelimelerle deneyin.";
}

/** Mesajdaki bağlantıyı okur. Yalnızca herkese açık https adresleri; iç ağ adresleri reddedilir. */
async function page(link: string): Promise<string> {
  let url = new URL(link);
  for (let hop = 0; hop < 4; hop++) {
    const h = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.port || url.username || !/\.[a-z][a-z0-9-]+$/.test(h) || /(^|\.)(local|localhost|internal|lan|home|arpa)$/.test(h)) throw new Say("bu adres okunamaz");
    const res = await fetch(url, { redirect: "manual", headers: { ...UA, Accept: "text/html,text/plain" }, signal: AbortSignal.timeout(9000) });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) { await res.body?.cancel(); url = new URL(next, url); continue; }
    if (!res.ok) { await res.body?.cancel(); throw new Say(`sayfa açılmadı (${res.status})`); }
    if (!/^text\/(html|plain)|json/.test(res.headers.get("content-type") ?? "")) { await res.body?.cancel(); throw new Say("bu bağlantı bir yazı sayfası değil"); }
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    let html = "";
    while (html.length < 1_000_000) { const { done, value } = await reader.read(); if (done) break; html += value; }
    await reader.cancel().catch(() => {});
    const title = xml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    const main = html.match(/<(article|main)[\s>][\s\S]*<\/\1>/i)?.[0] ?? html;
    const text = xml(main.replace(/<(script|style|nav|header|footer|aside|svg|noscript|form)[\s>][\s\S]*?<\/\1>/gi, " "));
    return `## ${title} (${url.href})\n${text.slice(0, 6000)}`;
  }
  throw new Say("bağlantı çok fazla yönlendiriyor");
}

export const linksIn = (q: string) => [...new Set(q.match(/https:\/\/[^\s<>"')\]]+/g) ?? [])].slice(0, 2).map((x) => x.replace(/[.,;:!?]+$/, ""));

// Mesaja göre kendiliğinden açılan kaynaklar. Kişisel olanlar yalnızca bağlıysa kullanılır.
const AUTO: [string, RegExp, string?][] = [
  ["hava", /(hava (durumu|nasıl|kaç)|havalar nasıl|havası nasıl|yağmur yağ|kar yağ|kaç derece|şemsiye (al|gerek))/],
  ["doviz", /(döviz|merkez bankası kur|(dolar|euro|avro|sterlin|frank)( \S+){0,3} (kaç|ne kadar|kuru))/],
  ["kripto", /(bitcoin|\bbtc\b|ethereum|kripto)( \S+){0,4} (kaç|fiyat|ne kadar|düş|yüksel|durum)/],
  ["haber", /(son dakika|haberler|haberleri|gündemde ne|bugün neler? oldu)/],
  ["takvim", /(takvimim|randevularım|toplantılarım|(bugün|yarın|bu hafta)( \S+){0,2} programım)/, "google"],
  ["gmail", /(gmail|maillerim|mailim|e-?postalarım|gelen kutu)/, "google"],
  ["drive", /drive('|\b)/, "google"],
  ["notion", /notion/, "notion"], ["github", /(github|repomda|reposunda|commitlerim)/, "github"], ["todoist", /(todoist|görevlerim)/, "todoist"],
  ["linear", /\blinear\b/, "linear"], ["airtable", /airtable/, "airtable"],
];
export async function autoSources(db: SupabaseClient, user: string, q: string): Promise<string[]> {
  const t = q.slice(0, 600).toLocaleLowerCase("tr"), plain = q.slice(0, 600).toLowerCase();
  const hits = AUTO.filter(([, when]) => when.test(t) || when.test(plain));
  if (!hits.length) return [];
  const { data } = hits.some((x) => x[2]) ? await db.from("connections").select("provider").eq("user_id", user) : { data: [] };
  const own = new Set((data ?? []).map((x) => x.provider));
  return hits.filter((x) => !x[2] || own.has(x[2])).map((x) => x[0]).slice(0, 3);
}

export async function readSources(ids: string[], db: SupabaseClient, user: string, q: string, deep = false): Promise<Found[]> {
  const all: Record<string, [string, () => Promise<string>]> = {
    gmail: ["Gmail", () => gmail(db, user, q)],
    takvim: ["Google Takvim", () => takvim(db, user)],
    notion: ["Notion", () => notion(db, user, q)],
    drive: ["Google Drive", () => drive(db, user, q)],
    github: ["GitHub", () => github(db, user, q)],
    todoist: ["Todoist", () => todoist(db, user)],
    airtable: ["Airtable", () => airtable(db, user, q)],
    linear: ["Linear", () => linear(db, user)],
    web: ["İnternet araması", () => web(q, "general", deep)],
    haber: ["Haberler", () => haber(q)],
    hava: ["Hava durumu", () => hava(q)],
    kripto: ["Kripto fiyatları", () => kripto()],
    makale: ["arXiv", () => makale(q)],
    stackoverflow: ["Stack Overflow", () => stackoverflow(q)],
    baglanti: ["Bağlantı", async () => (await Promise.all(linksIn(q).map(page))).join("\n\n")],
    vikipedi: ["Vikipedi", () => vikipedi(q)],
    doviz: ["Merkez Bankası kurları", () => doviz()],
  };
  return await Promise.all([...new Set(ids)].filter((id) => Object.hasOwn(all, id)).map(async (id) => {
    const [name, run] = all[id];
    try {
      return { id, name, ok: true, text: (await run()).slice(0, deep && id === "web" ? 16_000 : 9000) };
    } catch (e) {
      console.error("kaynak okunamadı", id, e instanceof Error ? e.message : e);
      return { id, name, ok: false, text: e instanceof Say ? e.message : "şu an okunamadı" };
    }
  }));
}
