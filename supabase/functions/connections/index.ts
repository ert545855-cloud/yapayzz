// Entegrasyon bağlantıları: Google (Gmail ve Takvim, yalnızca okuma) ve Notion.
// Google için iki gizli ayar gerekir: GOOGLE_CLIENT_ID ve GOOGLE_CLIENT_SECRET. Ayrıntı README'de.

import { createClient } from "npm:@supabase/supabase-js@2";
import { b64, seal, unseal } from "../_shared/vault.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const APP = (env("APP_URL") || "https://consilia.onrender.com").replace(/\/$/, "") + "/";
const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/calendar.readonly"];
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => reply({ error }, status);
const url64 = (b: Uint8Array) => b64(b).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const wait = () => AbortSignal.timeout(10_000);

async function store(user: string, provider: string, account: string, value: unknown) {
  const { error } = await admin.from("connections").upsert({
    user_id: user, provider, account: account.slice(0, 120), secret: await seal(value, `${user}:${provider}`), created_at: new Date().toISOString(),
  });
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail(405, "Bu adres yalnızca uygulama içindir.");
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return fail(401, "Oturumun süresi doldu. Yeniden giriş yapın.");
  const user = auth.user.id;
  const input = await req.json().catch(() => ({}));
  const google = Boolean(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET"));

  try {
    switch (input.action) {
      case "status": {
        const { data } = await admin.from("connections").select("provider, account").eq("user_id", user);
        return reply({ ready: { google, notion: true }, connected: data ?? [] });
      }

      case "google_start": {
        if (!google) return fail(503, "Google bağlantısı henüz kurulmadı. Site yöneticisinin Google anahtarlarını eklemesi gerekiyor.");
        const state = url64(crypto.getRandomValues(new Uint8Array(24)));
        const verifier = url64(crypto.getRandomValues(new Uint8Array(48)));
        const challenge = url64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
        const { error } = await admin.rpc("oauth_begin", { p_user: user, p_state: state, p_verifier: verifier });
        if (error) throw error;
        const p = new URLSearchParams({
          client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: APP, response_type: "code", scope: SCOPES.join(" "),
          access_type: "offline", prompt: "consent", state, code_challenge: challenge, code_challenge_method: "S256",
        });
        return reply({ url: `https://accounts.google.com/o/oauth2/v2/auth?${p}` });
      }

      case "google_finish": {
        // state yalnızca akışı başlatan kullanıcıda ve bir kez geçerlidir
        const { data: verifier } = await admin.rpc("oauth_finish", { p_user: user, p_state: String(input.state ?? "") });
        if (!verifier) return fail(400, "Google bağlantısının süresi doldu. Yeniden bağlanın.");
        const res = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          body: new URLSearchParams({
            grant_type: "authorization_code", code: String(input.code ?? ""), code_verifier: verifier, redirect_uri: APP,
            client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"),
          }),
          signal: wait(),
        });
        const t = await res.json();
        if (!t.refresh_token) {
          console.error("google jeton vermedi", res.status, t.error);
          return fail(502, "Google bağlantısı tamamlanamadı. Yeniden deneyin.");
        }
        if (SCOPES.some((s) => !String(t.scope).split(" ").includes(s))) {
          return fail(400, "Gmail ve Takvim için okuma izninin ikisini de işaretlemeniz gerekiyor. Yeniden bağlanın.");
        }
        const me = await (await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
          headers: { Authorization: `Bearer ${t.access_token}` }, signal: wait(),
        })).json();
        await store(user, "google", me.emailAddress ?? "Google hesabı", { refresh: t.refresh_token, access: t.access_token, expires: Date.now() + t.expires_in * 1000 });
        return reply({ ok: true });
      }

      case "notion_connect": {
        const key = String(input.token ?? "").trim();
        if (!/^(ntn_|secret_)[A-Za-z0-9_-]{20,200}$/.test(key)) return fail(400, "Bu bir Notion anahtarına benzemiyor. Anahtar ntn_ ile başlar.");
        const res = await fetch("https://api.notion.com/v1/users/me", {
          headers: { Authorization: `Bearer ${key}`, "Notion-Version": "2022-06-28" }, signal: wait(),
        });
        if (res.status === 401) return fail(400, "Notion bu anahtarı kabul etmedi. Yeniden kopyalayıp deneyin.");
        if (!res.ok) return fail(502, "Notion şu an yanıt vermiyor. Biraz sonra deneyin.");
        const me = await res.json();
        await store(user, "notion", me.bot?.workspace_name ?? me.name ?? "Notion", { token: key });
        return reply({ ok: true });
      }

      case "disconnect": {
        const provider = input.provider === "notion" ? "notion" : "google";
        const { data } = await admin.from("connections").delete().eq("user_id", user).eq("provider", provider).select("secret").maybeSingle();
        if (data && provider === "google") {
          // Google tarafındaki izni de kaldır
          await unseal<{ refresh: string }>(data.secret, `${user}:google`)
            .then((s) => fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: s.refresh }), signal: wait() }))
            .catch((e) => console.error("google izni kaldırılamadı", e.message));
        }
        return reply({ ok: true });
      }
    }
    return fail(400, "Bilinmeyen işlem.");
  } catch (e) {
    console.error("bağlantı hatası", input.action, e instanceof Error ? e.message : JSON.stringify(e));
    return fail(502, "İşlem tamamlanamadı. Biraz sonra yeniden deneyin.");
  }
});
