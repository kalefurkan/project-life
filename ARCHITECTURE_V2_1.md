# ARCHITECTURE_V2_1 — Unity + Blender hibrit mimari

Durum: 17 Aralık 2026. Bağlayıcı kurallar: `UNITY_MIGRATION_PLAN.md`. Eski mimari: `ARCHITECTURE.md`.

## Katmanlar
| Katman | Yer | Rol |
|---|---|---|
| Sunucu (otoriter) | `apps/game-server` (Fastify + Colyseus + PostgreSQL) | Tüm kurallar, ekonomi, konum, kimlik. Yeniden yazılmadı. |
| Ortak veri | `packages/{game-config,shared,world-system,game-engine}` | Tek kaynak: kural sabitleri, tipler, dünya verisi. |
| Web istemcisi | `apps/game-client` (Three.js/Vite/React) | Korunuyor; Unity onaylanıp kullanıcı izin verene dek kaldırılmaz. Yeni büyük özellik eklenmez. |
| Unity istemcisi | `apps/unity-client` (Unity 6000.3, URP, Input System, Cinemachine, Colyseus SDK) | İkinci istemci; hedef: oyuncunun tarayıcıya ihtiyaç duymadan oynaması. |
| Asset fabrikası | `tools/blender`, `tools/generators`, `tools/asset-pipeline` | Blender'dan model, optimizasyon, kayıt, lisans. |

## Kurallar iki yerde yazılmaz
- C# modelleri üretilir: `tools/contracts/generate-unity-messages.mjs` (`--check` ile bayatlık yakalanır; `tests/unity-contract.test.ts`).
- Oyun sabitleri (ders, meslek, kural) `tools/world-exporter/export-world.mjs` ile `config.json`'a çıkar; Unity yalnız okur (`GameConfig.cs`).
- Dünya `StreamingAssets/World/` altına aktarılır (`WORLD_MIGRATION_PLAN.md`); Unity sahnesi tek kaynak değildir.
- Koordinat dönüşümü yalnız `Coordinates.cs`'te (`unity.x=-server.x`).

## Veri akışı
Unity → HTTP (`/api/...` oturum çerezi, `X-Life-Request`, API sürüm başlığı) ve Colyseus odası (`Room<CityState>`): hareket, sohbet, araçlar. Sunucu her işlemi doğrular; Unity hiçbir ekonomik sonuç hesaplamaz, yalnız gösterir (ödül, bakiye, seviye, hasar sunucudan gelir).

## Unity ekranları (HUD)
Sohbet, Envanter, Market, Banka, Görevler, Vardiya, Eğitim, İş, Ortak, Arena, Mülk, Harita, Ayarlar (`Hud*.cs`). Ayrıntı ve eksikler: `UNITY_WEB_FEATURE_PARITY.md`.

## Bilinen sınırlar
Çarpışmayı sunucu yapar (Unity'de fizik çarpışması yok); iç mekânlar kutu temelli; Addressables yok (parçalar JSON'dan); gerçek cihaz ölçümü yok (`MOBILE_PERFORMANCE_REPORT.md`).
