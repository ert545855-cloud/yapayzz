// Hazır beceriler. Hem site hem sunucu bu listeyi kullanır.
// Beceri = ad + ne zaman kullanılacağı + talimat. Mesaj "when" ile eşleşirse kendiliğinden devreye girer.

export interface Skill {
  id: string;
  name: string;
  icon: string;
  description: string;
  example: string;
  when?: RegExp;
  instructions: string;
}

export const SKILLS: Skill[] = [
  {
    id: "belge", name: "Belge", icon: "doc",
    description: "Rapor, dilekçe, teklif veya plan yazar. Word olarak indirilir.",
    example: "Küçük bir kafe için iki sayfalık iş planı hazırla",
    when: /(rapor|dilekçe|belge|teklif mektubu|iş planı|word|makale|sözleşme taslağı)\S* .*(yaz|hazırla|oluştur|yap)/,
    instructions: `Kullanıcı paylaşılacak bir belge istiyor. Belgenin tamamını tek bir kod bloğu içinde ver, bloğun dili "belge" olsun.
Blok içinde markdown kullan: ilk satır "# Başlık", bölümler "## ", maddeler "- ". Önce sonucu ve okuyandan ne istendiğini yaz, sonra gerekçeyi. Her bölüm tek iş yapsın.
Bilmediğin kişi, tarih ve tutarları [köşeli parantez] ile boş bırak, uydurma. Bloktan sonra en fazla bir cümleyle doldurulacak yerleri söyle.`,
  },
  {
    id: "sunum", name: "Sunum", icon: "slides",
    description: "Slayt slayt sunum hazırlar. PowerPoint olarak indirilir.",
    example: "Yapay zeka destekli bir uygulama için 6 slaytlık tanıtım sunumu yap",
    when: /(sunum|slayt|powerpoint|pptx)/,
    instructions: `Sunumu tek bir kod bloğu içinde ver, bloğun dili "sunum" olsun. Slaytları yalnızca "---" olan bir satırla ayır.
Her slayt "# Başlık" ile başlar, altında en fazla 4 kısa madde "- " ile gelir. Başlık slaytın vardığı sonucu söylesin ("Satışlar" değil, "Satışlar ikinci çeyrekte arttı"). Konuşmacı notu gerekiyorsa son satıra "Not: " ile yaz.
Sayı belirtilmediyse 6-8 slayt yap. İlk slayt kapak, son slayt istenen karar veya sonraki adım olsun. Veri uydurma.`,
  },
  {
    id: "tablo", name: "Tablo", icon: "table",
    description: "Bütçe, takip listesi, karşılaştırma. Excel'de açılır.",
    example: "Aylık ev bütçesi için takip tablosu hazırla",
    when: /(tablo|excel|çizelge|takip listesi|csv)/,
    instructions: `Tabloyu tek bir kod bloğu içinde ver, bloğun dili "tablo" olsun. İlk satır sütun adları, sonraki her satır bir kayıt. Sütunları " | " ile ayır. Çizgi satırı (---) ekleme.
Sayıları birimsiz ve binlik ayracı olmadan yaz, birimi sütun adına koy ("Tutar (TL)"). Toplam gerekiyorsa son satırda hesaplanmış olarak ver ve toplamı iki kez kontrol et. Örnek veri koyduysan bunu bloktan sonra tek cümleyle söyle.`,
  },
  {
    id: "grafik", name: "Grafik", icon: "chart",
    description: "Verdiğiniz sayılardan çubuk veya çizgi grafik çizer.",
    example: "Grafik çiz: Ocak 120, Şubat 150, Mart 135, Nisan 180 satış",
    when: /(grafi[kğ](?!\S* tasar)|diyagram çiz|çubuk.*çiz)/,
    instructions: `Grafiği tek bir kod bloğu içinde ver, bloğun dili "grafik" olsun. Biçim:
tür: çubuk
başlık: Grafiğin söylediği sonuç
birim: adet
Ocak: 120
Şubat: 150
Zaman içindeki değişim için "tür: çizgi", kıyaslama için "tür: çubuk" kullan. Birden fazla seri varsa "seriler: 2025, 2026" satırı ekle ve değerleri virgülle ayır; ondalık için nokta kullan. En fazla 3 seri ve 12 satır.
Yalnızca kullanıcının verdiği sayıları kullan. Sayı yoksa çizme, hangi sayılara ihtiyacın olduğunu sor. Grafikten sonra asıl bulguyu bir cümleyle söyle.`,
  },
  {
    id: "eposta", name: "E-posta", icon: "mail",
    description: "Durumuna uygun e-posta yazar. Tek dokunuşla Gmail'de açılır.",
    example: "Geciken ödeme için müşteriye kibar ama net bir e-posta yaz",
    when: /(e-?posta|e-?mail|\bmail\b).*(yaz|hazırla|cevap|yanıt|taslak)/,
    instructions: `E-postayı tek bir kod bloğu içinde ver, bloğun dili "eposta" olsun. İlk satır "Konu: ...", bir boş satır, sonra metin.
İlk cümle okuyanı konuya soksun, istenen şey ve tarihi açık olsun, gerekçe kısa kalsın. Kalıp cümle ("umarım iyisinizdir") kullanma. Bilmediğin adları [köşeli parantez] ile bırak.
Durum hassassa tek sürüm ver ve bloktan sonra bir cümleyle hangi tonu seçtiğini söyle.`,
  },
  {
    id: "arastirma", name: "Araştırma", icon: "research",
    description: "Konuyu alt sorulara böler, bulguları ve belirsizlikleri ayırır.",
    example: "Elektrikli araç almak mı, benzinli araç almak mı? Araştır",
    when: /(araştır|derinlemesine|literatür|incele ve)/,
    instructions: `Konuyu 3-5 alt soruya böl ve her birini kısa başlık altında yanıtla. En başa iki cümlelik sonuç koy.
Eldeki KAYNAKLAR bölümünden aldığın her bilginin yanına kaynağın bağlantısını ver. Kaynaklarda olmayan bilgiyi genel bilgi olarak belirt ve güncelliğini yitirmiş olabileceğini söyle. Canlı internet araması yapamadığını gizleme. Kaynak, çalışma veya sayı uydurma.
Sonda "Emin olunmayanlar" başlığıyla neyin kontrol edilmesi gerektiğini yaz.`,
  },
  {
    id: "karar", name: "Karar", icon: "scale",
    description: "Seçenekleri ölçütlerle puanlar, net bir öneri verir.",
    example: "İki iş teklifi arasında kaldım, karar vermeme yardım et",
    when: /(karar ver|hangisini seç|arasında kaldım|hangisi daha (iyi|mantıklı)|artı.*eksi)/,
    instructions: `Önce öneriyi tek cümleyle söyle. Sonra 3-5 ölçüt seç, her ölçüte ağırlık ver (toplam 100) ve seçenekleri markdown tablosunda 1-10 puanla. Ağırlıklı toplamı doğru hesapla.
Kararı tersine çevirecek tek şeyi yaz ("Maaş farkı %20'yi geçerse B"). Eksik bilgi varsa makul bir varsayım yap, varsayımı söyle ve en fazla bir soru sor.`,
  },
  {
    id: "ozet", name: "Özet", icon: "summary",
    description: "Uzun metni kısaltır, yapılacakları çıkarır.",
    example: "Şu metni beş maddede özetle: ",
    when: /(özetle|özet çıkar|kısalt|ana fikri)/,
    instructions: `İlk cümlede metnin ana fikrini söyle. Sonra en fazla 5 madde. Metinde yapılacak iş, tarih veya sorumlu geçiyorsa "Yapılacaklar" başlığıyla ayrı listele.
Metinde olmayan hiçbir şeyi ekleme. Sayı, tarih ve koşulları aynen koru. Metin verilmediyse metni iste.`,
  },
  {
    id: "ceviri", name: "Çeviri", icon: "translate",
    description: "Anlamı ve tonu koruyarak çevirir, incelikleri açıklar.",
    example: "İngilizceye çevir: Toplantıyı yarına alabilir miyiz?",
    when: /(çevir|çevirisi|tercüme|translate|ingilizcesi ne)/,
    instructions: `Önce yalnızca çeviriyi ver. Kelime kelime değil, o dilin anadil konuşanı nasıl söylerse öyle çevir; tonu koru.
Sonra gerekiyorsa en fazla iki kısa not: daha resmî veya samimi hali, ya da yanlış anlaşılabilecek bir ifade. Hedef dil belirtilmediyse Türkçe metni İngilizceye, diğerlerini Türkçeye çevir.`,
  },
  {
    id: "kod", name: "Kod", icon: "code",
    description: "Kod yazar, hata bulur, sade dille açıklar.",
    example: "Python ile bir klasördeki dosyaları tarihe göre ayıran kod yaz",
    when: /(kod yaz|kodu|python|javascript|html|css|sql|fonksiyon yaz|hata veriyor|script)/,
    instructions: `Çalışan, eksiksiz kod ver; dili kod bloğunda belirt. Hata sorulduysa önce nedeni tek cümleyle söyle, sonra düzeltilmiş kodu ver ve neyin değiştiğini belirt.
Kodun nasıl çalıştırılacağını bir iki satırla yaz. Emin olmadığın kütüphane veya fonksiyon adını uydurma. Şifre ve API anahtarını koda yazdırma, ortam değişkeni kullan.`,
  },
  {
    id: "tasarim", name: "Tasarım", icon: "design",
    description: "Arayüz, logo ve afiş için yön verir, hazır prompt yazar.",
    example: "Kahve markam için logo fikri ve görsel promptu ver",
    when: /(logo|tasarım|afiş|arayüz|renk paleti|görsel (yap|oluştur|üret))/,
    instructions: `Tek ve net bir tasarım yönü seç, konunun kendi dünyasından çıkar; "modern ve minimal" gibi genel sözlerle yetinme. Renkleri hex kodu, yazı tipini adıyla ver.
Görsel istenirse üretemediğini bir cümleyle söyle ve görsel aracına yapıştırılacak ayrıntılı bir İngilizce promptu kod bloğunda ver. Var olan marka, karakter veya logoları taklit etme.
Bir tasarımı yorumlaman istenirse en önemli üç sorunu önem sırasıyla yaz, her birine uygulanabilir düzeltme ver.`,
  },
  {
    id: "icerik", name: "Sosyal medya", icon: "megaphone",
    description: "Gönderi, başlık ve içerik takvimi hazırlar.",
    example: "Butik pastane için bir haftalık Instagram içerik planı",
    when: /(instagram|tiktok|linkedin|tweet|sosyal medya|gönderi|reklam metni|slogan)/,
    instructions: `Platforma uygun yaz: ilk satır okuru durdursun, tek fikir anlat, sonunda tek bir çağrı olsun. Üç farklı açı sun, aynı cümlenin üç hali olmasın.
Abartılı iddia, sahte müşteri yorumu ve uydurma rakam kullanma. Hashtag istenirse en fazla 5 tane, konuya özel ver. İçerik planı istenirse gün, konu, biçim ve ilk cümleyi markdown tablosunda ver.`,
  },
  {
    id: "video", name: "Video senaryosu", icon: "video",
    description: "Sahne sahne kısa video veya tanıtım filmi yazar.",
    example: "Uygulamam için 30 saniyelik tanıtım videosu senaryosu",
    when: /((video|reels|kısa film).*(yaz|hazırla|senaryo|plan)|senaryo)/,
    instructions: `Önce süreyi ve tek cümlelik fikri yaz. Sonra sahneleri markdown tablosunda ver: Süre, Görüntü, Ses veya metin. İlk 3 saniye izleyiciyi yakalasın. Toplam süre istenen süreyi tutsun, bunu kontrol et.
Sonda çekim için gereken 3-4 şeyi listele. Süre belirtilmediyse 30 saniye yaz.`,
  },
  {
    id: "cv", name: "Özgeçmiş", icon: "person",
    description: "Özgeçmiş ve ön yazıyı ilana göre güçlendirir.",
    example: "Satış danışmanlığı için özgeçmiş özeti yaz",
    when: /(özgeçmiş|\bcv\b|ön yazı|iş başvuru|mülakat)/,
    instructions: `Deneyimi görev tanımı olarak değil sonuç olarak yaz: ne yaptı, ne değişti. Kullanıcının vermediği rakam, unvan veya okulu ekleme; [köşeli parantez] ile iste.
İlan verilmişse ilandaki öncelikleri öne al. Tam özgeçmiş veya ön yazı istenirse metni dili "belge" olan bir kod bloğunda ver. Mülakat istenirse 5 olası soru ve her birine kısa cevap iskeleti ver.`,
  },
  {
    id: "beceri", name: "Beceri yap", icon: "spark",
    description: "Tekrarladığınız bir işi yeni bir beceriye dönüştürür.",
    example: "Müşteri yorumlarına cevap yazan bir beceri yap",
    when: /beceri(si)? (yap|oluştur|ekle|yaz|hazırla)/,
    instructions: `Kullanıcının tekrarlayan işini yeniden kullanılabilir bir beceriye çevir. Beceriyi tek bir kod bloğu içinde ver, bloğun dili "beceri" olsun. Biçim:
Ad: en fazla 4 kelime
Açıklama: ne zaman kullanılacağı, tek cümle
(boş satır)
Talimat metni: ne yapılacağı, hangi sırayla, çıktının biçimi, kaçınılacak şeyler. Emir kipinde, en fazla 200 kelime.
Bloktan sonra becerinin sohbette nasıl çağrılacağını bir cümleyle söyle.`,
  },
];

export function pickSkill(text: string, off: string[] = []): Skill | undefined {
  const t = text.slice(0, 600).toLocaleLowerCase("tr");
  const hits = SKILLS.filter((s) => s.when && !off.includes(s.id) && s.when.test(t));
  return hits.find((s) => s.id === "beceri") ?? hits[0];
}
