# Asset üretim backlog'u

Öncelik: **P0** oyunun bugünkü döngüsü için gerekli · **P1** yakın içerik başlıkları · **P2** zenginleştirme.
Maliyet (tek asset, üretici hazırken): **S** < 15 dk (seed/param) · **M** 1–3 saat (yeni üretici dalı) · **L** 1+ gün (yeni üretici / rig / doku).
Yöntem: **G** = parametrik üretici (tools/generators) · **K** = mevcut kod üreticisi (`src/art/*`) · **D** = dış CC0 · **E** = Blender'da elle (MCP).
Bütçe: PERFORMANCE_BUDGET.md kategori sınırları. Kabul: ART_BIBLE ölçü/palet, validate.mjs geçer, asset-lab'da hatasız, lisans kaydı tam.

| Kategori | Asset | Ö | Maliyet | Hazır kaynak | Yöntem | Teknik bütçe | Kabul kriteri |
|---|---|---|---|---|---|---|---|
| Konut | Apartman (eko/orta/lüks, 3–12 kat) | P0 | S | `building.py` | G | ≤ 6k üçgen, 3 LOD | segment farkı malzeme/detayda, aynı stil |
| Konut | Müstakil ev, sıra ev | P0 | M | `houses.ts` | G (çatı=gable/hip, bahçe ekle) | ≤ 4k | kapı +Z, bahçe çiti ayrı instanced |
| Konut | Villa, lüks rezidans | P1 | M | `houses.ts` | G + premium malzeme | ≤ 6k | havuz/teras modülü, premium aksan ≤ %10 |
| Ticari | Dükkân, market, kafe, restoran | P0 | S | `building.py use=commercial` | G | ≤ 5k | vitrin, tente rengi seed'den |
| Ticari | AVM, otel, ofis kulesi | P1 | M | `houses.ts tower` | G (glass cephe + setback) | ≤ 6k | gece ışıklı pencere dokusu |
| Kamu | Belediye, karakol, itfaiye, adliye, postane | P1 | M | `buildings.ts` | G (sütunlu cephe modülü) | ≤ 6k | bayrak direği instanced |
| Eğitim | Okul, lise, üniversite fakültesi | P1 | M | `buildings.ts` | G | ≤ 6k | spor sahası ayrı parça |
| Sağlık | Klinik, hastane, eczane | P1 | M | `houses.ts clinic` | G | ≤ 6k | ambulans girişi, beyaz/yeşil tema |
| Sanayi | Fabrika, depo, silo | P2 | M | `houses.ts works` | G (testere çatı modülü) | ≤ 5k | baca dumanı efekti oyunda |
| Ofis/şirket | Oyuncu şirket binası (3 seviye) | P0 | M | `building.py` | G + tabela alanı | ≤ 6k | tabela metni oyunda çizilir, modelde boş panel |
| Siyaset | Meclis, parti binası, seçim sandığı | P2 | M | — | G + E | ≤ 6k | kurgusal amblem, gerçek parti yok |
| Yol | Düz, kavşak (T, +), yaya geçidi, kaldırım, bordür | P0 | S | `props.py road/sidewalk` | G | ≤ 2k | 10 m modül, uçlar kesintisiz |
| Yol | Köprü, otoyol, tünel ağzı | P2 | L | — | G | ≤ 4k | modüler birleşim |
| Park | Bank, çöp kutusu, lamba, oyun parkı, çeşme | P0 | — | Poly Haven (var) | D + G | ≤ 800 | instanced |
| Araç | Ekonomik, orta, lüks otomobil, SUV, kamyonet | P0 | S–M | `props.py car`, `vehicles.ts` | G | ≤ 3k | teker ayrı düğüm (dönme), far emisyonu |
| Araç | Otobüs, taksi, ambulans, polis, itfaiye | P1 | M | `machines.ts` | G | ≤ 3k | kurgusal amblem |
| Araç | Motosiklet, bisiklet, scooter | P1 | M | `vehicles.ts` | G | ≤ 1.5k | binici pozu bağlantı noktası |
| Karakter | Yetişkin kadın/erkek gövde | P0 | — | MakeHuman (var) | D | ≤ 8k | mevcut iskelet |
| Karakter | Çocuk/genç, yaşlı varyantları | P1 | L | MakeHuman hedefleri | D + G | ≤ 8k | yaş morfları |
| Saç | 8 → 20 stil | P1 | M | MakeHuman saçları | D | ≤ 3k, alpha atlas | renk köşe rengiyle |
| Kıyafet | Günlük üst/alt (10 parça) | P0 | M | MakeHuman giysileri, `humanoid.py` | D + G | ≤ 3k | iskelete bağlı, gövde gizleme |
| Kıyafet | Meslek üniformaları (aşçı, doktor, polis, inşaat, pilot…) | P0 | M | `character.ts` roller | G | ≤ 3k | rol başına renk + aksesuar |
| Aksesuar | Şapka, gözlük, çanta, saat, takı | P1 | S | `character.ts` | G | ≤ 500 | kafa/el kemiğine bağlı |
| Meslek ekipmanı | Stetoskop, alet çantası, kask, laptop, kamera, tezgâh | P1 | S–M | — | G | ≤ 800 | ele tutma noktası |
| Mobilya | Ev seti (yatak, kanepe, masa, sandalye, dolap, mutfak) | P0 | S | `props.py chair/table` | G | ≤ 2.5k | eko/orta/lüks malzeme |
| Mobilya | Ofis seti, market rafı, kasa, restoran | P0 | S | `props.py shelf` | G | ≤ 2.5k | raf ürünleri markasız |
| Elektronik | Bilgisayar, laptop, telefon, TV, buzdolabı | P1 | S | `props.py computer` | G | ≤ 800 | ekran emisyonu |
| Market | Ürün paketleri (gıda, temizlik) | P1 | S | `shelf` | G | ≤ 100 her | markasız renk blokları |
| Yiyecek | Tabak yemekler, içecekler, meyve | P2 | M | Poly Haven gıda modelleri | D | ≤ 500 | CC0 |
| Doğa | Ağaç (5 tür), çalı, çim öbeği, kaya, çiçek | P0 | S | `props.py tree`, Poly Haven `shrub_02` | G + D | ≤ 1.5k | rüzgâr shader'ı oyunda |
| Premium | Lüks araç boyaları, altın aksesuar, özel mobilya, ev dekoru | P1 | M | — | G + premium malzeme | kategori bütçesi | ART_BIBLE §12 |
| Animasyon | idle, walk, run, sit, sleep, talk, wave, carry, work_* | P0 | M | `humanoid.py` (walk/run/sit), oyundaki prosedürel pozlar | G (+ Mixamo yalnız onayla) | 30 fps, döngü | aynı iskelet, yerinde |
| Ses | Adım, kapı, araç, kasa, UI tık, ortam | P1 | S | Sonniss, Freesound CC0, Kenney audio | D | ogg ≤ 100 KB | lisans kaydı |
| UI ikon | Menü, ihtiyaçlar, meslek, para birimi | P0 | S | Lucide (var: `icons.tsx`), game-icons (CC-BY) | D | svg | marka paletiyle |
