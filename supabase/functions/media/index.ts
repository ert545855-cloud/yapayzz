// Görsel üretimi. Cloudflare anahtarı varsa onu, yoksa anahtarsız Pollinations servisini kullanır.
// Ses gönderilirse (Content-Type: audio/wav) Cloudflare Whisper ile yazıya çevirir; ses saklanmaz.
// Görsel kullanıcının özel klasörüne kaydedilir.
import { createClient } from "npm:@supabase/supabase-js@2";
import { recordMetric } from "../_shared/telemetry.ts";
import { planOf, SONGS } from "../_shared/plan.ts";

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

const MAX_SOUND = 1_400_000; // 16 kHz tek kanal WAV, yaklaşık 43 saniye
async function transcribe(req: Request, user: string) {
  const id = env("CLOUDFLARE_ACCOUNT_ID"), token = env("CLOUDFLARE_API_TOKEN");
  if (!id || !token) return reply({ error: "Bu tarayıcıda sesli konuşma için sitenin Cloudflare anahtarı gerekiyor." }, 503);
  if (Number(req.headers.get("Content-Length") ?? 0) > MAX_SOUND) return reply({ error: "Ses çok uzun. Daha kısa konuşun." }, 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length < 1000 || bytes.length > MAX_SOUND || bytes[0] !== 0x52) return reply({ error: "Ses okunamadı. Yeniden deneyin." }, 400);
  const plan = await planOf(admin, user);
  const { data: allowed, error } = await admin.rpc("consume_voice", { p_user: user, p_limit: plan.messages * 2 });
  if (error) return reply({ error: "Kullanım hakkı okunamadı. Biraz sonra yeniden deneyin." }, 500);
  if (!allowed) return reply({ error: "Bugünkü sesli konuşma hakkınız doldu. Yazarak devam edebilirsiniz." }, 429);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${id}/ai/run/@cf/openai/whisper-large-v3-turbo`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ audio: btoa(s), language: "tr", task: "transcribe", vad_filter: true }), signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  const j = await res?.json().catch(() => null);
  if (typeof j?.result?.text !== "string") {
    console.error("ses çevrilemedi", res?.status, JSON.stringify(j?.errors ?? "").slice(0, 300));
    return reply({ error: "Ses yazıya çevrilemedi. Yeniden deneyin." }, 502);
  }
  const text = j.result.text.replace(/\s+/g, " ").trim();
  // Whisper sessizlikte televizyon altyazısı uydurabiliyor
  return reply({ text: /^(altyaz[ıi]|izlediğiniz için|abone ol|alt yazı)/i.test(text) && text.length < 60 ? "" : text.slice(0, 2000) });
}

/** Gerçek sesle söylenen şarkı. Cloudflare hesabındaki AI Gateway kredisinden ödenir. */
async function sing(input: Record<string, unknown>, user: string) {
  const id = env("CLOUDFLARE_ACCOUNT_ID"), token = env("CLOUDFLARE_API_TOKEN");
  const style = String(input.style ?? "").trim().slice(0, 1500), lyrics = String(input.lyrics ?? "").trim().slice(0, 3400), key = String(input.key ?? "");
  if (!SONGS || !id || !token) return reply({ error: "Gerçek sesle söyletme bu sitede henüz açık değil." }, 503);
  if (!style || !lyrics || !/^[a-f0-9]{16}-\d{1,3}$/.test(key)) return reply({ error: "Şarkı eksik." }, 400);
  const plan = await planOf(admin, user);
  if (!plan.premium) return reply({ error: "Gerçek sesle söyletme Premium üyelere açık." }, 403);
  const { data: allowed, error } = await admin.rpc("consume_song", { p_user: user, p_limit: SONGS });
  if (error) return reply({ error: "Kullanım hakkı okunamadı. Biraz sonra yeniden deneyin." }, 500);
  if (!allowed) return reply({ error: `Bugünkü ${SONGS} şarkı hakkınız doldu. Yarın yenilenir.` }, 429);
  const back = async (message: string) => { await admin.rpc("refund_song", { p_user: user }); return reply({ error: message }, 502); };
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${id}/ai/run`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(135_000),
    body: JSON.stringify({ model: env("SARKI_MODEL") || "minimax/music-2.6", input: { prompt: style, lyrics, is_instrumental: false, lyrics_optimizer: false, format: "mp3" } }),
  }).catch(() => null);
  const j = await res?.json().catch(() => null);
  const url = j?.result?.audio ?? j?.result?.result?.audio;
  if (typeof url !== "string" || !url.startsWith("https://")) {
    console.error("şarkı yapılamadı", res?.status, JSON.stringify(j?.errors ?? j ?? "").slice(0, 300));
    return await back("Şarkı servisi yanıt vermedi. Site yöneticisinin Cloudflare kredisini kontrol etmesi gerekebilir.");
  }
  const sound = await fetch(url, { signal: AbortSignal.timeout(20_000) }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  if (!sound?.byteLength) return await back("Şarkı indirilemedi. Yeniden deneyin.");
  const path = `${user}/uretim/${key}.mp3`;
  const { error: saveError } = await admin.storage.from("dosyalar").upload(path, sound, { contentType: "audio/mpeg", upsert: true });
  if (saveError) { console.error("şarkı kaydedilemedi", saveError.message); return await back("Şarkı kaydedilemedi. Yeniden deneyin."); }
  return reply({ path });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = token && req.method === "POST" ? await admin.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return reply({ error: "Oturumun süresi doldu. Yeniden giriş yapın." }, 401);
  const start=Date.now(),userId=auth.user.id;
  const measured=async(kind:string,provider:string,fn:()=>Promise<Response>)=>{
    try{ const res=await fn(); await recordMetric(admin,userId,{kind,provider,status:res.ok?"ok":res.status===429?"quota":"error",duration_ms:Date.now()-start});return res; }
    catch{await recordMetric(admin,userId,{kind,provider,status:"error",duration_ms:Date.now()-start});return reply({error:"Medya işlemi tamamlanamadı."},500);}
  };
  if (req.headers.get("Content-Type")?.startsWith("audio/")) return measured("voice","cloudflare",()=>transcribe(req,userId));
  const input = await req.json().catch(() => ({}));
  if (input.action === "song") return measured("song","cloudflare",()=>sing(input,userId));
  return measured("image","cloudflare/pollinations",async()=>{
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
});
