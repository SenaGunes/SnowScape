# Değişiklik Günlüğü

## [1.11.1] — Public Beta adayı

- Rehberde büyütülen örnek kar topu, silme adımına geçerken fırlatma hızı almıyor. Normal kar topu fiziği aynı.
- Rehber testi, silme menüsünü gecikmeli sağ tıklamayla denetliyor. Portable kurtarma testi, başlatıcı ile Electron ana sürecini PID üzerinden ayırıyor.

## [1.11.0] — İlk açılış ve kullanım rehberi

- Yeni profillerde SnowScape karşılama kartı ve isteğe bağlı 19 adımlık uygulamalı rehber gösteriliyor.
- Rehber gerçek sahne etkileşimleriyle ilerliyor. Kar topu, kar küreme aracı, hediye, süs ve koleksiyon alıştırmaları geçici bir oturumda çalışıyor.
- Yardım ve Kullanım Rehberi, Sistem ayarlarından yeniden açılabiliyor. Adımlar arasında geçiş yapılabiliyor ve rehber istenildiği zaman kapanabiliyor.
- Sağ alt kontrol açıklamaları genişletildi. Konum izni normal kullanımda açıkça istendiğinde açılıyor.

## [1.10.1] — Performans ve düzeltmeler

- Orman katmanlarının boyaması yeniden kullanılıyor. Rüzgâr ve kar yükü görünür hareket oluşturduğunda katman yenileniyor. Ağaç sallamada her çizim güncel kalıyor.
- Kar yüzeyi, fiziksel birikim hareket etmeye devam ederken piksel altındaki değişikliklerde önceki çizimi kullanıyor. Kar kristali ve sırt görünürlüğü değiştiğinde çizim yenileniyor.
- Sokak lambası etkisindeki kar taneleri için geçici geri çağrılar kaldırıldı. Yapılandırılmış hava konumu ilk isteğinde arayüze bir kez yükleniyor durumu gönderiyor.
- Windows süreç, GPU motoru ve kare süresi ölçümü düzenli örnekler alabiliyor. Yeni regresyonlar zemin önbelleğini ve hava durumu bildirimlerini kapsıyor.

## [1.10.0] — Aşama 4.2

- Sağ alt çubuk gerçek sıcaklığı ve hava simgesini gösteriyor. Ayrıntı panelinde hissedilen sıcaklık, yağış, rüzgâr ve son güncelleme var. Kar rezervi ve zemin sayaçları Kar ve Fizik ayarlarına taşındı.
- Open-Meteo verisi 15 dakikada bir yenileniyor. Konum Windows üzerinden açık onayla veya şehir ve ilçe aramasıyla seçilebiliyor. GeoNames dizini çevrim dışı konum aramasını destekliyor.
- Klasik Kış varsayılan. Canlı Hava Durumu seçili ve veri yeterince yeniyse, yeni kar ve rüzgâr kademeli olarak gözlenen koşullara uyuyor. Çevrim dışında son sıcaklık eski veri etiketiyle gösteriliyor.
- Kar taneleri çizim katmanlarına simülasyon sırasında ayrılıyor. Zemin sayacı yalnızca ayar paneli açıkken örnekleniyor. Hava durumu için tek yenileme zamanlayıcısı kullanılıyor ve pencere gizliyken periyodik sorgu duruyor.

## [1.9.1] — Aşama 4.1

- Kontrol çubuğu, kar topu düğmesinde kullanılan rezervi ve zemindeki toplanabilir karı ayrı gösteriyor. Dolu rezervin üstüne gelen kar zemine dönüyor. Sığ eğimlerde kar yerinde kalıyor ve doğal yığınlar şeklini daha uzun süre koruyor.
- Hafif, lapa lapa, rüzgârlı ve yoğun yağış ayrı tane boyutları, yoğunluk, hız ve birikim oranları kullanıyor. Üç katman ve kademeli geçişler korundu.
- Küreme bıçağı önündeki kar, temizleme izi, kar kristalleri, sıcak ışığın zemine yansıması ve hayvanların temas gölgeleri belirginleştirildi. Ön plandaki kar yüzeyinin çizimi önbelleğe alındı.
- Kardan adam paneli karakterin konumuna göre yerleşiyor ve kontrol çubuğunun üstünde kalıyor. Kıyafetler, renkler, desenler ve aksesuarlar ayrı kategorilerde. Önizlemeler gerçek karakterin kar topu oranlarını kullanıyor.
- Koleksiyon kartları sahnedeki çizimlerle eşleşen önizlemeler, pastel nadirlik renkleri ve ilerleme göstergesi içeriyor. Meydan çamı ve süslerin boyutları, dal kimlikleri ve kayıt düzeni korundu.

## [1.9.0] — Aşama 4

- Sistem ayarlarında Düşük, Dengeli ve Yüksek performans profilleri eklendi. Eski kare hızı ve düşük güç tercihleri uygun profile eşleniyor.
- Kar taneleri ve parçacıklar yeniden kullanılıyor. Çizim bütçeleri profile göre değişiyor. Matter.js simülasyonu 60 Hz sabit adım kullanıyor.
- Gizleme ve otomatik duraklatma sırasında çizim, fizik, ses ve imleç taraması duruyor. İsteğe bağlı Windows tam ekran algılama ve uyku dönüşünde sahneyi yeniden başlatma eklendi.
- Kayıtlar atomik yazılıyor. Bozuk ana dosya varsa önceki geçerli yerel yedek kullanılıyor ve bozuk dosya sonraki yazmada korunuyor.
- Sağ alt simgelerin ölçüleri ve klavye odak göstergeleri birleştirildi. SnowScape simgesi Windows uygulama, tepsi, kurulum ve Portable dosyalarında yenilendi.
- Kurulum kılavuzu, üçüncü taraf lisansları ve güncel sahne görüntüleri eklendi.

## [1.8.3]

- Kar küreme araçları v1.8.2’ye göre %20 büyütüldü. Üç filo gövdesi ile panoramik ve alacakaranlık kabinler, farklı silüetlerle ayrılıyor. Cam, kapı, far, çamurluk, lastik ve küreme bıçağı ayrıntıları güncellendi.
- Tekerlekler gidilen mesafeye göre dönüyor ve geri manevrada ters yönde hareket ediyor. Bıçak kademeli inip kalkıyor. İtilen kar, taşınan miktara göre şekilleniyor ve bıçak ucundan kısa süreli kar serpintisi çıkıyor.
- Engel kontrolü, araç merkezinden ön ya da arka uca kadar olan alanı tarıyor. Büyüyen gövdeye göre geri manevra mesafesi, hit alanı ve sahne dışına çıkış payı güncellendi.

## [1.8.2]

- Ana meydan çamı önceki sürüme göre %10 büyütüldü. Süsler ve tıklama alanları ağaç ölçeğini izliyor. On iki kayıtlı dal kimliği korundu.
- Ev ve kafe ışıkları ısıtıldı. Sokak lambaları ve çam ışıkları kar üzerinde daha geniş, yumuşak yansımalar oluşturuyor. Zemin gölgeleri tekrar kullanılan bir çizimle yumuşatıldı.
- Rüzgâr, yağışı siperli bölgelere taşıyor. Yerel kar birikimi doldukça yavaşlıyor. Araçlar biriken karı küreyebiliyor ve kar topları bu karla büyüyebiliyor. Patika, ev ve ağaç diplerindeki kar görünümü aynı fiziksel derinlikten okunuyor. Ön plandaki açık ve koyu yüzeyler karın gerçek eğimine göre çiziliyor.

## [1.8.1]

- Meydan çamı ve süsler %10 büyütüldü. On iki yuva yeni dal silüetine yerleştirildi ve tıklama alanları büyütüldü. Kayıtlı süs kimlikleri ve yerleşim sırası korundu.
- Kar küreme araçları önceki sürüme göre %20 büyütüldü. Kabin ve alternatif gövde, kapı, far, çamurluk, lastik, bıçak ve kar sıçraması detaylandırıldı. İleri ve geri algılama ölçüleri yeni gövdeyi izliyor.
- Penguen, tavşan, kedi, geyik, yavru geyik, tilki ve kuşlar için yeni çizim ayrıntıları, kademeli hareket, göz kırpma ve dinlenme pozları.
- Sürüklenen kardan adamın arkasında yumuşak biçimde solan yıldız ve ışık parçacıkları oluşur. Düşük güç modu daha az parçacık kullanır.

## [1.8.0] — Aşama 3.1

- Noel Baba ve geyikler dört farklı uçuş rotasında iki yönde ilerler. Bir geçişte sıfır ile üç arasında hediye bırakabilir. Kızak, sakal, çuval, koşu ve parıltılar yeniden işlendi.
- Meydan çamı yaklaşık %20 yükseltildi ve alt dallar genişletildi. Kayıtlı süsler dal kimlikleriyle yerinde kalır. Açılan hediyeler içerik adını gösterir, her yerleştirmede küçük bir parıltı çıkar.
- Ağaç tamamlanınca beş kategoride 28 benzersiz stil ve ikinci paletten 28 varyant kazanılabilir. Koleksiyon ve etkin seçimler eski kayıtlarla uyumlu biçimde kaydedilir.
- Sağ alt kontrol çubuğuna ağaç ve koleksiyon simgeleri eklendi. Kardan adam önizlemelerinde boyun ve el bağlantıları düzenlendi, renk seçenekleri genişletildi.
- Araçlar %10 büyütüldü. Yaklaşma, dönüş, bıçak alanı ve çizim aynı ölçeği kullanır. Karın doğal birikim dağılımı güncellendi. Kar topu sağ tık menüsünden silinebilir ve karı zemine döner.

## [1.7.0]

- Noel Baba’nın kıyafeti, sakalı, çuvalı, ahşap kızak ve geyik koşusu yeniden çizildi. Kızak uçuş sırasında meydanın önüne en fazla iki hediye bırakır.
- Yaklaşık yüzde 30 daha büyük, parıltılı hediye kutularından altı tür süs çıkar. 12 süs tıklayarak veya sürükleyerek ağaca yerleştirilebilir. Koleksiyon ve dal yerleşimleri kaydedilir. Son süs takıldığında kutlama parçacıkları çıkar ve ağacın ışıkları yanar.
- Mevcut kardan adam hediye ödülleri ve kar rezervi sürer. Fare taneleri savurabilir, Shift ile süpürme karı taşıyabilir ve şapkadan düşen kar simülasyona katılır. Fare seçenekleri varsayılan olarak kapalıdır.
- Prosedürel ortam ve etkileşim sesleri eklendi. Duraklatma ve gizleme ses bağlamını askıya alır.
- İstasyon meydan çamından ayrıldı. Kafe ahşap detayları, ön kar örtüsü ve kardan adam panelinin küçük ekran sınırları iyileştirildi.

## [1.6.1]

- Meydan çamı büyütüldü. Oval meydan, vitrinler, kafe tentesi, veranda ve kesintisiz patikalar eklendi. Ev ayrıntıları çeşitlendirildi ve baca dumanı yumuşatıldı.

## [1.6.0] — 2026-11-29

### Living Winter Village

- Yedi ev ve tren istasyonu; veranda, merdiven, odun yığını, posta kutusu, çit, küçük bahçe ve giriş ayak izleriyle birbirinden ayrıştırıldı.
- 22 pencerenin sıcak ışığı, düşük maliyetli önbellek dokusuyla birbirinden bağımsız açılıp kapanır. Mevcut rüzgâra duyarlı baca dumanı ve dinamik çatı karı korunur.
- Köy merkezine çevreyle aynı Canvas illüstrasyon dilinde kafe, banklar, lambalar ve süslenmemiş büyük çam yerleştirildi. Aşama 3 için beş boş süs bağlantı noktası hazırlandı; bu sürümde süs ve hediye bağlantısı eklenmedi.
- Ev, meydan ve istasyonu bağlayan organik, kısmen karla örtülü patikalar; bahçeler, kuş evleri ve yemlikler eklendi. Ön plandaki kar topu, kardan adam ve küreme çalışma alanı açık bırakıldı.
- Tavşan ve yeni pastel geyik sakin zemin rotalarında ayak izi bırakır. Küçük kuşlar seyrek aralıklarla orta/ön plan ağaçlarına konup yeniden sahneden ayrılır.
- Rüzgâr, mevcut ağaç karı ve sallama fiziğini değiştirmeden ağaçlara çok hafif bir çevresel salınım verir.

### Koruma ve performans

- Aşama 1 başlangıcı `stage-2-base-v1.5.0` Git etiketiyle güvence altına alındı.
- Kar kütlesi, hava, çatı/dal aktarımı, kar topu ve sıralı küreme mekanikleri değiştirilmedi; mevcut 19 motor testi regresyon denetimi olarak korundu.
- Pencere ışık haleleri her karede gradyan üretmek yerine tek bir önbellek damgasını paylaşır.

## [1.5.0] — 2026-11-29

- Kar ve Fizik ayarlarına otomatik, hafif, lapa lapa, rüzgârlı ve yoğun kar seçimleri eklendi. Geçişler kademeli, fiziksel birikim düşük güç modundaki çizim bütçesinden bağımsızdır.
- Üç derinlik katmanı, sıcak lamba ışığından geçen taneler, yağışla silinen izler ve kardan adamların üzerinde ince kar.
- Çatı ve dal karı etkileşimle zemine aktarılır. Zemine sığmayan taşınmış kar rezerve eklenir. Küreme yükü ile kar topu büyümesi aynı fiziksel miktara bağlıdır.
- Küreme rotaları ortak bölgesel kar derinliğini kullanır. Arka arkaya engellenen araçlar beklemede kalmadan arka şeritten çıkar, engellenen bölge geçici olarak ertelenir.
- Mevcut çevre ve kayıt yapısı korundu. Eski kayıtlar varsayılan olarak otomatik hava moduna geçer.

## [1.4.0] — 2026-11-29

- Kar küreme araçları yoğun bölgeleri önceliklendirir ve tek tek göreve çıkar. Engelli rotalarda geri çekilir, çıkış yönünü değiştirebilir ve iki güzergâh da kapalıysa nesnelere temas etmeden arka şeritten ayrılır.
- Pastel kızak animasyonuna geyik adımları, hareketli koşum halatları, Noel Baba’nın el sallaması ve yumuşak irtifa değişimi eklendi.
- Küçük kurdeleli hediyeler dönerken hızlanır, zeminde kar sıçratıp seker ve açılırken kapakları ayrılır. Ekranda aynı anda en fazla üç hediye bulunur.
- Hediyelerden Kırağı Beresi, Buz Mavisi Atkı, Kış Feneri veya Çam Dalı kazanılabilir. Açılan ödüller mevcut kayıt dosyasına eklenir ve kişiselleştirme panelinde kullanılabilir. Tamamlanan koleksiyonda hediyeler kar rezervi kazandırmaya devam eder.
- Katmanlı orman, farklı kotlardaki köy evleri, karlı yollar, ahşap çitler, lambalar ve istasyon ayrıntıları bu sürümde paketlendi.

## [1.3.0] — 2026-11-29

- Katmanlı tepelerin önünde iki küçük ev kümesi, farklı derinliklerde çam grupları ve küçük, yumuşak duman parçacıkları.
- Kar yağdıkça dallarda kar birikiyor. Ağacı tıklamak veya kısa bir hareketle sallamak, dal karının bir kısmını kullanılabilir zemin karına aktarıyor.
- Kardan adamlar zemine oturuyor. Yerleştirme sırasında aralarında boşluk bırakılıyor ve gevşek kar topları gövdeleriyle çarpışıyor. Yeni karakterler sade yüz ifadelerinden biriyle, aksesuar ve kıyafet olmadan başlıyor.
- Kar topları yuvarlandıkları hat boyunca kar alıyor. Büyüme miktarı toplanan kara ve topun boyutuna bağlı.
- Küreme araçları yoldaki nesneler için duruyor. İki uzak bölge çok yoğun kar aldığında ayrı rotalarda iki araç görev yapabiliyor. Normal koşullarda araçlar sırayla çalışıyor.
- Ayarlarda Çevre ve Canlı Dünya kategorisi ile kişiselleştirme alanlarında erişilebilir etiketler. Kar sayacı eldeki rezervi ve kar topunun maliyetini gösteriyor.

## [1.2.0] — 2026-11-28

### Çevre ve karakterler

- Kış çevresi ekranın alt bölümünde pastel karlı tepeler, çam kümeleri ve küçük ahşap evler olarak yeniden çizildi.
- Tren ve vagonlar tepelerin arasındaki demiryolunu izliyor. Noel Baba ve geyikler ortak hareket eden bir kızak ekibi olarak çiziliyor.
- Hayvanlar kar yüzeyini takip ediyor. Hediye, kızak geçişinde bırakılıyor.
- Küreme araçları, kar topları ve kardan adam gövdeleri yumuşak gölge ve ortak renklerle Canvas üzerinde çiziliyor.

### Kar küreme

- Araçlar, bölgesel kar ortalaması eşik değerini geçtiğinde en yoğun bölgeye gönderiliyor.
- Her görev kenardan giriş, temizlik, toplama alanına boşaltma ve sahneden çıkış içeriyor. İhtiyaç sürdüğünde araçlar sıradaki görevi devralıyor.
- Yoğun karda hız düşüyor ve bıçak daha fazla kar alıyor. Gerektiğinde araç aynı bölgeden tekrar geçiyor.
- Toplanan karın bir kısmı toplanabilir yığın olarak zemine bırakılıyor. Kar toplarını ve kardan adamları taşıyan zemin hücreleri korunuyor.

### Windows

- Yerel imleç konumu, boş alanların tıklamayı Windows’a geçirmesi ve kontrol çubuğunun fareyi tekrar yakalaması için kullanılıyor.

## [1.1.0] — 2026-11-28

### Görünüm

- Özgün guaj kış vadisi, tema renklendirmesi ve ayarlanabilir sahne opaklığı.
- Farklı hız, boyut ve saydamlıktaki ön ve arka plan kar taneleri.
- Dokulu kar topları ve karakter gövdeleri, örme kıyafet ayrıntıları ve görsel kişiselleştirme kartları.
- Resimli kar küreme aracı, Noel Baba ve kızak, geyik, tren, penguen, kedi ve tavşan.

### Etkileşim

- Düzensiz kar örtüsü ve kare süresine bağlı dengeli yumuşatma.
- Küreme bıçağında yük birikimi, dönen jant ayrıntıları ve geçici tekerlek izleri.
- Toplanan kar miktarına bağlı kar topu büyümesi, en yakın uyumlu hedefe hizalanma ve birleşme animasyonu.
- Beş ayar kategorisi ve kontrol çubuğunda SVG simgeler.

### Windows ve performans

- Duraklatma ve gizlemede simülasyon çizim döngüsünün durdurulması.
- Opaklık ve tema değişene kadar sahne katmanını önbellekte tutma ve WebP görsel dosyaları.
- Yeniden boyutlandırmada ekran dinleyicileri ve yüklenen kayıt durumunun korunması.
- Bekleyen kayıtların normal çıkışta yazılması ve v1.0 yerel JSON şemasının korunması.
- Geliştirme komutunda doğrudan Electron başlatma ve kapanışta Vite sürecini temizleme.
- Windows x64 kurulum ve taşınabilir paket hedefleri.
