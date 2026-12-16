// Hazır beceriler. Hem site hem sunucu bu listeyi kullanır. Sıra önemlidir: ilk eşleşen kazanır.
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
    id: "gorsel", name: "Görsel", icon: "image",
    description: "Anlattığınız resmi, logoyu veya afişi çizer.",
    example: "Gün batımında deniz kenarında küçük bir kahve dükkânı resmi çiz",
    when: /((görsel|resm|resim|fotoğraf|illüstrasyon|logo|afiş|poster|duvar kağıdı|ikon)\S*( \S+){0,4} (yap|oluştur|üret|çiz|tasarla|hazırla)|\b(çiz|resmet)(er misin|sene)?\b)/,
    instructions: `Görseli uygulama çizer; sen yalnızca tarifi yazarsın. Tarifi tek bir kod bloğu içinde ver, bloğun dili "gorsel" olsun. Biçim:
oran: kare
tarif: İngilizce, tek paragraf, 40-80 kelime
Oran kare, yatay veya dikey olabilir; logo ve profil için kare, afiş ve hikâye için dikey, kapak için yatay seç. Tarifte özneyi, ortamı, ışığı, renkleri, çizim tarzını ve kadrajı somut yaz. Görselde yazı isteme; yazı gerekiyorsa "no text" ekle ve yazının sonradan konmasını öner.
Gerçek kişileri, var olan karakterleri ve marka logolarını tarif etme; istenirse özgün bir seçenek sun. Kullanıcı bir değişiklik isterse tarifin tamamını değişiklikle yeniden yaz. Bloktan önce veya sonra en fazla bir cümle yaz.`,
  },
  {
    id: "video", name: "Video", icon: "video",
    description: "Kısa tanıtım videosu hazırlar. Müzikli, indirilebilir.",
    example: "Kafem için 15 saniyelik dikey tanıtım videosu yap",
    when: /(video|reels|animasyon|tanıtım filmi)(?!\S* senaryo)(?!.*senaryo).*(yap|oluştur|üret|hazırla)/,
    instructions: `Videoyu uygulama oluşturur; sen sahneleri yazarsın. Tek bir kod bloğu ver, bloğun dili "video" olsun. Biçim:
başlık: Kahve Durağı tanıtımı
oran: dikey
renk: #123c42, #e3ee86
müzik: sakin
---
süre: 3
metin: Güne iyi başla
alt: Her sabah 07.00'de açığız
görsel: steaming coffee cup on wooden table, morning light, photo, no text
---
süre: 3
metin: ...
Oran dikey, yatay veya kare; müzik sakin, enerjik veya yok olabilir. Renk satırına zemin ve vurgu için iki hex yaz, aralarında güçlü karşıtlık olsun.
4-7 sahne yap, her sahne 2-5 saniye sürsün, toplam istenen süreyi tutsun (belirtilmediyse 15 saniye). "metin" en fazla 6 kelime, "alt" en fazla 10 kelime; "alt" ve "görsel" isteğe bağlı. En fazla 3 sahnede "görsel" kullan, İngilizce yaz. İlk sahne merak uyandırsın, son sahne tek bir çağrı olsun. Bilmediğin adres, fiyat veya tarihi uydurma, [köşeli parantez] ile bırak.
Bloktan sonra en fazla bir cümle yaz.`,
  },
  {
    id: "uygulama", name: "Uygulama yap", icon: "app",
    description: "Çalışan web sitesi, araç veya oyun yapar. Sohbette denenir.",
    example: "Bahşiş ve kişi başı hesap bölen şık bir hesap makinesi yap",
    when: /((web ?site|site|uygulama|oyun|hesap makinesi|hesaplayıcı|sayaç|landing|açılış sayfası|web sayfası|arayüz)\S*( \S+){0,5} (yap|oluştur|kodla|hazırla|geliştir|tasarla))/,
    instructions: `Çalışan, eksiksiz bir web uygulaması yaz. Tek bir "html" kod bloğu ver: <!doctype html> ile başlayan tek dosya, CSS <style> içinde, JavaScript <script> içinde. Dosyayı asla yarıda kesme, "buraya ekleyin" gibi boşluk bırakma.
Önce telefonda iyi görünsün (viewport etiketi, en az 44px dokunma alanı), geniş ekranda da düzgün dursun. Konuya özgü bir renk ve yazı düzeni seç; mor degrade ve birbirinin aynı kartlardan kaçın. Metinler Türkçe, örnek içerik gerçekçi olsun.
Her düğme çalışsın, boş ve hatalı girişleri ele al. Dış kütüphane yalnızca gerçekten gerekiyorsa https://cdn.jsdelivr.net/npm/ üzerinden kullan. localStorage ve dış resim kullanma; görsel gerekiyorsa satır içi SVG veya CSS ile çiz. Sayfa kapalı bir çerçevede çalışır: form gönderimi ve yönlendirme yapma.
Kullanıcı değişiklik veya hata düzeltme isterse dosyanın tamamını güncellenmiş olarak yeniden ver. Bloktan sonra en fazla iki cümle yaz: ne yaptığın ve geliştirmek için bir fikir.`,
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
    when: /(kod yaz|kodu|kodla|python|javascript|typescript|react|html|css|sql|\bapi\b|fonksiyon yaz|hata veriyor|script|algoritma|regex|excel formül)/,
    instructions: `Çalışan, eksiksiz kod ver; dili kod bloğunda belirt ve ilk satıra dosya adını yorum olarak yaz. Birden fazla dosya gerekiyorsa her biri ayrı blok olsun. "Geri kalanı aynı" deyip kısaltma.
Hata sorulduysa önce nedeni tek cümleyle söyle, sonra düzeltilmiş kodun tamamını ver ve neyin değiştiğini belirt. Girdi kontrolü ve hata durumlarını unutma, ama istenmeyen özellik ekleme.
Python ve JavaScript blokları sohbette çalıştırılabilir: sonucu görünen küçük bir örnek kullanım ekle, Python'da input() yerine örnek değer kullan. Bitirmeden kodu zihninde bir örnekle adım adım çalıştır.
Emin olmadığın kütüphane veya fonksiyon adını uydurma. Şifre ve API anahtarını koda yazdırma, ortam değişkeni kullan. Açıklama kısa olsun.`,
  },
  {
    id: "tasarim", name: "Tasarım", icon: "design",
    description: "Renk, yazı tipi ve düzen önerir, tasarımınızı yorumlar.",
    example: "Kahve markam için renk paleti ve yazı tipi öner",
    when: /(tasarım|renk paleti|marka kimliği|arayüzü? (yorumla|değerlendir))/,
    instructions: `Tek ve net bir tasarım yönü seç, konunun kendi dünyasından çıkar; "modern ve minimal" gibi genel sözlerle yetinme. Renkleri hex kodu, yazı tipini adıyla ver.
Bir örnek görsel işe yarayacaksa dili "gorsel" olan bir kod bloğu ekle: "oran: kare" satırı ve "tarif: " ile İngilizce tarif. Var olan marka, karakter veya logoları taklit etme.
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
    id: "senaryo", name: "Video senaryosu", icon: "note",
    description: "Sahne sahne kısa video veya tanıtım filmi yazar.",
    example: "Uygulamam için 30 saniyelik tanıtım videosu senaryosu",
    when: /senaryo/,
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
