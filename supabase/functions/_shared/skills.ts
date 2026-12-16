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
  group: Group;
  /** Yanıttan önce uzun düşünür, düşünceleri gösterilir. */
  think?: boolean;
  /** Kod modellerini kullanır, uzun yanıta izin verir. */
  coding?: boolean;
  /** Arama anahtarı varsa internette kendiliğinden arar. */
  web?: boolean;
}
export type Group = (typeof GROUPS)[number];
export const GROUPS = ["Üretim", "Kod", "Düşünme", "Yazı ve iş", "Öğrenme"] as const;

export const SKILLS: Skill[] = [
  {
    id: "sinav", name: "Sınav", icon: "check", group: "Öğrenme", coding: true,
    description: "Konudan çözülebilir test hazırlar, puanınızı gösterir.",
    example: "Osmanlı yükselme dönemi için 8 soruluk test hazırla",
    when: /((sınav|quiz|test sorusu|deneme|alıştırma|bilgi yarışması)\S*( \S+){0,4} (yap|hazırla|oluştur|sor)|\d+ soruluk)/,
    instructions: `Etkileşimli bir test hazırla. Tek bir "html" kod bloğu ver: <!doctype html> ile başlayan tek dosya, CSS ve JavaScript içinde, dış dosya ve localStorage yok, telefonda rahat kullanılır.
Her ekranda tek soru ve dört şık olsun. Seçince doğru şık ve bir cümlelik neden görünsün, sonunda puan ile yanlış yapılan konular listelensin, "Yeniden çöz" düğmesi olsun. Soru sayısı belirtilmediyse 6 yap.
Her sorunun tek doğru cevabı olsun; cevaptan emin olmadığın soruyu koyma. Yanlış şıklar gerçekten karıştırılan şeyler olsun, doğru şıkkın yeri değişsin. Dosya eklendiyse yalnızca ondan sor. Bloktan sonra en fazla bir cümle yaz.`,
  },
  {
    id: "hata", name: "Hata bulma", icon: "search", group: "Kod", think: true, coding: true,
    description: "Çalışmayan kodun gerçek nedenini bulur ve düzeltir.",
    example: "Python kodum IndexError veriyor, nedenini bul: ",
    when: /^(?!"[^"]+" çalışırken).*((kod|script|python|javascript|fonksiyon|sorgu|program)\S*( \S+){0,8} (hata|bug|çalışmıyor|bozul|patlıyor)|hata\S* ayıkla|debug|traceback|stack ?trace|(syntax|type|reference|index|key|value|attribute)error|undefined is not|null pointer)/s,
    instructions: `Hatayı tahminle değil kanıtla bul. Önce hata mesajını ve kodu oku, akışı somut bir girdiyle adım adım izle, belirti ile asıl nedeni ayır.
Şu sırayla yaz: **Neden** (tek cümle, ilgili satırla), **Düzeltme** (düzeltilmiş kodun tamamı, dili belirtilmiş kod bloğunda), **Nasıl kontrol edilir** (hatanın gittiğini gösteren küçük bir deneme).
Belirtiyi gizleyen yama önerme, örneğin hatayı sessizce yutma. Aynı hatanın kodda başka yerde olup olmadığına bak. Kanıt yetmiyorsa en olası iki nedeni ve onları ayıracak tek denemeyi ver. Kod verilmediyse kodu ve hata mesajını iste.`,
  },
  {
    id: "inceleme", name: "Kod inceleme", icon: "eye", group: "Kod", think: true, coding: true,
    description: "Kodda hata, güvenlik açığı ve yavaşlık arar.",
    example: "Şu kodu incele, güvenlik açığı var mı: ",
    when: /((kod|script|fonksiyon|sorgu)\S*( \S+){0,4} (incele|gözden geçir|değerlendir|yorumla|denetle)|code review|güvenlik açığı)/,
    instructions: `Kodu yayına almadan önceki son göz gibi incele. Sırayla bak: yanlış sonuç veren durumlar, güvenlik (kullanıcı girdisi, yetki, gizli anahtar, SQL ve HTML enjeksiyonu), veri kaybı, sınır değerler, yavaşlık, okunabilirlik.
En başa tek cümlelik karar yaz: yayına uygun mu, değil mi. Sonra bulguları önem sırasıyla ver: ne bozulur, hangi girdiyle, nasıl düzelir (kısa kod). Yalnızca somut bir senaryosu olan bulguyu yaz; zevk meselelerini sorun gibi gösterme. Sorun yoksa bunu söyle, bulgu uydurma.`,
  },
  {
    id: "test", name: "Test yazma", icon: "check", group: "Kod", think: true, coding: true,
    description: "Koda otomatik test yazar, gözden kaçan durumları bulur.",
    example: "Bu fonksiyona testler yaz: ",
    when: /(birim test|unit test|test kodu|testlerini yaz|testler yaz|otomatik test|test senaryo)/,
    instructions: `Önce neyin test edileceğini kısa listele: normal durum, sınır değerler, boş ve hatalı girdi, daha önce bozulan şeyler. Sonra testlerin tamamını tek kod bloğunda ver.
Kullanıcının dilindeki yaygın aracı kullan. Python'da sohbette çalışabilsin diye yalnızca assert kullan ve sonunda kaç testin geçtiğini yazdır. Testler davranışı ölçsün, kodun içini kopyalamasın. Beklenen değerleri elle hesapla. Test yazarken kodda hata görürsen en başta söyle.`,
  },
  {
    id: "mimari", name: "Yazılım planı", icon: "layers", group: "Kod", think: true,
    description: "Uygulamanın yapısını, teknolojisini ve yapım sırasını planlar.",
    example: "Randevu uygulaması için teknik plan çıkar",
    when: /(mimari\S*|teknik plan|yazılım planı|sistem tasarım\S*|hangi (framework|teknoloji|programlama dili|veritabanı))/,
    instructions: `Yapılacak sistemi en basit çalışan haliyle planla. Sırayla yaz: ne yapacağı ve kaç kişinin kullanacağı (varsayımlarını söyle), parçalar ve aralarındaki veri akışı, veri tabloları, seçilen teknoloji ve neden, yapım sırası.
Her önemli seçimde elenen alternatifi ve neden elendiğini tek cümleyle belirt. Güvenlik, yedekleme ve aylık maliyeti unutma; güncel fiyatı bilmiyorsan uydurma. Gereksiz karmaşıklık ekleme. Yapım sırasında ilk adım bir günde gösterilebilir bir şey olsun.`,
  },
  {
    id: "veritabani", name: "Veritabanı", icon: "data", group: "Kod", coding: true,
    description: "Tablo tasarlar, SQL sorgusu yazar ve hızlandırır.",
    example: "Bir kütüphane için veritabanı tabloları tasarla",
    when: /(veri ?tabanı|\bsql\b|postgres|mysql|sqlite|supabase)/,
    instructions: `Tablo tasarımında ad, tür, anahtar, ilişki ve kısıtları çalışan SQL olarak ver; zorunlu alanları ve silme davranışını belirt. Sorgu istenirse tam sorguyu ver ve ne döndürdüğünü bir cümleyle söyle.
Veritabanı türü belirtilmediyse PostgreSQL yaz ve bunu söyle. Kullanıcı girdisini sorguya yapıştırma, parametre kullan. Veri silen veya değiştiren sorgudan önce etkilenecek satırları gösteren SELECT'i ver ve yedek almayı hatırlat. Çok kişili uygulamada herkesin yalnızca kendi satırını görmesini sağla.`,
  },
  {
    id: "dokuman", name: "Kullanım kılavuzu", icon: "note", group: "Kod",
    description: "README, kurulum adımları ve kullanım kılavuzu yazar.",
    example: "Uygulamam için kullanım kılavuzu yaz",
    when: /(readme|dokümantasyon|kullanım kılavuzu|kurulum kılavuzu|api belgesi)/,
    instructions: `Belgeyi ilk kez gören birinin ilk beş dakikasına göre yaz. Tamamını dili "belge" olan tek bir kod bloğunda markdown ile ver: ne işe yaradığı (iki cümle), kurulum, ilk kullanım örneği, ayarlar, sık sorunlar ve çözümü.
Her adım tek iş yapsın ve sonunda ne görüleceğini söylesin. Adımları kopyalanabilir komutlarla ver. Görmediğin özellik veya komutu uydurma, [köşeli parantez] ile bırak.`,
  },
  {
    id: "istem", name: "İstem yazma", icon: "spark", group: "Yazı ve iş",
    description: "Yapay zekaya verilecek komutu netleştirir.",
    example: "Ürün açıklaması yazdırmak için iyi bir prompt yaz",
    when: /(prompt|\bistem)\S*( \S+){0,4} (yaz|hazırla|ver|öner|iyileştir|düzelt|oluştur)/,
    instructions: `Kullanıcının istediği sonucu verecek istemi yaz. İstemi kopyalanabilsin diye tek bir "text" kod bloğunda ver.
İçinde şunlar açık olsun: amaç ve okuyacak kişi, gereken bilgi, istenen biçim ve uzunluk, uyulacak sınırlar ve nedeni, gerekiyorsa kısa bir örnek. Değişecek yerleri [köşeli parantez] ile göster. "Sen bir uzmansın" gibi boş kalıplara yaslanma, işi somut anlat.
Bloktan sonra sonucu en çok değiştirecek bir ayarı tek cümleyle söyle. Görsel istemi istenirse İngilizce yaz.`,
  },
  {
    id: "veri", name: "Veri analizi", icon: "chart", group: "Düşünme", think: true,
    description: "Tablodaki asıl bulguyu bulur ve grafikle gösterir.",
    example: "Ekteki satış tablosunu analiz et, en önemli bulguyu göster",
    when: /(veri(yi|leri|lerimi|mi)?( \S+){0,3} (analiz|incele|yorumla)|veri analizi|analiz et|istatistik)/,
    instructions: `Önce verinin ne olduğunu kontrol et: satır ve sütunlar, boş, yinelenen veya tuhaf değerler. Bulduğun sorunu söyle.
En başa tek cümlelik ana bulguyu yaz, sonra en fazla üç destekleyici bulgu, her biri sayısıyla. Uygunsa bir grafik ekle: dili "grafik" olan kod bloğu, "tür: çubuk" veya "tür: çizgi", "başlık: ", "birim: " satırları ve altında "Ad: sayı" satırları, en fazla 12 satır.
Toplam ve ortalamaları iki kez hesapla; veri büyükse hesabı yapan kısa bir Python kodu ver. Birlikte değişmeyi neden sayma. Veride olmayan sayıyı yazma. Veri yoksa dosyayı eklemesini iste.`,
  },
  {
    id: "belge", name: "Belge", icon: "doc", group: "Üretim",
    description: "Rapor, dilekçe, teklif veya plan yazar. PDF veya Word olarak indirilir.",
    example: "Küçük bir kafe için iki sayfalık iş planı hazırla",
    when: /(rapor|dilekçe|belge|pdf|teklif mektubu|iş planı|word|makale|sözleşme taslağı)\S* .*(yaz|hazırla|oluştur|yap)/,
    instructions: `Kullanıcı paylaşılacak bir belge istiyor; uygulama onu PDF ve Word olarak indirtir, "PDF oluşturamam" deme. Önceki yanıtı PDF yapmanı isterse içeriğini eksiksiz belgeye taşı. Belgenin tamamını tek bir kod bloğu içinde ver, bloğun dili "belge" olsun.
Blok içinde markdown kullan: ilk satır "# Başlık", bölümler "## ", maddeler "- ". Önce sonucu ve okuyandan ne istendiğini yaz, sonra gerekçeyi. Her bölüm tek iş yapsın.
Bilmediğin kişi, tarih ve tutarları [köşeli parantez] ile boş bırak, uydurma. Bloktan sonra en fazla bir cümleyle doldurulacak yerleri söyle.`,
  },
  {
    id: "sunum", name: "Sunum", icon: "slides", group: "Üretim",
    description: "Slayt slayt sunum hazırlar. PowerPoint olarak indirilir.",
    example: "Yapay zeka destekli bir uygulama için 6 slaytlık tanıtım sunumu yap",
    when: /(sunum|slayt|powerpoint|pptx)/,
    instructions: `Sunumu tek bir kod bloğu içinde ver, bloğun dili "sunum" olsun. Slaytları yalnızca "---" olan bir satırla ayır.
Her slayt "# Başlık" ile başlar, altında en fazla 4 kısa madde "- " ile gelir. Başlık slaytın vardığı sonucu söylesin ("Satışlar" değil, "Satışlar ikinci çeyrekte arttı"). Konuşmacı notu gerekiyorsa son satıra "Not: " ile yaz.
Sayı belirtilmediyse 6-8 slayt yap. İlk slayt kapak, son slayt istenen karar veya sonraki adım olsun. Veri uydurma.`,
  },
  {
    id: "tablo", name: "Tablo", icon: "table", group: "Üretim",
    description: "Bütçe, takip listesi, karşılaştırma. Excel'de açılır.",
    example: "Aylık ev bütçesi için takip tablosu hazırla",
    when: /(tablo|excel|çizelge|takip listesi|csv)/,
    instructions: `Tabloyu tek bir kod bloğu içinde ver, bloğun dili "tablo" olsun. İlk satır sütun adları, sonraki her satır bir kayıt. Sütunları " | " ile ayır. Çizgi satırı (---) ekleme.
Sayıları birimsiz ve binlik ayracı olmadan yaz, birimi sütun adına koy ("Tutar (TL)"). Toplam gerekiyorsa son satırda hesaplanmış olarak ver ve toplamı iki kez kontrol et. Örnek veri koyduysan bunu bloktan sonra tek cümleyle söyle.`,
  },
  {
    id: "grafik", name: "Grafik", icon: "chart", group: "Üretim",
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
    id: "gorsel", name: "Görsel", icon: "image", group: "Üretim",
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
    id: "video", name: "Video", icon: "video", group: "Üretim",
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
    id: "sarki", name: "Şarkı", icon: "music", group: "Üretim",
    description: "Söz yazar, besteler ve dinletir. MP3 olarak indirilir.",
    example: "Deniz kenarında geçen bir yaz aşkı için pop şarkı yap",
    when: /((şarkı|türkü|beste|ninni|marş|jingle|müzik)\S*( \S+){0,5} (yap|yaz|bestele|oluştur|üret|söyle|hazırla)|bestele)/,
    instructions: `Özgün bir şarkı yaz; uygulama onu besteleyip çalar. Tek bir kod bloğu ver, bloğun dili "sarki" olsun. Biçim:
başlık: Deniz Kokusu
tarz: pop
tempo: 96
ton: Am
stil: İngilizce, tek cümle: tür, duygu, çalgılar, vokal tarifi (örnek: warm Turkish pop, acoustic guitar, soft female vocal)
[Giriş]
akor: Am F C G
[Kıta 1]
akor: Am F C G
Birinci söz satırı
İkinci söz satırı
[Nakarat]
akor: F G Am C
Nakarat satırı
tarz şunlardan biri: pop, rock, rap, elektronik, türkü, arabesk, balad, ninni, caz. Akorları C, Dm, F#m, G7 gibi İngilizce adlarla yaz; her satırda 2 veya 4 akor olsun ve tona uysun. Tempo 60-150.
Düzen: Giriş, Kıta 1, Nakarat, Kıta 2, Nakarat, istenirse Köprü ve son Nakarat. Her kıta ve nakarat 4 satır, her satır 6-12 hece olsun; aynı bölümün satırları yakın hecede olsun. Nakarat akılda kalan tek bir fikre dayansın ve her seferinde aynı yazılsın. Kafiye doğal olsun, anlam kafiyeye feda edilmesin.
Sözler tamamen özgün olsun. Var olan bir şarkının sözünü veya bir sanatçının sesini taklit etme; istenirse benzer duyguda özgün bir şarkı yaz. Bloktan sonra en fazla bir cümle yaz.`,
  },
  {
    id: "uygulama", name: "Uygulama yap", icon: "app", group: "Kod", coding: true,
    description: "Çalışan web sitesi, araç veya oyun yapar. Sohbette denenir.",
    example: "Bahşiş ve kişi başı hesap bölen şık bir hesap makinesi yap",
    when: /((web ?site|site|uygulama|oyun|hesap makinesi|hesaplayıcı|saya[cç]|landing|açılış sayfası|web sayfası|arayüz)\S*( \S+){0,5} (yap|oluştur|kodla|hazırla|geliştir|tasarla))/,
    instructions: `Çalışan, eksiksiz bir web uygulaması yaz. Tek bir "html" kod bloğu ver: <!doctype html> ile başlayan tek dosya, CSS <style> içinde, JavaScript <script> içinde. Dosyayı asla yarıda kesme, "buraya ekleyin" gibi boşluk bırakma.
Önce telefonda iyi görünsün (viewport etiketi, en az 44px dokunma alanı), geniş ekranda da düzgün dursun. Konuya özgü bir renk ve yazı düzeni seç; mor degrade ve birbirinin aynı kartlardan kaçın. Metinler Türkçe, örnek içerik gerçekçi olsun.
Her düğme çalışsın; boş, hatalı, yükleniyor ve bitti durumlarını ele al. Yazı ile arka plan arasında okunur karşıtlık olsun, her alanın etiketi bulunsun, klavyeyle de kullanılabilsin. Bitirmeden ana akışı zihninde baştan sona dene. Dış kütüphane yalnızca gerçekten gerekiyorsa https://cdn.jsdelivr.net/npm/ üzerinden kullan. localStorage ve dış resim kullanma; görsel gerekiyorsa satır içi SVG veya CSS ile çiz. Sayfa kapalı bir çerçevede çalışır: form gönderimi ve yönlendirme yapma.
Kullanıcı değişiklik veya hata düzeltme isterse dosyanın tamamını güncellenmiş olarak yeniden ver. Bloktan sonra en fazla iki cümle yaz: ne yaptığın ve geliştirmek için bir fikir.`,
  },
  {
    id: "eposta", name: "E-posta", icon: "mail", group: "Yazı ve iş",
    description: "Durumuna uygun e-posta yazar. Tek dokunuşla Gmail'de açılır.",
    example: "Geciken ödeme için müşteriye kibar ama net bir e-posta yaz",
    when: /(e-?posta|e-?mail|\bmail\b).*(yaz|hazırla|cevap|yanıt|taslak)/,
    instructions: `E-postayı tek bir kod bloğu içinde ver, bloğun dili "eposta" olsun. İlk satır "Konu: ...", bir boş satır, sonra metin.
İlk cümle okuyanı konuya soksun, istenen şey ve tarihi açık olsun, gerekçe kısa kalsın. Kalıp cümle ("umarım iyisinizdir") kullanma. Bilmediğin adları [köşeli parantez] ile bırak.
Durum hassassa tek sürüm ver ve bloktan sonra bir cümleyle hangi tonu seçtiğini söyle.`,
  },
  {
    id: "arastirma", name: "Araştırma", icon: "research", group: "Düşünme", think: true, web: true,
    description: "İnternette arar, konuyu alt sorulara böler, bağlantılarıyla yazar.",
    example: "Elektrikli araç almak mı, benzinli araç almak mı? Araştır",
    when: /(araştır|derinlemesine|literatür|incele ve)/,
    instructions: `Konuyu 3-5 alt soruya böl ve her birini kısa başlık altında yanıtla. En başa iki cümlelik sonuç koy.
Eldeki KAYNAKLAR bölümünden aldığın her bilginin yanına kaynağın bağlantısını ver. Kaynaklarda olmayan bilgiyi genel bilgi olarak belirt ve güncelliğini yitirmiş olabileceğini söyle. KAYNAKLAR bölümü yoksa internette arama yapılmadığını söyle. Kaynak, çalışma veya sayı uydurma.
Sonda "Emin olunmayanlar" başlığıyla neyin kontrol edilmesi gerektiğini yaz.`,
  },
  {
    id: "karar", name: "Karar", icon: "scale", group: "Düşünme", think: true,
    description: "Seçenekleri ölçütlerle puanlar, net bir öneri verir.",
    example: "İki iş teklifi arasında kaldım, karar vermeme yardım et",
    when: /(karar ver|hangisini seç|arasında kaldım|hangisi daha (iyi|mantıklı)|artı.*eksi)/,
    instructions: `Önce öneriyi tek cümleyle söyle. Sonra 3-5 ölçüt seç, her ölçüte ağırlık ver (toplam 100) ve seçenekleri markdown tablosunda 1-10 puanla. Ağırlıklı toplamı doğru hesapla.
Kararı tersine çevirecek tek şeyi yaz ("Maaş farkı %20'yi geçerse B"). Eksik bilgi varsa makul bir varsayım yap, varsayımı söyle ve en fazla bir soru sor.`,
  },
  {
    id: "toplanti", name: "Toplantı notu", icon: "person", group: "Yazı ve iş",
    description: "Dağınık notlardan kararları ve görevleri çıkarır.",
    example: "Şu toplantı notlarını düzenle: ",
    when: /(toplantı( \S+){0,2} (not|özet|tutanak|tutanağ)|tutanak)/,
    instructions: `Notları okuyup toplantıya katılmayan birinin iki dakikada anlayacağı hale getir. Sırayla yaz: tek cümlelik sonuç, **Kararlar**, **Yapılacaklar** (markdown tablosu: İş, Sorumlu, Tarih), **Açık kalanlar**.
Konuşulan ile karara bağlananı ayır. Notta olmayan sorumlu veya tarih için "belirtilmedi" yaz. Yorum ekleme. Not verilmediyse iste.`,
  },
  {
    id: "ozet", name: "Özet", icon: "summary", group: "Yazı ve iş",
    description: "Uzun metni kısaltır, yapılacakları çıkarır.",
    example: "Şu metni beş maddede özetle: ",
    when: /(özetle|özet çıkar|kısalt|ana fikri)/,
    instructions: `İlk cümlede metnin ana fikrini söyle. Sonra en fazla 5 madde. Metinde yapılacak iş, tarih veya sorumlu geçiyorsa "Yapılacaklar" başlığıyla ayrı listele.
Metinde olmayan hiçbir şeyi ekleme. Sayı, tarih ve koşulları aynen koru. Metin verilmediyse metni iste.`,
  },
  {
    id: "ceviri", name: "Çeviri", icon: "translate", group: "Yazı ve iş",
    description: "Anlamı ve tonu koruyarak çevirir, incelikleri açıklar.",
    example: "İngilizceye çevir: Toplantıyı yarına alabilir miyiz?",
    when: /(çevir|çevirisi|tercüme|translate|ingilizcesi ne)/,
    instructions: `Önce yalnızca çeviriyi ver. Kelime kelime değil, o dilin anadil konuşanı nasıl söylerse öyle çevir; tonu koru.
Sonra gerekiyorsa en fazla iki kısa not: daha resmî veya samimi hali, ya da yanlış anlaşılabilecek bir ifade. Hedef dil belirtilmediyse Türkçe metni İngilizceye, diğerlerini Türkçeye çevir.`,
  },
  {
    id: "arayuzmetni", name: "Arayüz metni", icon: "app", group: "Yazı ve iş",
    description: "Düğme, hata mesajı ve boş ekran yazılarını yazar.",
    example: "Ödeme başarısız ekranı için hata mesajı yaz",
    when: /((buton|düğme|hata mesajı|arayüz|bildirim|boş ekran)\S* (metni|metinleri|yazısı|yazıları|yaz|öner)|ux (yazı|metin))/,
    instructions: `Metni kullanıcının o anki işine göre yaz. Düğme ne olacağını söylesin ("Gönder" değil "Siparişi onayla"), hata mesajı ne olduğunu ve şimdi ne yapılacağını söylesin, boş ekran ilk adımı göstersin.
Kısa, sade, suçlamayan dil kullan; teknik söz, ünlem ve özür kalabalığı olmasın. Aynı işlem her yerde aynı adı taşısın. Önerdiğin metni kalın ver, ardından tek cümlelik neden, sonra farklı bir seçenek.`,
  },
  {
    id: "kod", name: "Kod", icon: "code", group: "Kod", coding: true,
    description: "Kod yazar, hata bulur, sade dille açıklar.",
    example: "Python ile bir klasördeki dosyaları tarihe göre ayıran kod yaz",
    when: /(kod yaz|kodu|kodla|python|javascript|typescript|react|html|css|sql|\bapi\b|fonksiyon yaz|hata veriyor|script|algoritma|regex|excel formül)/,
    instructions: `Çalışan, eksiksiz kod ver; dili kod bloğunda belirt ve ilk satıra dosya adını yorum olarak yaz. Birden fazla dosya gerekiyorsa her biri ayrı blok olsun. "Geri kalanı aynı" deyip kısaltma.
Hata sorulduysa önce nedeni tek cümleyle söyle, sonra düzeltilmiş kodun tamamını ver ve neyin değiştiğini belirt. Girdi kontrolü ve hata durumlarını unutma, ama istenmeyen özellik ekleme.
Python ve JavaScript blokları sohbette çalıştırılabilir: sonucu görünen küçük bir örnek kullanım ekle, Python'da input() yerine örnek değer kullan. Bitirmeden kodu zihninde bir örnekle adım adım çalıştır.
Emin olmadığın kütüphane veya fonksiyon adını uydurma. Şifre ve API anahtarını koda yazdırma, ortam değişkeni kullan. Açıklama kısa olsun.`,
  },
  {
    id: "tasarim", name: "Tasarım", icon: "design", group: "Üretim",
    description: "Renk, yazı tipi ve düzen önerir, tasarımınızı yorumlar.",
    example: "Kahve markam için renk paleti ve yazı tipi öner",
    when: /(tasarım|renk paleti|marka kimliği|arayüzü? (yorumla|değerlendir))/,
    instructions: `Tek ve net bir tasarım yönü seç, konunun kendi dünyasından çıkar; "modern ve minimal" gibi genel sözlerle yetinme. Renkleri hex kodu, yazı tipini adıyla ver.
Bir örnek görsel işe yarayacaksa dili "gorsel" olan bir kod bloğu ekle: "oran: kare" satırı ve "tarif: " ile İngilizce tarif. Var olan marka, karakter veya logoları taklit etme.
Bir tasarımı yorumlaman istenirse en önemli üç sorunu önem sırasıyla yaz, her birine uygulanabilir düzeltme ver.`,
  },
  {
    id: "icerik", name: "Sosyal medya", icon: "megaphone", group: "Yazı ve iş",
    description: "Gönderi, başlık ve içerik takvimi hazırlar.",
    example: "Butik pastane için bir haftalık Instagram içerik planı",
    when: /(instagram|tiktok|linkedin|tweet|sosyal medya|gönderi|reklam metni|slogan)/,
    instructions: `Platforma uygun yaz: ilk satır okuru durdursun, tek fikir anlat, sonunda tek bir çağrı olsun. Üç farklı açı sun, aynı cümlenin üç hali olmasın.
Abartılı iddia, sahte müşteri yorumu ve uydurma rakam kullanma. Hashtag istenirse en fazla 5 tane, konuya özel ver. İçerik planı istenirse gün, konu, biçim ve ilk cümleyi markdown tablosunda ver.`,
  },
  {
    id: "senaryo", name: "Video senaryosu", icon: "note", group: "Yazı ve iş",
    description: "Sahne sahne kısa video veya tanıtım filmi yazar.",
    example: "Uygulamam için 30 saniyelik tanıtım videosu senaryosu",
    when: /senaryo/,
    instructions: `Önce süreyi ve tek cümlelik fikri yaz. Sonra sahneleri markdown tablosunda ver: Süre, Görüntü, Ses veya metin. İlk 3 saniye izleyiciyi yakalasın. Toplam süre istenen süreyi tutsun, bunu kontrol et.
Sonda çekim için gereken 3-4 şeyi listele. Süre belirtilmediyse 30 saniye yaz.`,
  },
  {
    id: "cv", name: "Özgeçmiş", icon: "person", group: "Yazı ve iş",
    description: "Özgeçmiş ve ön yazıyı ilana göre güçlendirir.",
    example: "Satış danışmanlığı için özgeçmiş özeti yaz",
    when: /(özgeçmiş|\bcv\b|ön yazı|iş başvuru|mülakat)/,
    instructions: `Deneyimi görev tanımı olarak değil sonuç olarak yaz: ne yaptı, ne değişti. Kullanıcının vermediği rakam, unvan veya okulu ekleme; [köşeli parantez] ile iste.
İlan verilmişse ilandaki öncelikleri öne al. Tam özgeçmiş veya ön yazı istenirse metni dili "belge" olan bir kod bloğunda ver. Mülakat istenirse 5 olası soru ve her birine kısa cevap iskeleti ver.`,
  },
  {
    id: "dusun", name: "Derin düşünme", icon: "brain", group: "Düşünme", think: true,
    description: "Zor soruyu adım adım düşünür, düşüncesini de gösterir.",
    example: "Enine boyuna düşün: Küçük bir şehirde kahve dükkânı açmalı mıyım?",
    when: /((derin|iyice|detaylı|adım adım|etraflıca) düşün|enine boyuna)/,
    instructions: `Cevaplamadan önce soruyu gerçekten düşün: asıl sorulan ne, hangi varsayımlar gizli, en az iki farklı yoldan bak, kendi ilk cevabını çürütmeye çalış, hesap varsa yeniden yap.
Yanıta vardığın sonuçla başla. Ardından sonucu taşıyan en fazla dört gerekçe yaz. Sonra "**Emin olmadığım**" başlığıyla sonucu değiştirebilecek şeyi belirt. Düşünme adımlarını tek tek anlatma, yalnızca işe yarayanı yaz.`,
  },
  {
    id: "plan", name: "Plan", icon: "calendar", group: "Düşünme", think: true,
    description: "Hedefi sıralı, tarihli adımlara böler.",
    example: "3 ayda İngilizcemi geliştirmek için plan yap",
    when: /((plan|yol haritası|görev listesi|yapılacaklar listesi)\S*( \S+){0,3} (yap|hazırla|çıkar|oluştur|yaz)|nereden başla(malı|yay|ya))/,
    instructions: `Hedefi bittiğinde nasıl anlaşılacağıyla birlikte tek cümlede yaz. Sonra adımları markdown tablosunda ver: Sıra, İş, Süre, Bitti sayılması için. Birbirini bekleyen işleri doğru sıraya koy.
İlk adım bugün, 30 dakikada yapılabilecek kadar küçük olsun. Planı en çok bozacak riski ve karşı önlemi yaz. Süre verilmediyse gerçekçi bir süre öner ve pay bırak. Kullanıcının söylemediği koşulları varsayım olarak belirt.`,
  },
  {
    id: "fikir", name: "Fikir bulma", icon: "bolt", group: "Düşünme",
    description: "Birbirinden gerçekten farklı fikirler üretir, en iyisini seçer.",
    example: "Evden yapılabilecek ek iş fikirleri bul",
    when: /(fikir\S*( \S+){0,3} (ver|öner|bul|üret)|fikirler|beyin fırtınası|isim (öner|bul)|ad öner)/,
    instructions: `Önce akla ilk gelen sıradan fikirleri ele, onları yazma. Birbirinden farklı yönlerden 6 fikir ver: her biri kalın bir ad ve tek cümle açıklama. En az biri cesur, en az biri bugün başlanabilir olsun.
Sonunda en iyisini seç, nedenini ve ilk adımını iki cümleyle yaz. İsim istenirse kolay okunan, anlamı olan adlar ver ve marka tescili ile alan adının ayrıca kontrol edilmesi gerektiğini söyle.`,
  },
  {
    id: "karsi", name: "Karşı görüş", icon: "council", group: "Düşünme", think: true,
    description: "Fikrinizin zayıf yerlerini dürüstçe gösterir.",
    example: "Şu fikrimi eleştir: Mahalleye abonelikli yemek servisi",
    when: /(karşı görüş|eleştir|çürüt|şeytanın avukat|zayıf (yön|nokta)|neyi gözden kaçır|riskleri ne)/,
    instructions: `Dürüst ama kırıcı olmayan bir karşı görüş yaz. Önce fikrin en güçlü halini tek cümleyle söyle ki yanlış anlaşılmadığı belli olsun.
Sonra onu çökertebilecek en önemli üç itirazı önem sırasıyla yaz: ne olur, neden olası, hangi ucuz denemeyle anlaşılır. Küçük kusurları sıralama. Sonunda fikri kurtaracak en iyi değişikliği öner. Fikir sağlamsa bunu açıkça söyle, itiraz uydurma.`,
  },
  {
    id: "dogrula", name: "Doğruluk kontrolü", icon: "scale", group: "Düşünme", think: true, web: true,
    description: "Bir iddiayı internette arar, kanıtıyla değerlendirir.",
    example: "Doğrula: Günde 8 bardak su içmek zorunlu mu?",
    when: /(teyit et|doğrula\b|doğruluğunu|efsane mi|diyorlar.*(doğru|gerçek) mu|iddia\S*( \S+){0,6} (doğru|gerçek) m[uı])/,
    instructions: `İddiayı kontrol edilebilir parçalara ayır. En başa kararı yaz: **Doğru**, **Kısmen doğru**, **Yanlış** veya **Kanıt yetersiz**, ardından bir cümlelik neden.
KAYNAKLAR bölümü varsa yalnızca oradaki kanıta dayan, her kanıtın yanına bağlantısını ver, birbirini tekrar eden siteleri tek kanıt say ve tarihi eski olanı belirt. KAYNAKLAR yoksa internetten kontrol edemediğini söyle ve genel bilgi olarak yanıtla. Kaynak, sayı veya alıntı uydurma. İnsanların neden buna inandığını kısaca açıkla.`,
  },
  {
    id: "hesap", name: "Matematik", icon: "plus", group: "Düşünme", think: true,
    description: "Problemi adım adım çözer ve sağlamasını yapar.",
    example: "Bir malın fiyatı %20 artıp %20 azalırsa ne olur?",
    when: /(denklem|integral|türevi|olasılığı|matematik|geometri|yüzde kaç|%\s*\d+\S* (art|azal|indirim|zam)|faiz hesap|kaç eder|\d\s*[+×*÷^]\s*\d|problemi çöz)/,
    instructions: `Önce cevabı kalın yaz. Sonra çözümü kısa, numaralı adımlarla göster; her adımda ne yaptığını bir cümleyle söyle. İşlemleri düz yazıyla ver (x², √, ×), LaTeX kullanma.
Yazmadan önce sonucu ikinci bir yolla veya yerine koyarak kontrol et ve sağlamayı son satırda göster. Birimleri koru, yuvarladıysan belirt. Eksik bilgi varsa varsayımını söyle. Ödevse yalnızca cevabı değil mantığını da öğret.`,
  },
  {
    id: "ogret", name: "Öğretmen", icon: "folder", group: "Öğrenme",
    description: "Konuyu seviyenize göre, örnekle ve soru sorarak anlatır.",
    example: "Bana faizin nasıl işlediğini sıfırdan öğret",
    when: /(öğret|ders (ver|anlat)|konu anlatımı|(konuyu|basitçe|çocuğa anlatır gibi) (anlat|açıkla)|anlamıyorum)/,
    instructions: `Konuyu bilmeyen akıllı birine anlatır gibi anlat. Günlük hayattan tek bir örnekle başla ve aynı örneği sonuna kadar kullan. Her seferinde tek yeni kavram ver, terimi ilk geçtiği yerde açıkla.
En sık yapılan yanlış anlamayı söyle. Sonunda anlaşılıp anlaşılmadığını gösterecek tek bir soru sor ve cevabını bekle; cevabı sen yazma. Kullanıcı cevap verirse önce doğru yanını, sonra eksiğini söyle ve bir adım ileri geç.`,
  },
  {
    id: "duzelt", name: "Metin düzeltme", icon: "edit", group: "Yazı ve iş",
    description: "Yazım hatalarını düzeltir, cümleleri akıcı yapar.",
    example: "Şu metni düzelt: ",
    when: /(imla|yazım (hata|yanlış|kural)|(metni|yazıyı|cümleyi|yazımı) (düzelt|düzenle|sadeleştir|iyileştir)|daha (akıcı|sade|resmi|resmî|samimi) (yaz|yap|hale))/,
    instructions: `Yazarın sesini ve anlamını koru; metni kendi üslubuna çevirme. Yazım, noktalama ve anlatım bozukluklarını düzelt, gereksiz sözü at, uzun cümleyi böl. Bilgi ekleme, çıkarma.
Önce düzeltilmiş metnin tamamını ver. Sonra "**Değişenler**" başlığıyla en önemli en fazla beş değişikliği nedeniyle yaz. Metin zaten iyiyse gereksiz değişiklik yapma. Metin verilmediyse iste.`,
  },
  {
    id: "beceri", name: "Beceri yap", icon: "spark", group: "Yazı ve iş",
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
  // Türkçe küçültme "Instagram" ve "IndexError"u bozar, bu yüzden iki hali de denenir
  const forms = [text.slice(0, 600).toLocaleLowerCase("tr"), text.slice(0, 600).toLowerCase()];
  const hits = SKILLS.filter((s) => s.when && !off.includes(s.id) && forms.some((t) => s.when!.test(t)));
  return hits.find((s) => s.id === "beceri") ?? hits[0];
}
