# Ortak veri sözleşmeleri (V2.1)

Amaç: sunucu, web istemcisi ve Unity aynı veriyi aynı biçimde konuşsun; biri değişince diğeri sessizce bozulmasın.

## Durum (15 Aralık 2026)

| Katman | Kaynak | Unity tarafı | Durum |
|---|---|---|---|
| Oda durumu (Player, Vehicle, CityState) | `apps/game-server/src/rooms.ts` | Üretilir: `tools/contracts/generate-unity-schema.sh` → `Net/Generated/` | Var, test korumalı |
| Mesajlar ve HTTP gövdeleri (register, login, character, bilet cevabı, `input`, `vehicle`, `ack`) | `packages/shared/src/contracts.ts` (JSON Schema) | Üretilir: `node --experimental-strip-types tools/contracts/generate-unity-messages.mjs` → `Net/Generated/Messages.cs` | Var, test korumalı |
| API sürümü | `apiVersion` aynı dosyada; `GET /api/version`, `X-Life-Api` yanıt başlığı | `ApiVersion` sabitleri üretilir; istemci `x-life-api` başlığı gönderir | Var |
| `portal`, `gesture`, `chat` mesajları, diğer HTTP ucu | elle doğrulama / dağınık | yok | Eksik |

## Nasıl çalışıyor
- **Oda durumu:** sunucunun kendi şemasından `schema-codegen` ile C# üretilir. `tests/unity-contract.test.ts` bayat dosyayı yakalar.
- **Mesajlar/HTTP:** tek kaynak `contracts.ts`. Sunucu kayıt ve giriş gövdelerini doğrudan buradan kullanır (`accounts.ts`). `tests/api-contracts.test.ts`: sözleşme ile sunucunun elle yazılmış ayrıştırıcıları (`parseInput`, `parseVehicle`) örnekler üzerinde aynı cevabı vermeli; mesaj başına adım sınırı `movementRules` ile eşit olmalı; C# dosyası bayatsa test kırılır.
- **Sürüm kapısı:** istemci `x-life-api: N` gönderirse ve N, `minimumClient`'tan küçükse sunucu 426 `CLIENT_TOO_OLD` döner. Başlık göndermeyen istemci (bugünkü web) etkilenmez. Sürüm yükseltme kuralı: geriye dönük uyumsuz bir değişiklikte `current` ve gerekirse `minimumClient` artırılır.
- Üretilen dosyalara elle dokunulmaz.

## Testle ortaya çıkan karar
- Sunucu `input` mesajındaki bilinmeyen ek alanları yok sayıyor (toleranslı okuyucu). Sözleşme de bunu böyle tanımlıyor; yeni istemciler eski sunucuya ek alan gönderebilir.

## Bilinen sınırlar
- Üretim yalnızca sunucudan Unity'ye ve sözleşmeden Unity'ye; web istemcisinin (TypeScript) kendi tip kopyaları henüz sözleşmeden türetilmiyor.
- Sözleşme `outfit` ve `customization` değerlerini serbest metin görür; asıl denetim sunucudaki canlı oyun verisiyle yapılır.
- `ackMessage` yalnızca ortak alanları tanımlar; sürüş alanları sözleşmede yok.

## Sıradaki işler
1. `portal`, `gesture`, `chat` ve araç/ev/şirket uçlarını aynı dosyaya taşımak (ihtiyaç doğdukça, Unity'nin kullandığı sırayla).
2. Web istemcisinin tiplerini sözleşmeden türetmek.
3. Unity testlerini sürüm başına otomatik koşturmak.
