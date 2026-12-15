// Yapay zeka bağlanana kadar gösterilen örnek yanıtlar.
// Hem sunucu (Edge Function) hem de "Demoyu gez" modu bu dosyayı kullanır.

const SAMPLES: { match: RegExp; reply: string }[] = [
  {
    match: /kira/i,
    reply: `Kira sözleşmesini imzalamadan önce şu dört noktaya bakın:

1. **Artış maddesi.** Artışın hangi orana göre ve ne zaman yapılacağı açıkça yazmalı.
2. **Depozito.** Tutar, hangi hesaba yatacağı ve iade koşulu belirtilmeli.
3. **Demirbaş listesi.** Teslim anındaki durumu fotoğraflayın ve sözleşmeye ekleyin.
4. **Aidat ve onarımlar.** Hangi masrafın kime ait olduğu tek tek yazılmalı.

Sözleşmedeki belirsiz bir maddeyi buraya yapıştırırsanız birlikte sadeleştirebiliriz.`,
  },
  {
    match: /teklif/i,
    reply: `İki teklifi aynı ölçütlerle yan yana koyalım:

| Ölçüt | A teklifi | B teklifi |
| --- | --- | --- |
| Net maaş | … | … |
| Yan haklar | … | … |
| Yol süresi | … | … |
| Öğrenme fırsatı | … | … |

Önce sizin için vazgeçilmez olan **iki ölçütü** seçin. Kararı çoğunlukla onlar belirler, geri kalanı eşitliği bozar.

Bana maaşları ve sizi kararsız bırakan konuyu yazın, tabloyu dolduralım.`,
  },
  {
    match: /e-?posta|gecikme/i,
    reply: `Şöyle bir taslak kullanabilirsiniz:

> Merhaba [Ad],
>
> Siparişinizin teslimi planladığımızdan geç kalıyor. Nedeni [kısa sebep]. Yeni teslim tarihimiz **[tarih]**.
>
> Beklemek istemezseniz siparişi ücretsiz iptal edebiliriz. Hangisini tercih edersiniz?
>
> [Adınız]

Sebebi tek cümlede tuttum ve müşteriye bir seçenek bıraktım. Daha resmî bir dil isterseniz söyleyin.`,
  },
  {
    match: /bütçe/i,
    reply: `Üç adımda bir aylık plan çıkaralım:

1. **Sabit giderleri** yazın: kira, faturalar, kredi.
2. **Birikimi** maaş günü ayırın, ay sonuna bırakmayın.
3. Kalanı **haftalara bölün**. Haftalık sınırı takip etmek aylığa göre daha kolaydır.

Aylık gelirinizi ve sabit giderlerinizi yazarsanız haftalık sınırınızı hesaplayabiliriz.`,
  },
];

export function demoReply(question: string): string {
  const hit = SAMPLES.find((s) => s.match.test(question));
  const note = "*Bu hazır bir örnek yanıttır. Yapay zeka henüz bağlanmadı.*";
  if (hit) return `${note}\n\n${hit.reply}`;
  return `${note}\n\nSorunuz ulaştı. Yapay zeka bağlandığında yanıtı burada, yazıldıkça göreceksiniz.\n\nŞimdilik başlangıç ekranındaki örnek sorulardan birini deneyebilirsiniz.`;
}
