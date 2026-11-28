# SnowScape

**Windows 10 ve 11 için interaktif, pastel ve huzurlu masaüstü kış dünyası.**

SnowScape; sıradan bir hareketli duvar kâğıdı veya web sayfası değil, Windows masaüstünüzde yaşayan şeffaf, çerçevesiz ve tıklanabilir bir kış dünyasıdır. Boş alanlardaki fare tıklamalarını engellemeden masaüstü simgelerinize ve görev çubuğuna tam erişim sağlar.

## Özellikler

- **Dinamik Kar Yağışı ve Birikim**: Çok katmanlı kar taneleri, ayarlanabilir yoğunluk ve rüzgâr, ekranın alt kısmında doğal olarak biriken ve yumuşayan kar tabakası.
- **Pastel Kar Küreme Araçları**: Otomatik devriye gezen 0–3 adet pastel kar küreme aracı biriken karları temizleyerek toplama noktalarına taşır ve kullanılabilir kar rezervine ekler.
- **İnteraktif Kar Topları (Matter.js)**: Kar tabakasından veya `+ Kar Topu` düğmesinden kar topu oluşturup sürükleyerek ve yuvarlayarak büyütebilir, yerçekimi, sürtünme ve çarpışma fiziğiyle fırlatabilirsiniz.
- **Kardan Adam Oluşturma ve Kişiselleştirme**:
  - 2 veya 3 kar topunu üst üste getirerek yumuşak birleşme animasyonuyla kardan adam oluşturun.
  - Kardan adama tıklayarak açılan yarı saydam panelden **Şapka** (Bere, Noel Baba, Silindir), **Yüz** (Klasik, Mutlu, Uykulu, Şaşkın), **Kıyafet** (Atkı, Kazak, Mont, Papyon, Smokin + pastel renk paleti), **Aksesuar** (Süpürge, Eldiven, Kakao, Çiçek, Hediye), **İsim**, **Boyut** ve **Silme** seçeneklerini anında uygulayın.
  - Kardan adamlar göz kırpar, el sallar ve imleç hareketlerini takip eder.
- **Canlı Kış Dünyası**: Noel Baba ve geyikli kızak, penguen/kedi/tavşan ziyaretleri, açılabilir paraşütlü hediye kutuları, bacalardan çıkan duman ve uzakta geçen küçük tren.
- **5 Pastel Tema + Özel Duvar Kâğıdı**: Pastel Kış Sabahı, Pudra Pembesi Gün Batımı, Lavanta Kış Gecesi, Sıcak Noel Köyü, Minimalist Karlı Orman ve Windows duvar kâğıdınıza dokunmayan özel görsel katmanı.
- **Windows Masaüstü Entegrasyonu**: Sistem tepsisi menüsü (Duraklat, Gizle, Her Zaman Üstte, Windows Başlangıcında Çalıştır, Çıkış), 30/60 FPS seçimi, Düşük Güç Modu ve yerel JSON kalıcılığı (`%APPDATA%/snowscape/snowscape-state.json`).

## Kurulum ve Çalıştırma

### Gereksinimler
- Windows 10 veya 11 (x64)
- Node.js 20+ (LTS önerilir)

### Geliştirme Ortamı

```bash
npm install
npm run dev
```

### Doğrulama ve Testler

```bash
npm run typecheck
npm test
npm run build
```

### Windows EXE Kurulum Paketi (NSIS + Portable)

```bash
npm run dist
```

Oluşturulan kurulum dosyaları `release/` klasörüne yazılır.

## Güvenlik ve Gizlilik

- İnternet bağlantısı, üyelik veya ücretli API gerektirmez; tüm ortam sesleri Web Audio API ile yerel olarak sentezlenir.
- Electron `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` ve `webSecurity: true` ile yapılandırılmıştır.
- Özel duvar kâğıdı seçimi yalnızca SnowScape katmanı içinde gösterilir; sistem duvar kâğıdını değiştirmez.
