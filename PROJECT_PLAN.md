# SnowScape — Proje Planı ve Mimari Yol Haritası

## 1. Proje Vizyonu
SnowScape, Windows 10 ve 11 kullanıcılarının masaüstünde günlük çalışma düzenini bozmadan etkileşim kurabileceği, düşük kaynak tüketimli, sakinleştirici pastel illüstrasyon estetiğine sahip bir masaüstü kış dünyasıdır.

## 2. Teknik Mimari

| Katman | Teknoloji | Sorumluluk |
| --- | --- | --- |
| Masaüstü Kabuğu | Electron 33 (`electron/main.ts`, `preload.ts`, `storage.ts`) | Şeffaf ve çerçevesiz `workArea` penceresi, dinamik `setIgnoreMouseEvents`, Sistem Tepsisi, başlangıç ayarı, atomik yerel kayıt |
| Arayüz & Kontrol | React 18 + TypeScript (`src/App.tsx`, `src/components/`) | Yarı saydam özelleştirme paneli, tema/ayar çekmecesi, alt kontrol kapsülü |
| 2B İllüstrasyon & Simülasyon | HTML5 Canvas (`src/engine/`) | Önbellekli sahne çizimi, kar yüksekliği haritası, kar küreme araçları, kardan adam animasyonları, canlı dünya ve partiküller |
| Fizik Motoru | Matter.js (`src/engine/PhysicsWorld.ts`) | Kar topu yerçekimi, duvar/zemin çarpışmaları, sürtünme ve fırlatma dinamiği |
| Ses Motoru | Web Audio API (`src/engine/SoundEngine.ts`) | Çevrimdışı prosedürel kış rüzgârı ve etkileşim çınlamaları |
| Paketleme | Vite 5 + electron-builder | Windows x64 NSIS kurulum sihirbazı ve Portable `.exe` |

## 3. Geliştirme Aşamaları

1. **Aşama 1 — Temel İskelet ve Şeffaf Masaüstü Katmanı**: Vite + Electron + React + TypeScript kurulumu, `workArea` boyutlandırma, tıklama geçirgenliği (`forward: true`) ve güvenli preload köprüsü.
2. **Aşama 2 — Sahne ve Kar Motoru**: Önbellekli el çizimi tepeler/kulübeler/çamlar, sis bantları, katmanlı kar taneleri ve `Float32Array` kar birikimi.
3. **Aşama 3 — Kar Küreme ve Fizik**: Otomatik pastel küreme araçları, toplanan kar rezervi, Matter.js kar topu sürükleme/yuvarlama büyümesi ve 2/3 toplu kardan adam birleştirme mantığı.
4. **Aşama 4 — Kişiselleştirme ve Tepkisel Animasyon**: Şapka, yüz, kıyafet, renk, aksesuar, isim, ölçek, göz kırpma, el sallama, imleç takibi ve atomik JSON kayıt.
5. **Aşama 5 — Canlı Dünya, Temalar ve Ses**: 5 pastel tema, özel duvar kâğıdı protokolü (`snowscape-media://`), kızak, tren, penguen/kedi/tavşan, hediye kutuları ve prosedürel ses.
6. **Aşama 6 — Optimizasyon ve Windows Paketleme**: 30/60 FPS sınırlama, Düşük Güç Modu, duraklatma/gizleme sırasında sıfır kare işleme ve `electron-builder` NSIS/Portable üretimi.
