# Şirket Paneli

SwipeUp, Consilia (yapayzz), Club Empire ve Panama'yı tek ekranda gösteren küçük panel.

- **Arayüz:** React + Vite + TypeScript, Hostinger'da panel.swipeverse.net (swipeverse.net alt alan adı).
- **Veritabanı ve giriş:** SwipeUp Supabase projesi (Consilia ile aynı yapı, bu depoda ayrı klasör), yalnızca `public.panel_*` tabloları ve Supabase Auth.
- **Veri toplama:** `supabase/functions/panel-data` Edge Function. Saatte bir (pg_cron) ve paneldeki "Yenile" ile çalışır.
- **Yetki:** Yalnızca `panel_admins` tablosundaki e-posta girebilir.

## Bağlantı durumu

| Kaynak | Durum | Gerekli gizli ayar (panel-data fonksiyonu) |
| --- | --- | --- |
| Consilia sayıları | Otomatik | Yok (Vault'ta) |
| Club Empire sağlık kontrolü | Otomatik | Yok (herkese açık) |
| GitHub açık PR (herkese açık depolar) | Otomatik | Yok |
| GitHub özel SwipeUp deposu | Anahtar bekliyor | `GITHUB_TOKEN` (yalnızca okuma) |
| Render servis durumu | Anahtar bekliyor | `RENDER_API_KEY` |
| Metricool takipçiler | Anahtar bekliyor | `METRICOOL_TOKEN` (Metricool Advanced plan gerekir) |
| Club Empire oyuncu sayıları | Bağlı değil | Oyunun Supabase projesi başka bir hesapta |
| SwipeUp kullanıcı sayıları | Bağlı değil | SwipeUp sunucusuna salt okunur panel uç noktası gerekir |

Gizli ayarlar: Supabase > SwipeUp projesi > Edge Functions > Secrets. Hiçbir anahtar bu depoda yoktur.

## Giriş

Davet e-postasındaki bağlantı panelin adresine dönebilsin diye Supabase > Authentication > URL Configuration > Redirect URLs listesinde `https://panel.swipeverse.net/**` olmalı.

## Yerelde çalıştırma

```
npm ci
npm run dev
```
