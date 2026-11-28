# SnowScape — Tasarım Sistemi (Design System)

## 1. Görsel Dil ve Estetik İlkeler
- **Stil**: Minimalist, el çizimi illüstrasyon hissi, yuvarlatılmış organik silüetler ve yumuşak mürekkep konturları (`lineJoin: 'round'`, `%24–35` opaklıkta pastel kurşun/erik tonlu çizgiler).
- **Göz Yormayan Kontrast**: Saf siyah (`#000000`) veya doygun neon renkler kullanılmaz; gölgeler buz lavantası ve pudra grisi tonlarında tutulur.
- **Şeffaf Masaüstü Uyumu**: Varsayılan `%25` arka plan opaklığı ile masaüstü simgeleri okunur kalır; sahne ufuk hattı üst kenarda yumuşak gradyan maskeyle masaüstüne erir.

## 2. Renk Paletleri (5 Tema)

| Tema | Gökyüzü Üst / Alt | Kar Dolgusu | Çam & Kulübe | Vurgu Rengi |
| --- | --- | --- | --- | --- |
| **Pastel Kış Sabahı** | `#CFE6F7` → `#FBF4F0` | `#FFFDF9` | `#92B6BE` / `#D7B9A5` | `#7FAFD4` |
| **Pudra Pembesi Gün Batımı** | `#DFCFE8` → `#FCE8DB` | `#FFF9F7` | `#9899B2` / `#D3AE9F` | `#D896B2` |
| **Lavanta Kış Gecesi** | `#9D9BC7` → `#DED5EC` | `#F8F5FC` | `#7B82A8` / `#B9A3AE` | `#9B92D0` |
| **Sıcak Noel Köyü** | `#C8DFEE` → `#F9EFE2` | `#FFFDF7` | `#87A99A` / `#CCA78D` | `#D88D9B` |
| **Minimalist Karlı Orman** | `#D4E0E9` → `#F6F8FA` | `#FDFEFE` | `#96AEAF` / `#C9BBB3` | `#86AAB8` |

### Kardan Adam Kıyafet ve Aksesuar Paleti
- Pudra Pembe (`#E8A8BE`), Pastel Buz Mavisi (`#9EC3E6`), Yumuşak Lavanta (`#B7ACE0`), Adaçayı Yeşili (`#9FC6B3`), Karamel Krem (`#F2C59B`), Gece Grisi (`#7D849E`).

## 3. Yüzeyler ve Tipografi
- **Cam Yüzeyler (`.glass-panel`)**: `backdrop-filter: blur(16px)`, `border-radius: 18px`, yarı saydam krem-lavanta zemin ve ince pastel çerçeve.
- **Tipografi**: `Segoe UI`, `Nunito`, sistem sans-serif ailesi; başlıklar `14.5px / 700`, etiketler `11.5px / 700`, gövde kontrolleri `12.5px / 600`.
- **Mikro Etkileşimler**:
  - Kardan adam birleşmesinde ve tıklamada yumuşak ezilme-uzama yayı (`squashWave`).
  - İmleç üzerinde kar topu birleştirme hedefi için kesik çizgili pastel halka.
  - Doğal aralıklarla göz kırpma, el sallama ve imleci izleyen göz bebekleri.
