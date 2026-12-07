# Asset kaynakları, prosedürel araçlar ve yapay zekâ 3D raporu

**Doğrulama (7 Ara 2026):** Her satırın son sütunu kaynağın nasıl kontrol edildiğini söyler. ✔ sayfa/LICENSE metni bu tarihte okundu · ⚠ okunamadı (aşağıdaki neden), bilgi doğrulanmadı.
Okunamayanlar: kaylousberg.itch.io, 3dtextures.me, opengameart.org, itch.io, game-icons.net bu ağda **TLS sertifika hatası** verdi (bilgisayar sertifika zincirine güvenmiyor; ağ/IT tarafında çözülür). blender.org, docs.blender.org, extensions.blender.org Cloudflare doğrulaması (403), mixamo.com yalnız yükleme kabuğu döndü.

## 1. Ücretsiz asset kaynakları

| Kaynak | İçerik | Format | Lisans (kaynaktan) | Edinme / otomasyon | Stil | Karar | Kontrol |
|---|---|---|---|---|---|---|---|
| Poly Haven | HDRI, doku, model (karakter/animasyon yok) | glTF, blend, jpg/exr | CC0; "redistribute" serbest, atıf gerekmez | Resmi API `api.polyhaven.com` (anahtarsız; canlı API'ye dayalı ürün "Powered by Poly Haven" ister) | Foto-tarama PBR | **Birincil doku/ürün** (kullanılıyor) | ✔ |
| ambientCG | PBR yüzey, decal, HDRI, az model | API'de tür listesi; dosya biçimi sayfada yok | CC0 1.0; ham dosyayı oyuna koymak açıkça serbest | API v3 `/api/v3/assets` (anahtarsız; "kurumsal düzeyde kararlı değil" uyarısı) | Fotogrametri | **Birincil doku** | ✔ |
| Kenney | Şehir/yol kiti, mini dükkân, karakter, UI, ses | sayfada yok | CC0, ticari serbest, atıf gerekmez | Sayfadan; toplu paket itch.io'da | Stilize/oyuncak | Yer tutucu; stil oyunla uyuşmuyor | ✔ |
| Quaternius | Rigli/animasyonlu insanlar (modüler kıyafet), **Universal Animation Library**, bina, araç, mobilya, doğa, şehir | sayfada yok (paketler "retargetable") | **Quaternius Asset License v1.0** (CC0 değil): ticari oyunda ücretsiz, atıf yok; asset'i tek başına paket olarak yeniden dağıtmak/satmak yasak | Sayfadan; "hepsi bir arada" Patreon | Low-poly stilize | Animasyon kütüphanesi değerlendirilebilir (iskelet yeniden hedefleme gerekir). Web oyununda GLB tarayıcıya iner: "ürün içinde" sayılır, ama ham dosya erişilebilir olduğu için lisans metni kullanıcıyla birlikte değerlendirilmeli | ✔ |
| KayKit (Kay Lousberg) | City Builder Bits, Furniture Bits, Restaurant Bits, karakter paketleri | OBJ, FBX, glTF | CC0 (GitHub LICENSE.txt: "free to use in ... commercial projects") | GitHub depoları (KayKit-Game-Assets) | Stilize/oyuncak | Yer tutucu | ✔ GitHub · ⚠ itch.io |
| Poly Pizza | 10 800+ low-poly model | sayfada yok | Model başına CC lisansı (ToS); **scraping ve ML eğitimi yazılı izinsiz yasak** | API v1.1 (okunmadı) | Low-poly | Yalnız tek tek CC0 model, otomasyon yok | ✔ ToS |
| cgbookcase | PBR doku, decal | sayfada yok | Adlandırılmış lisans yok; "free for any purpose", "no restrictions" | Sayfadan | Foto-tarama | Lisans adı olmadığı için ikincil; kullanılırsa sayfa kanıtı saklanır | ✔ |
| TextureCan | PBR doku + "CC0 3D Models" bölümü | PNG, bazı SBSAR | CC0 1.0; ticari, atıfsız, projeyle yeniden dağıtım serbest | Sayfadan | Çoğu desen/üretilmiş | İkincil doku | ✔ |
| 3dtextures.me | PBR doku | – | ⚠ | – | – | Doğrulanana kadar kullanılmaz | ⚠ TLS |
| OpenGameArt | Karışık | – | ⚠ (asset başına) | – | – | Doğrulanana kadar kullanılmaz | ⚠ TLS |
| itch.io free 3D | Karışık | – | ⚠ (paket başına) | – | – | Doğrulanana kadar kullanılmaz | ⚠ TLS |
| Sketchfab | Büyük katalog | Download API: glTF, GLB, USDZ (FBX/OBJ yok) | Model başına; Standard (ticari, kısıtlı) ve **Editorial (ticari yasak)**; asset'i tek başına satmak/yeniden lisanslamak yasak; "AI Generated" filtresi var | Download API, **giriş yapmış hesap zorunlu** | Karışık | Yalnız CC0/CC-BY tek tek, kullanıcı onayı ve hesabıyla | ✔ |
| BlendSwap | Karakter, kıyafet, mimari, mobilya, araç… | .blend, glTF, OBJ | Asset başına CC0 / CC-BY / CC-BY-SA / **CC-BY-NC** | Ücretsiz hesap günde 5 indirme; MCP/API sunuyor | Karışık | Nadiren, yalnız CC0 | ✔ |
| Fab | Karakter, doğa, bina, animasyon | – | Lisans metnine ulaşılamadı | – | Karışık (Megascans dahil) | Varsayılan olarak kullanılmaz | ⚠ |
| Mixamo | Rig + animasyon | – | Sayfa okunamadı | Adobe hesabı | – | Kullanılmaz (doğrulanmadı) | ⚠ |
| Freesound | Ses | – | Ses başına CC0 / CC-BY 4.0 / **CC-BY-NC 4.0** | API anahtarı gerekir; **API ücretsiz olarak yalnız ticari olmayan amaçla** kullanılabilir | – | Yalnız CC0 sesler, **elle** indirilir (API değil) | ✔ |
| Sonniss GDC paketleri | Profesyonel ses (2015–2024, 9–48 GB/yıl) | WAV zip | EULA v2.0: ticari, atıfsız, sınırsız proje; ses kütüphanesi olarak yeniden dağıtım ve **yapay zekâ eğitimi yasak** | HTTPS zip, torrent | – | **Ses için birincil**; yalnız seçilen sesler alınır | ✔ |
| game-icons.net | Oyun ikonları | svg | ⚠ (CC BY 3.0 olduğu biliniyor, doğrulanmadı) | – | – | Lucide yeterli; kullanılmaz | ⚠ TLS |
| Lucide | UI ikonları | svg | ISC; ticari serbest | npm | – | **UI birincil** (kullanılıyor) | ✔ |
| MakeHuman | İnsan, saç, kıyafet | mhclo/obj | CC0 (asset'ler) | Yerel | Gerçekçi | Kullanılıyor | önceki oturum |
| Khronos glTF-Sample-Assets | Test modelleri | glTF | Model başına (depo kökünde LICENSE yok) | GitHub | – | Yalnız hat testi, oyunda değil | ✔ |

## 2. Prosedürel üretim araçları

| Araç | Lisans ✔ | Ne işe yarar | Karar |
|---|---|---|---|
| Blender Python + Geometry Nodes | GPL (araç) | Tüm üreticiler | **Kuruldu, ana araç** |
| Sverchok | GPL-3.0 | Düğüm tabanlı parametrik modelleme | Kurulmadı — bpy betikleri yeterli, ek bağımlılık |
| BlenderGIS | GPL-3.0 | Gerçek coğrafi veri | Kurulmadı — oyun kurgusal kent |
| infinigen | BSD-3-Clause ✔ | Doğa/iç mekân prosedürel sahne (Blender tabanlı) | Kurulmadı — foto-gerçekçi, ağır; README donanımı belirtmiyor (yalnız hata şablonunda soruyor) |
| blender-osm (Blosm) | GitHub'da lisans yok; temel sürüm Gumroad'dan ücretsiz, Premium ücretli ✔ | OSM'den şehir | Kurulmadı — kurgusal kent, ücretli sürüm |
| OSMnx | MIT | Yol ağı analizi | Kurulmadı — yol ağı `packages/world-system` içinde |
| trimesh | MIT | Python mesh işleme, çarpışma | İhtiyaç olursa `uv` ile izole; şimdilik gerek yok |
| manifold | Apache-2.0 | Sağlam boolean | İhtiyaç olursa; Blender boolean yeterli |
| CadQuery | Apache-2.0 ✔ (LICENSE metni) | Parametrik CAD | Kurulmadı — oyun asset'i için fazla |
| OpenSCAD | GPL-2.0 + CGAL bağlama istisnası ✔ | Parametrik CAD | Kurulmadı |

## 3. Optimizasyon araçları
| Araç | Lisans ✔ | Durum |
|---|---|---|
| glTF-Transform 4.5.1 | MIT | **Kullanılıyor** (`tools/asset-pipeline`) |
| meshoptimizer 1.2.0 | MIT | **Kullanılıyor** (quantize + EXT_meshopt_compression, simplify) |
| Khronos glTF-Validator | Apache-2.0 | **Kullanılıyor** (npm `gltf-validator`) |
| sharp | Apache-2.0 | **Kullanılıyor** (WebP) |
| Draco | Apache-2.0 | Kullanılmıyor — meshopt daha hızlı çözülür, three.js'de ek WASM gerekmez (meshopt decoder JS içinde) |
| Basis Universal / KTX-Software | Apache-2.0 | Kurulmadı (`toktx` gerekiyor, Homebrew `ktx` paketi) — kurulursa optimize.mjs KTX2'ye geçer; şu an WebP |

## 4. Yapay zekâ ile 3D üretim (README + LICENSE okundu ✔ — hiçbiri kurulmadı)

Makine: MacBook Air M4 (Mac16,12), 16 GB birleşik bellek, CUDA yok, MPS var, ~67 GB boş disk.

| Araç | Kod / ağırlık lisansı | Donanım (README) | Mac | Karar |
|---|---|---|---|---|
| Hunyuan3D-2 | Tencent Hunyuan 3D 2.0 Community License | Şekil 6 GB, şekil+doku 16 GB VRAM; `--low_vram_mode`, mini model | README "macOS destekli" diyor | **Reddedildi:** lisans AB, Birleşik Krallık ve Güney Kore'yi kapsamaz ve çıktının bu bölgelerde **gösterilmesini de** yasaklar (md. 5c). Tarayıcı oyunu bu ülkelerden oynanabildiği için çıktı oyuna giremez. 1 M aylık kullanıcı üstü ayrı lisans |
| Hunyuan3D-2.1 | Aynı topluluk lisansı (2.1) | Şekil 10 GB, doku 21 GB, toplam 29 GB; PyTorch cu124 | "macOS destekli" ama test CUDA | **Reddedildi** (aynı bölge kısıtı + bellek) |
| TRELLIS | MIT | "En az 16 GB NVIDIA GPU gerekli", CUDA araç zinciri | Hayır | **Kurulamaz** |
| TripoSR | MIT (Tripo AI & Stability AI) | Varsayılan ~6 GB VRAM; CUDA yoksa CPU | CPU ile (yavaş) | Aday: tek görselden kaba form; dokulu, oyun stiline uygun çıktı vermez |
| Stable Fast 3D | Stability AI Community License: ticari kullanımda kayıt zorunlu, yıllık gelir 1 M $ üstü kurumsal lisans; çıktılar kullanıcıya ait | CUDA veya **MPS (deneysel)**; MPS M1 Max 64 GB'ta test edilmiş, OpenMP ve `PYTORCH_ENABLE_MPS_FALLBACK=1` gerekir | Deneysel | Aday ama 16 GB'ta belirsiz; Stability'ye kayıt gerekir |
| InstantMesh | Apache-2.0 (kod) | Python ≥3.10, PyTorch ≥2.1, **CUDA ≥12.1**, xformers | Hayır | **Kurulamaz** |
| Shap-E | MIT | README donanım belirtmiyor | CPU/MPS (belirtilmemiş) | Düşük kalite; gerek yok |
| MeshAnything | **S-Lab License 1.0: yalnız ticari olmayan kullanım** | Ubuntu, CUDA 11.8, A100/A6000, ~7 GB | Hayır | **Reddedildi** (lisans) |

Sonuç: Mac'te çalışıp lisansı oyuna uyan tek seçenekler TripoSR (MIT) ve şartlı olarak Stable Fast 3D. İkisi de stil tutarlılığı vermez; ana hat parametrik Blender üretimi olarak kalır.

## 5. Skill kaynakları (README okundu ✔)
| Kaynak | Ne | Lisans | Karar |
|---|---|---|---|
| anthropics/skills | Anthropic'in skill örnekleri; standart için agentskills.io'ya yönlendiriyor | depo kökünde yok | Biçim örnek alındı |
| agentskills/agentskills | Açık standart: klasör + `SKILL.md` (en az `name`, `description`) | Apache-2.0 | **Proje skill'leri bu standartta** (Codex ile ortak) |
| ComposioHQ/awesome-claude-skills | Uzun liste; çoğu SaaS otomasyonu | – | 3D/oyun asset'ine özgü skill yok |
| studioigor/studioigor-skill | "Claude Code içinde oyun stüdyosu" (oyun fikrinden oynanabilir oyuna) | MIT | Kapsamı bu projeyle çakışır; kurulmadı |
| dcc-mcp/marketplace | DCC-MCP ekosistemi için eklenti/skill kayıt defteri | MIT (yeni, 1 yıldız) | Kurulmadı |
| skills.sh | Skill dizini; `npx skills add <owner/repo>` (vercel-labs/skills); doğrulama yerine kurulum sayısı | – | Üçüncü taraf skill ajan yetkisiyle çalışır: kurulmadı |

## 6. Blender MCP seçenekleri (✔)
| Depo | Lisans | Durum | Karar |
|---|---|---|---|
| ahujasid/blender-mcp (PyPI `mcp-for-blender`) | GPL-3.0 (araç) | 37 k yıldız, 4 Ara 2026 güncel, telemetri `DISABLE_TELEMETRY` ile kapanır | **Seçildi** |
| tamerkarakan/blender-mcp | **lisans yok** ✔ | Deneysel; başsız (headless) Blender + GUI köprüsü, iç mekân/ürün sahnesi odaklı, .blend'i asıl çıktı sayıyor — fikir olarak bizim hatta yakın | Reddedildi (lisanssız kod kullanılamaz) |
| DonLoquacious/mcp-blender | MIT ✔ | 218 araç, Blender 4.2 LTS ve 5.0 desteği (5.3 belirtilmemiş) | Yedek |
