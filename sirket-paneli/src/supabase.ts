import { createClient } from "@supabase/supabase-js";

// Herkese açık değerler (yayınlanabilir anahtar). Gizli anahtarlar burada değil, Supabase'in gizli ayarlarında durur.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://hzdgexespetqktkekhco.supabase.co";
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? "sb_publishable_IA1oErZgc-DOm5Vu5TVXVw_FdBT4K-h";

// Davet veya şifre sıfırlama bağlantısından mı gelindi? supabase-js adresi temizlemeden önce okunur.
const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
export const LINK_TYPE: string | null = hash.get("type");
export const LINK_ERROR: string | null = hash.get("error_description");

export const db = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export async function callPanel(action: string) {
  const { data } = await db.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Oturum yok");
  const r = await fetch(`${SUPABASE_URL}/functions/v1/panel-data`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action }),
  });
  if (!r.ok) throw new Error(`Yenileme başarısız (${r.status})`);
  return r.json();
}
