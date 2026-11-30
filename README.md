# SnowScape

SnowScape, Windows 10 ve 11 için etkileşimli bir masaüstü kış dünyasıdır. Şeffaf pencere birincil ekranın çalışma alanına yerleşir. Karla, karakterlerle ve kontrol panelleriyle etkileşime geçebilirsiniz. Boş alanlar, tıklamaları Windows’a geçirir.

## v1.11.0 özellikleri

SnowScape ilk açılışta kısa bir karşılama kartı gösterir. **Kış dünyasını keşfet** düğmesiyle gerçek kontrolleri bir deneme sahnesinde kullanabilirsin. **Şimdilik atla** ile doğrudan masaüstüne dönersin. Rehbere daha sonra **Ayarlar → Sistem → Yardım ve Kullanım Rehberi** bölümünden ulaşabilirsin. Deneme hediyeleri, süsler ve ayarlar kişisel kayıtlarına aktarılmaz. Mevcut profiller rehberi ayarlardan isteğe bağlı olarak açabilir.

- Masaüstünün altında katmanlı karlı tepeler, asimetrik orman kümeleri, yaşayan ahşap evler, doğal köy meydanı ve demiryolu. Beş tema, sahne opaklığı ve özel arka plan desteği.
- Ön ve arka plan kar yağışı, düzensiz kar örtüsü, yoğun kar bölgelerine sırayla giden ve kullanılabilir yığınlar oluşturan küreme araçları.
- Zeminden kar alarak büyüyen, yuvarlanabilen kar topları. İki veya üç topla kardan adam oluşturma, taşıma ve kişiselleştirme.
- Şapka, yüz, kıyafet ve aksesuar seçenekleri için sahnedeki karakterden üretilen 20 görsel kart.
- Yaşayan köyde bağımsız pencere ışıkları, rüzgâra duyarlı baca dumanı, veranda, odunluk, posta kutusu, bahçe, kuş evi ve yemlik ayrıntıları.
- Meydanın önüne düşen Noel Baba hediyeleri ağaç süsleri, mevcut kardan adam ödülleri ve kar rezervi kazandırır.
- **Ağaç süsleri** panelinden bir süs seçip çamın işaretli bir dalına tıklayın veya süsü dala sürükleyin. Altı türden toplam 12 süs ve yerleşimleri kaydedilir. Ağaç dolduğunda sıcak ışıklar yanar.
- Sağ alttaki çam, hediye ve ayar simgeleri ilgili panelleri açar. Ağaç tamamlanınca yeni hediyeler **Kış koleksiyonu** için kardan adam, köy, hayvan, araç ve ağaç stilleri verir. Bir kilidi açık karta tıklayarak öğeyi kullanabilir veya tekrar tıklayarak kaldırabilirsiniz. Hayvan seçimi sonraki gelişe uygulanır.
- İlk 28 tasarım toplandığında 28 alternatif renk ve desen açılır. Çekiliş ağırlıkları yaygın %45, nadir %30, epik %20, efsanevi %5’tir. Bir sınıftaki ödüller bitince ağırlıklar elde kalmış sınıflar arasında paylaşılır.
- Gevşek bir kar topuna sağ tıklayın ve **Kar topunu sil** seçeneğine basın. Topun karı zemine döner.
- Canlı dünyada mevcut Noel Baba, tren ve hediyelere ek olarak dallara konan küçük kuşlar ile zemine basıp iz bırakan tavşan ve geyikler bulunur.
- Görünüm, Kar ve Fizik, Çevre ve Canlı Dünya, Ses ve Sistem kategorileri. Sistem tepsisi kontrolleri ve üç performans profili.

Bir çam ağacına tıklayarak veya kısa bir hareketle sürükleyerek dallardaki karı zemine düşürebilirsiniz. Ağacın altındaki kardan kar topu oluşturabilir veya kontrol çubuğundan 3 rezerv birimiyle yeni bir top bırakabilirsiniz.

Küreme araçları yoğun kar bölgelerine sırayla gider. Bir aracın rotasında kardan adam veya kar topu varsa araç geri çekilebilir ve başka bir çıkış kullanabilir. Hediye kutuları araçların rotasını engellemez.

**Kar ve Fizik** ayarlarından fare etkisini ve kar süpürmeyi ayrı ayrı açabilirsiniz. Fare etkisi yakındaki taneleri savurur ve kardan adamın şapkasına tıklayınca biriken karı zemine bırakır. Zemindeki karı bir yöne taşımak için Shift tuşuna basarak kar örtüsünü sürükleyin. **Ses** kategorisindeki isteğe bağlı ortam sesleri varsayılan olarak kapalıdır.

## Kurulum

Windows x64 için sürüm çıktıları `release/` dizinindedir.

- `SnowScape-Setup-1.11.0-x64.exe` ile kurulum yapılır.
- `SnowScape-Portable-1.11.0-x64.exe` doğrudan çalıştırılır.
- `release/SHA256SUMS.txt` iki çalıştırıcının SHA-256 özetini içerir.

Ayarlar, kardan adamlar, kar rezervi ve koleksiyonlar Electron kullanıcı verisi dizinindeki `snowscape-state.json` dosyasında tutulur. Önceki geçerli kayıt aynı dizinde `snowscape-state.json.bak` olarak saklanır. Önceden kaydedilmiş sahne opaklığı yüklenir. Yeni profiller yüzde 72 opaklıkla açılır ve Görünüm kategorisinden ayarlanabilir. Özel arka plan yalnızca SnowScape içinde gösterilir.

**Sistem** kategorisinden Düşük (30 FPS), Dengeli (60 FPS) veya daha yoğun kar ve efektler sunan Yüksek (60 FPS hedefi) profili seçilir. **Tam ekranda otomatik duraklat** isteğe bağlıdır ve varsayılan olarak kapalıdır.

v1.10.1, orman katmanlarını ve çok az değişen kar yüzeyini önbellekten tekrar kullanır. Gerçek kare hızı Windows masaüstü birleştirmesine, ekran yenileme hızına ve sahne yüküne bağlıdır. Karşılaştırmalı sonuçlar [test raporunda](TEST_REPORT.md) yer alır.

**Canlı hava durumu** için sağ alttaki sıcaklığa tıklayın. Şehir ve ilçe arayın veya Windows konumunu bir kez kullanmaya izin verin. Klasik Kış varsayılan sahne modudur. Gösterge iki modda da çalışır. Yalnızca Canlı Hava Durumu, yeni kar yağışını ve rüzgârı gerçek veriye göre değiştirir.

Son alınan hava verisi ve konum tercihi yerel olarak saklanır. İnternet kesilince son değer eski veri etiketiyle gösterilir. Son hava verisi bir saati geçtiğinde sahnede klasik ayarlara dönülür. Kullanıcı bir konum seçmeden periyodik sorgu başlamaz. Windows konumundan kullanılan yaklaşık koordinatlar hava durumu için Open-Meteo’ya gönderilir. Ücretsiz API ticari olmayan kullanım içindir. [Open-Meteo koşulları](https://open-meteo.com/en/terms) · [Kaynak bildirimleri](THIRD_PARTY_NOTICES.md)

Karşılama ve rehber tercihi ayrı `onboarding.json` dosyasında saklanır. Rehber sırasında konum seçiminin nerede yapıldığı gösterilir. Arama ve Windows konum izni normal sahneye döndüğünde kullanılabilir.

[Kurulum ve kullanım kılavuzu](KULLANIM.md) · [Test raporu](TEST_REPORT.md) · [Üçüncü taraf lisansları](THIRD_PARTY_NOTICES.md)

![SnowScape v1.10.0 sıcaklık ve hava durumu ayrıntıları](artifacts/snowscape-1.10.0-weather.png)

## Geliştirme ve doğrulama

Geliştirme için Node.js 22.13+ ve Windows x64 kullanın. Tam ekran algılama aracı Windows’un yerleşik .NET Framework C# derleyicisiyle hazırlanır.

```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run test:weather
npm run build
node tests/windows-smoke.mjs
npm run dist
```

Windows duman testi, geçici bir kullanıcı profiliyle Electron’u başlatır ve kapatır. Ekran ölçülerini, temel arayüz davranışını, kayıt ve yeniden açılışı ve Canvas kare hızını kontrol eder. Paketli uygulama aynı testle denetlenebilir.

```bash
node tests/windows-smoke.mjs release/win-unpacked/SnowScape.exe
```

Sürüm ayrıntıları [CHANGELOG.md](CHANGELOG.md) içinde, doğrulama kapsamı [TEST_REPORT.md](TEST_REPORT.md) içinde yer alır.
