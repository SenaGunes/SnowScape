# SnowScape — Test ve Doğrulama Raporu

## 1.11.1 — Public Beta adayı

Windows 10 x64 (19045), Electron 33.4.11. TypeScript ve üretim derlemesi geçti. 36 motor ve 3 hava servisi testi geçti. Silme menüsü regresyonu, uygulama içi rehberde büyütülen topa gecikmeli sağ tıklamayla denetleniyor.

Dağıtılacak Setup ve Portable EXE’leri v1.11.1 olarak üretildi. İç uygulamalar x64, paketlerdeki `app.asar` aynı ve SHA-256 değerleri sürümün checksum dosyasıyla eşleşiyor. Setup’tan çıkarılan uygulama geçici profilde ilk açılış, canlı hava, kayıt yazma ve yeniden açılış kontrollerini geçti. Tam kurulum, yükseltme ve kaldırma ile Windows 11 bu ortamda test edilmedi.

Dağıtılacak Portable EXE ile üç bağımsız rehber profili 19 adımın tamamını geçti. Zorla kapanma testi, gerçek Electron ana sürecini sonlandırdı ve kaydı farklı bir PID ile doğruladı. Normal çıkış, bozuk birincil kayıt yedeği ve konum onayı iptali de geçti.

Birleşik smoke koşusu tam ekran ön plan durumunu beklerken zaman aşımına uğradı. Ön plan sahipliği doğrulanan ayrı senaryo, dağıtılacak Portable ve Setup’tan çıkarılan uygulamada duraklatma ve devam etmeyi geçti.

Setup paketlerinden çıkarılan v1.11.0 ve v1.11.1 uygulamaları 1853 × 1080 alanda, Dengeli profilde ve küreme kapalıyken A–B–B–A sırasıyla karşılaştırıldı. Canlı dünya kapalıyken medyan FPS 59,50 → 60,00, açıkken 59,90 → 59,95. Her sürüm ve sahne için altı kısa Canvas örneği kullanıldı.

## 1.11.0 — İlk açılış ve kullanım rehberi

Windows 10 x64 (19045), Electron 33.4.11 ve 1853 × 1080 yerel çalışma alanı. TypeScript ve üretim derlemesi geçti. Önceki 37 otomatik testin yanı sıra doğru eylemle ilerleme ve beklemeden etkileşimli örnek hediye senaryoları geçti. Toplam 39 test.

| Portable senaryosu | Sonuç |
| --- | --- |
| İlk açılış ve bitirme | Karşılama başlığı ve logo yüklendi. 19 adım gerçek uygulama kontrolleriyle, elle ilerletme kullanmadan tamamlandı. Kapatıp açınca karşılama tekrar gelmedi. |
| Atlama ve yeniden açma | İlk karşılama atlandı. Yeniden başlatmada otomatik açılmadı. Ayarlardan deneme tekrar açıldı. İleri, Geri, Adımı atla ve kapatma işlevleri denendi. Tamamlanma bilgisi daha sonraki bir denemeyi kapatınca korundu. |
| Eski kayıt ve duraklatılmış sahne | Eski kardan adam, kar rezervi, ayarlar, süs ve koleksiyon tercihi yüklendi. Karşılama açılmadı. Rehber kapandığında kayıt ve önceden duraklatılan Canvas görüntüsü aynı kaldı. |
| Eğitim örnekleri | Dal ve çatı karı, kar topu büyütme ve silme, birleştirme, kıyafet, hediye, süs ve koleksiyon gerçek işleyicilerle kullanıldı. Hava adımında konum onayı açılmadı. Deneme duraklatması sıfır kare verdi ve pencerenin gerçek duraklatma durumu değişmedi. |
| Yerleşim | Karşılama 320 × 360, 1366 × 768, 3840 × 2160 ve %125 DPI eşdeğeri görünümde sınırlar içinde kaldı. 320 × 360’ta kar küreme ayar paneli ve rehber kartı çakışmadı. Işık halkasının işaretçi olaylarını yakalamadığı doğrulandı. |

Rehber açıkken yerel Windows işaretçi sorgusu rehber düğmesini ve kontrol çubuğunu SnowScape’e, boş masaüstü alanını alttaki Chrome penceresine, görev çubuğunu Explorer’a yönlendirdi. Paketli uygulamada gerçek hava verisi ve çevrim dışı geri dönüş, beş çözünürlük ile iki DPI emülasyonu, tam ekran duraklatma, tek örnek, eski kayıt ve yedekten kurtarma da geçti. Normal sahne regresyonunda iki bağımsız küreme görevi, kızak ve hediye, 12 süs kutlaması, beş koleksiyon kategorisi, duvar kâğıdı ve kar fiziği aynı akışta doğrulandı.

### Rehber kapalıyken performans

Her iki Portable sürüm aynı Windows oturumunda görünür ve Dengeli profilde ölçüldü. Sabit sahne koşusunda küreme ve canlı dünya kapatıldı, kar ayarları eşitlendi. Değerler dört örneğin medyanı.

| Sabit sahne | v1.10.1 | v1.11.0 |
| --- | ---: | ---: |
| FPS | 55,5 | 55,5 |
| p95 kare aralığı | 26,7 ms | 23,1 ms |
| CPU | %7,4 | %8,2 |
| 3D GPU motoru | %41,1 | %39,6 |
| RAM çalışma kümesi | 373,5 MiB | 369,8 MiB |

Canlı dünyanın açık olduğu koşuda eski ve yeni paket sırasıyla 43,7 ve 39,7 medyan FPS verdi. Ters sıradaki kısa ölçümde 51,3 ve 36,2 FPS görüldü. Küreme ve çevre animasyonlarının zamanlaması farklıydı. Düşük kare hızı örneklerinde Chromium kare bildirimleri Canvas kare hızına yakındı. Canlı sahnedeki farkın kaynağı belirlenmedi ve aynı kare hızının korunduğu doğrulanmadı. Düşük profil paketli arayüz testinde 29,9–30,0 FPS verdi. Ham örnekler ve profiler çıktıları yerel `release/performance/onboarding-*` dosyalarında.

Setup ve Portable Windows x64 dosyaları oluşturuldu. İki NSIS arşivinin bütünlük denetimi sıfır çıkış kodu verdi. 7-Zip iki arşiv için de son veri uyarısı bildirdi. Dağıtılacak Setup sihirbazı açıldı. Bu aşamada tam kurulum ve Windows 11 testi yapılmadı. SHA-256 değerleri `release/SHA256SUMS.txt` dosyasında.

## 1.10.1 — Performans ve düzeltmeler

Windows 10 Pro x64 (19045), 12 mantıksal işlemci, GeForce GTX 1050 Ti, Electron 33.4.11 ve 1853 × 1080 çalışma alanı. TypeScript denetimi, derleme, 34 motor testi ve 3 hava servisi testi geçti. Önceki 35 senaryoya zemin önbelleği ve yinelenen hava durumu bildirimleri için iki regresyon eklendi.

### İlk düşüşün yeniden üretimi

v1.10.0 Portable, görünür Dengeli ve Klasik Kış ayarlarında İstanbul/Kadıköy hava verisiyle açıldı. Dakikada bir alınan örneklerde ilk 58,6 FPS, beşinci dakikada 44,5 FPS ve 14. dakikada 54,4 FPS ölçüldü. Ölçüm aracı 15. dakikadaki tarayıcı yanıt zaman aşımında durdu. Bu denemenin sonuna kadar özel süreç belleği 273,0 → 263,6 MiB ve RAM çalışma kümesi 398,5 → 364,7 MiB oldu. JavaScript yığını ilk örnekte 3,55 MiB, son örnekte 4,08 MiB idi. Bu aralıkta sürekli bir bellek artışı görülmedi. Düşüş yaşandığında hava tahmininin zaman damgası değişmedi, ağ süreci CPU payı %0,00–%0,02 aralığındaydı.

İkinci koşuda Canvas kareleri ile Chromium’un `requestAnimationFrame` bildirimleri birlikte kaydedildi. Düşük kare hızı örneklerinde bildirim hızı da düşüyordu. Kar yükü, sahne hareketi ve şeffaf Canvas birleştirmesi yük oluşturuyor. Örnekler tek başına Windows birleştiricisi, sürücü ve ekran zamanlaması arasındaki katkıyı ayrı ayrı belirlemiyor.

### Yükün kaynakları

- İlk v1.10.0 V8 profilinde, yaklaşık altı saniyede ağaç çizimleri 231 ms, canlı çevre çizimleri 178 ms, kar taneleri 136 ms, küreme 113 ms, pencere ışıkları 62 ms ve kar yüzeyi 46 ms örneklendi. Katman ve gölgelerde kullanılan `drawImage` en fazla örneklenen yerel Canvas çağrısıydı. Bu süreler renderer iş parçacığındaki örneklerdir.
- 60 Hz Matter.js adımı ayrı bir CPU mikrotestinde 0, 8 ve 32 kar topuyla sırasıyla 0,0006 ms, 0,0326 ms ve 0,0879 ms p95 verdi. Her yükte 10.080 güncelleme örneklendi. Bu ölçüm Canvas çizimini içermiyor.
- Hava durumu regresyonu ilk konum seçiminde tek yükleniyor bildirimi ve planlanan zamandan önce ek sorgu olmadığını doğruladı. Başarısız istek, çevrim dışı kullanım, gizleme ve kayıt açılışı servis testlerinden geçti.

### Portable karşılaştırması

Her iki sürüm aynı ekranda, yeni geçici kullanıcı profiliyle, Klasik Kış ve Dengeli profilde 300 saniye çalıştı. Her 30 saniyede bir 2,2 saniye Canvas ve Chromium kare örneği ile yaklaşık 5 saniye Windows süreç ve GPU sayacı örneği alındı. Arka plan derlemesi eski sürümün erken ölçümleriyle çakıştığı için tablo 180–300 saniye aralığındaki beş eşlenik örneğin medyanını kullanıyor. Tüm ham örnekler ve V8 profilleri yerel `release/performance/` klasöründe.

| Ölçüm | v1.10.0 | v1.10.1 |
| --- | ---: | ---: |
| FPS, medyan ve aralık | 47,1 (43,0–49,5) | 51,9 (48,7–54,8) |
| Ortalama kare aralığı | 21,3 ms | 19,4 ms |
| p95 kare aralığı | 28,1 ms | 27,1 ms |
| Toplam CPU | %12,1 | %10,0 |
| GPU sürecinin CPU payı | %8,50 | %7,30 |
| Renderer CPU | %3,52 | %3,10 |
| En yoğun 3D motoru | %39,8 | %43,0 |
| RAM çalışma kümesi | 374,8 MiB | 396,4 MiB |
| Özel süreç belleği | 268,8 MiB | 266,2 MiB |

v1.10.1 RAM çalışma kümesi ilk ve son örnek arasında 421,3 → 394,0 MiB, JavaScript yığını 4,57 → 4,19 MiB oldu. Özel süreç belleği 255,4 → 267,5 MiB yükseldi ve son beş örnekte 262,1–267,5 MiB aralığında kaldı. Ağ sürecinin CPU payı iki sürümde de medyan %0,00 idi ve beş dakika boyunca yeni tahmin zaman damgası oluşmadı.

Her koşunun sonundaki sekiz saniyelik renderer örneğinde ağaç çizimi 273 → 45 ms, tüm `drawImage` çağrıları 328 → 217 ms, kar taneleri 147 → 105 ms ve kar yüzeyi 51 → 43 ms oldu. Küreme 112 → 65 ms, canlı çevre 221 → 216 ms, ışıklar 44 → 52 ms ve ayrı yakalanan gölge çağrıları 24 → 55 ms oldu. Canlı sahne hareketleri birebir aynı olmadığı için son dört değer tek başına bu öğelerde hızlanma veya gerileme kanıtı değildir. Canvas kare hızı düşük örneklerde Chromium’un bildirim hızıyla aynıydı.

Ayrı paketli profil testinde Düşük 29,9–30,0 FPS, Dengeli 43,1–44,9 FPS ve Yüksek 43,4–46,1 FPS verdi. Düşük profilde iki p95 örneği yaklaşık 33,7 ms, bir örnek 49,6 ms idi. Ayrı Portable duman testindeki Düşük örneği 28,6 FPS ve 34,0 ms p95 verdi. Dengeli ve Yüksek profillerin kaydedilen 60 FPS sınırı doğrulandı. Bu profillerde 60 FPS performans hedefi karşılanmadı.

### Windows konumu

Yerel Windows konum servisi çalışıyordu. `GeoCoordinateWatcher.TryStart` başarılı ve izin `Granted` idi. Sağlayıcı `NoData` döndürdüğü için otomatik konumun gerçek koordinatla başarı senaryosu doğrulanmadı. Konum koordinatı kaydedilmedi veya gönderilmedi. Windows 11 ve fiziksel S3 uyku testi bu ortamda yapılmadı.

Paketlenmiş uygulamada konum izni iletişim kutusu iptal edildiğinde konum seçilmedi. Ardından elle seçim, gerçek Open-Meteo yanıtı ve çevrim dışı son veri gösterimi geçti. Electron askıya alma ve devam etme olayları simüle edildi. Askıda sıfır kare kaydedildi ve devam olayında katman döndü.

Windows şeffaf alan ve görev çubuğu yönlendirmesi, tam ekran duraklatma, gizleme, tek örnek, kayıt yedeğinden kurtarma ve ani kapanma testleri geçti. 1366 × 768’den 3840 × 2160’a kadar beş çözünürlük ve %125/%150 DPI görünümü Chromium’da emüle edildi.

Canlı sahnede özel duvar kâğıdı, dal ve çatı karının zemine dönmesi, sıralı iki küreme görevi, 12 süs, beş koleksiyon kategorisi ve eski kardan adam kaydı doğrulandı. Etkin küreme sırasında ölçülen 41,1 FPS ve 35,6 ms p95 geliştirme sahnesine aittir.

### Kurulum döngüsü

Windows 10 üzerinde ayrı uygulama kimliği, geçici dizin, ayrı kısayol ve ayrı kayıtla NSIS kurulumu yapıldı. v1.10.0 açıldı ve örnek kayıt yazıldı. Ardından v1.10.1’e yükseltildi. Kurulan uygulama EXE’sinin SHA-256 özeti yayın paketinden çıkarılan dosyayla eşleşti. Aynı kardan adam, kar rezervi, ağaç süsü ve koleksiyon seçimi yeni sürümde açıldı. Kaldırma, test EXE’sini, kısayolunu ve kayıt defteri girdisini kaldırdı. Geçici test profili ve mevcut kişisel SnowScape kurulumu korundu. Bu döngü, yayın Setup’ının uygulama yükünü ayrı kimlikle yeniden paketleyen izole kurulumda yapıldı.

Dağıtılacak Setup ve Portable arşiv testleri sıfır çıkış kodu verdi. 7-Zip iki NSIS arşivinde de son veri uyarısı bildirdi. Dağıtılacak Setup sihirbazı açıldı. Portable çalıştı, kapandı ve sonraki çalıştırmada kayıt denetiminden geçti. İki EXE’nin SHA-256 değerleri `release/SHA256SUMS.txt` dosyasında.

## 1.10.0 — Aşama 4.2

Windows 10 x64 (19045), Electron 33.4.11 ve 1853 × 1080 çalışma alanı. TypeScript denetimi, 33 motor testi ve iki servis testi geçti. Önceki sürüm bu oturumun başında aynı makinede tekrar ölçüldü.

| Kontrol | Sonuç |
| --- | --- |
| Canlı istek | Open-Meteo üzerinden İstanbul/Kadıköy için gerçek sıcaklık, hissedilen sıcaklık, yağış, rüzgâr ve WMO kodu alındı. Klasik Kış’ta gösterge veri alırken kullanıcı kar ayarları geçerli kaldı. Canlı moda geçilince yağmurlu koşulda yeni kar kademeli olarak sıfıra indi. |
| Konum izni | Windows onay iletişim kutusu test örneğinde kapatıldı ve konum oluşmadı. Aynı akışta şehir ve ilçe elle seçilebildi. Çevrim dışı GeoNames araması ve yaklaşık koordinatların ilçe adına eşlenmesi servis testinde doğrulandı. |
| Çevrim dışı ve API hatası | Başlangıçta gösterge boştu. Çevrim dışında son sıcaklık korundu ve eski veri işareti çıktı. 503 yanıtında son veri korundu, bir dakikada tek yeniden deneme yapıldı ve tekrar hata alınca normal yenileme aralığına dönüldü. Bozuk önbellek ve gecikmiş yanıtla konum silme servis testinden geçti. |
| Uyku olayı | Electron ana sürecinde askıya alma ve devam etme olayları simüle edildi. Askıda sıfır kare çizildi ve devam etmede katman yeniden çalıştı. |

### 20 dakikalık çalışma testi

Dağıtım öncesi Electron derlemesi, görünür Dengeli profilde geçici kayıtla 1.200 saniye kesintisiz çalıştı. Canlı Open-Meteo önbelleğinin zaman damgası ilk istekten 900,3 saniye sonra yenilendi. Test sonunda uygulama kapatılıp yeniden açıldı ve İstanbul/Kadıköy tercihi korundu. Yeniden açma dahil testin toplamı 1.213 saniyeydi ve işlenmemiş ekran hatası görülmedi.

| Ölçüm | Başlangıç | 20 dakika sonunda |
| --- | ---: | ---: |
| FPS | 47,2 | 45,0 |
| p95 kare aralığı | 25,4 ms | 32,1 ms |
| CPU | %12,2 | %13,8 |
| En yoğun GPU motoru ortalaması | %44,8 | %43,7 |
| RAM çalışma kümesi | 471,5 MiB | 417,6 MiB |

FPS ve kare aralığı her uçta 2,2 saniyelik Canvas örneğinden, CPU/GPU ve RAM dört Electron sürecinin 5 saniyelik Windows örneğinden alındı. Bu koşuda bellek çalışma kümesi 53,9 MiB azaldı ve 60 FPS hedefi iki örnekte de karşılanmadı.

### Portable performans karşılaştırması

| 1853 × 1080, Dengeli | v1.9.1 | v1.10.0 |
| --- | ---: | ---: |
| Kararlı FPS | 51,3–51,7 | 58,5–58,6 |
| p95 kare aralığı | 26,4–27,7 ms | 21,1–24,3 ms |
| CPU | %12,8 | %13,0 |
| En yoğun GPU motoru ortalaması | %44,3 | %44,8 |
| RAM çalışma kümesi | 385,0 MiB | 427,2 MiB |

İki paket aynı makinede ve geçici kayıtla ölçüldü. v1.10.0 örneği canlı veriyi bir kez aldıktan sonra Klasik Kış sahnesinde çalıştı. Kısa örneklerde kare hızı arttı, CPU ve GPU benzer kaldı ve bellek çalışma kümesi 42,2 MiB daha yüksekti.

### Windows masaüstü ve profiller

- Portable ve paketlenmiş uygulama açıldı. Duraklatma ve gizlemede sıfır kare çizildi. Gerçek, kenarlıksız tam ekran WinForms penceresi isteğe bağlı otomatik duraklatmayı tetikledi ve kapanınca sahne döndü. İkinci örnek ilk örneğe yönlendi. Şeffaf gökyüzü tıklamaları alttaki uygulamaya, görev çubuğu Explorer’a, kontrol çubuğu SnowScape’e yönlendi.
- 1366 × 768, 1600 × 900, 1920 × 1080, 2560 × 1440 ve 3840 × 2160 ile %125 ve %150 eşdeğer görünümler Chromium’da emüle edildi. Hava durumu, ayarlar ve sağ alt denetimler görünüm içinde kaldı.
- Önceki kardan adam kaydı açıldı. Bozuk ana kayıt saklandı ve yedekten okundu. Zorla kapatmada son diske yazılan kayıt korundu. Normal kapanışta test örneğinin izlenen Electron süreçleri sona erdi.
- Paketlenmiş uygulamanın ayrı profil koşusunda Düşük 29,9 FPS (p95 33,6 ms), Dengeli 51,7 FPS (p95 22,6 ms) ve Yüksek 48,4 FPS (p95 25,3 ms) ölçüldü. Dengeli ve Yüksek için 60 FPS bu koşuda karşılanmadı.

### Kar ve köy regresyonu

- Gerçek Electron sahnesinde dal ve çatı karı zemine düştü. İki araç sırayla en yoğun bölgeye girdi ve ekran dışına çıktı. İlk görevde örnek bölge 78’den 56,9 piksele indi ve toplama yığını 27,8’den 78 piksele çıktı. Bölge yoğun kaldığı için ikinci araç aynı bölgeye döndü. Son koşuda temizleme sırasında 48,1 FPS ve p95 27,9 ms ölçüldü.
- Tren, kuşlar ve hayvanlar çizildi. Kızak yükselip alçalarak sahneden ayrıldı. Hediyenin düşme, sekme ve açılma evreleri izlendi. İki süs sırasıyla tıklamayla ve sürüklemeyle ağaca yerleştirildi. Kar süpürme ölçümünde kütle farkı yaklaşık 10⁻¹¹ model birimiydi.
- Kardan adamda 16 kıyafet/ölçek kombinasyonu ve üç panel boyutu doğrulandı. Şapka karı zemine aktı. Pırıltı hareket durduğunda yeni parçacık üretmedi. Gevşek kar topu silindiğinde fizik gövdesi kaldırıldı ve kayıtlı kardan adam korundu. On ikinci ağaç süsü kutlamayı tetikledi. Koleksiyonda 28 önizleme, beş kategoride etkin öğeler ve yeniden yüklemede korunan seçimler doğrulandı.
- Ekran görüntüleri [hava durumu](artifacts/snowscape-1.10.0-weather.png), [köy](artifacts/snowscape-1.10.0-village.png) ve [koleksiyon](artifacts/snowscape-1.10.0-collection.png) görünümlerini içerir.

### Yayın paketi

- Windows x64 Setup ve Portable arşivlerinin bütünlük denetimi geçti. Setup sihirbazı açıldı. İki EXE’nin Windows simgesi kaynak SnowScape simgesiyle eşleşti. Paket kaynak kodu, testler, kaynak haritaları ve günlük dosyaları içermiyor. SHA-256 değerleri `release/SHA256SUMS.txt` dosyasında.
- Windows 11, fiziksel uyku, otomatik konumda başarılı kişisel koordinat alımı ve donanım ekranı/DPI değişimi denenmedi. Yalıtılmış kurulum ortamı bulunmadığı için mevcut Windows kurulumunda tam Setup kurulumu, yükseltme, kaldırma ve yeni kısayol/tepsi simgelerinin görsel denetimi yapılmadı. EXE dosyaları kod imzası taşımıyor.

## 1.9.1 — Aşama 4.1

Windows 10 x64 (19045), Electron 33.4.11 ve 1853 × 1080 çalışma alanı. TypeScript denetimi ve 32 motor testi geçti.

| Kontrol | Sonuç |
| --- | --- |
| Kar miktarı | Toplanabilir zemin, sıkı taban ve bekleyen taşma ayrı hesaplandı. Düğmeden çıkan 20 piksel yarıçaplı kar topu 3 rezerv birimine eşit. Kar toplama, yuvarlama, küreme, yeniden dağıtım ve dolu rezervde taşan karın korunması sınandı. |
| Yağış | Dört modda tane sayısı, boyut, hız, rüzgâr ve fiziksel birikim karşılaştırıldı. Üç katman kaldı. Mod geçişi ve karşı rüzgâr yönlerindeki birikim regresyonları geçti. |
| Çevre ve şeffaflık | Geliştirme uygulamasında özel duvar kâğıdı görüntülendi. Sıfır sahne opaklığında örnek üst alan pikseli tamamen şeffaftı. Kar kristalleri ve yansımalar aynı Canvas katmanlarında çizildi. |
| Motor engelleri | Kardan adam ve kar topu koruma alanları, araç geri manevrası, iki yönü kapanan rota ve alternatif kenardan çıkış testleri geçti. Hayvan, hediye ve dekorasyonlar araç için fiziksel engel oluşturmuyor. |
| Paneller ve kayıt | İki ve üç katlı kardan adamlarda 16 kıyafet ve ölçek kombinasyonu piksel kontrolünü geçti. Kişiselleştirme paneli 640 × 360, 1366 × 768 ve 2560 × 1440 görünümünde kontrol çubuğunun üstünde kaldı. Koleksiyon 320 × 360 dahil üç görünümde ekran sınırında kaldı. Beş kategoride 28 önizleme, kilitli kart durumu, etkin seçim ve yeniden yükleme doğrulandı. |
| Canlı görev ve eski mekanikler | İki araç yoğun bölgelere sırayla girdi ve karşı kenarlardan ayrıldı. Örnek bölgede kar yaklaşık 61,6’dan 41,0 piksele indi, teslim yığını 27,8’den 78 piksele çıktı. Hediye açma, 12 süs, pırıltı izi ve eski kardan adam kaydı doğrulandı. |

### Kesintisiz doğal birikim

Görünür Electron sahnesinde araç sayısı 0, yoğun kar ayarı %70 ve rüzgâr +32 idi. Gerçek süre 15 dakikayı, simülasyon 900 saniyeyi geçti. Test bölgelere yapay kar eklemedi. Toplanabilir kütle modelde 8.477,7’den 24.408,1’e çıktı. Son örnekte derinlik 53,4–67,6 piksel, Zemin sayacı 2.440 birimdi ve kütle dönüşümüyle eşleşti. Bu süre boyunca araç sahneye girmedi.

Aynı sahnede yağış kapatılıp bir araç etkinleştirildi. Seçilen bölgenin ortalama derinliği 66,2’den 49,4 piksele düştü. Teslim yığını 55,5’ten 77,3 piksele çıktı ve araç ekran dışına ayrıldı.

Uzun testten sonra yalnızca çizim değişti. Son paket kar yüzeyini dar bir Canvas katmanında önbelleğe alıp saniyede en çok 30 kez güncelliyor. Kütle, temas ve hareket hesaplamaları aynı simülasyon döngüsünde çalışıyor.

### Paket performansı ve doğrulama

| 1853 × 1080 Portable | v1.9.0 yeniden ölçüm | v1.9.1 son paket |
| --- | ---: | ---: |
| Kararlı FPS | 52,1–56,3 | 59,5–59,9 |
| p95 kare aralığı | 26,7–27,3 ms | 17,9–21,6 ms |
| CPU | %11,4 | %13,2 |
| En yoğun GPU motoru ortalaması | %42,7 | %43,0 |
| RAM çalışma kümesi | 464,4 MiB | 408,7 MiB |

Örnekler aynı makinede görünür pencere, geçici profil ve Dengeli ayarda alındı. FPS örneği 2,2 saniye, kaynak örneği 5 saniyeydi. v1.9.1’in önbellek öncesi Portable ölçümü 44,9–52,2 FPS verdi. v1.9.0 için aşağıdaki önceki oturumun ölçümleri farklı sistem yükünde alınmıştı.

- Yoğun küreme testindeki geliştirme sahnesi 50,9 FPS ve p95 27,8 ms verdi. Bu örnekte 60 FPS korunamadı.
- Windows imleç sorgusunda gökyüzü alttaki masaüstü uygulamasına, görev çubuğu Explorer’a, SnowScape kontrolleri uygulamaya yönlendi.
- Setup ve Portable arşiv içerik denetimi sıfır çıkış koduyla geçti. Setup başlatıcısı açıldı. SHA-256 değerleri `release/SHA256SUMS.txt` dosyasında. Windows 11 ve tam Setup kurulumu bu aşamada denenmedi.

## 1.9.0 — Aşama 4

Windows 10 x64 (19045), Electron 33.4.11, yerel çalışma alanı 1853 × 1080 ve %100 DPI. Tip denetimi, derleme ve 30 motor testi geçti. v1.8.3 karşılaştırması aynı makinede, ön planda ve geçici profille yapıldı.

| Kontrol | Sonuç |
| --- | --- |
| Motor | Sabit fizik adımında 30 ve 60 FPS aynı yuvarlanma ve kar toplama sonucunu verdi. Profiller aynı yağışta aynı kar kütlesini üretti. Parçacık havuzu ve bütçesi doygunluk testini geçti. Hediye, kızak, engel, kar kütlesi ve kar birikimi regresyonları geçti. |
| Canlı sahne | İki araç sırayla çalıştı. Yoğun kar bölgesi yaklaşık 61,2’den 41,3 piksele indi ve toplama yığını 78 piksele çıktı. Hediye açma, 12 süs, beş koleksiyon seçimi, hayvan pozları, kar topu silme, şapka karını zemine aktarma ve özel duvar kâğıdı doğrulandı. |
| Yerleşim | 1366 × 768, 1600 × 900, 1920 × 1080, 2560 × 1440 ve 3840 × 2160 ile %125 ve %150 DPI eşdeğerleri Chromium’da emüle edildi. Ayar paneli ve kontrol çubuğu görünüm içinde kaldı. Kişiselleştirme paneli 640 × 360’ta da kaydırılabildi. |
| Windows yaşam döngüsü | Yerel imleç testi boş gökyüzünü alttaki uygulamaya, görev çubuğunu Explorer’a, kontrol çubuğunu SnowScape’e yönlendirdi. Kenarlıksız bir tam ekran WinForms penceresi sahneyi otomatik duraklattı ve pencere kapatılınca sahne geri geldi. İkinci örnek ilk örneğe yönlendi. |
| Kayıt ve çıkış | Paketli çalıştırıcıda eski kardan adam ve ayarlar yeniden açılışta yüklendi. Ana JSON dosyası kesildiğinde otomatik oluşturulan önceki yedek okundu, bozuk özgün dosya korundu. İşlem zorla kapatıldıktan sonra son diske yazılan kayıt açıldı. Normal çıkışta test örneğinin izlenen Electron süreçleri sona erdi. Gizli ve duraklatılmış sahnede sıfır kare çizildi. |

Son paketli uygulamanın ayrı profil ölçümü Düşük 30,0 FPS (p95 33,7 ms), Dengeli 59,5 FPS (p95 17,3 ms) ve Yüksek 59,8 FPS (p95 17,5 ms) verdi. Canlı geliştirme sahnesinde aktif küreme 60,0 FPS (p95 17,3 ms) verdi.

Üç dakikalık kesintisiz Dengeli profili ölçümünde dört sürecin toplam çalışma kümesi 434,9 MiB’tan 411,3 MiB’a indi. CPU %16,4’ten %13,0’a, en yoğun GPU motoru ortalaması %42,9’dan %39,5’e değişti. Son örnekte 60,1 FPS (p95 17,1 ms) ölçüldü. Bu örnek uzun süreli bellek artışını tek başına dışlamaz.

### Aynı makinede Portable karşılaştırması

| Ölçüm | 1.8.3 | 1.9.0 Dengeli |
| --- | ---: | ---: |
| Kararlı sahne FPS aralığı | 59,9–60,0 | 59,8–59,9 |
| p95 kare aralığı | 18,3–18,6 ms | 16,9 ms |
| Süreçlerin toplam CPU kullanımı | %10,7 | %10,9 |
| En yoğun GPU motoru ortalaması | %41,1 | %36,3 |
| En yoğun GPU motoru tepe değeri | %43,2 | %38,2 |
| Toplam çalışma kümesi | 377,3 MiB | 377,9 MiB |

Kare örnekleri 2,2 saniye, kaynak örnekleri 5 saniye sürdü. CPU, toplam sistem kapasitesinin yüzdesidir. RAM, dört Electron sürecinin toplam çalışma kümesidir. GPU yüzdesi, bu süreçlerdeki en yoğun Windows GPU motoruna aittir.

### Paket doğrulaması ve kapsam sınırları

- Windows x64 Setup ve Portable için 7-Zip içerik kontrolü sıfır çıkış kodu verdi. İki dosyada da gömülü arşiv sonrasında ek veri uyarısı görüldü. SHA-256 değerleri `release/SHA256SUMS.txt` dosyasında.
- Setup sihirbazı açıldı. Setup, Portable ve paket içindeki uygulamanın Windows simgeleri 32 piksel SnowScape simgesiyle eşleşti. Portable açılış, duraklatma, gizleme, çıkış ve kayıtla yeniden açma testlerini geçti. Çalıştırıcılar imzasız.
- Dağıtımda uygulama lisansı, üçüncü taraf bildirimleri ve Electron/Chromium lisansları var. Uygulama arşivinde geliştirme bağımlılıkları, test dosyaları, hata ayıklama günlükleri ve kaynak haritaları bulunmadı.
- Bu Windows kurulumunda mevcut bir SnowScape kurulumu vardı ve izole bir Windows ortamı kullanılamadı. Bu nedenle tam Setup kurulumu, sürüm güncellemesi ve kaldırma denenmedi. Windows 11, fiziksel yüksek DPI veya çoklu monitör, özel tam ekran oyunlar ve gerçek uyku/uyanma bu koşuda doğrulanmadı.

## 1.8.3 — Kar küreme araçları

Windows 10 x64 ve Electron 33.4.11 ile doğrulandı. TypeScript denetimi ve 28 motor testi geçti.

| Kontrol | Sonuç |
| --- | --- |
| Ölçek ve gövde | v1.8.2’ye göre %20 artış ve yeni ön tıklama sınırı doğrulandı. Electron’daki piksel kontrolünde aynı koleksiyon boyasıyla üç ayrı filo silüeti ve iki farklı koleksiyon kabini görüldü. Canlı sahnede araç ve küçük tavşan arasındaki ölçek farkı incelendi. |
| Hareket ve kar efekti | İleri ve geri tekerlek dönüşü gidilen mesafeyi izledi. Araç engel önünde durduğunda dönüş ve serpinti durdu. Bıçak kademeli indi. Kısa ömürlü serpinti bıçağın ucundan gidiş yönüne çıktı. |
| Engelden kurtulma | Önceki araç burnunun ötesindeki engel algılandı. Geri manevra, iki yönde kapanan rota için yan geçiş, alternatif kenardan çıkış ve aynı bölgeden ikinci geçiş senaryoları geçti. |
| Canlı küreme | İki araç sırayla yoğun bölgeye gitti ve görevden sonra ekranın karşı kenarlarından tamamen çıktı. 1853 × 1080 sahnede ölçülen kar derinliği 61,3’ten 41,2 piksele düştü. Toplama yığını 27,3’ten 78,0 piksele çıktı. Motor testi toplam kar kütlesinin korunduğunu ayrıca doğruladı. |
| Önceki mekanikler | Şeffaflık, özel duvar kâğıdı, ağaç ve çatı karı, hediye, 12 süs, koleksiyonun beş kategorisi ve eski kardan adam kaydı canlı testten geçti. Sahne 1366 × 768, 1600 × 900 ve 2560 × 1440 çözünürlüklerinde doğrulandı. |
| Windows paketleri | x64 Setup ve Portable oluşturuldu. İkisi de 7-Zip içerik denetiminde sıfır koduyla geçti ve gömülü arşiv sonrasında ek veri uyarısı verdi. “SnowScape Kurulumu” sihirbazı açıldı. Tam kurulum denenmedi. Paket içindeki EXE ve Portable, eski kardan adamı geçici profilde yükledi ve kapatılıp tekrar açıldı. Windows imleç sorgusunda gökyüzü alttaki pencereye, görev çubuğu Explorer’a, kontrol çubuğu SnowScape’e yöneldi. |

1853 × 1080 geliştirme sahnesinde aktif küreme 58,1 FPS (p95 22,4 ms), takip örneği 59,9 FPS (p95 17,5 ms) verdi. Kısa açılış örneği 50,4 FPS oldu.

Kararlı örneklerde paket içindeki EXE 59,8–60,2 FPS (p95 17,2 ms), Portable 59,9–60,0 FPS (p95 17,3–17,5 ms) verdi. Portable’ın kısa açılış örneği 55,2 FPS oldu. Duraklatmada iki çalıştırıcı da sıfır kare çizdi.

## 1.8.2 — Çevresel ışık ve rüzgâra bağlı kar

Windows 10 x64 ve Electron 33.4.11 ile çalıştırıldı. Tip denetimi ve 27 motor testi geçti.

| Kontrol | Sonuç |
| --- | --- |
| Araç kapalı ve açık | Yağış sırasında araçlar kapalıyken zemin kütlesi ve derinlik farkı arttı. Araç açılınca yoğun bölge temizlendi. Yağış durdurulduğunda zemin ve kar rezervinin toplamı korunarak görev tamamlandı. |
| Yağış, rüzgâr ve üst sınır | Hafif ve kuvvetli yağış farklı miktarda birikim üretti. ±40 rüzgârla birikim profili karşı yönlere kaydı. 780 saniyelik yoğun yağış simülasyonundan sonra tepe derinliği 78 pikseli aşmadı ve yüzeyde yükseklik farkı kaldı. |
| Kar topu ve birikim | Yoğun bölgeden alınan kar, zemindeki azalışla aynı kütledeydi. Çatı, ağaç, kar topu ve küreme aracı kütle regresyonları geçti. |
| Çam, ışık ve yerleşim | On iki dal yuvasının ve sıcak zemin yansımasının görünümü incelendi. Yuvaya sürükleyerek ve tıklayarak takılan süsler yeniden açılışta korundu. Dört sahne boyutunda (1853 × 1080 dahil) yerleşim, üç boyutta da kişiselleştirme paneli doğrulandı. |
| Canlı temizleme | İki araç sırayla göreve çıktı ve karşı kenarlardan ayrıldı. Yoğun bölge ölçümü 61,2'den 42,8'e indi. Toplama yığını 27,2'den 78,0 piksele çıktı. |
| Windows ve kayıt | Paket içindeki EXE ve Portable, geçici profille açıldı ve önceki kardan adamı yeniden yükledi. Yerel imleç sorgusunda üst bölge alttaki Chrome penceresine, kontrol çubuğu SnowScape’e, görev çubuğu Explorer’a yöneldi. Duraklatıldığında iki çalıştırıcı da sıfır kare üretti. |
| Windows paketleri | x64 Setup ve Portable oluşturuldu. İki dosya da 7-Zip içerik denetimini sıfır çıkış koduyla tamamladı. Arşiv sonrasında ek veri bulunduğuna ilişkin NSIS uyarısı kaydedildi. Setup başlatıcısının süreç açılışı doğrulandı. Tam kurulum bu oturumda denenmedi. |

Görünür 1853 × 1080 pencerede kararlı ölçümde paket içindeki EXE 59,7–59,8 FPS (p95 17,0–17,1 ms), Portable 60,0 FPS (p95 17,1 ms) verdi. Açılışı da kapsayan kısa örnekler sırasıyla 53,0 ve 54,2 FPS ölçüldü. 30 FPS modunda ölçümler 29,5 ve 30,0 FPS oldu.

Paket içindeki EXE’nin kısa örneğinde dört süreç toplam 371,5 MiB çalışma kümesi ve sistem kapasitesinin %14’ü kadar CPU kullandı. En yoğun GPU motoru ortalama %35,2 ve tepe %36,6 ölçüldü. Windows 11, fiziksel çoklu monitör ve uzun süreli kaynak tüketimi bu koşuda ölçülmedi.

## 1.8.1 — Çam, araçlar ve hayvan animasyonları

Windows 10 x64 ve Electron 33.4.11 ile doğrulandı. TypeScript denetimi ve 26 motor testi geçti.

| Kontrol | Sonuç |
| --- | --- |
| Büyütülen araç | Önceki ölçeğin 1,20 katı. Eski ön tampon mesafesinin dışına eklenen engel algılandı, araç durdu ve kurtarma sonrası gövdesiyle birlikte ekranın dışına çıktı. Ters geçiş, çıkış değiştirme ve çift engel senaryoları tekrar geçti. |
| Kar sıçraması ve pırıltı | Sıçrama araç yönünde ve yukarı doğru başlıyor. Pırıltı izinde en fazla 28 parçacık aktif, düşük güç modunda en fazla 12. Parçacıklar en geç 1,85 saniyede temizleniyor. |
| Önceki mekanikler | Kar kütlesi, çatı ve dal karı, kar topu, hediye ve koleksiyon motor regresyonları geçti. |
| Canlı çam ve kayıt | On iki yuva yeni silüet içinde görsel olarak incelendi. Tıklama ve sürüklemeyle takılan süsler yeniden açılışta geri geldi. Son süs takıldığında kutlama tetiklendi ve beş koleksiyon kategorisinin seçimleri yeniden yüklendi. |
| Hayvanlar | Tavşan, geyik ve kuş canlı sahnede görüldü. Chromium’da penguen, tavşan, geyik, yavru geyik, tilki, kedi ve kuşun hareketli ve dinlenme/göz kırpma çizimleri ayrı piksel kontrollerinden geçti. |
| Kardan adam izi | Canlı sürükleme sırasında iz başladı. İmleç ve kardan adam durduğunda yeni parçacık çıkmadı. |
| Ekran ve yerleşim | Sahne 1366 × 768, 1600 × 900 ve 2560 × 1440 boyutlarında yeniden ölçeklendi. Panel 640 × 360 dahil farklı boyutlarda ekran sınırlarında kaldı. |
| Windows paketleri | Paket içindeki çalıştırıcı ve Portable, geçici profille açılış, gizleme, duraklatma, çıkış ve kayıtla yeniden açılış testlerini geçti. Yerel hedef sorgusunda açık gökyüzü ve görev çubuğu Explorer’a, ayarlar düğmesi SnowScape’e yöneldi. Setup ve Portable 7-Zip bütünlük denetiminden birer arşiv uyarısı ve sıfır çıkış koduyla geçti. Tam Setup kurulumu bu oturumda yapılmadı. |

Görünür 1853 × 1080 pencerede kısa kararlı ölçümde paket içindeki EXE iki kez 59,9 FPS (p95 18,7–18,8 ms), Portable 59,7–59,8 FPS (p95 17,0–17,1 ms) verdi. Aynı makinedeki v1.8.0 karşılaştırması 57,1–58,0 FPS verdi. İlk koşularda geliştirme sahnesi 41,3–44,3 FPS ve Portable görünür örneği 41,7 FPS olarak ölçüldü. Tekrar koşusunda açılış örnekleri sırasıyla paket içindeki EXE’de 56,6 ve Portable’da 60,4 FPS idi. Her iki paket 30 FPS modunda 30,0 FPS ve duraklatmada sıfır kare gösterdi.

Paket içindeki EXE’nin beş saniyelik örneği dört süreçte 393,8 MiB çalışma kümesi ve toplam sistem kapasitesinin %17,3’ü CPU kullanımı verdi. En yoğun GPU motoru ortalama %37,3 ve tepe %42,9 ölçüldü. Windows 11, fiziksel çoklu monitör ve uzun süreli bellek davranışı bu koşuya dahil edilmedi.

## 1.8.0 — Aşama 3.1

Windows 10 x64, Electron 33.4.11, 1853 × 1080 çalışma alanı ve ölçek 1. Önceki sürüm yerel Git'te `v1.7.0` etiketi ve `6969d26` commit'iyle saklanıyor.

| Kontrol | Sonuç |
| --- | --- |
| Tip denetimi ve motor | Geçti. 24/24 motor testi. Önceki kar kütlesi, kar topu, hava, görev sırası ve engel kurtarma senaryoları tekrar çalıştırıldı. |
| Nadirlik ve kayıt | 10.000 eşit aralıklı girişte 4.500 yaygın, 3.000 nadir, 2.000 epik, 500 efsanevi sonuç. 56 benzersiz ödülün iki aşaması, tükenen nadirlikler, tekrar önleme ve geçersiz kayıt alanları sınandı. |
| Kızak | Motor senaryosunda 480 plan üzerinden dört rota, dört farklı yükseklik, iki yön ve 0–3 hediye sayısının tamamı görüldü. Canlı koşuda iki hediye sabitlenerek yere iniş, sekme, açılma ve kızak çıkışı doğrulandı. |
| Süs ve yeni ödüller | İki süs tıklama ve sürüklemeyle takıldı. Son dal yerleştirildiğinde kutlama oynadı. Tamamlanmış ağaçtan sonra bir kutu yeni koleksiyon içeriği kazandırdı. Gözlük, lamba, tilki, araç boyası ve kristal seçildi. Seçilen çevre içerikleri çizim ve simülasyon döngüsünde gözlendi, beş seçim yeniden açılışta geri geldi. |
| Kar topu | Sağ tık menüsünden silme, fizik gövdesinin kaldırılması ve mevcut kardan adam kaydının korunması doğrulandı. |
| Küreme | Araçlar devre dışıyken doğal derinlik farkı oluştu, devreye alındığında yoğun bölge temizlendi. Canlı sahnede iki araç sırayla görev yaptı ve iki kenardan çıkabildi. |
| Yerleşim | Sahne 1366 × 768, 1600 × 900 ve 2560 × 1440 görünüm boyutlarında yeniden ölçeklendi. Kardan adam paneli 640 × 360 dahil üç boyutta kaydırılabildi. Sağ alt kontrol çubuğu ve koleksiyon paneli 320 × 360 dahil üç boyutta görünüm içinde kaldı. |
| Kurulum | Mevcut Windows kurulumu Setup ile 1.8.0’a yükseltildi. Kurulum çıkış kodu 0, kullanıcı kayıt dosyasının özeti değişmedi. İki EXE 7-Zip bütünlük denetimini sıfır koduyla tamamladı ve birer arşiv uyarısı verdi. |
| Windows entegrasyonu | Kurulu uygulama ve Portable geçici profilde açıldı ve yeniden açıldı. İkisi de önceki kardan adamı geri yükledi. Windows hedef sorgusu kontrol simgesini SnowScape’e, boş gökyüzünü alttaki ChatGPT penceresine ve görev çubuğunu Explorer’a yönlendirdi. |

| Performans ölçümü | Okuma |
| --- | --- |
| Canlı sahne | Yoğun sahne örneklerinde 57,7–60,2 FPS (p95 17,6–22,0 ms). |
| Kurulu EXE | Kısa açılış örneğinde 56,7 FPS (p95 17,3 ms). |
| Portable | Kısa açılış örneğinde 59,9 FPS (p95 17,2 ms). |
| Kurulu EXE kaynak tüketimi | Dört süreçte 361,2 MiB çalışma kümesi ve toplam sistem kapasitesine göre %13,3 CPU. Beş örnekte en yoğun GPU motoru ortalama %32,3, tepe %34,7. |
| Duraklatma | Her iki EXE’de sıfır kare. |

Görsel inceleme için canlı Electron görüntüleri `artifacts/` altına kaydedildi. Nadirlik oranları örnekleme olasılığını, performans değerleri kısa ölçüm pencerelerini ifade eder. Fiziksel çoklu monitör, Windows 11, uzun süreli bellek dayanıklılığı ve tüm aksesuar kombinasyonlarının tek tek görsel incelenmesi bu koşuya dahil edilmedi.

## 1.7.0 — Noel Baba, ağaç süsleri ve isteğe bağlı etkileşim

Windows 10 x64 (19045), Electron 33.4.11, 1853 × 1080 çalışma alanı ve ölçek 1 kullanıldı. Aşama 2.1 sürümü yerel Git'te `v1.6.1` etiketiyle sabitlendi.

| Kontrol | Sonuç |
| --- | --- |
| Tip denetimi ve motor | Geçti. Önceki 19 motor testi ve iki yeni test geçti. Yeni testler süs kilidi, çift yerleştirme, kayıt doğrulama, yerel tane savrulması ve sınırda kar kütlesi korunumunu kapsar. |
| Kızak ve hediyeler | Canlı Electron sahnesinde kızak yaklaşık 42,5 piksel yükselip alçaldı ve ekranı terk etti. Meydan önüne bırakılan hediyeler düştü, sekti ve açıldı. Tekrarlanan açma tıklaması ilk hediyeyi iki kez ödüllendirmedi. |
| Süs yerleştirme ve kayıt | İlk süs dala tıklayarak, ikincisi karttan dala sürükleyerek takıldı. Her iki dal yerleşimi yeniden açılışta yüklendi. 11 süslü test kaydında son süs takılınca 12 süs çizildi ve 24 kutlama parıltısı oluştu. |
| Fare ve kar | Shift ile süpürme 10 kar kütlesi birimini taşıdı. Toplam fark kayan nokta yuvarlaması düzeyindeydi. Kontrollü şapka örneğindeki 11,25 birim mevcut zemin simülasyonuna geçti. |
| Çatı, dal ve küreme | Dal ve çatı karı zemine aktarıldı. İki araç yoğun bölgeleri sırayla işledi, karı yığına çevirdi ve farklı kenarlardan çıktı. Motor testleri engel algılama ve kurtarma rotalarını da kapsadı. |
| Çözünürlük | Sahne 1366 × 768, 1600 × 900 ve 2560 × 1440 Electron görünüm boyutlarında yeniden ölçeklendi. Kişiselleştirme paneli 640 × 360, 1366 × 768 ve 2560 × 1440 boyutlarında ekranın içinde ve kaydırılabilir kaldı. |
| Windows girişi | Yerel Windows işaretçi sorgusunda üst boşluk alttaki Chrome penceresini, kontrol düğmesi SnowScape'i, görev çubuğu Explorer'ı hedefledi. Masaüstü dosyaları bu koşuda açılmadı. |
| Ses | Yeni profilde ses bağlamı oluşturulmadı. Ayardan açılınca başladı, duraklatılınca askıya alındı, devam edince yeniden çalıştı ve ses kapatılınca durdu. |
| Setup ve Portable | x64 Setup ile mevcut 1.4.0 kurulumu yerinde 1.7.0’a yükseltildi. Kurulum kodu 0, kayıt dosyası özeti kurulum öncesiyle aynıydı. Kurulu EXE ve Portable ayrı geçici profillerde açılış, kayıtlı kardan adamı geri yükleme, duraklatma, gizleme, çıkış ve yeniden açılış testlerini geçti. Testten önce çalışan dört eski Portable süreci ölçümden hariç tutuldu. Test sonrasında yeni SnowScape süreci kalmadı. |

Kurulu uygulamada beş saniyelik örnekte dört süreç toplam **358,3 MiB** çalışma kümesi kullandı. Toplam sistem CPU kapasitesine göre kullanım **%7,9** oldu. En yoğun GPU motoru **%38,0** ortalama ve **%39,4** tepe kullanım gösterdi. 60 FPS modunda kurulu uygulama **59,2 FPS** (p95 16,9 ms) ve Portable kısa açılış örneği **52,1 FPS** (p95 17,0 ms) ölçtü. Canlı sahne takip örnekleri **57,1–60,3 FPS** aralığındaydı. Kurulu uygulama ve Portable 30 FPS modunda 30,0 FPS verdi. Duraklatıldığında ikisi de sıfır kare çizdi.

Her iki EXE 7-Zip bütünlük denetimini sıfır koduyla tamamladı ve kendiliğinden açılan arşiv yapısı için birer uyarı bildirdi. Windows 11, fiziksel çoklu monitör ve uzun süreli bellek dayanıklılığı bu oturumda sınanmadı. Her ses efekti ayrı bir dinleme oturumunda değerlendirilmedi.

## 1. Test Ortamı
- **İşletim Sistemi**: Windows (10.0.19045 / x64)
- **Node.js**: v26.13.1
- **Electron**: v33.4.11
- **Paketleyici**: electron-builder v25.1.8, Vite v5.4.21, TypeScript v5.6+

## 2. Tip Kontrolü (`npm run typecheck`)
- **Komut**: `tsc --noEmit && tsc -p tsconfig.node.json --noEmit`
- **Sonuç**: Başarılı (çıkış kodu `0`, hata yok).

## 3. Birim ve Entegrasyon Testleri (`npm test`)
- **Komut**: `node --experimental-strip-types tests/run-tests.mjs`
- **Sonuç**: **4 / 4 test geçti** (toplam süre ~26.6 ms).
  1. `SnowEngine: snow accumulates, smooths, scoops, and resizes cleanly` — Geçti (4.48 ms)
  2. `PlowSystem: spawns requested count and delivers cleared snow to reserve` — Geçti (5.00 ms)
  3. `PhysicsWorld & stacking: snowballs spawn, roll, and stack into 2-tier and 3-tier snowmen` — Geçti (5.48 ms)
  4. `Themes & Default State: all 5 themes and valid defaults exist` — Geçti (0.12 ms)

## 4. Canlı Geliştirme Çalıştırması (`npm run dev`)
- **Doğrulanan Davranış**:
  - Electron ana süreç TypeScript derlemesi ve Vite dev sunucusu (`http://localhost:5173/`, 396 ms) hatasız başlatıldı.
  - Başlangıçta ortamda bulunabilen `ELECTRON_RUN_AS_NODE` değişkeninin Electron'u Node modunda açmasını önlemek için `scripts/dev.mjs` içinde temizleme uygulandı; ardından 4 Electron süreci (ana süreç, GPU, renderer, yardımcı) hatasız çalıştı (`stderr` boş).

## 5. Üretim Derlemesi ve Windows EXE Paketleme (`npm run dist`)
- **Komut**: `npm run build && electron-builder --win nsis portable`
- **Renderer Derlemesi (`vite build`)**: 47 modül dönüştürüldü (`dist/index.html` 0.42 kB, CSS 3.53 kB, JS 294.51 kB, süre 949 ms).
- **Üretilen Çıktılar (`release/`)**:
  - `release/SnowScape-Setup-1.0.0-x64.exe` — 82.430.257 bayt (NSIS kurulum sihirbazı)
  - `release/SnowScape-Portable-1.0.0-x64.exe` — 82.284.704 bayt (taşınabilir EXE)
  - `release/win-unpacked/SnowScape.exe` — paketlenmiş çalıştırılabilir dosya
- **Paketlenmiş EXE Çalışma Testi**: `release/win-unpacked/SnowScape.exe` başlatıldığında 4 saniye sonra `HasExited: False` (`running`) olarak doğrulandı; 4 adet `SnowScape` süreci (toplam ~369 MB çalışma kümesi) aktif kaldı.

## 6. Bilinen Sınırlar / Notlar
- `electron-builder.yml` içinde yerel yönetici/sembolik bağ ayrıcalığı gerektiren `winCodeSign` çıkarımı olmadan derleme yapılabilmesi için `win.signAndEditExecutable: false` kullanılmıştır; imzasız yerel dağıtım paketleri üretilir.
- Canvas tabanlı görsel etkileşimler (fare ile sürükleme/tıklama geçirgenliği ve sistem tepsisi menü tıklamaları) uygulama çalışma doğrulaması sırasında süreç bazlı doğrulanmıştır; fizik/biriktirme/küreme/birleştirme mantıkları birim testleri ile kapsanmıştır.

## 7. v1.1.0 doğrulaması — 28 Kasım 2026

Windows 10 x64 (19045), Electron 33.4.11, Node.js 26.13.1 ve tek ekran kullanıldı. Windows görev çubuğu ekranın sağındaydı. Electron çalışma alanı 1853 × 1080, ölçek 1 oldu.

| Kontrol | Sonuç |
| --- | --- |
| Tip kontrolü ve üretim derlemesi | Geçti |
| Motor testleri | 5/5. Kar örtüsü, küreme rezervi, yuvarlanma, iki ve üç katlı birleşme, temalar ve sıkışmış zeminde büyümeme regresyonu. |
| Üretim, paketlenmiş uygulama ve Portable başlatıcı | Windows duman testi geçti. Beş ayar kategorisi, 20 çizilmiş karakter kartı, duraklatma, gizleme, çıkış ve eski şemadaki kayıtla yeniden açılış denendi. |
| Canlı dünya çizim akışı | Küreme aracı, tren, Noel Baba kızağı, geyik ve penguen çizimleri paketli uygulamada gözlendi. Kedi ve tavşan animasyonları bu koşuda ayrı ayrı gözlenmedi. |
| Gerçek Windows masaüstü | Görev çubuğu koordinatında hit-test sonucu `Shell_TrayWnd` oldu. Açık SnowScape katmanında yerel tıklama geçirgenliği etkin durumdayken gerçek bir masaüstü simgesi fiziksel tıklamayla seçildi. |
| Windows bildirim alanı | SnowScape simgesinin Windows UI Automation üzerinden etkinleştirilmesi ayarları açtı. |
| Geliştirme süreçleri | Normal çıkıştan sonra Vite ve Electron dinleme portları kapandı. Bu çalışmadaki projeye ait Electron süreci kalmadı. |
| Kurulum paketi | Setup ve Portable arşivleri okundu ve içerik bütünlüğü denetimi geçti. NSIS kurulum sihirbazı çalıştırılmadı. |

Canvas ölçümü 2,2 saniyelik örneklerde ana çizim bağlamındaki kareleri sayar. Yüzdelik kare aralığı, kareler arası süredir.

| Çalıştırma | 60 FPS modu | 30 FPS modu | Duraklatılmış |
| --- | --- | --- | --- |
| Üretim derlemesi | 59,8 FPS · p95 17,4 ms | 30,0 FPS · p95 35,9 ms | 0 kare |
| Paketli uygulama | 59,8 FPS · p95 17,3 ms | 30,0 FPS · p95 33,6 ms | 0 kare |
| Portable | 50,7 FPS · p95 17,3 ms | 30,0 FPS · p95 33,7 ms | 0 kare |

Windows 11, farklı DPI ve çoklu ekran kombinasyonları bu oturumda denenmedi. Paketler imzasızdır.

## 8. v1.2.0 doğrulaması

Doğrulama Windows 10 x64, Electron 33.4.11 ve 1853 × 1080 birincil çalışma alanında, geçici kullanıcı profilleriyle yapıldı.

| Kontrol | Sonuç |
| --- | --- |
| Tip kontrolü ve derleme | Geçti. |
| Motor testleri | 6/6. Küreme eşiği, öncelik, araç sırası, aynı görevde ters yönde yeniden geçiş, zemindeki azalma, korunmuş kar hücreleri ve yığından tekrar kar alma doğrulandı. Kar topu fiziği, birleşme ve tema testleri de geçti. |
| Gerçek Electron sahnesi | Bölgesel kar test girdileri iki ayrı bölgeye uygulandı. Sağdaki yoğun bölgeye ilk araç gönderildi. Sağ kenardan çıkış tamamlandıktan sonra ikinci araç sol kenardan girdi, yükünü bıraktı ve sol kenardan çıktı. |
| Kar dengesi | İlk görevin örnek noktasında kar derinliği 60,6’dan 39,2 Canvas pikseline indi. Sağ toplama alanındaki yığın 26,9’dan 62,0’a çıktı. |
| Çevre | Üst sahne örneği tam saydamdı. Çizim takibinde tren, kızak ekibi, kızağın bıraktığı hediye, penguen, kedi ve tavşan gözlendi. |
| Yerel fare etkileşimi | Fiziksel fare girişi kontrol çubuğunda ayarları açtı. Boş bölüme dönünce yerel tıklama geçirgenliği etkinleşti. Görev çubuğu koordinatında Windows `Shell_TrayWnd` hedefi doğrulandı. |
| Kayıt ve arayüz | Eski şemadaki kardan adam ve ayarlar yeniden açılışta yüklendi. Beş ayar kategorisi, 20 görsel kart, duraklatma ve gizleme doğrulandı. |

Canlı sahne ve görev sırası denetimini yeniden çalıştırmak için Windows PowerShell’de `npm run build:electron` komutundan sonra `$env:SNOWSCAPE_QA_LIVING = '1'` ile `node tests/windows-smoke.mjs` çalıştırılır. Test, araçları doğrudan başlatmadan kar haritasına iki yığın ekler ve gerçek çizim döngüsünde görev geçişlerini ölçer.

Paketlenmiş uygulama ve Portable, ayar değişikliklerini ve kayıtlı kardan adamı yeniden açılışta geri yükleyen Windows duman testini geçti. Paketli uygulamada örnek ölçüm 58,6 ve 30,3 FPS, Portable’da 59,9 ve 30,0 FPS oldu. Her ikisinde duraklatma sırasında çizilen kare sayısı sıfırdı. Setup ve Portable arşivleri bütünlük denetiminden geçti. Kurulum sihirbazı ve Windows 11 bu oturumda çalıştırılmadı.

## 9. v1.3.0 doğrulaması — 29 Kasım 2026

Ortam Windows 10 x64, Electron 33.4.11 ve 1853 × 1080 çalışma alanı. Testler geçici kullanıcı profilleriyle yürütüldü.

| Senaryo | Doğrulama |
| --- | --- |
| Kar yağışı ve zemin | Motor testi, normal kar döngüsünün zemini düzensiz biçimde yükselttiğini doğruladı. Canvas ekran görüntüsü, farklı boyut ve yoğunlukta kar tanelerini ve saydam üst alanı gösterdi. |
| Dal karı | Yağışla yeniden birikim, art arda sallama sınırlaması ve düşen karın toplanabilir olması motor testinde geçti. Electron sahnesinde sürüklenen ağacın dal karı yaklaşık 25,1’den 9,8’e düştü. Altındaki örnek zemin derinliği 26,3’ten 28,1’e yükseldi. Aynı noktadan kar topu oluşturuldu. |
| Kar topu ve kardan adam | Yuvarlanınca zeminden kar alma, sıkışmış zeminde büyümeme, 2 ve 3 katlı birleşme, zemine oturma, yerleşim aralığı, sade başlangıç ve fırlatılan veya sürüklenen topun gövde çarpışması motor testinde geçti. |
| Akıllı küreme | Eşik, bölgesel öncelik, sırayla görev, ters yönde yeniden geçiş, toplama yığını, korunan zemin, yoğun iki ayrı rotada eşzamanlı görev ve yeni bir engelin önünde durup devam etme motor testleriyle doğrulandı. |
| Yerel Windows girişi | Gerçek masaüstü simgesi seçildi. Görev çubuğu yerel pencere hedefi olarak doğrulandı. Kontrol çubuğuna fiziksel tıklama ayarları açtı, boş alana dönünce tıklama Windows’a geçti. Bildirim alanındaki SnowScape simgesi ayarları açtı. |

Electron sahne testinde sağdaki daha yoğun bölgeyi birinci araç temizledi ve sağdan çıktı. Daha sonra ikinci araç soldan girip görevini tamamladı ve soldan çıktı. İlk örnek noktada kar derinliği 60,5’ten 39,4’e inerken toplama yığını 26,8’den 62,0’a yükseldi. İki araçla eşzamanlı acil görev ayrı bir motor testinde sınandı.

Tren, kızak, hediye ve üç hayvan türü canlı çizimde gözlendi. Tavşan sırasını daha erken görmek için test, ilk hayvanı kendi çıkış sınırına yaklaştırdı. Kişiselleştirme testi 20 kartın çizildiğini ve yüz değişikliğinin hem arayüze hem kayda geçtiğini doğruladı.

Sahneye girişte 60 FPS ayarında 59,9 FPS, sahne geçişlerinden sonraki örnekte 56,1 FPS ölçüldü. 30 FPS ayarında 30,3 FPS ölçüldü. Duraklatmada çizim sayısı sıfırdı. Bu örnekler saatler süren bir dayanıklılık testi yerine kısa ve orta süreli çalışma için alındı.

Son üretim derlemesinde işaretçi hareketleriyle iki kar topu oluşturulup üst üste getirildi. Uygulama kaydına iki katmanlı, zemine oturan, şapkasız, kıyafetsiz ve aksesuarsız bir kardan adam eklendi. Bu denemede başlangıç yüzü uykulu geldi.

Son Setup ve Portable arşivleri bütünlük denetiminden geçti. Paketli uygulama ve Portable geçici profilde açılış, gizleme, duraklatma, kayıt, yeniden açılış ve kişiselleştirme kontrollerini geçti. Paketli uygulama 59,8 ve 29,9 FPS, Portable 58,5 ve 30,0 FPS ölçüldü. Test süreçleri normal çıkıştan sonra kapandı. Setup sihirbazı ve Windows 11 bu oturumda çalıştırılmadı.

## Orman ve köy önizlemesi — 29 Kasım 2026

- Windows 10 / Electron 33.4.11, 1853 × 1080 çalışma alanı. Tip denetimi, yerel uygulama derlemesi ve 12 motor testi geçti.
- Orman yerleşimi 72 ağacı üç derinlik sırasına dağıttı. Ekran ölçüsü değişse de ağacın konumu oransal olarak ve dal karı olduğu gibi korundu. Yoğun yağış, hafif yağıştan daha derin kar yığınları üretti.
- Electron sahnesinde sürüklenen ağacın dal karı 38,4’ten 15,0’a inerken altındaki zemin derinliği 26,4’ten 29,0’a çıktı. Aynı noktadan kar topu oluşturuldu.
- Birinci araç daha yoğun sağ bölgeye gidip yükü bıraktı ve sağdan çıktı. Ardından ikinci araç soldan girdi ve kendi görevini tamamlayıp soldan çıktı. İlk görevde örnek zemin derinliği 60,7’den 44,7’ye indi ve toplama noktası 26,8’den 78,0’a çıktı.
- Rezerv görüntüsü ve kayıt değeri birlikte sınandı. Kontrol çubuğundan bir kar topu oluşturulunca ikisi de 43’ten 40’a indi.
- Özel duvar kâğıdının renk örneği pastel katmanın eklenmediğini doğruladı. Özel kâğıt kaldırıldığında hafif geçiş geri geldi. Arka plan opaklığı sıfırken örnek piksel tam saydamdı.
- Ağaç çizimleri önbelleğe alındıktan sonra yoğun sahne örneği 59,9 FPS, 30 FPS ayarı 30,0 FPS ve duraklatma 0 kare verdi. Kayıtlı kardan adam geri yüklendi ve 20 kişiselleştirme kartı çizildi.
- Önizleme, Electron görüntüsünün örnek lavanta zeminle birleştirilmiş halidir. Önizleme için yeni Setup veya Portable paketi oluşturulmadı.

## Katmanlı orman ve asimetrik köy önizlemesi — 29 Kasım 2026

- TypeScript denetimi, üretim derlemesi ve 12 motor testi geçti. Önizlemede 91 ağaç 12 küme ve üç derinlik katmanında çizildi. Ağaçların genişlikleri, yükseklikleri ve yeşil tonları çeşitlendirildi.
- Windows 10 / Electron, 1853 × 1080. Ağaç sürüklendikten sonra dal karı 32,3’ten 12,6’ya inerken altındaki örnek zemin derinliği 26,3’ten 28,5’e çıktı. Aynı noktadan kar topu oluşturuldu.
- Sağdaki daha yoğun bölgeye ilk araç gitti, yükünü bıraktı ve sağdan çıktı. İkinci araç bundan sonra soldan girdi, yükünü bıraktı ve soldan çıktı. Sağ bölgede örnek kar derinliği 60,5’ten 44,6’ya, toplama noktası 26,7’den 78,0’a değişti.
- Üst alanın ve sıfır arka plan opaklığının saydamlığı doğrulandı. Özel duvar kâğıdındaki örnek renk korundu. Kayıtlı kardan adam yeniden açılışta geri yüklendi ve 20 kişiselleştirme kartı çizildi.
- 60 FPS ayarında 58,8 FPS, yoğun sahne örneğinde 59,5 FPS ve 30 FPS ayarında 30,0 FPS ölçüldü. Duraklatmada çizilen kare sayısı sıfırdı.
- Önizleme Electron görüntüsünün örnek lavanta duvar kâğıdıyla birleştirilmiş halidir. Onay öncesinde yeni Setup veya Portable EXE oluşturulmadı.

## 1.4.0 — Küreme kurtarma, kızak ve hediye koleksiyonu

Windows 10 x64 / Electron 33.4.11, 1853 × 1080 çalışma alanı. Testler geçici kullanıcı profilleriyle yürütüldü.

- Canlı sahnede ilk küreme aracı en yoğun sağ bölgeye gitti, kar bıraktı ve sağdan ayrıldı. Sonra ikinci araç soldan girip görevini tamamladı ve soldan çıktı. Sağdaki örnek zemin 60,5’ten 44,7’ye indi ve toplama yığını 26,7’den 78,0’a çıktı.
- Motor testleri normal ve yoğun kar yükünde sırayı, engelde geri çekilmeyi, iki kapalı rotada arka şerit çıkışını ve dönüşte kapanan rotada karşı kenara yönelmeyi kapsadı. Hediye kutuları araç engel sorgusuna katılmaz.
- Electron testinde kızak bir kenardan girip karşı kenardan çıktı ve yaklaşık 42,6 piksel irtifa değişimi gösterdi. Hediye düşme, sekme ve yerleşme aşamalarından geçti. Aynı kutuya iki tıklamada tek ödül ve 15 kar verildi. Kış Feneri kayda yazıldı, yeniden açılışta geri yüklendi ve kişiselleştirme kartından donatıldı.
- Motor testi aynı anda üç kutu sınırını, dönme ve yerçekimini, sekmeyi, değişen kar yüzeyine oturmayı, tek açılışı, yeni koleksiyon ödülünün seçilmesini ve geçersiz/eski envanter kayıtlarının ayıklanmasını doğruladı.
- Eski şemadaki kardan adam ve ayarlar korundu. Electron sahnesinde 60 FPS modunda yaklaşık 59,4–60,0 FPS, 30 FPS modunda 30,3 FPS ölçüldü. Duraklatmada çizilen kare sayısı sıfırdı.

- Son sürümde TypeScript denetimi ve 15 motor testi geçti. Paketlenmiş uygulama ve Portable geçici profilde açılış, kapanış, kayıtla yeniden açılış, ödül kartından donatma, gizleme ve duraklatma kontrollerini geçti. Örnek ölçüm paketlenmiş uygulamada 60,4 ve 30,0 FPS, Portable’da 57,9 ve 29,9 FPS oldu.
- Setup ve Portable arşiv bütünlüğü 7-Zip ile doğrulandı. 7-Zip her iki EXE’de bir arşiv uyarısı raporladı ve bütünlük komutu sıfır koduyla tamamlandı. Kurulum sihirbazı ve Windows 11 bu oturumda çalıştırılmadı.

## 1.5.0 — Aşama 1, dinamik kar ve fizik

- Kaynak başlangıç noktası Git'te `snapshot-v1.4.0` etiketiyle kaydedildi. v1.4.0 Setup ve Portable dosyaları release klasöründe korundu.
- TypeScript denetimi ve 19 motor testi geçti. Kademeli ve otomatik hava geçişi, yoğun ve hafif yağış farkı, düşük güç ayarından bağımsız fiziksel birikim, boyut değişiminde ve kar topu yuvarlanmasında kütle korunumu, çatı transferi, küreme önceliği, sıra, engelde kurtarma ve çıkış sınandı.
- Windows 10 x64, Electron 33.4.11 ve 1853 × 1080 çalışma alanında çatıya tıklandı. Çatı karı 23,6’dan 4,7’ye inerken düşüş noktasındaki zemin 26,6’dan 29,2’ye yükseldi. Ağaç sallanınca zemin 26,9’dan 29,3’e yükseldi ve aynı noktada kar topu oluşturuldu.
- Canlı sahnede iki araç en yoğun bölgeden başlayarak sırayla çalıştı ve karşılıklı ekran kenarlarından çıktı. Sağ örnek bölge 61,1’den 45,8’e inerken toplama yığını 27,5’ten 78,0’a yükseldi.
- Rüzgârlı kar modu ayarlardan seçildi ve yeniden açılışta korundu. Özel duvar kâğıdı örnek pikseli, üst masaüstü saydamlığı, mevcut kardan adam ve hediye koleksiyonu doğrulandı. Canlı sahnede 59,9 FPS, 30 FPS modunda 30,0 FPS, duraklatmada 0 kare ölçüldü.
- Eski fizik gibi, yer örtüsü ve yere bırakılan gevşek toplar oturumluk simülasyon durumudur. Ayarlar, kar rezervi ve oluşturulmuş kardan adamlar kayıtlıdır. Kardan adamların şapkalarındaki ve omuzlarındaki ince kar görsel birikimdir.

- Son paketli uygulama ve Portable Windows açılış, kapanış, kayıt geri yükleme ve manuel hava modu doğrulamalarını geçti. Paketli uygulama 59,9 FPS, Portable 54,7 FPS ölçtü. Her iki EXE 7-Zip bütünlük testini sıfır koduyla tamamladı ve birer arşiv uyarısı verdi. NSIS sihirbazı ve Windows 11 çalıştırılmadı.
- Paketli sahnenin beş saniyelik Windows sayaç örneğinde dört sürecin toplam çalışma kümesi 371,9 MiB, sistem işlemcisine oranlanan CPU kullanımı %10,8 idi. Uygulama süreçlerinin en yoğun GPU motoru ortalamada %39,0 ve tepe değerde %44,8 ölçüldü. Chromium, Canvas ve GPU birleştirme özelliklerini etkin bildirdi. Bu değerler kısa bir örnektir.

## 1.6.0 — Aşama 2, Living Winter Village

Doğrulama Windows 10 x64 (19045), Electron 33.4.11 ve 1853 × 1080 çalışma alanında, geçici kullanıcı profilleriyle yapıldı. Başlangıç sürümü Git'te `stage-2-base-v1.5.0` etiketiyle güvence altına alındı.

| Kontrol | Sonuç |
| --- | --- |
| Tip ve motor regresyonları | `npm run typecheck` geçti. 19/19 motor testi; kar kütlesi, hava geçişleri, çatı/dal aktarımı, kar topu tüketimi, küreme sırası ve engel kurtarmasını yeniden doğruladı. |
| Yaşayan evler | Canlı sahnede yedi ev ve bir istasyon, toplam 22 pencere izlendi. Işıklı pencere sayısı bağımsız zamanlayıcılarla 2–22 arasında değişti. Yedi baca duman üretmeye devam etti; çatı tıklamasında kar 23,4'ten 4,7'ye inerken yer derinliği 26,6'dan 29,1'e çıktı. |
| Meydan altyapısı | Kafe, banklar, lambalar ve merkez çamı çizildi. Aşama 3 için beş bağlantı noktası mevcut, takılı süs sayısı sıfır olarak doğrulandı. |
| Orman canlıları | Bir kuşun ağaca uçup konması ile tavşan ve geyik rotaları gerçek çizim döngüsünde gözlendi. Zemin canlıları hareket ederken kar yüzeyini takip etti ve geçici iz üretti. |
| Ağaç ve kar regresyonu | Ağaç sallamada dal karı 32,3'ten 12,6'ya, altındaki zemin 26,8'den 29,2'ye değişti ve aynı kar kar topu için kullanılabildi. Rüzgâr salınımı dal karı miktarını değiştirmedi. |
| Akıllı küreme | İlk araç daha yoğun sağ bölgeyi, ikinci araç daha sonra sol bölgeyi temizledi. İkisi de karı yığına dönüştürüp kendi çıkış kenarının dışına çıktı. Örnek sağ bölge 61,0'dan 45,8'e inerken yığın 27,5'ten 78,0'a yükseldi. |
| Yerleşim ve saydamlık | 1366 × 768, 1600 × 900 ve 2560 × 1440 sanal görünüm ölçülerinde Canvas görünümle bire bir yeniden boyutlandı. Üst alan alfa değeri sıfır kaldı; özel duvar kâğıdı örnek rengi ve sahne opaklığı korundu. |
| Kayıt ve Windows davranışı | Eski kardan adam, hava ayarı, hediye koleksiyonu ve kişiselleştirme kartları yeniden açılışta geri yüklendi. Duraklatmada çizilen kare sıfırdı. Paketli uygulama ve Portable iki kez açılıp kapatıldı; sonrasında kalan SnowScape süreci sayısı sıfırdı. |

Canlı yoğun sahne örneği 59,8 FPS (p95 17,3 ms), 30 FPS modu 30,0 FPS ve duraklatılmış durum 0 kare verdi. Son paketli uygulama 59,9 FPS, Portable 59,9 FPS ölçüldü. Beş saniyelik paketli sahne örneğinde dört sürecin toplam çalışma kümesi 357,6 MiB ve 12 mantıksal işlemciye oranlı toplam CPU kullanımı %12,7 oldu. Beş GPU sayacı örneğinde uygulamanın en yoğun motoru ortalama %39,5, herhangi bir motorun tepe değeri %40,9 ölçüldü. Bunlar kısa süreli ölçümlerdir; uzun süreli dayanıklılık testi değildir.

`SnowScape-Setup-1.6.0-x64.exe` ve `SnowScape-Portable-1.6.0-x64.exe` 7-Zip bütünlük denetimini sıfır koduyla tamamladı; kendiliğinden açılan NSIS yapısı için beklenen birer arşiv uyarısı raporlandı. Setup sihirbazı başlatıldı ve kurulum yapmadan kapatıldı. Paketli uygulama ile Portable açılış, kayıt, yeniden açılış, gizleme, duraklatma ve normal çıkış testini geçti. Windows 11 ve çoklu fiziksel ekran bu oturumda denenmedi.
