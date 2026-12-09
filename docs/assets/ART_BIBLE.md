# Project Life — Art Bible

Görsel yön **B: stilize low-poly** (karar 8 Ara 2026, `docs/assets/PIVOT_PHASE1.md`). Asset'ler hazır CC0 paketlerden gelir, kodla oyun ölçeğine ve bütçeye getirilir. Ekonomik, orta ve lüks sınıf **aynı dilde** konuşur; fark renk, malzeme ve detay yoğunluğundadır.

## 1. Genel dil
- Stilize low-poly: sade, tıknazca, okunaklı formlar; düz renkli yüzeyler, fotoğraf doku yok.
- Gerçek marka, logo, plaka, gerçek yazı yok (tabelalar oyun içi adlarla).
- Kamera izometriğe yakın üstten bakış: siluet ve çatı okunurluğu, ön cephe detayından önemlidir.
- Paketler karıştırılırken tek kural: aynı sahnede aynı paket ailesinin renk doygunluğu. Kodla eklenen parçalar (saç, sakal, şapka, gözlük, eşya) aynı düz renk, faset görünümünde yapılır.

## 2. Kaynak paketler
| Grup | Paket | Önek | İçe alma çarpanı | Seçim dosyası |
|---|---|---|---|---|
| Bina (ticari) | Kenney City Kit Commercial | `kn_` | ×10 | `tools/asset-pipeline/packs/kenney-city-kit-commercial.json` |
| Bina (konut) | Kenney City Kit Suburban | `kn_` | ×10 | `…/kenney-city-kit-suburban.json` |
| Yol, kaldırım | Kenney City Kit Roads | `kn_` | ×10 | `…/kenney-city-kit-roads.json` |
| Doğa | Kenney Nature Kit | `kn_` | ×4 | `…/kenney-nature-kit.json` |
| Araç | Kenney Car Kit | `kn_` | ×1,5 | `…/kenney-car-kit.json` |
| Karakter | Quaternius Modular Men/Women + Universal Animation Library | `qt_char_` | ×1 | `tools/asset-pipeline/characters/` |
| İç mekân, mobilya | Quaternius House Interior, Furniture | `qt_hi_`, `qt_fu_` | ×1 | `…/quaternius-sample.json` |

Lisans: hepsi CC0; kayıtlar `assets/licenses/` ve `ASSET_LICENSES.md`. Yeni paket ancak kullanıcı onayıyla (dosya adı, kaynak, boyut) indirilir.

## 3. Renk
- Paketin kendi paleti korunur; yeniden boyama yalnız oyun anlamı taşıyan yüzeylerde yapılır.
- Karakter: ten, saç, göz, kıyafet (üst, alt, ayakkabı) kodla boyanır (`apps/game-client/src/art/character-q.ts` → `sets`, `skins`, `hairs`, `irises`). Meslek kıyafeti `roleSet` ile seçilir.
- Araç boyası tonları: ekonomik `d9c34a 3f7fb0 c94a3a e8e8e4`; lüks `1d2530 e8e8e4 8f1f25`.
- Marka/UI renkleri: `packages/game-config` → `brand.palette` (tek kaynak).
- Doygunluk orta; saf siyah ve saf beyaz yok (en koyu `161210`, en açık `fffaf0`).

## 4. Ölçek (metre)
| Öğe | Değer |
|---|---|
| İnsan boyu | yetişkin 1,62–1,85 (varsayılan 1,75); göz yüksekliği 1,62 |
| Otomobil | sedan 3,8 × 1,9 × 2,2; kamyonet 4,1 × 2,0 × 2,3; çöp kamyonu 5,2 × 2,4 × 2,4 (Kenney oranı: gerçeğinden yüksek ve tıknaz, bilerek) |
| Kapı | 1,0 × 2,2 tek, 1,7 çift |
| Oturma yüksekliği | 0,45; masa 0,75; tezgâh 0,9 |
| Şerit | 3,5; kaldırım 2,5; bordür 0,15 |
Ölçek, paket seçim dosyasındaki `scale` ile verilir; tek tek model için `items[].scale` kullanılır. Yeni grup eklenince boyut `asset-lab.html` panelinde karakter boyuna göre kontrol edilir.

## 5. Geometri ve eksen
- Pivot: tabanın merkezi, glTF y = 0 (`import-pack.mjs` taban-merkez pivotu kendisi kurar).
- Ön yön glTF **+Z**; araçların burnu glTF **+X** (seçim dosyasında `yaw` ile ayarlanır), oyun aracı yön açısıyla döndürür.
- Karakter tek GLB'dir, birden çok parçalı (kafalar, gövdeler, kıyafetler); oyun gerekeni gösterir, gerisini gizler.

## 6. Malzeme
- PBR metal/pürüzlülük, dokusuz düz renk (Principled BSDF taban rengi). Karakterde pürüzlülük 0,8, metalik 0.
- Malzeme adları paketten gelir ve kod bu adlara dayanır (`Skin`, `Skin_Darker`, `Hair`, `Beard`, `Eye`, `Eyebrows`, kıyafet adları). Adı değiştirmek kodu bozar.
- Birbirinin aynısı iki malzeme optimizasyonda birleşir: ayrı kalması gereken malzemenin rengi hafifçe farklı tutulur (örnek: `Beard`).
- Emisyon yalnız lamba, ekran ve far için (gece `uNight` ile sürülür).

## 7. Işık ve gölgelendirme
- Oyun: Hemisphere + tek gölgeli Directional güneş, ACES, gece/gündüz `scene.ts` tarafından. Asset içine ışık konmaz.
- Doku içine pişmiş gölge yok.

## 8. Dokular
Paketler büyük ölçüde dokusuzdur. Doku gelirse WebP; profil sınırı web 1024, mobile 512, low 256 (`optimize.mjs`).

## 9. Profiller ve bütçe
- Üç profil: `web`, `mobile`, `low`; sınırlar `docs/assets/PERFORMANCE_BUDGET.md`, denetim `tools/asset-pipeline/validate.mjs`.
- LOD düğümü kullanılmaz; her profil kendi sürümünü alır. `low` otomatik %50 sadeleştirilir (iskeletli modeller hariç).
- Otomatik sadeleştirme yetmezse elle sade sürüm: `tools/asset-pipeline/low/build-low.sh` → `assets/generated-<profil>/`; `optimize.mjs` o profilde bu kaynağı kullanır (kitaplık, masa, ofis koltuğu, çöp kamyonu).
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
`<paket öneki>_<paketteki ad>`: `kn_sedan`, `kn_building_j`, `qt_hi_Bed_King`, `qt_char_male`. Küçük harfli önek, ASCII, alt çizgi. Kimlik (`assetId`) dosya adıyla aynıdır; kategori klasörü (`vehicles/`, `furniture/`…) seçim dosyasındaki `category`'den gelir.

## 13. Yeni asset ekleme
1. Önce mevcut paketlerde ara; yoksa yeni CC0 paket için kullanıcı onayı al.
2. Seçim dosyasına ekle (`packs/*.json`: dosya, kimlik, kategori, gerekirse `scale`/`yaw`).
3. `node import-pack.mjs packs/<dosya>.json` → `optimize` → `validate` → `registry`.
4. Bütçe aşılırsa elle sade sürüm (§9).
5. `asset-lab.html` ekran görüntüsüyle ölçek ve stil kontrolü.

## 14. Premium görsel dil
- Premium = daha iyi malzeme ve detay, **farklı stil değil**: metalik/sedefli boya, krom ve altın aksan (`d4af37` en çok %10 yüzey), ek parçalar (spoiler, jant, aksesuar) aynı low-poly dilde.
- Pay-to-win dengesi tasarım belgesindedir; premium eşya ilk bakışta tanınır ama ekonomik eşyayı çirkin göstermez.
- Gerçek marka, logo, plaka, ünlü tasarım kopyası yok.
