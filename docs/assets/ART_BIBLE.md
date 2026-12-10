# Project Life — Art Bible

Görsel yön **B: stilize low-poly** (karar 8 Ara 2026, `docs/assets/PIVOT_PHASE1.md`). Şehir (bina, yol, doğa, sokak eşyası, sınır geçişleri, araç, iç mekân, iş yeri ekipmanı) kendi Blender üreticilerimizle çizilir (Faz 3, 10 Ara 2026); yalnız karakter ve animasyonlar CC0 Quaternius paketlerinden gelir. Ekonomik, orta ve lüks sınıf **aynı dilde** konuşur; fark renk, malzeme ve detay yoğunluğundadır.

## 1. Genel dil
- Stilize low-poly: sade, tıknazca, okunaklı formlar; düz renkli yüzeyler, fotoğraf doku yok.
- Gerçek marka, logo, plaka, gerçek yazı yok (tabelalar oyun içi adlarla).
- Kamera izometriğe yakın üstten bakış: siluet ve çatı okunurluğu, ön cephe detayından önemlidir.
- Üreticiler ortak yardımcıları (`tools/blender/pl.py`) ve düz renkli malzemeleri paylaşır; bu sayede aynı dilde kalır. Kodla eklenen parçalar (saç, sakal, şapka, gözlük, eşya) aynı düz renk, faset görünümünde yapılır.

## 2. Kaynaklar
| Grup | Üretici / paket | Önek | Klasör |
|---|---|---|---|
| Bina | `tools/generators/city-building.py` | `cb_` | `buildings/` |
| Yol, kaldırım | koddan (`apps/game-client/src/art/streets.ts`) | — | — |
| Doğa, sokak eşyası | `city-nature.py` | `nt_`, `sf_` | `nature/` |
| Sınır geçişleri | `city-crossing.py` | `cx_` | `crossings/` |
| Araç | `city-vehicle.py` | `vh_` | `vehicles-q/` |
| İç mekân mobilyası | `city-interior.py` | `in_` | `interiors/` |
| İş yeri ekipmanı | `city-work.py` | `wk_` | `workrooms/` |
| Karakter, animasyon | Quaternius Modular Men/Women + Universal Animation Library (CC0) | `qt_char_` | `characters/` |

Üretim: `blender -b -P tools/generators/<üretici>.py -- all assets/generated/<klasör>` → `optimize` → `validate` → `registry`. Dış paket yalnız kullanıcı onayıyla; lisans `assets/licenses/` ve `ASSET_LICENSES.md`. Kenney ve Quaternius mobilya modelleri değerlendirildi, kullanılmadı ve silindi (Faz 5).

## 3. Renk
- Üreticinin paleti korunur; yeniden boyama yalnız `*_paint` rol malzemesinde yapılır (araç boyası `vh_paint`, oda teması `in_paint`), oyun örnek başına renk verir.
- Karakter: ten, saç, göz, kıyafet (üst, alt, ayakkabı) kodla boyanır (`apps/game-client/src/art/character-q.ts` → `sets`, `skins`, `hairs`, `irises`). Meslek kıyafeti `roleSet` ile seçilir.
- Araç boyası tonları: ekonomik `d9c34a 3f7fb0 c94a3a e8e8e4`; lüks `1d2530 e8e8e4 8f1f25`.
- Marka/UI renkleri: `packages/game-config` → `brand.palette` (tek kaynak).
- Doygunluk orta; saf siyah ve saf beyaz yok (en koyu `161210`, en açık `fffaf0`).

## 4. Ölçek (metre)
| Öğe | Değer |
|---|---|
| İnsan boyu | yetişkin 1,62–1,85 (varsayılan 1,75); göz yüksekliği 1,62 |
| Otomobil | sedan 3,8 × 1,9 × 2,2; kamyonet 4,1 × 2,0 × 2,3; çöp kamyonu 5,2 × 2,4 × 2,4 (araç seti: `city-vehicle.py` ölçüleri) |
| Kapı | 1,0 × 2,2 tek, 1,7 çift |
| Oturma yüksekliği | 0,45; masa 0,75; tezgâh 0,9 |
| Şerit | 3,5; kaldırım 2,5; bordür 0,15 |
Üreticiler gerçek metreyle çizer; uzatılabilir parçalar (raf, tezgâh, masa) oyunda yer kaplamasına göre eksen başına ölçeklenir (`Kit.model` ölçek dizisi). Yeni grup eklenince boyut `asset-lab.html` panelinde karakter boyuna göre kontrol edilir.

## 5. Geometri ve eksen
- Pivot: tabanın merkezi, glTF y = 0.
- Ön yön glTF **+Z**; araçların burnu glTF **+X**, oyun aracı yön açısıyla döndürür.
- Karakter tek GLB'dir, birden çok parçalı (kafalar, gövdeler, kıyafetler); oyun gerekeni gösterir, gerisini gizler.

## 6. Malzeme
- PBR metal/pürüzlülük, dokusuz düz renk (Principled BSDF taban rengi). Karakterde pürüzlülük 0,8, metalik 0.
- Karakterde malzeme adları paketten gelir ve kod bu adlara dayanır (`Skin`, `Skin_Darker`, `Hair`, `Beard`, `Eye`, `Eyebrows`, kıyafet adları). Adı değiştirmek kodu bozar.
- Birbirinin aynısı iki malzeme optimizasyonda birleşir: ayrı kalması gereken malzemenin rengi hafifçe farklı tutulur (örnek: `Beard`).
- Emisyon yalnız lamba, ekran ve far için (gece `uNight` ile sürülür).

## 7. Işık ve gölgelendirme
- Oyun: Hemisphere + tek gölgeli Directional güneş, ACES, gece/gündüz `scene.ts` tarafından. Asset içine ışık konmaz.
- Doku içine pişmiş gölge yok.

## 8. Dokular
Setler dokusuzdur. Doku gelirse WebP; profil sınırı web 1024, mobile 512, low 256 (`optimize.mjs`).

## 9. Profiller ve bütçe
- Üç profil: `web`, `mobile`, `low`; sınırlar `docs/assets/PERFORMANCE_BUDGET.md`, denetim `tools/asset-pipeline/validate.mjs`.
- LOD düğümü kullanılmaz; her profil kendi sürümünü alır. `low` otomatik %50 sadeleştirilir (iskeletli modeller hariç).
- Otomatik sadeleştirme yetmezse elle sade sürüm `assets/generated-<profil>/` altına konur (`low/simplify-furniture.py`); `optimize.mjs` o profilde bu kaynağı kullanır.
- Karakter dosyaları (`assets/optimized/characters/qt_char_*`) profil dışıdır, ~1,3 MB.

## 10. Karakter
- Üretim: `tools/asset-pipeline/characters/build-all.sh` (Blender) → paket kafaları, seçilen kıyafet gövdeleri, UAL kliplerinin uyarlanması, meshopt.
- İskelet: Quaternius kemikleri (`Hips, Chest, Neck, Head, UpperArm.L/R, LowerArm.L/R, Wrist.L/R, UpperLeg.L/R, LowerLeg.L/R, Foot.L/R`). three.js noktaları siler: kodda `UpperArmL`, `WristR`.
- Saç seçenekleri `characters/hair-map.json` ile paket kafalarına eşlenir; pakette olmayan biçimler (topuz, kıvırcık) ve sakal, şapka, gözlük kodla eklenir.

## 11. Animasyon
- Hareket ve günlük klipler Universal Animation Library'den uyarlanır (`characters/retarget-ual.py`), `U_` önekiyle; bekleme duruşu paketin kendi `Idle_Neutral` klibidir: `U_Walk_Loop, U_Jog_Fwd_Loop, U_Sprint_Loop, U_Sitting_*, U_Driving_Loop, U_Fixing_Kneeling, U_PickUp_Table, U_Push_Loop, U_Dance_Loop, U_Idle_Talking_Loop`.
- Kök hareketi klibe gömülmez (yerinde); adım hızı oyun hızına göre `timeScale` ile ayarlanır.
- Klibi olmayan pozlar (telefon, yemek, temizlik…) kodla kol açısı olarak eklenir.

## 12. Dosya adlandırma
`<önek>_<tür>`: `cb_…`, `vh_taxi`, `in_gondola_a`, `wk_oven`, `qt_char_male`. Küçük harfli önek, ASCII, alt çizgi. Kimlik (`assetId`) dosya adıyla aynıdır; kategori klasörü (`vehicles/`, `furniture/`…) seçim dosyasındaki `category`'den gelir.

## 13. Yeni asset ekleme
1. İlgili üreticiye yeni tür ekle (`KINDS` listesi ve `build()` dalı); oyunda kullanılan türü `photo-props.ts` listesine yaz.
2. `blender -b -P tools/generators/<üretici>.py -- all assets/generated/<klasör>` → `optimize` → `validate` → `registry`.
3. Dış paket gerekiyorsa önce kullanıcı onayı (dosya adı, kaynak, boyut) ve lisans kaydı.
4. Bütçe aşılırsa elle sade sürüm (§9).
5. `asset-lab.html` ekran görüntüsüyle ölçek ve stil kontrolü.

## 14. Premium görsel dil
- Premium = daha iyi malzeme ve detay, **farklı stil değil**: metalik/sedefli boya, krom ve altın aksan (`d4af37` en çok %10 yüzey), ek parçalar (spoiler, jant, aksesuar) aynı low-poly dilde.
- Pay-to-win dengesi tasarım belgesindedir; premium eşya ilk bakışta tanınır ama ekonomik eşyayı çirkin göstermez.
- Gerçek marka, logo, plaka, ünlü tasarım kopyası yok.
