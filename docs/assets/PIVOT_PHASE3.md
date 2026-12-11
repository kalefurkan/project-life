# B yönü — Faz 3: şehir (Kenney), 10 Ara 2026

## Kararlar (kullanıcı, 10 Ara 2026)
- Sıra: önce binalar; yol ağı, doğa/sokak eşyası, araçlar ve iç mekân sonra.
- Kapsam: tek mahalle pilotu (başlangıç mahallesi Çınar, `?city=new`), onaydan sonra diğer mahalleler.
- Oturtma: arsaya en yakın model seçilir, en çok ±%20 tekdüze ölçeklenir ve ortalanır; uyan model yoksa yordamsal bina kalır.

## Pilot (adım 1: binalar)
- Modeller: Kenney Commercial `building_a`–`n` (taban ×8; GLB ×10 içe alınır) ve Suburban `building_type_a`–`u` (×6). Boyut tablosu `apps/game-client/src/art/kenney-buildings.json`.
- Kod: `art/city-q.ts` (`choose`, `placeBuildings`), `art/district.ts` bayrakla bağlanır. İsim panosu her arsanın ön köşesinde direkte.
- Yordamsal kalanlar: şantiye, sera, ahır (oyun nesnesi) ve uyan modeli olmayan Emlak Ofisi (4,6 m cephe).
- Çarpışma ve kapı noktaları değişmez (arsa ölçüleri aynı, model arsadan taşmaz).

## Pilotta görülenler
- Kenney Commercial binaları açık gri cephe + koyu zemin kat; şehir eskisine göre renksiz ve tekdüze görünüyor.
- Binalar eskilerinden yüksek (3–5 kat); kamerayı daha çok kapatıyor.

## Düzeltmeler (10 Ara 2026, kullanıcı onayı)
- Renk: Kenney paletinin beyaz duvar tonu her binada o yerin eski cephe rengiyle boyanır (`buildings.ts` → `wallColor`); pencere, çatı ve süsler paketten kalır.
- Yükseklik: model seçiminde arsanın oyun yüksekliğinin 1,6 katını (en az 7,5 m) aşan modellere ceza; küçük dükkânlar 2 katlı modellere düştü, galeri (derin arsa) hâlâ ~12 m.

## Sonraki adımlar
2. Yol ve kaldırım (Kenney Roads), trafik ve NPC yolları korunarak.
3. Doğa ve sokak eşyası (Kenney Nature; küçük eşyaya ayrı çarpan ~×5).
4. Kenney araçları trafikte ve meslek araçlarında.
5. İç mekânlar (Quaternius).
6. Diğer mahalleler, bayrağın varsayılan olması, FPS ölçümü.

## Kendi bina setimiz (10 Ara 2026, kullanıcı kararı: "Blender'da kendi setimiz")
Kenney City Kit binaları kapısız ve tek kalıp olduğu için bırakıldı. Üretici: `tools/generators/city-building.py`, toplu üretim: `python3 tools/generators/city-set.py` (Blender gerekir) → `assets/generated/buildings/cb_*.glb` + `apps/game-client/src/art/city-buildings.json` (boyut, tabela yeri).
- Malzemeler role göre adlı (cb_wall, cb_trim, cb_frame, cb_roof, cb_plinth, cb_accent); oyun her yeri kendi stil renkleriyle boyar (duvar, kaplama, çerçeve, çatı, kaide, tente/tabela).
- 59 model: Çınar'ın 20 yeri (arsasına birebir), diğer mahallelerin 25 bina türü (`k_*`, hoods.ts `buildingKinds` ortası), meslek iş yerleri (`w_*`: balık hali, liman, maden, istasyon, itfaiye, havalimanı terminali, atölye, fırın, kargo deposu, otobüs garajı, adliye, çiftlik evi) ve simge yapılar (plaj barı, kapalı çarşı).
- Hepsi bütçe içinde (low ≤ ~1,7k üçgen). Çınar `?city=new` ile bağlı; diğer mahallelere bağlama sıradaki adım.
- Diğer mahalleler de `?city=new` ile bağlı (`art/city/hood.ts`): türün modeli, iş yeri odası olan binaya kendi modeli (w_port, w_mine…), buzhane → balık hali, plaj barı, kapalı çarşı; taban ölçüye uydurulur, renkler tohumla mahalle paletinden. Kontrol: `/asset-lab.html?hood=<id>&city=new`.

- 10 Ara 2026: yeni bina seti varsayılan oldu; eski yordamsal binalar `?city=old`.
- 10 Ara 2026: kendi yol setimiz (`art/streets.ts`, kullanıcı kararı): düz asfalt, koyu oluk, 0,15 m bordür, bordür yanı açık bant, kaldırım plakaları; genişlik/veri değişmedi. Eski yollar `?city=old`.
- 10 Ara 2026: mahalle yerleşimi rastgeleleşti (kullanıcı isteği): sınırda komşuyla buluşmayan sokaklar kayar; her satır şeridindeki ara sokaklar kendi konumuna kayar veya kalkar (şaşırtmalı bloklar, T kavşaklar); bina dizilerinde rastgele geri çekme, aralık ve boşluklar. Hizmet binası sığmazsa mahalle sakin düzene döner.
- 10 Ara 2026: kendi doğa ve sokak eşyası setimiz (`tools/generators/city-nature.py`, kullanıcı kararı): 11 ağaç (geniş taçlı 3, sonbahar 2, çam 2, kavak, huş, palmiye, meyve), 2 çalı, 2 kaya, lamba, bank, çöp kutusu, yangın musluğu; renkler modelde, oyunda örneklemeli (instanced) çizilir. Kıyı mahallelerinde palmiye, dağ/orman/maden/burunda kaya. Eski fotogerçekçi eşya ve kodla ağaç `?city=old`.
- 10 Ara 2026: sınır geçişleri Blender'da yeniden çizildi (`tools/generators/city-crossing.py`, kullanıcı isteği): kemerli taş portallı ve çamlı kaya tepeli tünel, kemer kirişli ve korkuluklu köprü (taş ayaklar, lambalar), konik ayaklı ve merdivenli viyadük, kafes kirişli tabela köprüsü. Eskileri `?city=old`.
- 10 Ara 2026: kendi araç setimiz (`tools/generators/city-vehicle.py`): 24 tür (otomobil, hatchback, SUV, spor, üstü açık, elektrikli, limuzin, taksi, polis, ambulans, panelvan, minibüs, otobüs, karavan, kamyonet, cip, kamyon, tanker, mikser, çöp kamyonu, itfaiye, traktör, motosiklet, scooter); gövde boyası `vh_paint` araç başına boyanır. Trafik, park araçları, sürülebilir araç ve iş yerleri aynı `vehicle()` girişinden geçer. Eskileri `?city=old`.
- 10 Ara 2026: iç mekân mobilya seti (`tools/generators/city-interior.py`, 55 parça) ve `art/rooms-q.ts`: her mahalle market (süpermarket, bakkal, organik manav), berber (klasik berber, kuaför, retro berber), ofis (açık ofis, büro, ortak çalışma) ve konaklama (pansiyon, stüdyo, loft) için kendi türünü ve renk tonunu alır; tabelalarda mahalle adı. Sınıflar yeni masa/sandalye/raf modelleriyle. Oda planı ve engeller değişmedi. 79 iş yeri odası henüz eski çizimle. Eskileri `?city=old`.
- 10 Ara 2026: iş yeri odaları (`tools/generators/city-work.py`): 24 iş yerindeki 73 ekipman türü Blender'da yeniden çizildi (aynı yer kaplamasıyla); taksi, kamyon, otomobil, polis aracı ve itfaiye araç setinden gelir. Eskileri `?city=old`.
- 10 Ara 2026, Faz 5: kullanılmayan Kenney (kn_) ve Quaternius mobilya (qt_fu_, qt_hi_) modelleri depodan silindi (389 dosya, ~18 MB); `low/build-low.sh` kaldırıldı; ART_BIBLE kendi üreticilerimize göre yeniden yazıldı; ASSET_LICENSES güncellendi; `tools/asset-pipeline/package-lock.json` eklendi. `?city=old` kullanıcı kararıyla şimdilik duruyor.
- 11 Ara 2026 (§28): `?city=old` ve `?chars=old` kaldırıldı; eski yordamsal binalar, yollar, ağaçlar, araçlar, iç mekânlar, MakeHuman karakterleri (human-body*, atlaslar, ~5,8 MB) ve dört Poly Haven sokak eşyası silindi.
