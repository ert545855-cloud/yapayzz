// Görsel üretimi. Cloudflare anahtarı varsa onu, yoksa anahtarsız Pollinations servisini kullanır.
// Görsel kullanıcının özel klasörüne kaydedilir.
import { createClient } from "npm:@supabase/supabase-js@2";
import { planOf } from "../_shared/plan.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const SIZE: Record<string, [number, number]> = { kare: [1024, 1024], yatay: [1216, 704], dikey: [704, 1216] };

async function cloudflare(prompt: string) {
  const id = env("CLOUDFLARE_ACCOUNT_ID"), token = env("CLOUDFLARE_API_TOKEN");
  if (!id || !token) return null;
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${id}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: prompt.slice(0, 2000), steps: 6 }), signal: AbortSignal.timeout(45_000),
  }).catch(() => null);
  const j = await res?.json().catch(() => null);
  if (!j?.result?.image) { console.error("cloudflare görsel vermedi", res?.status, JSON.stringify(j?.errors ?? "").slice(0, 300)); return null; }
  return Uint8Array.from(atob(j.result.image), (c) => c.charCodeAt(0));
}

async function pollinations(url: string) {
  const res = await fetch(url, { headers: { Accept: "image/*" }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
  if (!res?.ok || !res.headers.get("content-type")?.startsWith("image/")) { await res?.body?.cancel(); console.log("pollinations sırada", res?.status); return null; }
  return new Uint8Array(await res.arrayBuffer());
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = token && req.method === "POST" ? await admin.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return reply({ error: "Oturumun süresi doldu. Yeniden giriş yapın." }, 401);
  const input = await req.json().catch(() => ({}));
  const prompt = String(input.prompt ?? "").trim().slice(0, 1500);
  const path = `${auth.user.id}/uretim/${String(input.key ?? "")}.jpg`;
  if (!prompt || !/^[a-f0-9]{16}-\d{1,3}$/.test(String(input.key))) return reply({ error: "Görsel tarifi eksik." }, 400);

  const plan = await planOf(admin, auth.user.id);
  const { data: allowed, error } = await admin.rpc("consume_image", { p_user: auth.user.id, p_limit: plan.images });
  if (error) return reply({ error: "Kullanım hakkı okunamadı. Biraz sonra yeniden deneyin." }, 500);
  if (!allowed) return reply({ error: `Bugünkü ${plan.images} görsel hakkınız doldu. Yarın yenilenir.` }, 429);

  const [w, h] = SIZE[input.ratio] ?? SIZE.kare;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 900))}?width=${w}&height=${h}&seed=${seed}`;
  const bytes = await cloudflare(prompt) ?? await pollinations(url);
  // Ortak sunucunun sırası doluysa kullanıcının tarayıcısı kendi sırasıyla alır
  if (!bytes) return reply({ external: url });
  const type = bytes[0] === 0x89 ? "image/png" : bytes[0] === 0x52 ? "image/webp" : "image/jpeg";
  const { error: saveError } = await admin.storage.from("dosyalar").upload(path, bytes, { contentType: type, upsert: true });
  if (saveError) { console.error("görsel kaydedilemedi", saveError.message); return reply({ error: "Görsel kaydedilemedi. Yeniden deneyin." }, 500); }
  return reply({ path });
});
