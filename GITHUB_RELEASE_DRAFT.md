# SnowScape v1.11.1 — Public Beta

*Your little winter world.*

**Tag** `v1.11.1` · **Platform** Windows x64 · **Release type** Pre-release / Public Beta

[English](#english) · [Türkçe](#türkçe)

## English

### About SnowScape

SnowScape brings a pastel winter village to your Windows desktop. Snow drifts form as the village comes to life. Roll snowballs, dress up a snowman, or decorate the square as the seasons unfold on your desktop.

### Key Features

- Layered snowfall, snow that accumulates on the ground, trees, and roofs, and autonomous snowplows.
- Snowball physics, customizable snowmen, a living village, wildlife, and Santa’s sleigh.
- A decorated plaza tree and a winter collection with locally saved progress.
- Classic Winter and Live Weather, with real local temperature from Open-Meteo. [Weather data and terms](https://open-meteo.com/en/terms)
- A transparent desktop overlay, tray controls, and three performance profiles.

### What's New

- The **19-step interactive guide** keeps the practice ball in reach after the growth lesson so the right-click removal step can start immediately.
- The Windows 10 Portable candidate completed the guide in three independent profiles and restored the last save after a forced Electron exit.
- Practice snowballs, gifts, settings, and rewards stay in a separate training session. Existing snowmen, collections, and settings remain available when the guide closes.
- Skip the welcome, move between steps, or reopen the guide under **Ayarlar → Sistem → Yardım ve Kullanım Rehberi**.

### Screenshots & Trailer

The [English README](README.md#screenshots) includes ten screenshots captured in the v1.11.0 Portable build. The [30-second trailer](docs/assets/demo/snowscape-v1.11.1-trailer.mp4) shows the village, customization, plows, Santa, and live weather. The footage is from v1.11.0 and the closing card identifies v1.11.1.

### Installation Guide

1. **Setup**. Run `SnowScape-Setup-1.11.1-x64.exe` and follow the installation wizard.
2. **Portable**. Run `SnowScape-Portable-1.11.1-x64.exe` directly. Settings and progress are stored in your Windows user profile.
3. Use `Get-FileHash -Algorithm SHA256 .\SnowScape-Setup-1.11.1-x64.exe` in PowerShell and compare the result with `SHA256SUMS.txt`. Use the Portable filename to verify that edition.
4. Choose **Kış dünyasını keşfet** at first launch to try the guide. Click the dock temperature to pick a city or explicitly request Windows location. Pause, hide, or quit through the tray. [More controls and usage](README.md#how-to-play)

### System Requirements

- Windows 10 x64 was used for verification. Windows 11 compatibility is pending.
- Internet access is needed for current weather. The winter scene and local saves work offline.
- The app interface is in Turkish. The English README maps the main Turkish controls to common actions.

### Known Limitations

- Both EXE files are unsigned. Windows SmartScreen may warn or block the download depending on reputation and policy. Verify that the file came from the official project and compare it with the published SHA-256. A matching checksum verifies file integrity without establishing a signed publisher identity. If the file remains blocked, leave Windows protection enabled. [Microsoft SmartScreen guidance](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/)
- Full installation, upgrade, and uninstall with the v1.11.1 distribution installer remain unverified.
- Manual location and cached offline weather were verified. Successful automatic Windows location with real coordinates remains unverified.
- In the historical v1.11.0 Windows 10 comparison, the fixed Balanced scene measured a 55.5 FPS median. Animated scenes measured 39.7 and 36.2 FPS in two comparisons. Low measured 29.9–30.0 FPS in the packaged UI test. [Benchmark conditions and results](TEST_REPORT.md)

### Feedback & Bug Reports

Include the Windows build, Setup or Portable edition, performance profile, and steps to reproduce. Remove personal details from screenshots and logs before attaching them. [SnowScape GitHub Issues](https://github.com/SenaGunes/SnowScape/issues)

## Türkçe

### SnowScape hakkında

SnowScape, Windows masaüstünüze pastel renkli bir kış köyü getirir. Kar yığınları oluşurken köy canlanır. Kar topları yuvarlayabilir, kardan adamlara kıyafet giydirebilir veya meydan ağacını süsleyebilirsiniz.

### Öne çıkan özellikler

- Katmanlı kar yağışı, zeminde, dallarda ve çatılarda kar birikimi ve otonom kar küreme araçları.
- Kar topu fiziği, kişiselleştirilebilir kardan adamlar, yaşayan köy, hayvanlar ve Noel Baba’nın kızağı.
- Meydan ağacı süsleme ve ilerlemesi yerel olarak saklanan kış koleksiyonu.
- Klasik Kış ve Canlı Hava Durumu modları ile Open-Meteo’dan gerçek yerel sıcaklık. [Hava verisi ve kullanım koşulları](https://open-meteo.com/en/terms)
- Şeffaf masaüstü katmanı, sistem tepsisi kontrolleri ve üç performans profili.

### Bu sürümde neler var?

- **19 adımlı etkileşimli rehberde** büyütülen örnek kar topu erişilebilir konumda kalıyor. Silme adımına sağ tıklayarak hemen geçebilirsiniz.
- Windows 10 Portable adayı rehberi üç bağımsız profilde tamamladı. Electron zorla kapatıldıktan sonra son kayıt geri yüklendi.
- Deneme kar topları, hediyeleri, ayarları ve ödülleri ayrı eğitim oturumunda kalıyor. Rehber kapandığında mevcut kardan adamlar, koleksiyonlar ve ayarlar kullanılabilir durumda.
- Karşılamayı atlayabilir, adımlar arasında geçebilir veya **Ayarlar → Sistem → Yardım ve Kullanım Rehberi** bölümünden rehberi yeniden açabilirsiniz.

### Ekran görüntüleri ve fragman

[Türkçe README](README_TR.md#ekran-görüntüleri), v1.11.0 Portable ile çekilmiş on ekran görüntüsü içeriyor. [30 saniyelik fragmanda](docs/assets/demo/snowscape-v1.11.1-trailer.mp4) köyü, kişiselleştirmeyi, kar küremeyi, Noel Baba’yı ve canlı hava durumunu görebilirsiniz. Çekimler v1.11.0 Portable, kapanış kartı v1.11.1 sürümüne ait.

### Kurulum ve kullanım

1. **Setup**. `SnowScape-Setup-1.11.1-x64.exe` dosyasını açıp kurulum sihirbazını izleyin.
2. **Portable**. `SnowScape-Portable-1.11.1-x64.exe` dosyasını doğrudan açın. Ayarlar ve ilerleme Windows kullanıcı profilinde saklanır.
3. PowerShell’de `Get-FileHash -Algorithm SHA256 .\SnowScape-Setup-1.11.1-x64.exe` komutunu çalıştırıp sonucu `SHA256SUMS.txt` ile karşılaştırın. Portable paketi doğrulamak için komutta o dosyanın adını kullanın.
4. İlk açılışta **Kış dünyasını keşfet** ile rehberi deneyin. Sıcaklık göstergesinden şehir seçebilir veya Windows konumunu kullanmak için izin verebilirsiniz. Duraklatma, gizleme ve çıkış seçenekleri sistem tepsisinde bulunur. [Kullanım kılavuzu](KULLANIM.md)

### Sistem gereksinimleri

- Doğrulamalar Windows 10 x64 üzerinde yapıldı. Windows 11 uyumluluğu henüz doğrulanmadı.
- Güncel hava durumu için internet bağlantısı gerekir. Kış sahnesi ve yerel kayıtlar çevrim dışı çalışır.
- Uygulama arayüzü Türkçedir.

### Bilinen sınırlamalar

- Her iki EXE de imzasızdır. Windows SmartScreen, dosya itibarı ve güvenlik ilkelerine göre uyarı verebilir veya dosyayı engelleyebilir. Dosyanın resmî proje kaynağından geldiğini kontrol edin ve yayımlanan SHA-256 değeriyle karşılaştırın. Eşleşen özet dosya bütünlüğünü doğrular. İmzalı yayıncı kimliği için dijital imza gerekir. Engelleme sürerse Windows korumasını açık bırakın. [Microsoft SmartScreen kılavuzu](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/)
- v1.11.1 Setup ile tam kurulum, yükseltme ve kaldırma henüz doğrulanmadı.
- Elle konum seçimi ve çevrim dışı hava önbelleği doğrulandı. Otomatik Windows konumunun gerçek koordinatla başarılı sonuç vermesi henüz doğrulanmadı.
- Önceki v1.11.0 Windows 10 karşılaştırmasında Dengeli profilde sabit sahne medyanı 55,5 FPS idi. Hareketli sahne iki karşılaştırmada 39,7 ve 36,2 FPS verdi. Düşük profil paketli uygulamada 29,9–30,0 FPS ölçüldü. [Ölçüm koşulları ve sonuçları](TEST_REPORT.md)

### Geri bildirim ve hata bildirimi

Windows yapı numarasını, Setup veya Portable sürümünü, performans profilini ve hatayı tekrar etme adımlarını ekleyin. Görsel veya günlük paylaşmadan önce kişisel bilgileri çıkarın. [SnowScape GitHub Issues](https://github.com/SenaGunes/SnowScape/issues)
