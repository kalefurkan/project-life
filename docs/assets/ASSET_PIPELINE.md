# Asset boru hattı

```
 kaynak seçimi ─┬─ parametrik üretim (Blender, tools/generators)  ──┐
                ├─ dış CC0 asset (assets/licenses/<id>.json ile)  ──┼─> assets/generated/<kategori>/<id>.glb (+ .json, .blend, önizleme)
                └─ Blender MCP ile elle modelleme (kaydedilen .blend)┘
                                   │
                    optimize.mjs   ▼  web / mobile / low
                    validate.mjs   ▼  Khronos validator + bütçe  → assets/registry/validation.json
                    registry.mjs   ▼  registry.json (hash, lisans, LOD, klip, kalite durumu)
                    asset-lab      ▼  motor içi görsel + yükleme testi
                    oyuna alma     ▼  apps/game-client/src/art/models/ (yalnız onaylı, mobile profil)
```

## 1. Üretim
- Toplu: `tools/asset-pipeline/batches/*.json` içine `{id, category, generator, params}` satırı ekle, `node generate.mjs batches/<dosya>.json`.
- `generator`: `building`, `humanoid` veya `props.<tür>` (`chair, table, computer, shelf, tree, road, sidewalk, car`).
- Aynı `seed` aynı sonucu verir; varyasyon için yalnız `seed` değiştir. Her asset için uzun istem yazılmaz.
- MCP ile çalışırken: Blender'ı aç → N panelinde **MCP for Blender → Start MCP Server**. Claude Code `.mcp.json` içindeki `blender` sunucusuyla bağlanır (127.0.0.1:9876). Bitince sahneyi `assets/source/<kategori>/<id>.blend` olarak kaydedip `pl.export` ile GLB al. MCP çalışmıyorsa arka plan modu (`blender -b -P ...`) aynı işi yapar.

## 2. Optimizasyon (`optimize.mjs`)
| Adım | web | mobile | low |
|---|---|---|---|
| dedup, instance, weld, resample, prune | ✔ | ✔ | ✔ |
| simplify (meshopt, %50) | – | – | ✔ (skinned hariç) |
| doku → WebP | 1024 | 512 | 256 |
| quantize + EXT_meshopt_compression | – | ✔ | ✔ |
| KTX2/Basis | `toktx` kurulursa | | |
Pivot, normal ve ölçek düzeltmesi Blender tarafında yapılır (`pl.ground_and_centre`, `transform_apply`, mesh normalleri `recalc`). Malzeme birleştirme: aynı adlı malzeme tek sefer oluşturulur (`pl.mat`), `dedup` kopyaları temizler.

## 3. Doğrulama (`validate.mjs`)
- glTF-Validator hatası = başarısız. Uyarılar raporlanır.
- Üçgen ve dosya boyutu PERFORMANCE_BUDGET.md tablosuyla karşılaştırılır.
- Çarpışma: registry'de AABB kutusu (`collisionMesh.type = "box"`). Karmaşık çarpışma gerekiyorsa `<id>_COL` adlı basit mesh eklenir.

## 4. Kayıt (`registry.mjs`)
Alanlar: assetId, name, category, subcategory, sourceUrl, author, license, licenseEvidence, commercialUse, attributionRequired, sourceFile, runtimeFile, thumbnail, triangleCount, textureResolution, fileSize, lodLevels, collisionMesh, animationClips, qualityStatus (`draft → validated → approved → in-game`), version (hash değişince artar), tags, hash. Aynı SHA-256 iki asset → `duplicates`.

## 5. Motor içi test
`pnpm --filter @life/game-client dev` açıkken `http://localhost:5173/asset-lab.html?profile=web|mobile|low&clip=walk|run|sit`. Sayfa her asseti tembel (`import.meta.glob`, eager değil) yükler; süre, üçgen, KB, klip ve hata tablosu gösterir; `window.labReport` Playwright ile okunabilir. Bu sayfa `vite build` girdisi değildir.

## 6. Oyuna alma
1. registry'de `qualityStatus` → `approved` (kullanıcı/sanat yönetmeni onayı).
2. `assets/optimized/mobile/<kategori>/<id>.glb` → `apps/game-client/src/art/models/<id>.glb`.
3. Meshopt'lu dosya için `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)` (photo-props.ts'e bir satır).
4. Tekrarlanan nesne → `InstancedMesh` (photo-props.ts kalıbı); tekil büyük nesne → `T.LOD` ile `_LOD1/_LOD2` düğümleri.
5. Lisans: dış assetse `ASSET_LICENSES.md` satırı.
6. Tarayıcıda ekran görüntüsüyle kontrol, FPS ölçümü (masaüstü + mobil görünüm).

## Kurallar
- Büyük kaynak dosyalar (`.blend`, ham indirmeler > 5 MB) Git'e değil `.local/` altına; registry yolu yine yazılır.
- Kullanılmayan asset oyun koduna import edilmez (Vite yalnız import edilen dosyayı paketler).
