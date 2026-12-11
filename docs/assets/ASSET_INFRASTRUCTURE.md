# Asset altyapısı — genel bakış

Bu belge Project Life'ın 3D ve görsel asset üretim altyapısının giriş noktasıdır. Ayrıntılar bağlantılı belgelerdedir.

## Mevcut proje analizi (7 Ara 2026)

| Konu | Bulgu |
|---|---|
| Motor | Three.js r184, Vite 7, React 19 HUD; pnpm monorepo (`apps/game-client`, `apps/game-server`, `packages/*`) |
| Render | WebGLRenderer, ACES tone mapping, PCF gölge (gölge haritası elle güncelleniyor), uyarlanır piksel oranı (`src/scene.ts`) |
| Dünya geometrisi | Çoğu bina, araç ve çevre **kodla** üretiliyor: `src/art/kit.ts` (tek paylaşılan malzeme, köşe rengi + desen kimliği `aPat`, shader içinde fotoğraf doku katmanları) |
| Dış asset | Poly Haven CC0: 12 katmanlı yüzey dokusu (`art/textures/surfaces.webp`), 8 sokak eşyası GLB (`art/models/`, InstancedMesh). Karakterler Quaternius CC0 (`art/character-q.ts`); MakeHuman gövdeleri 11 Ara 2026 kaldırıldı |
| Format | Çalışma zamanı: GLB + WebP; karakterler sıkıştırılmış base64 dizilerle TS içinde |
| Lisans kaydı | `ASSET_LICENSES.md` (kök) — dış her asset buraya da yazılır |

Sonuç: oyunun sanat yönü **"kodla üretilmiş, yumuşak kenarlı, sade palet + gerçek yüzey dokusu"**dur. Yeni altyapı bu yönü bozmaz: Blender üreticileri aynı ölçü, palet ve pivot kurallarıyla GLB üretir; oyun ister mevcut `kit.ts` yolunu ister GLB yolunu kullanabilir.

## Bileşenler

```
tools/
  blender/pl.py               Blender yardımcıları (malzeme, blok, LOD, dışa aktarma, önizleme)
  generators/building.py      parametrik bina (genişlik, derinlik, kat, pencere, balkon, çatı, kapı, cephe, kullanım, segment, seed, LOD)
  generators/props.py         sandalye, masa, bilgisayar, market rafı, ağaç, yol, kaldırım, otomobil (ekonomik/lüks)
  generators/humanoid.py      oyun iskeletinde (aynı kemik adları) insan, kıyafet katmanları, walk/run/sit klipleri
  asset-pipeline/             Node: generate → optimize (web/mobile/low) → validate (Khronos + bütçe) → registry
  validators/                 (ileride: özel denetimler; şimdilik validate.mjs)
assets/
  source/      .blend kaynakları (Git'te, sıkıştırılmış)
  generated/   ham GLB + yan JSON (parametreler, boyut, üçgen)
  optimized/   web | mobile | low profilleri
  previews/    512 px küçük resimler
  licenses/    dış assetler için <assetId>.json lisans kanıtı
  registry/    registry.json, validation.json
apps/game-client/asset-lab.html   motor içi test sahnesi (yalnızca geliştirme sunucusu)
.mcp.json                          Blender MCP (localhost, telemetri kapalı)
.claude/skills/project-life-*      20 görev skill'i
```

`assets/` oyunun web derlemesine **girmez**; oyuna alınacak dosya `assets/optimized/<profil>/` altından seçilip `apps/game-client/src/art/models/` altına kopyalanır (bkz. ASSET_PIPELINE.md).

## Hızlı başlangıç

```bash
cd tools/asset-pipeline
node generate.mjs                 # batches/validation-pack.json içindeki 14 asseti Blender'da üretir
node optimize.mjs                 # 3 kalite profili
node validate.mjs                 # Khronos glTF-Validator + üçgen/boyut bütçesi
node registry.mjs                 # assets/registry/registry.json
```

Tek asset: `blender -b -P tools/generators/building.py -- '{"floors":6,"seed":4}' assets/generated/buildings/bld_x`

Motor içi kontrol: geliştirme sunucusu açıkken `http://localhost:5173/asset-lab.html?profile=mobile&clip=run`.

## Belgeler

- [ART_BIBLE.md](ART_BIBLE.md) — görsel standartlar
- [ASSET_SOURCES.md](ASSET_SOURCES.md) — ücretsiz kaynak kataloğu, prosedürel ve yapay zekâ araçları raporu
- [LICENSE_POLICY.md](LICENSE_POLICY.md) — hangi lisans kabul, nasıl kayıt
- [ASSET_PIPELINE.md](ASSET_PIPELINE.md) — adım adım hat, profiller, oyuna alma
- [PERFORMANCE_BUDGET.md](PERFORMANCE_BUDGET.md) — üçgen, doku, boyut, çizim çağrısı bütçeleri
- [ASSET_BACKLOG.md](ASSET_BACKLOG.md) — kategori bazında ihtiyaç listesi
- [INSTALLATION_REPORT.md](INSTALLATION_REPORT.md) — ne kuruldu, ne kurulmadı, neden; test sonuçları
