# Consilia

Karar vermeden önce danışılan yapay zeka asistanı. Yapay zeka OpenRouter üzerinden ücretsiz modellerle çalışır. Demo modunda örnek yanıt döner.

- **Temalar:** 8 hazır tema, kendi vurgu rengi, yazı boyutu ve yazı tipi. Hesaba kaydedilir.
- **Beceriler:** 38 hazır beceri (kod, derin düşünme, araştırma, öğretme dahil) ve kullanıcının kendi becerileri. Görsel, müzikli kısa video, çalışan web uygulaması, Word belgesi, PowerPoint sunumu, tablo ve grafik üretir.
- **Dosyalar:** PDF, Word, Excel, PowerPoint, yazı ve fotoğraf. Metin tarayıcıda okunur, dosyanın aslı yüklenmez; fotoğraflar küçültülüp kullanıcının özel klasörüne konur.
- **Danışma kurulu:** Üç model birbirinden habersiz yanıt verir, sonuç tek karara dönüşür. 4 mesaj hakkı kullanır.
- **Projeler, hafıza, sohbet paylaşma, sesli yazma ve okuma, ana ekrana yükleme.**
- **Eklentiler:** Gmail, Takvim, Drive, Notion, GitHub, Todoist, Airtable, Linear, haberler, hava durumu, döviz, kripto, Vikipedi, arXiv, Stack Overflow. Hepsi yalnızca okur.

## Consilia 2.0 çalışma alanı (geliştirme dalı)
- Studio: doğrudan görsel üretimi, bu cihazdaki galeri indeksi, yerel görsel filtreleri, grafik düzenleyici (CSV, SVG, PNG), Word/PDF belge editörü, sahne animasyon düzenleyici, sandbox HTML önizleme ve mevcut belge/video/müzik araçlarına erişim.
- Sistem durumu: mevcut oturumun ölçümleri, kişisel plan kullanımı ve sağlayıcı durum kontrolü (global telemetri değildir).
- İsteğe bağlı bağımsız metin yedeği: Supabase Secrets içinde AI_BACKUP_ENABLED=true, GROQ_API_KEY, GROQ_MODEL ve isteğe bağlı GROQ_MAX_OUTPUT (varsayılan 4096). Sağlayıcıdaki harcama limitini ayrıca ayarlayın. Anahtar eklenmedikçe yedek çalışmaz. Kullanıcıya veri işleme sağlayıcısının değişebileceğini bildirin; fotoğraflar, dosyalar, kaynaklar, proje, hafıza, seçili modeller ve danışma kurulu otomatik olarak yedeğe gönderilmez.
- Gerçek üretken video, AI nesne silme, sunucu çapında maliyet ve telemetri ayrı entegrasyon gerektirir.
- Video stüdyosundaki mevcut araç sahne animasyonu üretir; gerçek metinden video modeli değildir.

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
| `MODEL_HIZLI` | "Hızlı" modelleri, virgülle en fazla 3 | Gemma 4, GLM 5.3, Nemotron VL (ücretsiz) |
| `MODEL_DERIN` | "Derin" modelleri | GLM 5.3, Nemotron 3 Ultra (ücretsiz) |
| `MODEL_KOD`, `MODEL_KOD_DERIN` | Kod ve uygulama modelleri | GLM 5.3, Nemotron 3 Ultra (ücretsiz) |
| `MODEL_FOTO` | Fotoğraf okuyan modeller | Gemma 4, Nemotron VL (ücretsiz) |
| `MODEL_KURUL` | Danışma kurulunun üyeleri | Gemma 4, Nemotron 3 Ultra, GLM 5.3 |
| `EK_MODELLER` | Premium üyelerin seçebileceği ek modeller: `Consilia Saga=openai/...`. Bakiye harcar | Yok |
| `TAVILY_API_KEY` | İnternet aramasını açar. [tavily.com](https://tavily.com) ayda 1.000 ücretsiz arama verir | Arama kapalı |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Görselleri Cloudflare Workers AI çizer, sıra beklenmez | Pollinations: kişi başı 45 saniyede bir görsel |
| `SARKI_LIMIT` | Premium üyelere günde bu kadar şarkıyı gerçek sesle söyletme hakkı. MiniMax Music 2.6, şarkı başına 0,15 dolar, Cloudflare AI Gateway kredisinden düşer | 0 (kapalı) |
| `IMAGE_LIMIT` | Kişi başı günlük görsel | 20 |
| `DAILY_LIMIT` | Ücretsiz planda günlük mesaj | 15 |
| `PREMIUM_LIMIT`, `PREMIUM_IMAGE_LIMIT` | Premium planda günlük mesaj ve görsel | 100, 60 |
| `YONETICI` | Premium verip kaldırabilen e-postalar, virgülle | Kimse |
| `PREMIUM_FIYAT` | Planlar sayfasında yazan fiyat, örneğin `199 TL / ay` | "Fiyat yakında" |
| `ODEME_LINKI` | "Premium'a geç" düğmesinin açtığı `https://` ödeme sayfası | Satış kapalı |
| `SYSTEM_PROMPT` | Asistanın karakteri | Consilia metni (`index.ts`) |

Başka bir sağlayıcı kullanacaksanız yalnızca `supabase/functions/chat/index.ts` dosyasındaki `askModel` bölümünü değiştirin.

> Ücretsiz modellerde OpenRouter hesabının tamamı için günde 50 istek sınırı vardır ve bazı sağlayıcılar yazılanları eğitimde kullanabilir. Gerçek kullanıcılar için bakiye yükleyip ücretli model seçin.

> Anahtarı bu depoya, `.env` dosyasına veya uygulama koduna yazmayın. Depo herkese açık.

## Abonelikler ve model adları

- Kullanıcı modelleri **Consilia Nota, Verso, Canto ve Epos** (küçükten büyüğe: not, dize, şiir bölümü, destan) adlarıyla görür. Arkadaki modeller `supabase/functions/chat/index.ts` içindeki `CHOICES` listesindedir.
- Ayarlar > Hesap bölümünde modellerin başka şirketlerin modelleri üzerinde çalıştığı yazar. Bu satırı kaldırmayın: kullanıcı verisinin kime gittiği bilinmelidir.
- `YONETICI` ayarındaki hesap **Planlar** sayfasında üye e-postasıyla Premium verir veya kaldırır. Süre bitince hesap kendiliğinden ücretsiz plana döner.
- Ödeme sonrası Premium elle açılır. Ödeme kuruluşundan otomatik bildirim almak için ayrı bir bağlantı yazılmalıdır.

## Güncel bilgi, tablolar, şarkı ve PDF

- **Kaynak seçimi:** Hava, döviz, kripto, haber ve bağlı uygulamalar mesajdan tanınır. Bunların dışında model gerekli görürse `<ara>` ile arama ister; bu, OpenRouter'da ikinci bir istek harcar ama kullanıcıdan tek hak düşer.
- **Tablolar:** Excel ve CSV'nin tamamı saklanır (en fazla 1 milyon karakter). Modele yalnızca başı gider; hesabı tarayıcıda çalışan Python (pandas) tablonun tamamıyla yapar.
- **Şarkı:** Besteyi `src/lib/song.ts` tarayıcıda hesaplar, hiçbir servise gitmez. Gerçek ses için `SARKI_LIMIT` gerekir.
- **PDF:** `src/lib/pdf.ts` tarayıcıda üretir.

## Sesli konuşma

- Boş yazı kutusundaki ses düğmesi karşılıklı konuşmayı açar: dinler, kısa yanıtı sesli okur, yeniden dinler. `/?konus=1` adresi doğrudan bu ekranı açar (Siri kestirmesi için).
- Chrome ve Edge tarayıcının kendi ses tanımasını kullanır. iPhone'da ve tanıması olmayan tarayıcılarda ses `media` fonksiyonuna gider, Cloudflare Whisper yazıya çevirir ve saklanmaz. Bunun için `CLOUDFLARE_*` anahtarları gerekir.
- Her soru 1 mesaj hakkı kullanır. Okuma sesi cihazın Türkçe sesidir.

## Geri bildirimden öğrenme

- **Kişiye özel:** Beğenilmeyen yanıta yazılan not, o kullanıcının hafızasına "Yanıt tercihi" olarak eklenir ve sonraki yanıtlarda uygulanır. Ayarlar > Öğrenme bölümünden silinir.
- **Herkes için:** Beş not birikince yapay zeka en fazla üç kural önerir. Yönetici **Gelişim** sayfasında onaylamadan hiçbir kural uygulanmaz. Öneri için yalnızca kullanıcıların yazdığı notlar okunur, sohbetler okunmaz.
- **Kod:** Yapılan uygulama açılışta hata verirse bir kez kendiliğinden düzeltilir.
- Modelin kendisi eğitilmez; öğrenilenler her yanıtta talimat olarak eklenir.

## Gmail, Takvim ve Drive'ı açma

Bir kez yapılır, sonra her kullanıcı kendi hesabını uygulamadan bağlar.

1. [Google Cloud Console](https://console.cloud.google.com)'da bir proje açın, **Gmail API**, **Google Calendar API** ve **Google Drive API**'yi etkinleştirin.
2. **Google Auth Platform** bölümünde uygulama adını girin, kitleyi **External** seçin. **Test users** listesine kendi Gmail adresinizi ekleyin.
3. **Data Access** bölümüne `gmail.readonly`, `calendar.readonly` ve `drive.readonly` izinlerini ekleyin.
4. **Clients** bölümünde **Web application** türünde istemci oluşturun. Authorized redirect URI tam olarak şu olmalı: `https://consilia.onrender.com/`
5. Verilen iki değeri Supabase'de **Edge Functions > Secrets** bölümüne `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` adlarıyla ekleyin.

Uygulama Google'da test aşamasındayken yalnızca listeye eklenen hesaplar bağlanabilir ve bağlantı 7 günde bir yenilenir. Herkese açmak için Google'ın uygulama doğrulaması gerekir.

Site adresi değişirse `APP_URL` ayarını ve 4. adımdaki adresi güncelleyin.

## Notion, GitHub, Todoist, Airtable, Linear

Kurulum gerekmez. Her kullanıcı **Eklentiler** ekranındaki adımlarla kendi anahtarını girer. Anahtarlar veritabanında şifreli durur. Supabase gizli anahtarı yenilenirse bağlantıların yeniden kurulması gerekir; bunu istemiyorsanız baştan `TOKEN_KEY` adıyla uzun, rastgele bir değer ekleyin.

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
| `supabase/functions/connections` | Eklenti bağlantıları |
| `supabase/functions/media` | Görsel üretimi |
| `supabase/functions/plan` | Planlar ve üye yönetimi |
| `supabase/functions/learn` | Geri bildirim ve öğrenilen kurallar |
| `src/lib/film.ts` | Video ve müzik motoru |

Sunucu fonksiyonları Supabase'e bu depodaki belirli bir sürümden yayınlanır: `import "https://raw.githubusercontent.com/ert545855-cloud/yapayzz/<sürüm>/supabase/functions/chat/index.ts"`.

`src/config.ts` içindeki Supabase anahtarı herkese açık türdendir. Verileri veritabanındaki erişim kuralları korur.

## Consilia 2.1 — üretken medya, bilgi bankası ve gözlem

### Kurulum / yayın sırası
1. Yeni SQL migration'ı önce test veritabanına uygula. `npm ci && node tests/db/migration.mjs` ile izole PostgreSQL davranış testini çalıştır.
2. Supabase Edge Functions: `ai-studio`, `chat`, `media` fonksiyonlarını güncelle (mevcut JWT doğrulama ayarlarını koru; yeni fonksiyon Supabase Auth üzerinden kullanıcıyı ayrıca doğrular). Sonra web uygulamasını yayınla.
3. Ücretli üretim ilk kurulumda kapalıdır. Admin, Supabase Secrets bölümünde `FAL_KEY` (sunucu anahtarı), `STUDIO_AI_ENABLED=true`, `STUDIO_DAILY_BUDGET_USD`, `STUDIO_USER_DAILY_LIMIT`, `STUDIO_VIDEO_USD`, `STUDIO_BACKGROUND_USD`, `STUDIO_OBJECT_USD` değerlerini yalnızca sağlayıcının güncel fiyatını ve hesap harcama sınırını doğruladıktan sonra tanımlamalıdır. Bu değerler yoksa hiçbir ücretli istek gitmez. Üretken medya Premium/yönetici hesaplarıyla sınırlıdır; her işin tahmini bedeli UTC günü bütçesinde atomik olarak rezerve edilir. Rezerv bir faturanın kanıtı değildir; sağlayıcı tarafındaki harcama limitini ayrıca ayarla. Üretim fotoğraf/prompt gönderimini kullanıcı açıkça onaylar.
4. Gerçek fal.ai üretim entegrasyonu: Wan v2.6 T2V (720p, 5 sn), BiRefNet (transparan PNG), FLUX.1 Kontext Pro (metinle hedeflenen nesneyi kaldırma). İş durumu veritabanında tutulur, tekrar gönderim yapılmaz; tamamlanan dosya özel Storage bucket'a kopyalanıp süreli imzalı bağlantıyla açılır. İsteğe bağlı otomatik arşivleme: `STUDIO_WEBHOOK_ENABLED=true` ve `FAL_WEBHOOK_USER_ID` (fal hesabının doğrulanmış webhook kullanıcı kimliği) ayarlanır. Bu durumda ai-studio için gateway JWT doğrulaması kapatılarak callback erişimine izin verilir; diğer çağrılar fonksiyon içinde Supabase Auth ile doğrulanmaktadır. Callback, fal JWKS Ed25519 imzasını, zaman damgasını, hesap kimliğini ve iş kimliğini doğrulamadan hiçbir sonucu kabul etmez. Callback kapalıyken tarayıcı polling’i gerekir; sağlayıcı sonucu süresiz tutmaz. Sağlayıcıya gönderilen görsellerin saklama süresi ve veri koşulları sağlayıcı sözleşmesine bağlıdır. Gerçek üretim denemesi ücretli olabilir.
5. Bilgi bankası: proje dosyalarının örtüşen 1.800 karakterlik bölümleri sunucuda tam metin indeksiyle saklanır. Eşleşen en fazla 10 pasaj, dosya adıyla aktarılır. Bu sözcük tabanlı aramadır, embedding/vektör araması değildir. Proje notları kişisel kalıcı hafızaya otomatik eklenmez; kişisel hafıza düzenleme/sabitleme/kategori ve ilgili not önceliği vardır.
6. Yönetici paneli: onaylı e-posta ve sunucu `YONETICI` doğrulaması olmadan metriklere erişilemez. Yeni chat/media istekleri, provider çağrıları, gecikme, hata, kota ve sağlayıcının bildirdiği token/maliyet değerleri kaydedilir. Bildirilmeyen maliyetler bilinmiyor gösterilir, medya bütçe rezervi gerçek faturadan ayrıdır. CPU/RAM, hosting faturası ve geriye dönük tüm sağlayıcı maliyetleri bu kapsamda değildir. Telemetri yalnızca üretim sürümü yayınlandıktan sonra birikir.
7. Mobil test: `npm run test:mobile` Android/Chrome ve iPhone/WebKit profillerinde çalışır. Demo ve deterministik AI API fixture kullanır; gerçek hesap, canlı sağlayıcı, fiziksel telefon ve görsel üretim kalite testi ayrıca gereklidir. GitHub Actions rapor, başarısızlık izi ve ekran görüntüsü artifact'i üretir.
