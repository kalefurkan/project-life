# Skill, MCP ve açık kaynak kullanımı (§48)

Son kontrol: 15 Aralık 2026. Yalnız bu oturumda gerçekten var olan araçlar yazıldı; olmayan araç kullanılmış gibi gösterilmedi.

## Kategorilere göre kullanılan araçlar

| Kategori | Kullanılan | Not |
|---|---|---|
| Game development | skill `game-ui-ux`, `camera-systems`, `audio-design`, `performance-optimization`, `optimize-web` | Genel oyun tekniği; motor olarak three.js kullanıldığı için Unity/Godot/Unreal skill'leri kullanılmadı. |
| Three.js | skill `threejs-scene-setup`, `threejs-materials-lighting`, `threejs-gltf-loading` | Sürüm notları three r187; projede `three@^0.184`, API farkları kodla doğrulanır. |
| TypeScript | `tsc --noEmit` (strict), Vitest | Ayrı bir TypeScript skill'i yok. |
| UI/UX | skill `design:*`, `game-ui-ux` | |
| Browser testing | Claude'un yerleşik tarayıcı aracı (`mcp__Claude_Browser__*`), `Claude in Chrome` | Yerel önizleme ve ekran doğrulaması. |
| Playwright | `@playwright/test` 1.61 (depo bağımlılığı), masaüstü ve mobil profil | Playwright MCP ya da skill'i yok; doğrudan CLI kullanılır. |
| Image generation | Higgsfield bağlayıcısı mevcut | Kredili olduğu için kullanılmadı (bütçe kuralı). Görseller Blender üreticileriyle kodla üretildi. |
| Asset generation | Blender 5.x + `tools/generators`, `tools/asset-pipeline`, Blender MCP (`.mcp.json`), `.claude/skills/project-life-*` (20 görev skill'i) | Blender MCP canlı bağlantısı denenmedi. |
| GitHub | `gh` CLI, `git` | GitHub MCP bağlayıcısı bu oturumda yetkilendirilmemiş. |
| Database design | PostgreSQL, numaralı göçler, `DATABASE_SCHEMA.md`; skill `engineering:system-design` | Özel veritabanı skill'i yok. Supabase bağlayıcısı bu proje için kullanılmaz. |
| Security auditing | skill `security-review`, `code-review`; `SECURITY.md` | Harici sızma testi yapılmadı. |
| Performance optimization | skill `performance-optimization`; `graphics.ts`, `tests/graphics.spec.ts` | Gerçek cihaz ölçümü yok. |
| Capacitor | Yok (skill ve MCP yok) | Yapılandırma `capacitor.config.json` ve `MOBILE.md`; paket kurulumu ağ erişimi bekliyor. |
| Documentation | skill `engineering:documentation`; kalıcı belgeler (§47) | |

## Açık kaynak referansları (lisans: GitHub API, 15 Aralık 2026)

| Proje | Lisans | Projede | Not |
|---|---|---|---|
| three.js | MIT | Kullanılıyor (sahne) | |
| Colyseus | MIT | Kullanılıyor (`rooms.ts`) | |
| Rapier (JS) | Apache-2.0 | Kullanılıyor (`@dimforge/rapier3d-compat` 0.19, `game-engine`) | `dimforge/rapier.js` deposu **arşivlendi**; bağlantılar `dimforge/rapier` altındaki `typescript` klasörüne taşındı. Paket güncelliği npm'e ulaşılamadığı için doğrulanamadı; sürüm yükseltmeden önce kontrol et. |
| Capacitor | MIT | Yapılandırıldı, paket kurulmadı | |
| React Three Fiber | MIT | Kullanılmıyor | Bilinçli: sahne düz three.js, React çizim döngüsünün dışında (`ARCHITECTURE.md`). Geçiş gerekçesi yok. |
| Zustand | MIT | Kullanılıyor (HUD durumu) | |
| Fastify | MIT | Kullanılıyor (API) | |
| Playwright | Apache-2.0 | Kullanılıyor (E2E) | |
| Recast Navigation JS | MIT | Kullanılmıyor | Yol bulma kendi A* uygulamamızda (`game-engine`); ızgara dünyada yeterli. Mahalleler büyüyüp sorun çıkarsa değerlendir. |

Hiçbir depo klonlanmadı; yalnız paket bağımlılığı olarak kullanılanlar `package.json` içinde. Büyük bir projeden bileşen alınırsa önce lisansı ve yalnız gereken kısım değerlendirilir.

## Asset kaynakları (güncel lisans sayfaları, 15 Aralık 2026)

| Kaynak | Güncel lisans | Ticari | Atıf | Not |
|---|---|---|---|---|
| Poly Haven | CC0 (sayfada yazıyor) | Evet | Hayır | `polyhaven.com/license` okundu. |
| ambientCG | CC0 1.0 (sayfada yazıyor) | Evet | Hayır | `docs.ambientcg.com/license` okundu. |
| Quaternius | **Quaternius Asset License (QAL) v1.0**, son güncelleme 28.08.2026 | Evet | Hayır | CC0 değil. Varlıkların kendisini asset olarak yeniden satmak veya dağıtmak yasak. `quaternius.com/license.html` okundu. |
| Kenney | Doğrulanamadı | | | Site bu istemciye 403 verdi. Eski bilgi CC0; bir asset alınmadan önce paketin kendi lisansı okunacak. |
| OpenGameArt | Doğrulanamadı | | | Sayfa TLS doğrulamasından geçmedi, atlanmadı. Varlık başına lisans zaten gerekli (`LICENSE_POLICY.md`). |

**Uyarı:** `qt_char_male` ve `qt_char_female` kayıtları paketlerin kendi `License.txt` dosyasını (CC0 1.0) kanıt gösteriyor (8 Aralık 2026). Quaternius'un güncel sitesi QAL diyor. İkisi de ticari ve atıfsız kullanıma izin veriyor, bu yüzden oyun için fark yok; ama indirdiğimiz zip'lerin `License.txt` metnini (`.local/packs/`) yeniden okuyup kayıtta hangi metnin geçerli olduğunu netleştir.

Yeni asset kuralı değişmedi: önce kullanıcı onayı (dosya adı, kaynak, boyut), sonra `assets/licenses/<id>.json` ve `ASSET_LICENSES.md`. §44'te Meta Open Sound bu yolla eklendi.
