# Consilia

Karar vermeden önce danışılan yapay zeka asistanı. Yapay zeka OpenRouter üzerinden ücretsiz modellerle çalışır. Demo modunda örnek yanıt döner.

- **Temalar:** 8 hazır tema, kendi vurgu rengi, yazı boyutu ve yazı tipi. Hesaba kaydedilir.
- **Beceriler:** 15 hazır beceri ve kullanıcının kendi becerileri. Belge Word, sunum PowerPoint, tablo Excel'de açılan CSV olarak iner; grafik sohbetin içinde çizilir.
- **Entegrasyonlar:** Gmail, Google Takvim, Notion, Vikipedi, Merkez Bankası kurları. Hepsi yalnızca okur.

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

Başka bir sağlayıcı kullanacaksanız yalnızca `supabase/functions/chat/index.ts` dosyasındaki `askModel` bölümünü değiştirin.

> Ücretsiz modellerde OpenRouter hesabının tamamı için günde 50 istek sınırı vardır ve bazı sağlayıcılar yazılanları eğitimde kullanabilir. Gerçek kullanıcılar için bakiye yükleyip ücretli model seçin.

> Anahtarı bu depoya, `.env` dosyasına veya uygulama koduna yazmayın. Depo herkese açık.

## Gmail ve Google Takvim'i açma

Bir kez yapılır, sonra her kullanıcı kendi hesabını uygulamadan bağlar.

1. [Google Cloud Console](https://console.cloud.google.com)'da bir proje açın, **Gmail API** ve **Google Calendar API**'yi etkinleştirin.
2. **Google Auth Platform** bölümünde uygulama adını girin, kitleyi **External** seçin. **Test users** listesine kendi Gmail adresinizi ekleyin.
3. **Data Access** bölümüne `gmail.readonly` ve `calendar.readonly` izinlerini ekleyin.
4. **Clients** bölümünde **Web application** türünde istemci oluşturun. Authorized redirect URI tam olarak şu olmalı: `https://consilia.onrender.com/`
5. Verilen iki değeri Supabase'de **Edge Functions > Secrets** bölümüne `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` adlarıyla ekleyin.

Uygulama Google'da test aşamasındayken yalnızca listeye eklenen hesaplar bağlanabilir ve bağlantı 7 günde bir yenilenir. Herkese açmak için Google'ın uygulama doğrulaması gerekir.

Site adresi değişirse `APP_URL` ayarını ve 4. adımdaki adresi güncelleyin.

## Notion

Kurulum gerekmez. Her kullanıcı **Entegrasyonlar > Notion** ekranındaki adımlarla kendi anahtarını girer. Anahtarlar veritabanında şifreli durur. Supabase gizli anahtarı yenilenirse bağlantıların yeniden kurulması gerekir; bunu istemiyorsanız baştan `TOKEN_KEY` adıyla uzun, rastgele bir değer ekleyin.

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
| `src/lib/look.ts` | Temalar ve renkler |
| `src/lib/blocks.ts` | Word, PowerPoint ve tablo dosyaları |
| `src/styles.css` | Düzen |
| `supabase/migrations` | Veritabanı tabloları ve erişim kuralları |
| `supabase/functions/_shared/skills.ts` | Hazır beceriler. Değişince `chat` fonksiyonu da yeniden yayınlanmalı |
| `supabase/functions/chat` | Yapay zekaya giden sunucu fonksiyonu ve kaynaklar |
| `supabase/functions/connections` | Gmail, Takvim ve Notion bağlantıları |

`src/config.ts` içindeki Supabase anahtarı herkese açık türdendir. Verileri veritabanındaki erişim kuralları korur.
