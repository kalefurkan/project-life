# B yönü (stilize low-poly) — Faz 1 raporu, 7 Ara 2026

## İndirilenler (`.local/packs/`, Git dışı)
| Paket | Kaynak | Zip | Model | Lisans (zip içi) |
|---|---|---|---|---|
| City Kit Roads 2.2 | kenney.nl | 2,9 MB | 95 GLB | CC0 ✔ |
| Car Kit 3.1 | kenney.nl | 4,8 MB | 50 GLB (tek `colormap.png` atlası) | CC0 ✔ |
| Nature Kit 2.1 | kenney.nl | 10,5 MB | 329 GLB (dokusuz, köşe/malzeme rengi) | CC0 ✔ |

## Quaternius (8 Ara 2026, ağ düzeldikten sonra)
| Paket | Kaynak | Zip | Lisans (zip içi) |
|---|---|---|---|
| Universal Animation Library [Standard] | itch.io (ücretsiz, bağışsız) | 15 MB | CC0 ✔ |
| Downtown City MegaKit [Standard] — kitin ücretsiz bölümü | itch.io | 224 MB | CC0 ✔ |
| Ultimate Modular Men (Şub 2022) | quaternius.com → Google Drive | 52 MB | CC0 ✔ |
| Ultimate Modular Women (Nis 2022) | Google Drive | 44 MB | CC0 ✔ (dosya başlığı yanlışlıkla "Males" diyor) |
| Ultimate House Interior (Haz 2020) | Google Drive | 13 MB | CC0 ✔ |
| Ultimate Furniture (Mar 2019) | Google Drive | 5,3 MB | CC0 ✔ |
| Cars / Realistic Car Pack (Kas 2018) | Google Drive | 2,6 MB | CC0 ✔ |
QAL ↔ CC0 sorusu: indirilen her zip'in kendi License.txt'si CC0 diyor; bu sürümler CC0 kabul edildi.

## Ölçek ve eksen (ölçüldü: `tools/asset-pipeline/inspect-pack.mjs`)
| Paket | Kenney birimi | Oyuna çarpan | Sonuç |
|---|---|---|---|
| Roads | karo 1×1 | ×10 | 10 m yol modülü (ART_BIBLE ile uyumlu) |
| Cars | sedan boyu 2,55 | ×1,75, yaw +90° (burun +X) | sedan 4,5 m; **gövde 2,6 m geniş** (stilize, gerçekte ~1,8) |
| Nature | ağaç 1,7 | ×4 | ağaç 4,6–6,8 m; çiçek 1,2 m (büyük) |
İçe alma: `node tools/asset-pipeline/import-pack.mjs tools/asset-pipeline/packs/<paket>.json` → `assets/generated/<kategori>/kn_*.glb` (taban-merkez pivot) + `assets/licenses/<paket>.json`.

## Doğrulama
- glTF-Validator: 27 asset × 3 profil, hata yok.
- Bütçe: `low` profilinde 9 araç 1500 üçgen sınırını aşıyor (1710–2614; sadeleştirme hata eşiğinde durdu), `mobile` profilinde çöp kamyonu 3124 > 3000. Karar gerekiyor: araç low bütçesini 2500'e çıkarmak ya da low'da daha agresif sadeleştirme.
- asset-lab (`?profile=mobile&only=kn_`): 27/27 yüklendi, 0 hata, 27–66 ms. Görüntü: `kenney-phase1-lab.jpg`.

## Gözlemler
- Kenney tek renk atlası + düz gölgeleme kullanıyor; oyundaki ACES ışığında renkler doygun ve okunaklı.
- Kenney'de bina yok (City Kit Commercial/Suburban ayrı paketler); bina ve karakter için Quaternius paketleri gerekli.
- Oyun kodu değişmedi; yalnız asset-lab'a `?only=` süzgeci ve otomatik kadraj eklendi.

## Quaternius örnek incelemesi (8 Ara 2026)
27 temsilci model GLB'ye çevrildi (`tools/asset-pipeline/convert-to-glb.py`, Blender arka plan), `packs/quaternius-sample.json` ile `qt_*` olarak içe alındı. asset-lab (`?profile=mobile&only=qt_`): 27/27 yüklendi, 0 hata. Glb-Validator hatası yok.

| Grup | Ölçek | Görünüm | Bütçe |
|---|---|---|---|
| Karakterler (Modular Men/Women) | gerçek, 1,85 m — çarpan yok | düz gölgeli low-poly, iyi okunuyor; 24 klip (Idle/Walk/Run…), **elde silah mesh'i var**, oyunda gizlenmeli | 5–7,7k üçgen uygun; **dosya ~1,1 MB** (24 klip) → bütçe 250 KB'yi aşıyor; klip ayıklama/paylaşılan animasyon dosyası gerekli |
| UAL Standard | gerçek | 43 klip, tek manken | 13,7k üçgen, 2,2 MB; yalnız animasyon kaynağı olarak kullanılmalı |
| Downtown binaları | gerçek metre | **dokulu, yarı gerçekçi** (tuğla, PBR); Kenney ve Quaternius karakterleriyle stil farkı büyük; asfalt/cephede kırmızımsı leke | 18–45k üçgen, 0,6–1 MB → 6k bütçenin 3–7 katı |
| Downtown sokak | gerçek metre | dokulu | üçgen düşük, web profilinde 750 KB doku |
| House Interior | ×0,55 (kaynak fazla büyük) | temiz low-poly | 200–1000 üçgen, bütçe içinde |
| Furniture (2019) | ×0,8 | low-poly, daha ayrıntılı | Bookcase_Books 11k (aşım) |
| Cars (2018) | gerçek, yaw +90° | gerçek oranlı low-poly | ~3,2k, sınırda |

Sorun ve çözüm: eski FBX'lerde malzeme opaklığı 0 geliyordu (model görünmez); dönüştürücü artık Alpha=1 yazıyor.

### Yön için gözlem
- Karakter + iç mekân + araç: Quaternius tutarlı ve kullanılabilir.
- Bina: Downtown'ın ücretsiz sürümü stil ve bütçe açısından uyumsuz. Seçenekler: (a) Kenney City Kit Commercial/Suburban, (b) Downtown'ı Blender'da dokusuz/vertex-renkli ve basitleştirilmiş hale getirmek, (c) kendi `building.py` üreticimizi bu stile göre güncellemek.

## Bina kararı: (a) Kenney City Kit Commercial + Suburban (8 Ara 2026)
| Paket | Zip | Lisans | Ölçek |
|---|---|---|---|
| City Kit Commercial 2.1 | 4,1 MB, 50 model | CC0 ✔ | ×10 (yol kitiyle aynı birim): dükkân 13 m, kule 23 m, gökdelen 45–55 m |
| City Kit Suburban | 3,0 MB, 40 model | CC0 ✔ | ×10: müstakil ev 8–12 m yükseklik, 13–18 m cephe |
- 15 model içe alındı (`kn_building_*`, `kn_fence_2x3`, `kn_planter`); 1,1–5,2k üçgen, 23–71 KB. Bütçe: yalnız low profilde `building_j` (4382) ve `building_n` (3633) 3000'i aşıyor.
- asset-lab'da Quaternius karakter/araç ve Kenney ağaçla yan yana: stil tutarlı (`pivot-mix-kenney-quaternius.jpg`). 10/10 yüklendi, 0 hata.
- Gözlem: ×10'da kapılar karaktere göre biraz büyük (~2,5–3 m); suburban çit (2,7 m) ve saksı ×10'da fazla büyük — props için ayrı çarpan (~×5) gerekir.

## Önerilen kombinasyon (Faz 2'ye girdi)
- Karakter + animasyon: Quaternius Modular Men/Women (+UAL klipleri), silah mesh'leri gizlenecek, klipler ayrı dosyaya.
- Bina: Kenney Commercial + Suburban. Yol/doğa/sokak: Kenney Roads + Nature.
- Araç: **Kenney Car Kit (kullanıcı kararı, 8 Ara 2026)**. Meslek araçları (ambulans, itfaiye, çöp kamyonu, polis, taksi, kamyonet) hazır. Çarpan ×1,5 (karaktere oran; 10 Ara 2026 uygulandı). Low profil bütçesi aşımı (1,7–2,6k > 1,5k) için karar gerekli.
- İç mekân: Quaternius House Interior + Furniture.
- Downtown MegaKit: kullanılmıyor (stil + bütçe).
