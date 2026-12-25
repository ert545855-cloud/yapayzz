// Kendi kendine gelişme.
// 1. Keşif (günde bir): OpenRouter'daki ücretsiz modelleri tarar. Yeni çıkanı havuza ekler, kaldırılanı çıkarır.
// 2. Sıralama (saatte bir): oylar, hata oranı ve hıza göre her model için kod, genel ve foto puanı hesaplar.
//    Sohbet, otomatik modda en yüksek puanlı modeli öne alır. Yeni modeller arada bir denenir ki puan alabilsinler.
// 3. Haftalık öz değerlendirme: biriken kötü oy notlarından kural önerir. Kurallar yönetici onaylamadan uygulanmaz.
// Hiçbir aşamada mesaj içeriği okunmaz veya saklanmaz.
// Kapatmak için Secrets: KENDINI_GELISTIR = false (keşif ve sıralama durur, varsayılan modeller kullanılır).
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { suggest } from "./review.ts";

const env = (k: string) => (Deno.env.get(k) ?? "").trim();
export type Lane = "genel" | "kod" | "foto";
export const enabled = () => env("KENDINI_GELISTIR") !== "false";
/** Aynı modelin farklı yazılışlarını birleştirir: "x/y:free", "x/y-20261201" → "x/y" */
export const keyOf = (slug: string) => slug.replace(/:free$/, "").replace(/-20\d{6}$/, "");

const MIN_ANSWERS = 5; // bundan az yanıtı olan modelin puanı henüz güvenilmez
const PRIOR = 0.55; // puanı olmayan modelin varsayılan puanı (yeni bir modelin tipik başlangıcı)
const DEFAULT_BONUS = 0.03; // eşitlikte elle seçilmiş varsayılan modeller önde kalsın
const explore = () => Math.min(0.3, Math.max(0, Number(env("KESIF_ORANI") || "0.08")));

type Pool = { slug: string; name: string; vision: boolean; context: number; active: boolean; reasoning?: string | null };
type Score = { category: string; model: string; score: number; answers: number };
type Info = { pool: Pool[]; scores: Score[]; at: number };
let cache: Info = { pool: [], scores: [], at: 0 };

/** Havuz ve puanlar; her sunucu en fazla 5 dakikada bir okur. */
export async function routing(admin: SupabaseClient): Promise<Info> {
  if (!enabled() || Date.now() - cache.at < 300_000) return cache;
  const [{ data: pool }, { data: scores }] = await Promise.all([
    admin.from("model_pool").select("slug, name, vision, context, active, reasoning").limit(1000),
    admin.from("model_scores").select("category, model, score, answers").limit(5000),
  ]);
  cache = { pool: (pool ?? []) as Pool[], scores: (scores ?? []) as Score[], at: Date.now() };
  return cache;
}

// Düşünmesi kapatılamayan modeller. Listede olmayanlar ilk hatada öğrenilir, keşifte de OpenRouter'dan okunur.
const thinkers = new Set(["z-ai/glm-5.3", "z-ai/glm-latest"]);
export const noteThinker = (slug: string) => thinkers.add(keyOf(slug.replace(/^~/, "")));
export const mustThink = (slug: string) =>
  thinkers.has(keyOf(slug.replace(/^~/, ""))) || cache.pool.some((p) => p.slug === slug && p.reasoning === "mandatory");

/** İsimdeki parametre sayısı (milyar). "gemma-4-26b-a4b" → 26. Bilinmiyorsa null. */
const sizeOf = (slug: string) => {
  const m = slug.toLowerCase().match(/(?:^|[-_/])(\d+(?:\.\d+)?)b(?:$|[-_:.])/);
  return m ? Number(m[1]) : null;
};
// Yalnızca tanınmış model şirketlerinin genel amaçlı modelleri kullanıcıya denenir.
// Değiştirmek için Secrets: KESIF_SAGLAYICILAR = "google,qwen,..."
const MAKERS = ["google", "meta-llama", "mistralai", "qwen", "deepseek", "nvidia", "z-ai", "openai", "moonshotai", "microsoft",
  "x-ai", "cohere", "minimax", "tencent", "baidu", "amazon", "allenai", "nousresearch", "arcee-ai", "stepfun-ai", "ibm-granite", "inclusionai"];
const makers = () => (env("KESIF_SAGLAYICILAR") ? env("KESIF_SAGLAYICILAR").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean) : MAKERS);
const SPECIAL = /tool-?call|guard|safety|moderat|reward|embed|rerank|router|ocr|tts|speech|whisper|audio|image-gen/i;
/** Denenmeye değer mi: tanınmış şirketin, yeterince büyük, uzun bağlamlı, son günlerde sürekli hata vermeyen genel modeli. */
const worthTrying = (p: Pool, scores: Score[]) => {
  const size = sizeOf(p.slug);
  if (!makers().includes(p.slug.split("/")[0].toLowerCase()) || SPECIAL.test(p.slug + " " + p.name)) return false;
  if (p.context < 32_000 || (size !== null && size < 20)) return false;
  const health = scores.find((s) => s.category === "*" && s.model === keyOf(p.slug));
  return !health || health.score >= 0.4;
};

/**
 * Otomatik modda kullanılacak en fazla 3 modeli sıralar.
 * defaults: elle seçilmiş varsayılan liste. Havuz boşsa veya özellik kapalıysa aynen döner.
 */
export function arrange(lane: Lane, defaults: string[], info: Info, random = Math.random): { models: string[]; trial?: string } {
  if (!enabled() || !info.pool.length) return { models: defaults };
  const known = new Map(info.pool.map((p) => [keyOf(p.slug), p]));
  const fits = (p: Pool) => p.active && (lane !== "foto" || p.vision);
  // Kaldırılmış varsayılanlar çıkarılır; havuzda hiç görülmemiş olanlar (ör. elle eklenen ücretli model) kalır
  const base = defaults.filter((m) => known.get(keyOf(m))?.active !== false);
  const scoreOf = (slug: string) => {
    const s = info.scores.find((x) => x.category === lane && x.model === keyOf(slug));
    const value = s && s.answers >= MIN_ANSWERS ? s.score : PRIOR;
    return value + (defaults.includes(slug) ? DEFAULT_BONUS : 0);
  };
  // Puanını hak etmiş (yeterince yanıt vermiş) havuz modelleri de yarışa katılır
  const earned = info.scores
    .filter((s) => s.category === lane && s.answers >= MIN_ANSWERS)
    .map((s) => known.get(s.model))
    .filter((p): p is Pool => Boolean(p && fits(p)))
    .map((p) => p.slug);
  const ranked = [...new Set([...base, ...earned])].sort((a, b) => scoreOf(b) - scoreOf(a));
  // Keşif: arada bir, henüz yeterince denenmemiş bir model öne alınır. Yanıt veremezse sıradaki devreye girer.
  if (random() < explore()) {
    const fresh = info.pool.filter((p) => fits(p) && worthTrying(p, info.scores) && !ranked.includes(p.slug) &&
      (info.scores.find((s) => s.category === lane && s.model === keyOf(p.slug))?.answers ?? 0) < MIN_ANSWERS * 4);
    const pick = fresh[Math.floor(random() * fresh.length)];
    if (pick) return { models: [pick.slug, ...ranked].slice(0, 3), trial: pick.slug };
  }
  const models = ranked.slice(0, 3);
  return { models: models.length ? models : defaults };
}

/** OpenRouter'daki ücretsiz modelleri tarar ve havuzu günceller. */
export async function discover(admin: SupabaseClient) {
  const res = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`model listesi ${res.status}`);
  // deno-lint-ignore no-explicit-any
  const list: any[] = (await res.json())?.data ?? [];
  const free = list.filter((m) => typeof m?.id === "string" && m.id.endsWith(":free") && !m.id.startsWith("openrouter/") && !m.id.startsWith("~") &&
    String(m.pricing?.prompt ?? "0") === "0" && String(m.pricing?.completion ?? "0") === "0" &&
    (m.architecture?.output_modalities ?? ["text"]).includes("text"));
  // Liste beklenmedik biçimde boş veya çok kısa gelirse havuz boşaltılmaz
  if (free.length < 5) throw new Error(`model listesi şüpheli: ${free.length} ücretsiz model`);
  const now = new Date().toISOString();
  const { data: before } = await admin.from("model_pool").select("slug, active");
  const was = new Map((before ?? []).map((p) => [p.slug as string, p.active as boolean]));
  const rows = free.map((m) => ({
    slug: String(m.id).slice(0, 160), name: String(m.name ?? "").slice(0, 160),
    vision: (m.architecture?.input_modalities ?? []).includes("image"),
    context: Number.isFinite(m.context_length) ? Math.min(2_000_000_000, Math.round(m.context_length)) : 0,
    reasoning: m.reasoning?.mandatory === true ? "mandatory" : m.reasoning || (m.supported_parameters ?? []).includes("reasoning") ? "optional" : "none",
    last_seen: now, active: true,
  }));
  const { error } = await admin.from("model_pool").upsert(rows);
  if (error) throw error;
  const seen = new Set(rows.map((r) => r.slug));
  const removed = [...was].filter(([slug, active]) => active && !seen.has(slug)).map(([slug]) => slug);
  if (removed.length) await admin.from("model_pool").update({ active: false }).in("slug", removed);
  const added = rows.filter((r) => !was.has(r.slug) || was.get(r.slug) === false).map((r) => r.slug);
  cache.at = 0;
  return { total: rows.length, added, removed };
}

let checked = 0;
/** Zamanı gelen işleri yapar. Sohbet isteklerinin arkasında çalışır, kullanıcıyı bekletmez. */
export async function selfCare(admin: SupabaseClient) {
  if (!enabled() || Date.now() - checked < 600_000) return;
  checked = Date.now();
  const claim = async (name: string, every: string) => {
    const { data, error } = await admin.rpc("claim_self_task", { p_name: name, p_every: every });
    if (error) console.warn("öz bakım", name, error.message);
    return data === true;
  };
  const note = (name: string, value: unknown) => admin.from("self_tasks").update({ note: value }).eq("name", name);
  try {
    if (await claim("kesif", "23 hours")) {
      try {
        const r = await discover(admin);
        console.log("model keşfi:", r.total, "ücretsiz model,", r.added.length, "yeni,", r.removed.length, "kaldırıldı");
        await note("kesif", { ...r, at: new Date().toISOString() });
      } catch (e) {
        console.warn("model keşfi yapılamadı", e instanceof Error ? e.message : e);
        await admin.from("self_tasks").update({ last_run: new Date(Date.now() - 22 * 3600_000).toISOString() }).eq("name", "kesif"); // 1 saat sonra yeniden dener
      }
    }
    if (await claim("siralama", "55 minutes")) {
      const { data, error } = await admin.rpc("rank_models");
      if (error) console.warn("sıralama yapılamadı", error.message);
      else { cache.at = 0; await note("siralama", { rows: data, at: new Date().toISOString() }); }
    }
    if (await claim("haftalik", "7 days")) {
      const since = new Date(Date.now() - 7 * 86400_000).toISOString();
      const { data: votes } = await admin.from("feedback").select("vote, skill, note, reason").gte("created_at", since).limit(2000);
      const by = new Map<string, { good: number; bad: number; silent: number }>();
      for (const v of votes ?? []) {
        const row = by.get(v.skill ?? "genel") ?? { good: 0, bad: 0, silent: 0 };
        if (v.vote > 0) row.good++; else { row.bad++; if (!v.note && !v.reason) row.silent++; }
        by.set(v.skill ?? "genel", row);
      }
      const stats = [...by].filter(([, r]) => r.bad).map(([skill, r]) => `- ${skill}: ${r.good} beğeni, ${r.bad} beğenmeme (${r.silent} tanesi notsuz)`).join("\n");
      let found = 0;
      try {
        found = await suggest(admin, stats ? `Son 7 günde becerilere göre oylar (notsuz oyların içeriği bilinmiyor, yalnızca hangi alanda sorun olduğunu gösterir):\n${stats}` : "");
      } catch (e) { console.warn("haftalık öz değerlendirme yapılamadı", e instanceof Error ? e.message : e); }
      await note("haftalik", { found, votes: votes?.length ?? 0, at: new Date().toISOString() });
    }
  } catch (e) {
    console.warn("öz bakım hatası", e instanceof Error ? e.message : e);
  }
}

/** Gelişim sayfası için özet: havuz, kategori liderleri ve son çalışmalar. Yalnızca yöneticiye gösterilir. */
export async function growthBoard(admin: SupabaseClient) {
  const [{ data: pool }, { data: scores }, { data: tasks }] = await Promise.all([
    admin.from("model_pool").select("slug, name, vision, active, first_seen").order("first_seen", { ascending: false }).limit(500),
    admin.from("model_scores").select("category, model, score, answers, up, down, fails, ms").neq("category", "*").order("score", { ascending: false }).limit(300),
    admin.from("self_tasks").select("name, last_run, note"),
  ]);
  const names = new Map((pool ?? []).map((p) => [keyOf(p.slug), p.name || p.slug]));
  const lanes = (["genel", "kod", "foto"] as const).map((lane) => ({
    lane,
    top: (scores ?? []).filter((s) => s.category === lane && s.answers >= MIN_ANSWERS).slice(0, 5)
      .map((s) => ({ model: names.get(s.model) ?? s.model, score: Math.round(s.score * 100), answers: s.answers, up: s.up, down: s.down, ms: s.ms })),
    trying: (scores ?? []).filter((s) => s.category === lane && s.answers < MIN_ANSWERS).length,
  }));
  return {
    on: enabled(),
    total: (pool ?? []).filter((p) => p.active).length,
    vision: (pool ?? []).filter((p) => p.active && p.vision).length,
    newest: (pool ?? []).filter((p) => p.active).slice(0, 5).map((p) => ({ name: p.name || p.slug, at: p.first_seen })),
    lanes,
    tasks: Object.fromEntries((tasks ?? []).map((t) => [t.name, { at: t.last_run, note: t.note }])),
  };
}
