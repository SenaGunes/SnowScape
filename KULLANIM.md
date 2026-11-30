# SnowScape v1.9.1 kullanım kılavuzu

## Başlatma

- **Kurulumlu sürüm** için `SnowScape-Setup-1.9.1-x64.exe` dosyasını açıp sihirbazı izleyin.
- **Portable sürüm** için `SnowScape-Portable-1.9.1-x64.exe` dosyasını doğrudan açın. Bu sürüm de kayıtları Windows kullanıcı profilinde saklar.
- Dosya özetini denetlemek için PowerShell’de `Get-FileHash -Algorithm SHA256 <dosya>` komutunu kullanın. Sonucu `SHA256SUMS.txt` ile karşılaştırın.

## Masaüstünde oynama

1. Sağ alttaki **Kar Topu** düğmesiyle bir top bırakın. Topu karda sürükleyerek büyütün ve kardan adam yapmak için başka bir topun üstüne bırakın.
2. Kardan adama tıklayıp görünümünü kişiselleştirin. Kullanmadığınız gevşek kar topuna sağ tıklayıp silebilirsiniz.
3. Yere inen hediyeyi açın. Çam simgesinden bir süs seçip meydan ağacındaki boş dala tıklayın veya süsü dala sürükleyin. Ağaç tamamlandıktan sonra yeni koleksiyon ödüllerini hediye simgesinden kullanabilirsiniz.
4. **Ayarlar → Sistem** bölümünden performans profilini seçin. Tam ekran oyun veya video sırasında sahneyi otomatik duraklatmak için ilgili seçeneği açın.

**Duraklat** sahneyi dondurur. **Gizle** katmanı kaldırır. Görev çubuğundaki SnowScape tepsi simgesinden tekrar gösterebilir veya **Çıkış** ile uygulamayı kapatabilirsiniz.

Sağ alttaki kar tanesi rezervi, **Zemin** sayacı ise kar örtüsünden toplanabilen miktarı gösterir. Dar görünümde iki değer rezervin üzerine gelince görünür.

## Kayıtlar

Kayıt ve önceki geçerli yedek, Windows kullanıcı verisinde `snowscape-state.json` ve `snowscape-state.json.bak` adlarıyla tutulur. Kendi yedeğinizi almak için SnowScape’ten çıktıktan sonra iki dosyayı birlikte kopyalayın. Bozuk kayıt yeniden yazılacaksa özgün dosya `.corrupt-…` uzantısıyla saklanır.
