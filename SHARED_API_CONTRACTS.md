# Ortak veri sözleşmeleri (V2.1)

Amaç: sunucu, web istemcisi ve Unity aynı veriyi aynı biçimde konuşsun; biri değişince diğeri sessizce bozulmasın.

## Durum (15 Aralık 2026)

| Katman | Kaynak | Unity tarafı | Durum |
|---|---|---|---|
| Oda durumu (Player, Vehicle, CityState) | `apps/game-server/src/rooms.ts` | **Üretilir**: `tools/contracts/generate-unity-schema.sh` → `apps/unity-client/Assets/Scripts/Net/Generated/` | Var, test korumalı |
| Oda mesajları (`input`, `vehicle`, `portal`, `gesture`, `chat`, `ack`…) | `parseInput/parseVehicle/parsePortal` (elle doğrulama) | `WalkController` içinde elle (yalnız `input`) | Eksik: tanım yok |
| HTTP uçları (`/api/register`, `/api/character`, `/api/presence/ticket`, `/api/life`…) | Fastify yolları, JSON şemaları dağınık | `LocalLogin` / testlerde elle | Eksik: tanım yok |
| API sürümü | yok | yok | Eksik |

## Oda durumu nasıl üretiliyor
- Tek kaynak sunucunun kendi şeması. `@colyseus/schema` 5.0.52 `schema-codegen` aracı `rooms.ts`'i okuyup C# sınıflarını yazıyor.
- Üretmek: `tools/contracts/generate-unity-schema.sh`. Denetlemek: `tools/contracts/generate-unity-schema.sh --check`.
- `tests/unity-contract.test.ts` denetimi çalıştırır; sunucu şeması değişip C# yeniden üretilmezse test kırılır (kırıldığı elle bir değişiklikle doğrulandı).
- Üretilen dosyalara elle dokunulmaz.

## Bilinen sınırlar
- Web istemcisi (TypeScript) şemayı sunucudan ayrı tipler olarak da tutuyor (`city.ts` içindeki `Entry`); bunlar da sözleşmeye bağlanmalı.
- Mesaj sınırları (ör. mesaj başına en çok 12 adım, `movementRules.maxTicksPerMessage`) yalnızca sunucuda; Unity bunu elle biliyor.
- Üretim yalnızca sunucu → Unity yönünde. İstemciden sunucuya giden mesajların biçimi henüz denetlenmiyor.

## Sıradaki işler
1. Mesaj ve HTTP gövdeleri için JSON Schema (tek kaynak, ör. `packages/shared`); sunucu doğrulaması ve TS/C# modelleri buradan üretilsin.
2. API sürüm numarası (`/api/v1`) ve uyumsuz istemciyi reddeden bir sürüm kapısı.
3. Uyum testi: Unity testleri sunucu şemasıyla her sürümde koşsun.
