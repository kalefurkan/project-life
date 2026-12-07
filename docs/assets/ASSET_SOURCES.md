# Asset kaynakları, prosedürel araçlar ve yapay zekâ 3D raporu

**Doğrulama notu (7 Ara 2026):** GitHub depolarının lisans, son güncelleme ve yıldız bilgileri bu tarihte `gh api` ile okundu (aşağıda ✔). Web sitelerinin (Kenney, Quaternius, Poly Pizza vb.) lisans sayfaları bu oturumda **yeniden açılmadı** (ağ erişimi kısıtlıydı); bilgiler bilinen lisans koşullarıdır ve her **edinmeden önce** kaynak sayfasında yeniden doğrulanır (LICENSE_POLICY.md).

## 1. Ücretsiz asset kaynakları

| Kaynak | İçerik | Format | Lisans | Edinme / otomasyon | Kullanım kararı |
|---|---|---|---|---|---|
| Poly Haven (polyhaven.com) | Doku, HDRI, model | glTF, blend, jpg/png/exr | CC0 | Resmi Public API (`api.polyhaven.com`, ✔ github.com/Poly-Haven/Public-API) | **Birincil** — zaten kullanılıyor |
| ambientCG | PBR doku, HDRI, birkaç model | jpg/png, zip | CC0 | Resmi API v2 (`ambientcg.com/api/v2/full_json`) | **Birincil doku** |
| Kenney (kenney.nl, ✔ KenneyNL GitHub, örnek: Starter-Kit-City-Builder MIT) | Low-poly şehir, araç, mobilya, UI, ses | glb/fbx/obj, png, ogg | CC0 | Sayfadan zip indirme (API yok) | Prototip/yer tutucu; stil daha "toy", doğrudan oyun görünümüne uymaz |
| Quaternius | Low-poly karakter, hayvan, araç, şehir, animasyonlu | glTF/fbx/blend | CC0 | Sayfa/itch indirme | Animasyon referansı, NPC çeşitliliği (stil uyarlaması gerekir) |
| KayKit (Kay Lousberg) | Şehir, mobilya, karakter paketleri | glTF/fbx | CC0 (ücretsiz paketler) | itch.io indirme | Yer tutucu |
| Poly Pizza | Topluluk low-poly modelleri | glb | Model başına: CC0 veya CC-BY | Sayfadan; model başına lisans kontrolü | Yalnız CC0 olanlar |
| cgbookcase | PBR doku | png | CC0 | Sayfadan | İkincil doku |
| TextureCan | PBR doku | png/jpg | CC0 | Sayfadan | İkincil doku |
| 3dtextures.me | PBR doku | jpg | CC0 | Sayfadan | İkincil doku |
| OpenGameArt | Karışık | çeşitli | Varlık başına (CC0/CC-BY/GPL/…) | Sayfadan | Yalnız CC0, tek tek |
| itch.io (free 3D) | Karışık | çeşitli | Paket başına | Sayfadan | Yalnız açık CC0/ticari izinli |
| Sketchfab | Çok büyük katalog | glTF | Model başına (CC0, CC-BY, NC…); indirme API'si hesap ister | Hesap + API | Yalnız CC0/CC-BY, kullanıcı onayıyla |
| BlendSwap | blend | blend | Model başına (CC0/CC-BY/…) | Hesap | Nadiren |
| Fab (Epic) | Ücretli + ücretsiz | çeşitli | Fab Standard License (yeniden dağıtım kısıtlı) | Hesap | Varsayılan olarak **kullanılmaz** |
| Mixamo (Adobe) | Rig + animasyon | fbx | Adobe şartları (oyunda kullanım serbest, ham dağıtım yok) | Adobe hesabı, manuel | Yalnız kullanıcı onayıyla; tercih: kendi klipleri |
| Freesound | Ses efektleri | wav/mp3 | Ses başına CC0 / CC-BY / CC-BY-NC | Resmi API (anahtar gerekir) | Yalnız CC0 (ve kayıtlı CC-BY) |
| Sonniss GDC paketleri | Profesyonel ses | wav | Royalty-free, atıfsız ticari kullanım (paket lisansı) | Yıllık zip | Ses kütüphanesi için uygun; lisans PDF'i saklanır |
| game-icons.net | Oyun ikonları | svg | CC-BY 3.0 | GitHub/zip | Atıfla; tercihen Lucide |
| Lucide | UI ikonları | svg | ISC | npm `lucide` | **UI için birincil** |
| MakeHuman | İnsan gövdesi, saç, kıyafet | mhclo/obj | CC0 (asset'ler) | Yerel | Kullanılıyor |

## 2. Prosedürel üretim araçları

| Araç | Lisans ✔ | Ne işe yarar | Karar |
|---|---|---|---|
| Blender Python + Geometry Nodes | GPL (araç) | Tüm üreticiler | **Kuruldu, ana araç** |
| Sverchok | GPL-3.0 | Düğüm tabanlı parametrik modelleme | Kurulmadı — bpy betikleri yeterli, ek bağımlılık |
| BlenderGIS | GPL-3.0 | Gerçek coğrafi veri | Kurulmadı — oyun kurgusal kent |
| infinigen | BSD-3-Clause | Doğa/iç mekân prosedürel sahne | Kurulmadı — ağır (CUDA tercih, çok GB), üslup çok foto-gerçekçi; fikir kaynağı |
| blender-osm | (lisans alanı boş) | OSM'den şehir | Kurulmadı — gerçek kent gerekmiyor, lisans belirsiz |
| OSMnx | MIT | Yol ağı analizi | Kurulmadı — yol ağı `packages/world-system` içinde |
| trimesh | MIT | Python mesh işleme, çarpışma | İhtiyaç olursa `uv` ile izole; şimdilik gerek yok |
| manifold | Apache-2.0 | Sağlam boolean | İhtiyaç olursa; Blender boolean yeterli |
| CadQuery | Apache-2.0 (✔ NOASSERTION gösteriyor, depo LICENSE Apache) | Parametrik CAD | Kurulmadı — oyun asset'i için fazla |
| OpenSCAD | GPL-2.0 | Parametrik CAD | Kurulmadı |

## 3. Optimizasyon araçları
| Araç | Lisans ✔ | Durum |
|---|---|---|
| glTF-Transform 4.5.1 | MIT | **Kullanılıyor** (`tools/asset-pipeline`) |
| meshoptimizer 1.2.0 | MIT | **Kullanılıyor** (quantize + EXT_meshopt_compression, simplify) |
| Khronos glTF-Validator | Apache-2.0 | **Kullanılıyor** (npm `gltf-validator`) |
| sharp | Apache-2.0 | **Kullanılıyor** (WebP) |
| Draco | Apache-2.0 | Kullanılmıyor — meshopt daha hızlı çözülür, three.js'de ek WASM gerekmez (meshopt decoder JS içinde) |
| Basis Universal / KTX-Software | Apache-2.0 | Kurulmadı (`toktx` gerekiyor, Homebrew `ktx` paketi) — kurulursa optimize.mjs KTX2'ye geçer; şu an WebP |

## 4. Yapay zekâ ile 3D üretim (araştırma — hiçbiri kurulmadı)

Makine: MacBook Air M4 (Mac16,12), 16 GB birleşik bellek, CUDA yok, MPS var, ~67 GB boş disk.

| Araç | Kod lisansı ✔ | Ağırlık lisansı / ticari | Apple Silicon | Bellek / disk | Karar |
|---|---|---|---|---|---|
| Hunyuan3D-2 | Tencent Hunyuan Community License | Ticari serbest ama **AB, Birleşik Krallık, Güney Kore hariç**; aylık 1 M kullanıcı üstü ayrı izin | Topluluk MPS portları var, doku aşaması CUDA eklentisi ister | Şekil 6 GB+, doku 16 GB+ VRAM; ~20 GB disk | Kurulmadı: Air için ağır, bölgesel lisans kısıtı oyunun AB oyuncularıyla çelişir |
| Hunyuan3D-2.1 | Aynı topluluk lisansı | Aynı kısıtlar | CUDA odaklı | 10–29 GB VRAM | Kurulmadı |
| TRELLIS (Microsoft) | MIT | Ağırlıklar MIT; ama eğitim verisi/bağımlılıklar (ör. nvdiffrast NVIDIA lisansı) ticari kısıtlı | **CUDA zorunlu** (16 GB+ NVIDIA) | ~16 GB VRAM | Kurulmadı: Mac'te çalışmaz |
| TripoSR | MIT | Ağırlıklar MIT, ticari serbest | CPU/MPS ile çalışır (yavaş) | ~6 GB bellek, ~2 GB disk | **Aday** — tek görselden kaba mesh; çıktı Blender'da elle temizlenir. Kullanıcı isterse `uv` ile izole denenir |
| Stable Fast 3D | Stability AI Community License | < 1 M $ yıllık gelire ticari serbest, üstü kurumsal lisans | Deneysel MPS desteği var | ~6 GB, ~3 GB disk | İkinci aday; gelir eşiği nedeniyle kullanıcı kararı |
| InstantMesh | Apache-2.0 | Zero123++ tabanlı; ağırlık lisansları ayrı kontrol | CUDA odaklı | 16 GB+ VRAM | Kurulmadı |
| Shap-E (OpenAI) | MIT | MIT | CPU/MPS ile çalışır | ~4 GB | Kurulmadı: kalite oyun için düşük |
| MeshAnything | S-Lab lisansı (✔ NOASSERTION) | **Ticari kullanım yok (NC)** | CUDA | — | **Reddedildi** (LICENSE_POLICY) |

Öneri: yapay zekâ üretimi ana hat değildir. Parametrik Blender üreticileri tutarlı stil ve sıfır lisans riski verir. TripoSR yalnız referans/kaba form için, kullanıcı onayıyla denenebilir. Ücretli GPU/bulut başlatılmaz.

## 5. Skill kaynakları (✔)
| Kaynak | Lisans | Karar |
|---|---|---|
| anthropics/skills | (alan boş; depo içi lisanslar skill başına) | `skill-creator` biçimi örnek alındı; kurulmadı |
| agentskills/agentskills | Apache-2.0 | SKILL.md açık standardı (name/description frontmatter) izlendi — Codex ile ortak |
| ComposioHQ/awesome-claude-skills | liste | Gerekli bir skill bulunmadı |
| studioigor/studioigor-skill | MIT | İncelendi; ihtiyaç dışı |
| dcc-mcp/marketplace | MIT (1 yıldız, çok yeni) | Güvenilirlik düşük, kurulmadı |
| skills.sh | dizin | Ek kurulum yapılmadı |

## 6. Blender MCP seçenekleri (✔)
| Depo | Lisans | Durum | Karar |
|---|---|---|---|
| ahujasid/blender-mcp (PyPI `mcp-for-blender`) | GPL-3.0 (araç) | 37 k yıldız, 4 Ara 2026 güncel, telemetri `DISABLE_TELEMETRY` ile kapanır | **Seçildi** |
| tamerkarakan/blender-mcp | lisans yok | 1 yıldız | Reddedildi (lisanssız, bakımsız) |
| DonLoquacious/mcp-blender | MIT | 7 yıldız | Yedek; seçilene gerek kalmadı |
