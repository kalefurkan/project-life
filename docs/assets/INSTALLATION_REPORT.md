# Kurulum ve doğrulama raporu — 7 Ara 2026

Makine: MacBook Air M4 (Mac16,12), 16 GB, macOS (Darwin 27.2), Apple Silicon.

## Kurulanlar (kullanıcı onayıyla)
| Araç | Sürüm | Yöntem | Not |
|---|---|---|---|
| Blender | 5.3.0 | `brew install --cask blender` | `/Applications/Blender.app`, `blender` komutu `/opt/homebrew/bin` |
| uv | 0.13.13 | `brew install uv` | MCP sunucusu `uvx` ile çalışır |
| MCP for Blender (ahujasid/blender-mcp) | PyPI `mcp-for-blender` (en güncel) | `uvx mcp-for-blender install-addon` + `claude mcp add -s project` | Eklenti: `~/Library/Application Support/Blender/5.3/scripts/addons/blender_mcp.py`. `.mcp.json`: `BLENDER_HOST=127.0.0.1`, `DISABLE_TELEMETRY=true`. Eklenti varsayılan `localhost` dinler |
| Node araçları | glTF-Transform 4.5.1, meshoptimizer 1.2.0, gltf-validator, sharp 0.35.6 | `tools/asset-pipeline/node_modules` | npm kayıt sunucusuna bu oturumda erişilemedi (ETIMEDOUT); aynı sürümler daha önce indirilmiş yerel kopyadan (`.local/polyhaven/tool`) kopyalandı. Ağ gelince `cd tools/asset-pipeline && npm install` ile kilit dosyası oluşturulmalı |

## Kurulmayanlar ve nedenleri
| Araç | Neden |
|---|---|
| Sverchok, BlenderGIS, blender-osm, OSMnx, CadQuery, OpenSCAD, trimesh, manifold | Gereksiz: bpy betikleri yeterli; kurgusal kent; ek bağımlılık yükü |
| infinigen | Çok GB, CUDA tercih eder, foto-gerçekçi üslup |
| Hunyuan3D-2/2.1 | Lisans çıktının AB/BK/G.Kore'de gösterilmesini yasaklıyor (README macOS destekli diyor; engel lisans) |
| TRELLIS, InstantMesh | NVIDIA/CUDA zorunlu |
| MeshAnything | Ticari olmayan lisans |
| TripoSR, Stable Fast 3D, Shap-E | Çalışabilir ama ana hat değil; kullanıcı isterse izole denenir |
| KTX-Software (`toktx`) | Kurulmadı (Homebrew `ktx`); WebP yeterli. Kurulursa optimize.mjs KTX2'yi algılar — **not: algılama var, KTX2 dönüştürme adımı henüz yazılmadı** |
| Draco | meshopt seçildi |
| Ek skill kütüphaneleri | Proje skill'leri yazıldı; dış kütüphane kurulmadı |

## Kullanıcı müdahalesi gerekenler
1. **MCP'yi canlı kullanmak için**: Blender'ı aç → Edit › Preferences › Add-ons › "MCP for Blender" etkin olsun → 3D görünümde `N` → MCP for Blender → **Start MCP Server**. Ardından Claude Code oturumunu proje klasöründe yeniden başlat; `.mcp.json` sunucusunu onayla. Bu oturumda MCP üzerinden canlı bağlantı **test edilmedi** (Blender arayüzü açık değildi); üretim arka plan moduyla yapıldı.
2. Ağ düzelince `tools/asset-pipeline` içinde `npm install` (package-lock.json için).
3. İsteğe bağlı: `brew install ktx` (KTX2).

## Doğrulama paketi sonuçları
Üretilen 14 asset (`tools/asset-pipeline/batches/validation-pack.json`): 3 modüler bina (ekonomik/gable, orta/flat+balkon, lüks ticari/hip), yol parçası, kaldırım, ağaç, masa, sandalye, bilgisayar, market rafı, ekonomik ve lüks otomobil, 2 insan (günlük kıyafet, meslek kıyafeti — yüksek görünürlüklü iş tulumu) ve walk/run/sit klipleri.

| Kontrol | Sonuç |
|---|---|
| Blender üretimi | 14/14, asset başına 1–2 sn |
| Optimizasyon | 42 dosya (3 profil) |
| Khronos glTF-Validator | 42/42 hatasız |
| Bütçe (üçgen + boyut) | 42/42 içinde (en büyük: web bld_res_mid_b 239 KB) |
| registry.json | 14 asset, 0 tekrar |
| asset-lab (Chrome, Playwright) | web, mobile, low profillerinde 14/14 yüklendi, 0 konsol hatası; asset başına 28–42 ms |
| Animasyon | walk/run/sit klipleri GLB'de, asset-lab'da oynatılıyor |

Ayrıntılı sayılar: `assets/registry/validation.json`, önizlemeler `assets/previews/`.

## Bilinen sınırlar
- Üretilen insan, MakeHuman tabanlı oyun karakterinin yerine geçmez; aynı iskelette kıyafet/klip denemek için hafif bir vekildir.
- Ağaç tepesi ve araç gövdeleri basit; oyundaki kod üreticilerinin detay seviyesine henüz ulaşmıyor.
- Önizleme küçük resimleri EEVEE ile ve oyunun ışığından farklıdır; nihai karar asset-lab ve oyun içi ekran görüntüsüyle verilir.
- asset-lab'daki üçgen sayısı, LOD düğümleri gizlenerek ve indekssiz geometri dahil sayıldığı için validate.mjs'ten biraz farklı olabilir.
- Gerçek mobil cihazda test yapılmadı (yalnız masaüstü Chrome).

## Kaynak incelemesi (7 Ara 2026, ikinci tur)
Tüm GitHub depolarının README ve LICENSE metinleri ile asset sitelerinin lisans sayfaları okundu; sonuçlar ASSET_SOURCES.md'de ✔/⚠ ile işaretli. Okunamayanlar: 5 site TLS sertifika hatası (bu ağ), blender.org ailesi Cloudflare 403, Mixamo. İlk turda bu belgede genel bilgiye dayanan ifadeler vardı; düzeltildi.
