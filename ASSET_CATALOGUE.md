# Varlık kataloğu

Elle yazıldı (§29, 11 Ara 2026). Sayılar `assets/registry/registry.json`'dan alındı: **256 model**, yinelenen yok. Lisanslar için `ASSET_LICENSES.md`, stil için `docs/assets/ART_BIBLE.md`, sınırlar için `docs/assets/PERFORMANCE_BUDGET.md`.

Her model üç profilde bulunur: `assets/optimized/web` (9,8 MB), `mobile` (4,9 MB), `low` (4,8 MB). Oyun mobil profili yükler.

## Kaynaklar

| Kaynak | Ne | Lisans |
|---|---|---|
| Blender üreticileri (`tools/generators/*.py`) | Binalar, iç mekân, iş yeri eşyaları, araçlar, doğa, köprü/tünel | Project Life özgün |
| Quaternius | İki karakter modeli (`qt_char_male`, `qt_char_female`) ve animasyonları | CC0 1.0 |
| Poly Haven | 8 sokak eşyası (`apps/game-client/src/art/models/`), zemin ve duvar dokuları (`textures/surfaces.webp`) | CC0 1.0 |
| Kod içi (three.js) | Elde tutulan eşyalar, yol çizgileri, tabelalar, kent kiti parçaları | Project Life özgün |

## Modeller (klasöre göre)

| Klasör | Adet | Üretici | İçerik |
|---|---|---|---|
| `buildings` | 62 | `city-set.py` | Mahalle binaları (`cb_*`): ev, rezidans, apartman, villa, sıra ev, taş ev, kulübe; market, kafe, restoran, berber, banka, ofis, AVM, otel, galeri; okul, üniversite, fakülte, hastane, klinik, polis, adliye, itfaiye, kamu yönetimi, iş bulma merkezi; fabrika, depo, silo, ahır, sera, maden, liman, gar, havalimanı, fırın, balık hali, garaj, atölye, kışla. 3 eski örnek (`bld_*`) kullanılmıyor. |
| `interiors` | 58 | `city-interior.py` | Market (3 tür raf, kasa, dolap, manav, sepet, araba; **§29:** şarküteri, içecek kasaları, ekmek rafı), berber (koltuk, istasyon, bekleme, direk), ofis (masa, sandalye, dolap, yazıcı), konut (yatak, dolap, mutfak, kanepe), okul (sıra, kürsü masası, kitaplık), bitkiler, lambalar. |
| `workrooms` | 76 | `city-work.py` | Her mesleğin iş yeri eşyası: tezgâh, fırın, hamur, ocak, kahve, kasa dairesi, konveyör, pres, forklift, kaynak, boya, kalıp, demir, kepçe, vinç, sunucu, laboratuvar, eczane, mahkeme kürsüsü, kürsü, bayrak, otobüs, tren, sinyal, uçak, gemi, tekne, konteyner, tarla, fide, traktör, hayvanlar, harita, hortum, merdiven; **§29:** oy sandığı, oy kabini, seçim panosu. |
| `vehicles-q` | 24 | `city-vehicle.py` | Trafik ve sürülen araçlar: otomobil, hatchback, cabrio, spor, SUV, jeep, limuzin, pikap, kamyonet, panelvan, karavan, elektrikli, motosiklet, scooter; taksi, otobüs, minibüs, ambulans, polis, itfaiye, çöp kamyonu, tanker, beton mikseri, traktör. Gövde rengi araç başına boyanır (`vh_paint`). |
| `nature` | 20 | `city-nature.py` | 15 ağaç, çalı ve kaya; 4 sokak eşyası (bank, çöp kutusu, yangın musluğu, sokak lambası). 1 eski örnek (`tree_broadleaf_a`) kullanılmıyor. |
| `crossings` | 4 | `city-crossing.py` | Köprü, viyadük, tünel ağzı, otoyol tabela köprüsü. |
| `characters` | 4 | Quaternius + `characters/build-character.py` | `qt_char_male`, `qt_char_female`: gövde, kıyafet setleri, saçlar ve animasyonlar tek iskelette. 2 eski örnek (`humanoid_*`) kullanılmıyor. |
| `electronics`, `furniture`, `roads`, `vehicles` | 8 | ilk örnek hattı | Asset hattının ilk deneme modelleri; oyunda kullanılmıyor, kayıtta referans olarak duruyor. |

## Karakter

- 2 yüz modeli, saç, sakal, ten, göz, boy, vücut, yüz şekli; 4 şapka, 2 çanta, atkı, kulaklık, kolye, papyon, 2 gözlük (`art/character-q.ts`).
- **§29 yaş oranları:** 13 yaş altı boyun %70'i ve %20 büyük baş, 13–17 yaş boyun %93'ü. Sokakta 9, 11 ve 15 yaşında NPC'ler.
- Üniformalar mesleğe göre (`packages/game-config/src/professions.ts`): polis, asker, itfaiye, sağlık, pilot, kaptan, aşçı, çiftçi, güvenlik, kask ve diğerleri.

## Elde tutulan eşyalar

Kod içi, `art/character.ts` `heldItem`. 32 eşya: koli, su, elma, sandviç, dosya, tarak, makas, saç makinesi, telefon, tepsi, fincan, süpürge, telsiz, anahtar, kürek, İngiliz anahtarı, çekiç, fırça, kaynak makinesi, tava, ekmek küreği, stetoskop, ilaç, kitap, ağ, kova, hortum; **§29:** dizüstü bilgisayar, hâkim tokmağı, proje rulosu, barkod okuyucu, para çantası. Her mesleğin ekipman listesinde elde görünen en az bir eşya var; araç ve makine kullananlarınki (kepçe, vinç, otobüs…) ayrı model olarak durur.

## Sokak

- Poly Haven: elektrik dolabı, çöp torbası, karton koli, beton bariyer, rögar kapağı, piknik masası, örtülü araba, çalı.
- Kod içi: yol, kavşak, yaya geçidi, kaldırım, trafik ışığı, otomatik tabelalar (yaya geçidi, dur, otopark), sınır tabelası, metro durağı, otopark.
- Hareketli olanlar: uçaklar, helikopter, gemiler, tekneler, vinçler, rüzgâr türbini, dönme dolap, atlıkarınca, tren, zeplin, fener ışığı.

## Performans (§29)

`tests/budget.spec.ts` 34 mahalleyi masaüstü ve mobilde ölçer. Son ölçüm: masaüstü 109–244, mobil 47–112 çizim çağrısı; en çok 541 bin üçgen; ilk indirme 0,4–2,1 MB. Rengi farklı parçalar `art/merge.ts` ile birleştirilir.

## Eksik

- Bina içlerinin çoğu (yalnız oda tanımı olan yerlerin içi var).
- Araç hasarı, yakıt ve tamir görünümü.
- Mevsim ve hava olayları.
- Seçim eşyaları süs; oy verme etkileşimi §22'ye bağlı değil.
- Market ürünleri görsel; satın alınabilir ürünlerle eşleşmiyor.
