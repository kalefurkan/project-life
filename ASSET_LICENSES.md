# Varlık kaynakları

30 mahallenin binaları, yolları, araçları, uçakları, gemileri, trenleri ve karakter aksesuarları dahil mahalle, tabelalar, mobilyalar, karakter parçaları ve animasyonlar bu depo için kodla üretildi. İnsan karakterlerinin gövdesi, saçları, kıyafetleri, gözleri ve dokuları dışında dış model, doku, ikon, müzik veya ses dosyası kullanılmadı; insan varlıkları aşağıda listelenen MakeHuman CC0 paketlerinden gelir.

| Varlık | Kaynak | Lisans |
|---|---|---|
| Plus Jakarta Sans (arayüz yazı tipi) | npm `@fontsource-variable/plus-jakarta-sans` | SIL Open Font License 1.1 |
| İnsan taban modeli `base.obj` (hm08) ve `caucasian-female-young` / `caucasian-male-young` hedefleri | MakeHuman (makehumancommunity.org), sistem varlıkları | CC0 1.0 |
| Ten dokuları `young_caucasian_female`, `young_caucasian_male`; `brown_eye` göz dokusu, `low-poly` göz, `eyebrow001` kaş, `eyelashes01` kirpik | MakeHuman sistem varlıkları (`makehuman-system-assets`) | CC0 1.0 |
| Saçlar `short02`, `short03`, `short04`, `long01`, `ponytail01`, `afro01`, `braid01` | MakeHuman sistem varlıkları | CC0 1.0 |
| Saçlar `faydaen_hair_1`, `culturalibre_hair_06`, `toigo_curled_under_bob_with_bangs` | MakeHuman topluluk paketi `hair01` (yalnızca CC0 olanlar seçildi; paketteki AGPL ve CC-BY öğeleri kullanılmadı) | CC0 1.0 |
| Kıyafetler `female_casualsuit01`, `male_casualsuit01`, `female_elegantsuit01`, `male_elegantsuit01`, `male_worksuit01`, ayakkabılar `shoes01`, `shoes02` | MakeHuman sistem varlıkları | CC0 1.0 |

MakeHuman varlıkları `.local/makehuman/build-game.mjs` ile oyun iskeletine ağırlıklandırıldı, iki dokuya (`apps/game-client/src/art/textures/human-atlas-a.webp`, `human-atlas-b.webp`) toplandı ve `apps/game-client/src/art/human-body-data.ts` içine paketlendi. Kadın gündelik tişörtündeki MakeHuman logosu dokudan silindi; saç ve kıyafet dokuları renklendirme için griye çevrildi. Ham indirmeler (`system.zip`, `hair01.zip`, `base/`) depoya girmez, `.local/makehuman/` altında durur.

Varlık seçimi aşamasında Kenney, Quaternius, Poly Haven, OpenGameArt ve ambientCG kaynakları değerlendirilecek. Her varlık eklenirken ilgili dosyanın lisansı ve varsa atıf koşulu kaydedilecek.
