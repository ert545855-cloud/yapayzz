// Bu iki değer herkese açık olabilir: verileri Supabase'deki erişim kuralları (RLS) korur.
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://sdauprnbqfdikkrbcdcj.supabase.co";
export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_KEY || "sb_publishable_0TGC6q60JnWHyTALc8m8Gw_HpMW7dNM";

// Tanıtım sürümü: hesap açma kapalı, hiçbir veri gönderilmez.
export const DEMO_ONLY = import.meta.env.MODE === "demo";
