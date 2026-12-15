// "Demoyu gez" modunun hazır yanıtları. Gerçek yapay zekaya bağlanmaz.
const F = "```";
const BY_SKILL: Record<string, string> = {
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

export function demoReply(skill?: string): string {
  const note = "*Bu hazır bir örnek yanıttır. Gerçek yanıt için hesap açın.*";
  const hit = skill && BY_SKILL[skill];
  return hit
    ? `${note}\n\n${hit}`
    : `${note}\n\nDemoda yalnızca bazı beceriler örnek gösterir. Şunları deneyin:\n\n- "Grafik çiz" ile bir grafik\n- "Sunum yap" ile slaytlar\n- "Tablo hazırla" ile Excel'de açılan bir tablo\n- "E-posta yaz" ile Gmail'de açılan bir taslak`;
}
