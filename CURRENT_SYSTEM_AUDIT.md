# Mevcut sistem denetimi (V2.1 Faz 0, 15 Aralık 2026)

## Kod ve teknoloji (komutla doğrulandı)
- İstemci `apps/game-client`: ~12,3 bin satır TS/TSX (React + Three.js + Vite). Sunucu `apps/game-server`: ~10,9 bin satır (Fastify, Colyseus, PostgreSQL). Paketler: `game-config` (kurallar/sayılar), `game-engine`, `shared` (tipler), `world-system` (mahalleler, parseller, kilitler, sinyaller, iş yerleri). Migration 094 dosya.
- **Redis kullanılmıyor**: yalnızca `compose.yaml`'da tanımlı, kodda yok (`seats.ts` yorumu "çok süreçli dağıtımda Redis" diyor). Colyseus, PostgreSQL, Docker, REST ve WebSocket gerçekten kullanımda. Fastify var. OpenAPI/JSON Schema üretimi yok; sunucu şemaları elle (JSON Schema, Fastify) yazılı.
- Sunucu otoritesi: para, envanter, mülk, sözleşme, seçim kuralları sunucuda; testlerle doğrulandı (236 Vitest + Playwright). İstemcide gömülü iş kuralı taraması **tam yapılmadı**; trafik/görsel mantık istemcide, ekonomi istemcide değil.
- Ortak kural kaynağı `packages/game-config` TypeScript'tir; C# istemci bunu doğrudan okuyamaz → Faz 1 işi (şema/otomatik model üretimi).

## Harita ve asset
- Dünya verisi `packages/world-system` (hoods, lots, locks, workplaces) ve harita katmanları: TS sabitleri olarak var → World Exporter için iyi kaynak (JSON'a döker). Koordinat/eksen farkı Three.js (Y yukarı, sağ el) ↔ Unity (Y yukarı, sol el): Z ekseni çevrilir; henüz tanımlı/test edilmedi.
- `assets/registry/registry.json`: 256 kayıt; Blender 5.3 üreticileri `tools/generators`, boru hattı `tools/asset-pipeline` (GLB). Unity FBX/prefab aşaması **yok**. Yeniden kullanılabilir: GLB'ler Unity'ye aktarılabilir, `.blend` üreticileri aynen.

## Bilgisayar (macOS, Apple Silicon)
| Araç | Durum |
|---|---|
| Blender 5.3.0 | Kurulu |
| Xcode 27.3 + iOS SDK | Kurulu |
| Android SDK (cmdline-tools, build-tools, platform android-36) | Kurulu |
| Docker, Node 22, Python 3.15 | Kurulu |
| pnpm | Bu kabukta PATH'te yok (proje betikleri başka yoldan çalışıyor) |
| Unity Hub + Unity CLI 1.3.0 | Kurulu (hesap girişi var, Personal lisans) |
| **Unity 6 LTS (6000.3.30f1, arm64) + iOS Build Support** | **Kuruldu (15 Aralık 2026)**; Android desteği kurulmadı (lisans onayı verilmedi) |
| **Git LFS** | **Kurulu değil** |

Unity Hub ve Editor lisans kabulü ve hesap girişi gerektirir; kullanıcı yapmalı (kurulum talimatı `NEXT_TASKS.md`).

## Sonuç
Backend büyük ölçüde korunur. Değişmesi gereken ana şey **veri sözleşmesi katmanı** (TS → C#) ve **dünya/asset dışa aktarımı**. Mevcut V2 işleri (yaş, cumhurbaşkanlığı, sözleşme, ekonomi/ilk oturum ölçümü) sunucu tarafındadır ve Unity'den etkilenmez; Playwright ekranları (sözleşme paneli gibi) web istemcisine aittir ve Unity için ayrıca UI gerekir.
