# RasyonPro — Büyükbaş ve Küçükbaş Rasyon Hazırlama & Optimizasyon

Büyükbaş ve küçükbaş hayvanlar için **NRC standartlarına** (2001 Süt Sığırı, 2016 Besi Sığırı, 2007 Küçükbaş) dayalı, **Next.js (App Router) + React + TypeScript** ile geliştirilmiş günlük rasyon hesaplama ve doğrusal programlama (Simplex) optimizasyon uygulaması.

## Öne Çıkan Özellikler

- **19 Fizyolojik Dönem (Büyükbaş & Küçükbaş)**
  - **Büyükbaş — Süt / Dişi (NRC 2001):** Buzağı, Büyütme Düvesi, Gebe Düve, Erken Laktasyon, Orta & Geç Laktasyon, Erken Kuru ve Yakın Kuru (Geçiş).
  - **Büyükbaş — Besilik Erkek (NRC 2016):** Besi Başlangıç, Besi Geliştirme, Besi Bitirme.
  - **Küçükbaş — Koyun & Keçi Alt Tür Destekli (NRC 2007):**
    - *Süt / Damızlık Dişi:* Kuzu/Oğlak, Toklu/Çebiç, Erken Gebelik, Geç Gebelik (tekiz/ikiz/üçüz yavru sayısı seçimiyle), Laktasyon, Kuruya Çıkma & Flushing.
    - *Besilik Erkek:* Kuzu/Oğlak Besi Başlangıç, Besi Bitirme, Koç/Teke Besi & Aşım.
- **21 Yem Hammaddesi + Özel Yem Yönetimi (`/yemler`)**
  - Yonca kuru otu, mısır silajı, saman, çayır/fiğ-yulaf otu, yaş şeker pancarı posası, arpa, buğday, mısır, melas, ayçiçek/pamuk/soya/kanola küspeleri, tam yağlı pamuk tohumu (çiğit), fabrikasyon süt/besi/başlangıç yemleri, mermer tozu, DCP, soda ve tuz-vitamin-mineral premiksi.
  - Güncel fiyat ve laboratuvar analizleri düzenlenebilir, yeni özel yem eklenebilir (`localStorage`).
- **Simplex Tabanlı En İyi Rasyon Oluşturucu**
  - Saf TypeScript hedef programlama çözücüsü ile **Ekonomik & Dengeli** veya **Maks. Besin Uyumu** modlarında optimum rasyon.
  - Özel besin hedefi girme, min/maks kg kilitleme ve fizyolojik güvenlik tavanları.
- **Canlı Analiz, Metabolik Sağlık Uyarıları ve Çıktı**
  - Rasyon kalite skoru (`/100`), baş/gün ve sürü/gün maliyet, 1 kg süt / 1 kg et maliyeti, Kaba:Kesif oranı, Ca:P dengesi ve günlük sürü TMR tablosu.
  - Asidoz, idrar taşı (ürolitiazis), kuru dönem süt humması (hipokalsemi), gebelik toksemisi, negatif enerji dengesi/ketozis ve gossipol uyarıları.
  - Excel uyumlu UTF-8 CSV dışa aktarma, rasyon kaydetme/yükleme ve yazdırılabilir TMR karışım fişi (`@media print`).
- **Dönemsel Besleme Rehberi (`/rehber`)**
  - 19 fizyolojik dönemin tamamı için NRC karşılaştırma kartları ve kritik besleme uyarıları.
- **Mobil Uyumlu Tasarım**
  - Saf Vanilla CSS tasarım sistemi ile `390×844` telefon ekranlarında sıfır yatay taşmalı duyarlı arayüz.

## Yerel Kurulum ve Çalıştırma

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.

### Hesaplama Motorunu Doğrulama

```bash
npx tsx scripts/verify-engine.ts
```

### Lint ve Production Derlemesi

```bash
npm run lint
npm run build
```

## Vercel'e Deploy

Bu proje tamamen istemci tarafında çalışan statik/SSR uyumlu bir Next.js uygulamasıdır; ekstra ortam değişkeni veya veritabanı gerektirmez.

1. [Vercel → Add New Project](https://vercel.com/new) sayfasını açın.
2. Bu GitHub reposunu (`cadaix/rasyon-hesaplayici`) seçip **Import** edin.
3. Varsayılan Next.js ayarlarıyla **Deploy** butonuna tıklayın.

## Bilimsel Uyarı

Hesaplamalar NRC (2001, 2007, 2016) ve INRA referans değerlerine dayanır. Çiftliğinizdeki kaba yemlerin laboratuvar analiz sonuçlarını girmeniz önerilir; kritik sürü kararları için veteriner hekiminize veya zooteknistinize danışın.
