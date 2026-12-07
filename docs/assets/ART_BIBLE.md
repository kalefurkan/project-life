# Project Life — Art Bible

Kaynak: oyundaki mevcut görünüm (`apps/game-client/src/art/*`, `CITY_DESIGN.md`). Yeni her asset bu kurallara uyar; ekonomik, orta ve lüks sınıf **aynı dilde** konuşur, fark malzeme ve detay yoğunluğundadır.

## 1. Genel dil
- Gerçekçi oranlar, sade ve okunaklı formlar. Kenarlar hafif pahlı (bevel 2–4 cm), keskin CAD kenarı yok.
- Yüzeyler: düz renk + gerçek fotoğraf doku katmanı (CC0) + hafif kirlenme. Logo, marka, gerçek yazı yok (tabelalar oyun içi adlarla).
- Kamera izometriğe yakın üstten bakış: siluet ve çatı okunurluğu, ön cephe detayından önemlidir.

## 2. Renk paleti (sRGB hex)
| Grup | Tonlar |
|---|---|
| Sıva | `e8d7bd dcc3a1 efe3cf d9b49a c9b8a2 e6cfa8` |
| Tuğla | `b0644a a45a44 c07a5a 9b5a46` |
| Taş | `dcd2c0 cfc3ad e2d6bd` |
| Kule kaplama | `52687a 3f5566 6d7f8b 2f4658 c9c4ba d8d2c4` |
| Cam | `86aebf 6f9fc0 7cb8b4 9aa8c4 b7a98a a8c9a0` |
| Çatı | kiremit `b5533c`, koyu kiremit `8a4a3a`, düz çatı `6f777c` |
| Doğrama | `5a3a28 2f5a4a 3d5a6e 6b3a2a 2f3b44` |
| Bitki | `5f8f4e 6f9a4b 4e7f45`, gövde `6b4a2f` |
| Araç boyası | ekonomik: `d9c34a 3f7fb0 c94a3a e8e8e4`; lüks: `1d2530 e8e8e4 8f1f25` |
| Marka/UI | `packages/game-config` içindeki `brand.palette` (tek kaynak) |
Doygunluk orta; saf siyah ve saf beyaz yok (en koyu `161210`, en açık `fffaf0`).

## 3. Ölçek (metre)
| Öğe | Değer |
|---|---|
| İnsan boyu | yetişkin 1,62–1,85 (varsayılan 1,75); omuz genişliği 0,40–0,46 |
| Kapı | 1,0 × 2,2 tek, 1,7 çift; vitrin ≤ 4,0 |
| Kat yüksekliği | zemin 3,2; normal kat 2,9 |
| Pencere | konut 0,95 × 1,35; ticari zemin 1,6 × 2,0 |
| Oturma yüksekliği | 0,45; masa 0,75; tezgâh 0,9 |
| Şerit | 3,5 m; kaldırım 2,5 m; bordür 0,15 m |
| Otomobil | ekonomik 3,9 × 1,7 × 1,45; lüks 4,9 × 1,9 × 1,4; teker Ø 0,66 |

## 4. Geometri
- Pivot: tabanın merkezi, z = 0 (Blender) / y = 0 (glTF). Ön yüz (kapı, yüz, far) Blender'da **−Y**'ye bakar; dışa aktarıcı bunu glTF **+Z**'ye çevirir, bu da oyundaki ön yön (`kit.ts`: `front=d/2`). Araçlar istisna: burun Blender **+X** (glTF +X), oyun aracı yön açısıyla döndürür.
- Tek nesne = tek mesh (parçalar birleştirilir), malzeme başına bir primitive.
- Gizli yüz ve gereksiz kesim yok; yuvarlak parçalar 8–16 segment.

## 5. Malzeme
- PBR metal/pürüzlülük. Adlandırma: `pl_<yüzey>_<ton|seed>` (ör. `pl_brick_3`, `pl_carpaint_luxury`).
- Pürüzlülük: sıva .9, tuğla .85, taş .8, ahşap .6–.7, cam .05–.1, araç boyası .3 (lüks) / .45 (ekonomik), metal .3–.5 & metallic .5–.9.
- Emisyon yalnız lamba, ekran ve far için (gece `uNight` ile sürülür).
- Oyun içinde `kit.ts` yolunda renk köşe rengidir, doku fotoğraf katmanı ortalaması 0,5'e normalize edilir: GLB dokuları da aynı parlaklıkta tutulur.

## 6. Işık ve gölgelendirme
- Oyun: Hemisphere + tek gölgeli Directional güneş, ACES, gece/gündüz `scene.ts` tarafından. Asset içine ışık konmaz.
- Doku içine pişmiş gölge yok (AO hariç, en çok %30).
- Önizleme: ortografik ¾ görünüm, güneş 50°, saydam arka plan (`pl.preview`).

## 7. Doku çözünürlükleri
| Profil | Kahraman (karakter, lüks araç) | Normal | Küçük eşya |
|---|---|---|---|
| web | 1024 | 512 | 256 |
| mobile | 512 | 512 | 256 |
| low | 256 | 256 | 128 |
Biçim WebP (KTX2/Basis, `toktx` kurulunca). Atlas tercih edilir.

## 8. LOD
- LOD0 tam, LOD1 %50, LOD2 %20 üçgen; adlandırma `<ad>_LOD1`, `<ad>_LOD2` (aynı GLB içinde kardeş düğüm).
- Geçiş mesafeleri (kamera): LOD1 > 45 m, LOD2 > 90 m, 150 m üstü gizle veya impostor.

## 9. Karakter iskeleti
Kemik adları ve hiyerarşi `apps/game-client/src/art/human-body.ts` → `bones` ile **birebir**:
`root, hips, spine, chest, neck, head, armL, foreL, handL, armR, foreR, handR, legL, shinL, footL, legR, shinR, footR`.
Kıyafetler aynı iskelete ayrı skinned mesh olarak bağlanır; gövdenin altında kalan yüzler kıyafet tarafından gizlenir (MakeHuman `delete_verts`).

## 10. Animasyon adlandırma
Küçük harf, fiil: `idle, walk, run, sit, sit_idle, stand_up, wave, talk, work_<meslek>, carry, sleep, drive`. 30 fps, döngüler ilk ve son karede aynı poz. Kök hareketi klibe gömülmez (yerinde).

## 11. Dosya adlandırma
`<kategori kısaltması>_<tür>_<segment>_<harf>`: `bld_res_mid_b`, `veh_car_luxury`, `prop_bench_park_a`, `chr_humanoid_casual`, `cloth_top_worker`. Küçük harf, ASCII, alt çizgi. Kimlik (`assetId`) dosya adıyla aynıdır.

## 12. Premium görsel dil
- Premium = daha iyi malzeme ve detay, **farklı stil değil**: metalik/sedefli boya, krom ve altın aksan (`d4af37` en çok %10 yüzey), ince ışık şeritleri, el yapımı doku.
- Pay-to-win dengesi tasarım belgesindedir; görsel olarak premium eşya ilk bakışta tanınır ama ekonomik eşyayı çirkin göstermez.
- Gerçek marka, logo, plaka, ünlü tasarım kopyası yok.
