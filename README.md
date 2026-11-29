# SnowScape

SnowScape, Windows 10 ve 11 için etkileşimli bir masaüstü kış dünyasıdır. Şeffaf pencere birincil ekranın çalışma alanına yerleşir. Karla, karakterlerle ve kontrol panelleriyle etkileşime geçebilirsiniz. Boş alanlar, tıklamaları Windows’a geçirir.

## v1.3.0 özellikleri

- Masaüstünün altında katmanlı karlı tepeler, stilize çamlar, ahşap evler ve demiryolu. Beş tema, sahne opaklığı ve özel arka plan desteği.
- Ön ve arka plan kar yağışı, düzensiz kar örtüsü, yoğun kar bölgelerine sırayla giden ve kullanılabilir yığınlar oluşturan küreme araçları.
- Zeminden kar alarak büyüyen, yuvarlanabilen kar topları. İki veya üç topla kardan adam oluşturma, taşıma ve kişiselleştirme.
- Şapka, yüz, kıyafet ve aksesuar seçenekleri için sahnedeki karakterden üretilen 20 görsel kart.
- Canlı dünyada Noel Baba ve geyikleri, tren, penguen, kedi, tavşan ve açılabilir hediyeler.
- Görünüm, Kar ve Fizik, Çevre ve Canlı Dünya, Ses ve Sistem kategorileri. Sistem tepsisi kontrolleri, 30/60 FPS seçimi ve düşük güç modu.

Bir çam ağacına tıklayarak veya kısa bir hareketle sürükleyerek dallardaki karı zemine düşürebilirsiniz. Ağacın altındaki kardan kar topu oluşturabilir veya kontrol çubuğundan 3 rezerv birimiyle yeni bir top bırakabilirsiniz.

Küreme araçları karlı bölgeleri ölçer ve normalde tek tek görev yapar. Çok yoğun iki bölge farklı ekran kenarlarından ulaşılabiliyorsa iki araç ayrı rotalara çıkabilir. Bir aracın rotasında kardan adam veya kar topu varsa araç durur. Uygun koşulda geri dönüp daha sonra tekrar görev alabilir.

## Kurulum

Windows x64 için sürüm çıktıları `release/` dizinindedir.

- `SnowScape-Setup-1.3.0-x64.exe` ile kurulum yapılır.
- `SnowScape-Portable-1.3.0-x64.exe` doğrudan çalıştırılır.

Ayarlar, kardan adamlar ve kar rezervi Electron kullanıcı verisi dizinindeki `snowscape-state.json` dosyasında tutulur. v1.0 kayıt şeması korunur. Önceden kaydedilmiş sahne opaklığı yüklenir. Yeni profiller yüzde 72 opaklıkla açılır ve Görünüm kategorisinden ayarlanabilir. Özel arka plan yalnızca SnowScape içinde gösterilir.

## Geliştirme ve doğrulama

Geliştirme için Node.js 22.13+ ve Windows x64 kullanın.

```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run build
node tests/windows-smoke.mjs
npm run dist
```

Windows duman testi, geçici bir kullanıcı profiliyle Electron’u başlatır ve kapatır. Ekran ölçülerini, temel arayüz davranışını, kayıt ve yeniden açılışı ve Canvas kare hızını kontrol eder. Paketli uygulama aynı testle denetlenebilir.

```bash
node tests/windows-smoke.mjs release/win-unpacked/SnowScape.exe
```

Sürüm ayrıntıları [CHANGELOG.md](CHANGELOG.md) içinde, doğrulama kapsamı [TEST_REPORT.md](TEST_REPORT.md) içinde yer alır.
