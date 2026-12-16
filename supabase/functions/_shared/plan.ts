// Planlar ve günlük haklar. Sayılar Supabase > Edge Functions > Secrets bölümünden değiştirilebilir.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

const num = (k: string, fallback: number) => Number((Deno.env.get(k) ?? "").trim()) || fallback;
export const PLANS = {
  free: { messages: num("DAILY_LIMIT", 15), images: num("IMAGE_LIMIT", 20) },
  premium: { messages: num("PREMIUM_LIMIT", 100), images: num("PREMIUM_IMAGE_LIMIT", 60) },
};
/** Gerçek sesle şarkı: şarkı başına ücretli olduğu için kapalı gelir, yalnızca Premium üyelere açılır. */
export const SONGS = num("SARKI_LIMIT", 0);
export interface Plan { premium: boolean; until: string | null; messages: number; images: number }

export async function planOf(db: SupabaseClient, user: string): Promise<Plan> {
  const { data, error } = await db.from("subscriptions").select("until").eq("user_id", user).maybeSingle();
  if (error) console.error("abonelik okunamadı", error.message);
  const premium = Boolean(data) && (!data!.until || Date.parse(data!.until) > Date.now());
  return { premium, until: premium ? data!.until : null, ...PLANS[premium ? "premium" : "free"] };
}

/** YONETICI ayarındaki onaylanmış e-postalar yönetici sayılır. */
export const isBoss = (u: { email?: string; email_confirmed_at?: string }) =>
  Boolean(u.email && u.email_confirmed_at) && (Deno.env.get("YONETICI") ?? "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean).includes(u.email!.toLowerCase());
