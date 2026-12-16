// Kullanıcının planı ve günlük kullanımı. Yönetici (YONETICI ayarındaki e-postalar) buradan Premium verir ve kaldırır.
// Ayarlar: YONETICI = e-posta,e-posta   PREMIUM_FIYAT = "199 TL / ay"   ODEME_LINKI = https://...
import { createClient } from "npm:@supabase/supabase-js@2";
import { planOf, PLANS } from "../_shared/plan.ts";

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail(405, "Bu adres yalnızca uygulama içindir.");
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return fail(401, "Oturumun süresi doldu. Yeniden giriş yapın.");
  const { id, email, email_confirmed_at } = auth.user;
  const boss = Boolean(email && email_confirmed_at) && env("YONETICI").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean).includes(email!.toLowerCase());
  const input = await req.json().catch(() => ({}));

  if (input.action === "status") {
    const [plan, { data: used }] = await Promise.all([
      planOf(admin, id),
      admin.from("usage_daily").select("count, images").eq("user_id", id).eq("day", new Date().toISOString().slice(0, 10)).maybeSingle(),
    ]);
    const link = env("ODEME_LINKI");
    return reply({
      premium: plan.premium, until: plan.until, limits: PLANS, used: { messages: used?.count ?? 0, images: used?.images ?? 0 },
      price: env("PREMIUM_FIYAT").slice(0, 40), link: /^https:\/\//.test(link) ? link : "", admin: boss,
    });
  }

  if (!boss) return fail(403, "Bu işlem yalnızca site yöneticisine açık.");
  const target = typeof input.email === "string" ? input.email.trim().slice(0, 200) : "";
  switch (input.action) {
    case "list": {
      const { data, error } = await admin.rpc("list_premium");
      return error ? fail(500, "Liste okunamadı. Yeniden deneyin.") : reply({ members: data ?? [] });
    }
    case "grant": {
      const months = input.months === null ? null : Number(input.months);
      if (!target || (months !== null && ![1, 3, 12].includes(months))) return fail(400, "E-posta ve süre seçin.");
      const { data, error } = await admin.rpc("grant_premium", { p_email: target, p_months: months });
      if (error) { console.error("premium verilemedi", error.message); return fail(500, "Premium verilemedi. Yeniden deneyin."); }
      return data ? reply({ ok: true }) : fail(404, "Bu e-postayla onaylanmış bir hesap yok. Önce kayıt olup e-postasını onaylamalı.");
    }
    case "revoke": {
      const { data, error } = await admin.rpc("revoke_premium", { p_email: target });
      return error || !data ? fail(400, "Bu hesapta Premium yok.") : reply({ ok: true });
    }
  }
  return fail(400, "Bilinmeyen işlem.");
});
