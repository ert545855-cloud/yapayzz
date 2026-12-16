// "Demoyu gez" modunun hazır yanıtları. Gerçek yapay zekaya bağlanmaz.
const F = "```";
const BY_SKILL: Record<string, string> = {
  dusun: `Hemen dükkân tutmayın, önce dört hafta sonu küçük bir tezgâhla deneyin.

- **Başabaş noktası yüksek:** aylık 70.000 TL gider ve bardak başına 45 TL kârla günde yaklaşık 60 bardak satmanız gerekir.
- **En büyük risk kira:** satış düşse de kira aynı kalır.
- **Deneme ucuz:** tezgâhta günde 40 bardağı geçerseniz talep var demektir.

**Emin olmadığım:** gider ve kâr rakamları örnek. Sizin kira ve fiyatınızla sonuç değişir.`,
  sarki: `${F}sarki
başlık: Deniz Kokusu
tarz: pop
tempo: 98
ton: Am
stil: warm Turkish summer pop, acoustic guitar, soft female vocal
[Giriş]
akor: Am F C G
[Kıta 1]
akor: Am F C G
Sahilde bir sabah, uyanmış martılar
Cebimde tuzlu taş, aklımda sen varsın
Dalgalar yazıyor kumlara adını
Silinse de yine baştan başlarsın
[Nakarat]
akor: F G Am C
Deniz kokusu kaldı ellerimde
Bir yaz sığdırdık küçücük bir güne
Sen gittin, ışık kaldı pencerede
Deniz kokusu hâlâ üzerimde
[Kıta 2]
akor: Am F C G
Eski bir şemsiye, iki boş sandalye
Çayımız soğurken konuştuk saatlerce
Şimdi her akşam aynı yerdeyim ben
Belki dönersin diye bir gün böyle
[Nakarat]
akor: F G Am C
Deniz kokusu kaldı ellerimde
Bir yaz sığdırdık küçücük bir güne
Sen gittin, ışık kaldı pencerede
Deniz kokusu hâlâ üzerimde
${F}`,
  veri: `Üç ürünün aylık satış toplamını ve en iyi ayını hesaplıyorum. Kendi tablonuzu **+** ile ekleyebilirsiniz.

${F}python
# satis.py
import pandas as pd
import matplotlib.pyplot as plt

df = pd.DataFrame({"Ay": ["Ocak", "Şubat", "Mart"], "Kahve": [120, 150, 180], "Çay": [90, 80, 85], "Tatlı": [40, 65, 70]}).set_index("Ay")
print("Ürün toplamları")
print(df.sum().to_string())
print("En iyi ay:", df.sum(axis=1).idxmax())
df.plot(kind="bar", rot=0, title="Aylık satış", ylabel="Adet")
plt.show()
${F}

"Çalıştır" deyince sonuç ve grafik çıkar.`,
  hata: `**Neden:** Listede 3 eleman var, döngü ise \`range(4)\` ile dördüncüyü de istiyor.

**Düzeltme**

${F}python
# fiyatlar.py
fiyatlar = [40, 55, 70]
toplam = 0
for fiyat in fiyatlar:
    toplam += fiyat
print("Toplam:", toplam)
${F}

**Nasıl kontrol edilir:** "Çalıştır" deyin, "Toplam: 165" yazmalı.`,
  gorsel: `${F}gorsel
oran: yatay
tarif: Cozy independent coffee shop storefront at dusk, warm amber light through large windows, wooden sign without letters, wet cobblestone street reflecting the glow, a bicycle leaning by the door, soft photographic style, wide angle, no text
${F}`,
  video: `${F}video
başlık: Kahve Durağı tanıtımı
oran: dikey
renk: #123c42, #e3ee86
müzik: sakin
---
süre: 3
metin: Sabahın en güzel molası
---
süre: 3
metin: Her gün taze kavrulur
alt: Küçük partiler halinde, dükkânda
---
süre: 3
metin: Yanında ev yapımı kek
---
süre: 3
metin: İlk kahveniz bizden
alt: [Adres], 07.00'den itibaren
${F}

Köşeli parantezli yeri adresinizle değiştirmemi isteyebilirsiniz.`,
  uygulama: `${F}html
<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hesap bölme</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f3efe4; color: #1e2b25; font: 18px/1.4 system-ui, sans-serif; }
  main { width: min(360px, 90vw); }
  h1 { font-size: 30px; line-height: 1.1; margin: 0 0 20px; }
  label { display: block; margin: 14px 0 6px; }
  input { width: 100%; box-sizing: border-box; height: 52px; padding: 0 14px; border: 2px solid #1e2b25; border-radius: 10px; background: #fff; font: inherit; }
  output { display: block; margin-top: 24px; padding: 20px; border-radius: 10px; background: #1f5c43; color: #fff; }
  output b { display: block; font-size: 40px; }
</style>
</head>
<body>
<main>
  <h1>Hesabı bölelim</h1>
  <label for="t">Toplam (TL)</label><input id="t" type="number" min="0" value="1200">
  <label for="k">Kişi sayısı</label><input id="k" type="number" min="1" value="4">
  <label for="b">Bahşiş (%)</label><input id="b" type="number" min="0" value="10">
  <output id="s"></output>
</main>
<script>
  const el = (id) => document.getElementById(id);
  function hesapla() {
    const toplam = Math.max(0, +el("t").value || 0), kisi = Math.max(1, Math.floor(+el("k").value) || 1), oran = Math.max(0, +el("b").value || 0);
    const pay = toplam * (1 + oran / 100) / kisi;
    el("s").innerHTML = "Kişi başı<b>" + pay.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL</b>";
  }
  document.querySelectorAll("input").forEach((x) => x.addEventListener("input", hesapla));
  hesapla();
</script>
</body>
</html>
${F}

Tutarları değiştirince sonuç anında güncellenir.`,
  kod: `${F}python
# dosya_say.py
from collections import Counter

dosyalar = ["rapor.pdf", "foto.jpg", "liste.xlsx", "tatil.jpg"]
turler = Counter(ad.rsplit(".", 1)[-1] for ad in dosyalar)
for tur, adet in turler.most_common():
    print(f"{tur}: {adet}")
${F}

Dosyaları uzantısına göre sayar. "Çalıştır" ile sonucu görebilirsiniz.`,
  grafik: `${F}grafik
tür: çubuk
başlık: Satışlar nisanda en yüksek noktaya çıktı
birim: adet
Ocak: 120
Şubat: 150
Mart: 135
Nisan: 180
${F}

Nisan, ocak ayının 1,5 katı. Mart düşüşü kısa sürmüş.`,
  sunum: `${F}sunum
# Mahallenin yeni buluşma noktası
- Günlük kavrulan kahve
- Ev yapımı tatlılar
---
# Yakında aynı kalitede kahve yok
- En yakın nitelikli kahveci 2 km uzakta
- Bölgede üç ofis binası var
- Sabah kuyruğu zincir kafelerde uzuyor
Not: Haritayı gösterip ofisleri işaretle.
---
# Üç ürünle başlıyoruz
- Filtre kahve ve espresso
- Günün keki
- Öğle için iki çeşit sandviç
---
# Sizden istediğimiz
- İlk hafta uğrayın, kahveniz bizden
- Görüşünüzü masadaki karta yazın
${F}

Slaytları kaydırarak bakabilir, PowerPoint olarak indirebilirsiniz.`,
  tablo: `${F}tablo
Kalem | Planlanan (TL) | Gerçekleşen (TL) | Fark (TL)
Kira | 18000 | 18000 | 0
Market | 9000 | 10250 | -1250
Faturalar | 3500 | 3180 | 320
Ulaşım | 2500 | 2400 | 100
Toplam | 33000 | 33830 | -830
${F}

Rakamlar örnektir, kendi tutarlarınızla değiştirin.`,
  eposta: `${F}eposta
Konu: 12 Aralık tarihli faturanın ödemesi

Merhaba [Ad],

12 Aralık'ta gönderdiğimiz faturanın ödemesi henüz hesabımıza geçmedi. Gözden kaçmış olabilir diye hatırlatmak istedim.

Ödemeyi cuma gününe kadar yapabilir misiniz? Faturayla ilgili bir sorun varsa bugün konuşalım.

[Adınız]
${F}

Kibar ama tarihi net bir ton seçtim.`,
  belge: `${F}belge
# Küçük kafe için iş planı
Kafe, altıncı ayda başa baş noktasına ulaşmayı hedefliyor. Bunun için 40 m² bir dükkân ve [tutar] TL başlangıç bütçesi gerekiyor.

## Neden bu mahalle
- Yürüme mesafesinde üç ofis binası var
- Nitelikli kahve satan başka yer yok

## İlk altı ay
1. Dükkânın kiralanması ve izinler
2. Ekipman alımı ve deneme açılışı
3. Ofislere toplu sipariş anlaşması

## Riskler
- Kira artışı: sözleşmeye üst sınır konacak
- Yaz aylarında düşük satış: soğuk içecek menüsü hazırlanacak
${F}

[tutar] alanını kendi bütçenizle doldurun.`,
  beceri: `${F}beceri
Ad: Yorum cevabı
Açıklama: Müşteri yorumlarına kısa ve sıcak cevap yazar

Yorumdaki somut noktaya değinerek başla. Olumsuz yorumda önce sorunu kabul et, sonra tek bir çözüm öner. En fazla üç cümle yaz. Savunmaya geçme, kalıp teşekkür kullanma.
${F}

Ekledikten sonra sohbette adını yazmanız yeterli.`,
};

export const DEMO_THINK = {
  seconds: 14,
  text: `Asıl soru kahve sevgisi değil, bu şehirde yeterli günlük müşteri olup olmadığı.
Varsayım: kira 25.000 TL, bardak başına kâr 45 TL. Yalnızca kirayı çıkarmak için ayda 556, günde yaklaşık 21 bardak gerekir (26 iş günü).
Personel ve faturalar 45.000 TL daha eklerse toplam 70.000 TL: ayda 1.556, günde 60 bardak.
İlk düşüncem "açma" idi. Ama küçük başlarsa bu sayı düşer. Ucuz bir deneme var mı? Evet: hafta sonu tezgâhı.`,
};

export function demoReply(skill?: string): string {
  const note = "*Bu hazır bir örnek yanıttır. Gerçek yanıt için hesap açın.*";
  const hit = skill && BY_SKILL[skill];
  return hit
    ? `${note}\n\n${hit}`
    : `${note}\n\nDemoda yalnızca bazı beceriler örnek gösterir. Şunları deneyin:\n\n- "Hesap makinesi yap" ile çalışan bir uygulama
- "Tanıtım videosu yap" ile müzikli bir video
- "Grafik çiz" ile bir grafik\n- "Sunum yap" ile slaytlar\n- "Tablo hazırla" ile Excel'de açılan bir tablo\n- "E-posta yaz" ile Gmail'de açılan bir taslak`;
}
