# Performans bütçesi

Hedef cihazlar: masaüstü tarayıcı (60 FPS), orta seviye telefon (30–60 FPS, uyarlanır piksel oranı `scene.ts`), düşük donanım profili.

## Asset başına (LOD0) — `tools/asset-pipeline/validate.mjs` bu tabloyu uygular
| Kategori | web | mobile | low |
|---|---|---|---|
| Bina | 6 000 üçgen | 6 000 | 4 500 |
| Araç | 3 000 | 3 000 | 2 700 |
| Karakter (gövde+kıyafet) | 8 000 | 8 000 | 8 000 (skinned, sadeleştirilmez) |
| Mobilya | 2 500 | 2 500 | 1 200 |
| Elektronik | 800 | 800 | 400 |
| Bitki | 1 500 | 1 500 | 800 |
| Yol/kaldırım parçası | 2 000 | 2 000 | 1 000 |
| Sokak eşyası | 800 | 800 | 400 |
| Dosya boyutu | ≤ 400 KB | ≤ 250 KB | ≤ 150 KB |

Not (10 Ara 2026): `low` bina/araç sınırları seçilen Kenney kitlerine göre yükseltildi; bu modeller küçük dosyalar ve sadeleştirme silueti bozuyordu. Kitaplık, masa ve ofis koltuğunun `low` (kitaplık ve masa `mobile` ve `web` de; çöp kamyonu `mobile` ve `web`) sürümü elle sadeleştirilir: `tools/asset-pipeline/low/build-low.sh` → `assets/generated-<profil>/` (kitap sıraları raf başına renkli bloklara iner, kalan düzlemsel eritme + decimate); `optimize.mjs` o profilde bu kaynağı kullanır. Birleşik karakter dosyaları (`characters/qt_char_*`) profil dışındadır, ~1,3 MB.

## Sahne başına (mahalle görünümü)
- Görünür üçgen: masaüstü ≤ 1,5 M, mobil ≤ 600 k.
- Çizim çağrısı: masaüstü ≤ 400, mobil ≤ 200. Tekrarlanan objeler `InstancedMesh` (örnek: `photo-props.ts` — tür başına malzeme sayısı kadar çağrı).
- Doku belleği: mobil ≤ 128 MB GPU.
- Gölge: tek yönlü güneş, harita 2048 (mobil 1024), güncelleme 30 Hz (mobil 15 Hz) — mevcut `scene.ts` davranışı.

## Otomatik denetim (§29, 11 Ara 2026)
`tests/budget.spec.ts` 34 mahallenin her birini masaüstü (1440×960) ve mobil (393×852) görünümde açar; en yoğun karedeki çizim çağrısını (gölge geçişi dahil), görünür üçgeni ve karakterlerden önce indirilen model/doku boyutunu ölçer, yukarıdaki sınırları aşan mahallede kalır. İlk ölçüm (birleştirmeden önce): masaüstü 244–552 çağrı, mobil 106–302, ilk indirme ~6 MB. Bugün: masaüstü 109–244, mobil 47–112 çağrı; üçgen en çok 541 k (Çınar); ilk indirme 0,4–2,1 MB.
Nasıl: `art/merge.ts` yalnız rengi farklı malzemeleri köşe rengine pişirip birleştirir (bina seti mahalle başına tek parça, sokak eşyaları grup başına tek parça, karakterin gövde/kıyafet/saç parçaları tek iskeletli parça; göz, boyalı araç gövdesi ve lamba camı ayrı). Karakter modelleri (2,6 MB) sokak ilk kez çizildikten sonra iner. Poly Haven eşyaları meshopt + 256 px WebP, zemin dokusu WebP kalite 60.

## Yükleme
- Başlangıçta yalnız oyuncunun mahallesi ve HUD; diğer asset grupları `import.meta.glob` (eager değil) ile istenince yüklenir.
- İlk anlamlı kare için asset indirme ≤ 3 MB (mobil).
- Meshopt sıkıştırmalı GLB (mobile/low) için `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)` gerekir (asset-lab örneği).

## NPC ve animasyon
- Karakter mikseri güncellemesi mesafeye göre: < 25 m her kare, 25–60 m 2 karede bir, 60–120 m 4 karede bir, > 120 m durdur (poz donar), kadraj dışında güncelleme yok (`frustum` testi).
- Uzak NPC'ler için düşük üçgenli LOD gövde; > 150 m nokta/impostor.
- Aynı anda en çok 40 tam animasyonlu NPC (mobil 20).
