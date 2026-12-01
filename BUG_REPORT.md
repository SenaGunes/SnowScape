# SnowScape v1.0.0 → v1.1.0 Hata ve İyileştirme Raporu (BUG_REPORT)

Bu rapor, SnowScape v1.0.0 sürümünün görsel, fiziksel, arayüz ve Windows süreç yönetimi açısından incelenmesi sonucunda tespit edilen eksiklikleri öncelik sırasıyla listeler.

## 1. Kritik / Yüksek Öncelikli Sorunlar

1. **Tekdüze Arka Plan ve Yetersiz Derinlik (`src/engine/SceneRenderer.ts`)**
   - `lavender-night` ve bazı tema geçişlerinde gökyüzü düz/mor tonda kalmakta; uzak dağ sıraları, atmosferik sis katmanları ve doğal ağaç yoğunluğu yeterince katmanlı görünmemektedir.
   - Kulübe ve çam çizimleri basit üçgen/dikdörtgen geometrisine yakın durmaktadır.

2. **Geometrik ve Tekrarlayan Kar Örtüsü (`src/engine/SnowEngine.ts`)**
   - Başlangıç kar örtüsü `Math.sin(i * 0.06)` ile periyodik dalga üretmekte; bu durum tekrarlayan yapay tepeler oluşturmaktadır.
   - Kar taneleri tek katmanlı düz daireler olarak çizilmekte, derinlik bulanıklığı ve kristal çeşitliliği bulunmamaktadır.

3. **Basit Kar Küreme Araçları ve İz Eksikliği (`src/engine/PlowSystem.ts`)**
   - Küreme araçlarında hareketli tekerlek dönüşü, karda bıraktığı tekerlek izi ve bıçak önünde fiziksel kar itme dalgası bulunmamaktadır.
   - Toplanan kar miktarı yalnızca sayısal sayaçta tutulmakta, araç üzerinde görsel/fiziksel olarak yeterince takip edilmemektedir.

4. **Arka Planda Kalabilen Geliştirme Süreçleri (`scripts/dev.mjs`, `electron/main.ts`)**
   - `npm run dev` kapatılırken Windows üzerinde `child_process` ağaçlarının (`vite` / `electron`) temiz sonlandırılması güçlendirilmelidir.
   - Uygulama kapatılıp tekrar açıldığında kayıtlı kardan adamların ve ayarların eksiksiz geri yüklendiği uçtan uca doğrulanmalıdır.

## 2. Orta Öncelikli Sorunlar (Görsel Kalite ve Etkileşim)

5. **Kar Topu Hacim ve Toplama Geri Bildirimi (`src/engine/PhysicsWorld.ts`)**
   - Kar topları düz gradyanlı daire görünümündedir; zemin gölgesi, çok katmanlı kar dokusu ve yerdeki karı fiziksel olarak kazıyıp büyütme hissi zayıftır.

6. **Kardan Adam Çizimi ve Birleşme Akıcılığı (`src/engine/SnowmanRenderer.ts`, `src/engine/stacking.ts`)**
   - Kıyafetlerde örgü dokusu, dikiş/yaka detayı ve doğal aksesuar derinliği eksiktir.
   - Kar topu sürükleme/bırakma ve üst üste birleşme animasyonu daha yumuşak manyetik oturma ve yaylanma ile geliştirilmelidir.

7. **Metin Ağırlıklı Kişiselleştirme Paneli ve Emoji Kullanımı (`src/components/SnowmanCustomizer.tsx`, `FloatingDock.tsx`, `App.tsx`)**
   - Kişiselleştirme paneli metin butonlarından oluşmaktadır; her şapka, yüz, kıyafet ve aksesuar için küçük SVG görsel önizleme kartları eklenmelidir.
   - `FloatingDock` ve bildirimlerdeki `❄`, `▶`, `⏸`, `⚙`, `🎁`, `⛄` emojileri özgün SVG ikonlarla değiştirilmelidir.

8. **Ayarlar Paneli Düzeni (`src/components/SettingsDrawer.tsx`)**
   - Tüm ayarlar tek uzun kaydırma listesinde yer almaktadır; **Görünüm**, **Kar ve Fizik**, **Canlı Dünya**, **Ses** ve **Sistem** sekmelerine ayrılmış kompakt bir yapıya geçilmelidir.

9. **Canlı Dünya Orantıları ve Animasyon Detayı (`src/engine/LivingWorld.ts`)**
   - Noel Baba kızağı, geyikler (koşma animasyonu ve boynuz detayı), tren (tekerlekler, vagon bağlantıları, buhar), penguen, kedi ve tavşan çizimleri birbirleriyle orantılı ve daha detaylı hale getirilmelidir.

## 3. Kaynak kod incelemesinde doğrulanan teknik bulgular

- Kar örtüsü yumuşatma işlemi aynı dizi üzerinde soldan sağa yazıyor ve kare süresini hesaba katmıyor. Birikim profili kare hızından etkileniyor.
- Kar topu büyümesinde alınan karın yanında hareket mesafesi de doğrudan yarıçapa ekleniyor. Toplanabilir kar kalmadığında büyüme devam edebiliyor.
- Birleştirme hedefi son çizim karesinden okunuyor. Hızlı bırakmada fizik nesnesinin güncel konumu ile önizleme farklı olabiliyor.
- Boyut değişikliği kayıt yükleme ve tepsi dinleyicilerini tekrar başlatabiliyor. Aynı efektin temizliğinde ses motoru da kapatılıyor.
- Gecikmeli kayıt beklerken çıkış yapılırsa son değişikliklerin diske ulaşması garanti edilmiyor.
- Testler simülasyon örneklerini kapsıyor. Görev çubuğu, masaüstü simgeleri, tepsi ve yeniden açılış için bu sürümde ayrı doğrulama gerekiyor.
