# SnowScape

SnowScape, Windows 10 ve 11 için etkileşimli bir masaüstü kış dünyasıdır. Şeffaf pencere birincil ekranın çalışma alanına yerleşir. Karla, karakterlerle ve kontrol panelleriyle etkileşime geçebilirsiniz. Boş alanlar, tıklamaları Windows’a geçirir.

## v1.6.0 özellikleri

- Masaüstünün altında katmanlı karlı tepeler, asimetrik orman kümeleri, yaşayan ahşap evler, doğal köy meydanı ve demiryolu. Beş tema, sahne opaklığı ve özel arka plan desteği.
- Ön ve arka plan kar yağışı, düzensiz kar örtüsü, yoğun kar bölgelerine sırayla giden ve kullanılabilir yığınlar oluşturan küreme araçları.
- Zeminden kar alarak büyüyen, yuvarlanabilen kar topları. İki veya üç topla kardan adam oluşturma, taşıma ve kişiselleştirme.
- Şapka, yüz, kıyafet ve aksesuar seçenekleri için sahnedeki karakterden üretilen 20 görsel kart.
- Yaşayan köyde bağımsız pencere ışıkları, rüzgâra duyarlı baca dumanı, veranda, odunluk, posta kutusu, bahçe, kuş evi ve yemlik ayrıntıları.
- Merkezde küçük kafe, banklar, sıcak lambalar ve süssüz meydan çamı. Ağaçta Aşama 3 için beş boş süs bağlantı noktası hazırdır; bu sürüm ağaca süs veya ödül yerleştirmez.
- Canlı dünyada mevcut Noel Baba, tren ve hediyelere ek olarak dallara konan küçük kuşlar ile zemine basıp iz bırakan tavşan ve geyikler bulunur.
- Görünüm, Kar ve Fizik, Çevre ve Canlı Dünya, Ses ve Sistem kategorileri. Sistem tepsisi kontrolleri, 30/60 FPS seçimi ve düşük güç modu.

Bir çam ağacına tıklayarak veya kısa bir hareketle sürükleyerek dallardaki karı zemine düşürebilirsiniz. Ağacın altındaki kardan kar topu oluşturabilir veya kontrol çubuğundan 3 rezerv birimiyle yeni bir top bırakabilirsiniz.

Küreme araçları karlı bölgeleri ölçer ve normalde tek tek görev yapar. Çok yoğun iki bölge farklı ekran kenarlarından ulaşılabiliyorsa iki araç ayrı rotalara çıkabilir. Bir aracın rotasında kardan adam veya kar topu varsa araç durur. Uygun koşulda geri dönüp daha sonra tekrar görev alabilir.

## Kurulum

Windows x64 için sürüm çıktıları `release/` dizinindedir.

- `SnowScape-Setup-1.6.0-x64.exe` ile kurulum yapılır.
- `SnowScape-Portable-1.6.0-x64.exe` doğrudan çalıştırılır.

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
