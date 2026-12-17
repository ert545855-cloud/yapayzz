// Geri bildirimden öğrenme.
// 1. Kişisel: beğenilmeyen yanıta yazılan not, kullanıcının hafızasına tercih olarak eklenir.
// 2. Genel: notlar birikince yapay zeka kural önerir; yönetici onaylarsa bütün sohbetlere uygulanır.
// Öneri çıkarılırken yalnızca kullanıcıların yazdığı notlar okunur, sohbetlerin içeriği okunmaz.
import { createClient } from "npm:@supabase/supabase-js@2";
import { isBoss } from "../_shared/plan.ts";
import { suggest } from "../_shared/review.ts";
import { growthBoard } from "../_shared/growth.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => reply({ error }, status);
const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const ENOUGH = 5; // bu kadar okunmamış not birikince kendiliğinden öneri çıkarılır
const MAX_RULES = 12;
const PREFERENCE: Record<string, string> = { "Çok uzun": "Kısa yanıt istiyor.", "Çok kısa": "Ayrıntılı yanıt istiyor." };

async function vote(user: string, input: Record<string, unknown>) {
  const id = text(input.message_id, 36);
  if (!/^[0-9a-f-]{36}$/i.test(id) || ![1, 0, -1].includes(input.vote as number)) return fail(400, "Geri bildirim eksik.");
  const { data: message } = await admin.from("messages").select("id, meta, conversations!inner(user_id)").eq("id", id).eq("role", "assistant").eq("conversations.user_id", user).maybeSingle();
  if (!message) return fail(404, "Bu yanıt bulunamadı. Sohbeti yeniden açıp deneyin.");
  if (input.vote === 0) {
    await admin.from("feedback").delete().eq("message_id", id).eq("user_id", user);
    return reply({ ok: true });
  }
  const bad = input.vote === -1;
  const reason = bad ? text(input.reason, 40) : "", note = bad ? text(input.note, 300) : "";
  const { error } = await admin.from("feedback").upsert({
    message_id: id, user_id: user, vote: input.vote, reason, note, skill: message.meta?.skill ?? null, model: message.meta?.model ?? null, reviewed: !bad || !(reason || note),
  });
  if (error) { console.error("geri bildirim", error.message); return fail(500, "Geri bildirim kaydedilemedi. Yeniden deneyin."); }

  // Kişisel ders
  let learned = "";
  const lesson = input.remember === false ? "" : note || PREFERENCE[reason] || "";
  if (bad && lesson) {
    const { data: profile } = await admin.from("profiles").select("settings").eq("id", user).maybeSingle();
    if (profile?.settings?.memoryOff !== true) {
      const content = `Yanıt tercihi: ${lesson}`.slice(0, 300);
      const { data: same } = await admin.from("memories").select("id").eq("user_id", user).eq("content", content).limit(1);
      if (same?.length || !(await admin.from("memories").insert({ user_id: user, content })).error) learned = content;
    }
  }
  if (bad && (reason || note)) {
    const { count } = await admin.from("feedback").select("message_id", { count: "exact", head: true }).eq("vote", -1).eq("reviewed", false);
    const { count: waiting } = await admin.from("improvements").select("id", { count: "exact", head: true }).eq("status", "pending");
    // deno-lint-ignore no-explicit-any
    if ((count ?? 0) >= ENOUGH && (waiting ?? 0) < 10) (globalThis as any).EdgeRuntime?.waitUntil(suggest(admin).catch((e) => console.error("öneri çıkarılamadı", e instanceof Error ? e.message : e)));
  }
  return reply({ ok: true, learned });
}

async function board() {
  const [{ data: votes }, { data: rules }, growth] = await Promise.all([
    admin.from("feedback").select("vote, reason, note, skill, reviewed, created_at").order("created_at", { ascending: false }).limit(1000),
    admin.from("improvements").select("id, rule, why, status").in("status", ["pending", "active"]).order("created_at", { ascending: false }),
    growthBoard(admin).catch(() => null),
  ]);
  const by = new Map<string, { name: string; good: number; bad: number }>();
  for (const v of votes ?? []) {
    const name = v.skill ?? "Genel sohbet";
    const row = by.get(name) ?? { name, good: 0, bad: 0 };
    if (v.vote > 0) row.good++; else row.bad++;
    by.set(name, row);
  }
  return reply({
    skills: [...by.values()].sort((a, b) => b.bad - a.bad || b.good - a.good),
    notes: (votes ?? []).filter((v) => v.note || v.reason).slice(0, 30).map(({ reason, note, skill, created_at }) => ({ reason, note, skill, created_at })),
    waiting: (votes ?? []).filter((v) => v.vote < 0 && !v.reviewed).length, enough: ENOUGH, rules: rules ?? [], growth,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail(405, "Bu adres yalnızca uygulama içindir.");
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return fail(401, "Oturumun süresi doldu. Yeniden giriş yapın.");
  const input = await req.json().catch(() => ({}));
  if (input.action === "vote") return await vote(auth.user.id, input);

  if (!isBoss(auth.user)) return fail(403, "Bu işlem yalnızca site yöneticisine açık.");
  switch (input.action) {
    case "board": return await board();
    case "suggest":
      try { return reply({ found: await suggest(admin) }); } catch (e) {
        console.error("öneri çıkarılamadı", e instanceof Error ? e.message : e);
        return fail(502, "Yapay zeka şu an öneri çıkaramadı. Birkaç dakika sonra yeniden deneyin.");
      }
    case "add":
    case "decide": {
      const rule = text(input.rule, 240), active = input.action === "add" || input.status === "active";
      if (active) {
        const { count } = await admin.from("improvements").select("id", { count: "exact", head: true }).eq("status", "active");
        if ((count ?? 0) >= MAX_RULES) return fail(400, `En fazla ${MAX_RULES} kural açık olabilir. Önce birini kaldırın.`);
      }
      if (input.action === "add" && !rule) return fail(400, "Kuralı yazın.");
      const { error } = input.action === "add" ? await admin.from("improvements").insert({ rule, why: "Yönetici ekledi.", status: "active" })
        : await admin.from("improvements").update({ status: active ? "active" : "rejected" }).eq("id", text(input.id, 36));
      return error ? fail(500, "Kural kaydedilemedi. Yeniden deneyin.") : await board();
    }
  }
  return fail(400, "Bilinmeyen işlem.");
});
