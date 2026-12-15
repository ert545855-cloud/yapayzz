# Consilia

Karar vermeden önce danışılan yapay zeka asistanı. Giriş, kayıt, şifre yenileme, sohbet geçmişi, açık ve koyu görünüm hazır. Yapay zeka OpenRouter üzerinden ücretsiz modellerle çalışır. Anahtar yoksa ve demo modunda örnek yanıt döner.

## Bilgisayarda çalıştırma

```bash
npm install
npm run dev
```

## Yapay zekayı bağlama

1. [OpenRouter](https://openrouter.ai) üzerinden bir API anahtarı alın.
2. Supabase'de `consilia` projesini açın: **Edge Functions > Secrets**.
3. `OPENROUTER_API_KEY` adıyla anahtarı ekleyin.

Anahtarın çalışıp çalışmadığını görmek için [durum adresini](https://sdauprnbqfdikkrbcdcj.supabase.co/functions/v1/chat) açın. `hazir_ucretsiz` veya `hazir` yazıyorsa bağlıdır.

Kod değişikliği gerekmez. İsteğe bağlı ayarlar aynı yere eklenir:

| Ad | Ne yapar | Boşsa |
| --- | --- | --- |
| `MODEL_HIZLI` | "Hızlı" modelleri, virgülle en fazla 3 | Muse Ember (ücretsiz) |
| `MODEL_DERIN` | "Derin" modelleri, virgülle en fazla 3 | Nemotron 3 Ultra (ücretsiz) |
| `DAILY_LIMIT` | Kişi başı günlük mesaj | 15 |
| `SYSTEM_PROMPT` | Asistanın karakteri | Consilia metni (`index.ts`) |

Başka bir sağlayıcı kullanacaksanız yalnızca `supabase/functions/chat/index.ts` dosyasındaki 5. adımı değiştirin.

> Ücretsiz modellerde OpenRouter hesabının tamamı için günde 50 istek sınırı vardır ve bazı sağlayıcılar yazılanları eğitimde kullanabilir. Gerçek kullanıcılar için bakiye yükleyip ücretli model seçin.

> Anahtarı bu depoya, `.env` dosyasına veya uygulama koduna yazmayın. Depo herkese açık.

## Yayına almadan önce

Supabase'de **Authentication** bölümünde:

- **URL Configuration:** Site URL alanına uygulamanızın adresini yazın. Yazılmazsa e-postadaki bağlantılar yanlış yere gider.
- **SMTP:** Kendi e-posta servisinizi bağlayın. Supabase'in hazır e-postası yalnızca deneme içindir ve başka kullanıcılara ulaşmaz.

## Dosyalar

| Yer | İçerik |
| --- | --- |
| `src/components` | Ekranlar |
| `src/components/Mark.tsx` | Logo. Değiştirmek için bu dosya ve `public/favicon.svg` yeterli |
| `src/lib/backend.ts` | Supabase bağlantısı ve demo modu |
| `src/styles.css` | Renkler ve görünüm |
| `supabase/migrations` | Veritabanı tabloları ve erişim kuralları |
| `supabase/functions/chat` | Yapay zekaya giden sunucu fonksiyonu |

`src/config.ts` içindeki Supabase anahtarı herkese açık türdendir. Verileri veritabanındaki erişim kuralları korur.
