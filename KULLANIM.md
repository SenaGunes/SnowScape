# SnowScape v1.11.1 kullanım kılavuzu

## Başlatma

- **Kurulumlu sürüm** için `SnowScape-Setup-1.11.1-x64.exe` dosyasını açıp sihirbazı izleyin.
- **Portable sürüm** için `SnowScape-Portable-1.11.1-x64.exe` dosyasını doğrudan açın. Bu sürüm de kayıtları Windows kullanıcı profilinde saklar.
- Dosya özetini denetlemek için PowerShell’de `Get-FileHash -Algorithm SHA256 <dosya>` komutunu kullanın. Sonucu `SHA256SUMS.txt` ile karşılaştırın.

## Masaüstünde oynama

Yeni profilde **Kış dünyasını keşfet** ile deneme rehberini açabilirsiniz. İlk açılışı atladıysanız veya önceki sürümden geldiyseniz **Ayarlar → Sistem → Yardım ve Kullanım Rehberi** bölümünde **Rehberi yeniden başlat** düğmesini kullanın.

1. Sağ alttaki **Kar Topu** düğmesiyle bir top bırakın. Topu karda sürükleyerek büyütün ve kardan adam yapmak için başka bir topun üstüne bırakın.
2. Kardan adama tıklayıp görünümünü kişiselleştirin. Kullanmadığınız gevşek kar topuna sağ tıklayıp silebilirsiniz.
3. Yere inen hediyeyi açın. Çam simgesinden bir süs seçip meydan ağacındaki boş dala tıklayın veya süsü dala sürükleyin. Ağaç tamamlandıktan sonra yeni koleksiyon ödüllerini hediye simgesinden kullanabilirsiniz.
4. **Ayarlar → Sistem** bölümünden performans profilini seçin. Tam ekran oyun veya video sırasında sahneyi otomatik duraklatmak için ilgili seçeneği açın.

**Duraklat** sahneyi dondurur. **Gizle** katmanı kaldırır. Görev çubuğundaki SnowScape tepsi simgesinden tekrar gösterebilir veya **Çıkış** ile uygulamayı kapatabilirsiniz.

**Ayarlar → Kar ve Fizik** içinde rezervi ve zeminden toplanabilen karı görebilirsiniz.

## Hava durumu ve konum

Sağ alttaki sıcaklığa tıklayıp **Şehir** ve isterseniz **İlçe** alanlarını doldurun. Alternatif olarak **Windows konumunu kullan** düğmesine basıp onay verebilirsiniz. Windows konum erişimi kapalıysa elle seçim kullanılabilir. Konumu kaldırmak için **Konumu sil** düğmesini kullanın.

Sıcaklığın üzerine geldiğinizde hissedilen sıcaklık, yağış, rüzgâr ve son güncelleme görünür. **Klasik Kış** her zamanki kar ve rüzgâr ayarlarını kullanır. **Canlı Hava Durumu** yeni yağan karı ve rüzgârı güncel koşullara uyarlar. Bağlantı kesildiğinde son alınan sıcaklık eski veri olarak işaretlenir.

## Kayıtlar

Kayıt ve önceki geçerli yedek, Windows kullanıcı verisinde `snowscape-state.json` ve `snowscape-state.json.bak` adlarıyla tutulur. Kendi yedeğinizi almak için SnowScape’ten çıktıktan sonra iki dosyayı birlikte kopyalayın. Bozuk kayıt yeniden yazılacaksa özgün dosya `.corrupt-…` uzantısıyla saklanır.
