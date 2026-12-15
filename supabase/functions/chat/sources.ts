// Yanıttan önce okunan kaynaklar. Hepsi yalnızca okur, hiçbir yere yazmaz.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { seal, unseal } from "../_shared/vault.ts";

export interface Found { id: string; name: string; ok: boolean; text: string }
interface GoogleSecret { refresh: string; access: string; expires: number }
class Say extends Error {} // kullanıcıya gösterilebilecek hata

const STOP = new Set("acaba ama ancak bana ben beni benim bir biraz bu bunu çok da daha de diye en gibi göre hangi hani her için ile ise kadar ki kim mi mı mu mü nasıl ne neden neler nerede niye o olan olarak onu sana şey şu şunu tüm var ve veya ya yok bak bul göster getir listele özetle oku yaz söyle ver hakkında ilgili gmail notion mail maillerim mailleri e-posta takvim takvimim not notlarım notlarımda notlar sayfa vikipedi".split(" "));
export function keywords(q: string) {
  return [...new Set(q.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))].slice(0, 5);
}
const get = async (url: string, init: RequestInit = {}) => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(9000) });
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

async function vikipedi(q: string) {
  const p = new URLSearchParams({
    action: "query", generator: "search", gsrsearch: keywords(q).join(" ") || q.slice(0, 100), gsrlimit: "3",
    prop: "extracts|info", inprop: "url", exintro: "1", explaintext: "1", exlimit: "3", format: "json",
  });
  const j = await (await get(`https://tr.wikipedia.org/w/api.php?${p}`, { headers: { "User-Agent": "Consilia/1.0 (https://consilia.onrender.com)" } })).json();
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

export async function readSources(ids: string[], db: SupabaseClient, user: string, q: string): Promise<Found[]> {
  const all: Record<string, [string, () => Promise<string>]> = {
    gmail: ["Gmail", () => gmail(db, user, q)],
    takvim: ["Google Takvim", () => takvim(db, user)],
    notion: ["Notion", () => notion(db, user, q)],
    vikipedi: ["Vikipedi", () => vikipedi(q)],
    doviz: ["Merkez Bankası kurları", () => doviz()],
  };
  return await Promise.all([...new Set(ids)].filter((id) => Object.hasOwn(all, id)).map(async (id) => {
    const [name, run] = all[id];
    try {
      return { id, name, ok: true, text: (await run()).slice(0, 7000) };
    } catch (e) {
      console.error("kaynak okunamadı", id, e instanceof Error ? e.message : e);
      return { id, name, ok: false, text: e instanceof Say ? e.message : "şu an okunamadı" };
    }
  }));
}
