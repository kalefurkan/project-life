# Varlık kaynakları

30 mahallenin binaları, yolları, araçları, uçakları, gemileri, trenleri ve karakter aksesuarları dahil mahalle, tabelalar, mobilyalar, karakter parçaları ve animasyonlar bu depo için kodla üretildi. İnsan karakterleri, yüzey fotoğrafları ve sokak eşyaları dışında dış model, doku, ikon, müzik veya ses dosyası kullanılmadı; insan varlıkları aşağıda listelenen MakeHuman CC0 paketlerinden gelir.

| Varlık | Kaynak | Lisans |
|---|---|---|
| Plus Jakarta Sans (arayüz yazı tipi) | npm `@fontsource-variable/plus-jakarta-sans` | SIL Open Font License 1.1 |
| Ses efektleri (51 OGG: ayak, kapı, ambiyans döngüleri, araç, alet, market, arayüz, bildirim) `apps/game-client/src/audio/oculus/`; 12 dosyanın kopyası `apps/unity-client/Assets/Resources/Sounds/` | Oculus Audio Pack 01, Oculus VR, LLC; GitHub `facebookincubator/Meta-open-sound` | CC BY 4.0 (atıf: Ayarlar > Emeği geçenler) |
| Piyano notaları (18 OGG) `apps/game-client/src/audio/piano/` | Meta Piano, Meta; GitHub `facebookincubator/Meta-open-sound` | CC0 1.0 |
| İnsan taban modeli `base.obj` (hm08) ve `caucasian-female-young` / `caucasian-male-young` hedefleri | MakeHuman (makehumancommunity.org), sistem varlıkları | CC0 1.0 |
| Ten dokuları `young_caucasian_female`, `young_caucasian_male`; `brown_eye` göz dokusu, `low-poly` göz, `eyebrow001` kaş, `eyelashes01` kirpik | MakeHuman sistem varlıkları (`makehuman-system-assets`) | CC0 1.0 |
| Saçlar `short02`, `short03`, `short04`, `long01`, `ponytail01`, `afro01`, `braid01` | MakeHuman sistem varlıkları | CC0 1.0 |
| Saçlar `faydaen_hair_1`, `culturalibre_hair_06`, `toigo_curled_under_bob_with_bangs` | MakeHuman topluluk paketi `hair01` (yalnızca CC0 olanlar seçildi; paketteki AGPL ve CC-BY öğeleri kullanılmadı) | CC0 1.0 |
| Kıyafetler `female_casualsuit01`, `male_casualsuit01`, `female_elegantsuit01`, `male_elegantsuit01`, `male_worksuit01`, ayakkabılar `shoes01`, `shoes02` | MakeHuman sistem varlıkları | CC0 1.0 |

| Yüzey fotoğrafları `asphalt_02`, `brick_wall_001`, `clay_roof_tiles`, `brick_pavement_02`, `aerial_grass_rock`, `cobblestone_01`, `checkered_pavement_tiles`, `beige_wall_001`, `brushed_concrete`, ağaç kabuğu `bark_platanus`, `pine_bark`, yaprak `leafy_grass` | Poly Haven (polyhaven.com) | CC0 1.0 |
| Sokak eşyası modelleri `utility_box_01`, `trashbag`, `cardboard_box_01`, `concrete_road_barrier`, `water_manhole_cover`, `wooden_picnic_table`, `covered_car`, `shrub_02` | Poly Haven | CC0 1.0 |
| Karakter modelleri `qt_char_male`, `qt_char_female` (gövde, kıyafet, saç parçaları ve animasyonlar) | Quaternius — Ultimate Modular Men, Ultimate Modular Women, Universal Animation Library [Standard]; paket zip'lerindeki `License.txt` | CC0 1.0 |

Poly Haven yüzeyleri `.local/polyhaven/build-env.mjs` ile 512 piksellik ayrıntı katmanlarına çevrilip `apps/game-client/src/art/textures/surfaces.webp` içinde toplandı. Modeller glTF-Transform ile sadeleştirildi, dokuları 512 piksel WebP yapıldı ve `apps/game-client/src/art/models/` altına kondu. Ham indirmeler ve yazar listesi (`sources.json`) `.local/polyhaven/` altında durur.

MakeHuman varlıkları `.local/makehuman/build-game.mjs` ile oyun iskeletine ağırlıklandırıldı, iki dokuya (`apps/game-client/src/art/textures/human-atlas-a.webp`, `human-atlas-b.webp`) toplandı ve `apps/game-client/src/art/human-body-data.ts` içine paketlendi. Kadın gündelik tişörtündeki MakeHuman logosu dokudan silindi; saç ve kıyafet dokuları renklendirme için griye çevrildi. Ham indirmeler (`system.zip`, `hair01.zip`, `base/`) depoya girmez, `.local/makehuman/` altında durur.

**11 Aralık 2026 (§28):** Eski görünüm (`?chars=old`, `?city=old`) kaldırıldı. MakeHuman tabanlı karakterler (`human-body-data.ts`, `human-atlas-a/b.webp`) ve Poly Haven `street_lamp_01`, `painted_wooden_bench`, `metal_trash_can`, `fire_hydrant` modelleri artık oyunda yok; yukarıdaki MakeHuman satırları yalnız git geçmişindeki sürümler içindir.

Varlık seçimi aşamasında Kenney, Quaternius, Poly Haven, OpenGameArt ve ambientCG kaynakları değerlendirilecek. Her varlık eklenirken ilgili dosyanın lisansı ve varsa atıf koşulu kaydedilecek.

## Değerlendirildi, depodan kaldırıldı (10 Ara 2026, Faz 5)
Şehir kendi Blender üreticilerimizle (`tools/generators/city-*.py`) çizildiği için aşağıdaki Kenney modelleri ve Quaternius mobilyaları kullanılmadı ve depodan silindi (Git geçmişinde duruyor). Oyunda kalan dış kaynak: Quaternius Modular Men/Women karakterleri ve UAL animasyonları (CC0). Ham paketler `.local/packs` altında, Git dışında.

| Varlık | Kaynak | Lisans |
|---|---|---|
| City Kit Roads 2.2 — `road-straight`, `road-crossroad`, `road-intersection`, `road-bend-sidewalk`, `tile-high`, `light-square`, `road-sign-stop`, `construction-cone`, `dumpster` | Kenney (kenney.nl), zip içi `License.txt` | CC0 1.0 |
| Car Kit 3.1 — `sedan`, `suv`, `taxi`, `police`, `ambulance`, `van`, `truck`, `hatchback-sports`, `garbage-truck` | Kenney, zip içi `License.txt` | CC0 1.0 |
| Nature Kit 2.1 — `tree_default`, `tree_oak`, `tree_pineRoundA`, `tree_palm`, `tree_fat`, `plant_bush`, `rock_largeA`, `grass`, `flower_redA` | Kenney, zip içi `License.txt` | CC0 1.0 |
| Quaternius paketleri (yalnız indirildi, model seçilmedi): Universal Animation Library [Standard], Downtown City MegaKit [Standard], Ultimate Modular Men, Ultimate Modular Women, Ultimate House Interior, Ultimate Furniture, Cars | Quaternius (quaternius.com, itch.io), zip içi `License.txt` | CC0 1.0 |
| City Kit Commercial 2.1 — `building-a/e/j/l/n`, `building-skyscraper-b/d`, `low-detail-building-a` | Kenney, zip içi `License.txt` | CC0 1.0 |
| City Kit Suburban — `building-type-a/b/f/n/t`, `fence-2x3`, `planter` | Kenney, zip içi `License.txt` | CC0 1.0 |
