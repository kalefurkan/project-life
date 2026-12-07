# Project Life — Claude Code notları

Genel kurallar için önce `AGENTS.md` dosyasını oku; bu dosya yalnız asset üretimine dair kısa yönlendirmeleri ekler.

## Asset üretimi
- Giriş noktası: `docs/assets/ASSET_INFRASTRUCTURE.md`. Stil: `docs/assets/ART_BIBLE.md`. Lisans: `docs/assets/LICENSE_POLICY.md`.
- Görev skill'leri `.claude/skills/project-life-*` altında; yalnız ilgili olanı yükle.
- Yeni asset için sıra: mevcut üreticiye parametre/seed → batch dosyası → `tools/asset-pipeline` (generate, optimize, validate, registry) → `apps/game-client/asset-lab.html` ekran görüntüsü.
- Blender: `blender -b -P tools/generators/<üretici>.py -- ...` (arka plan) veya `.mcp.json` içindeki `blender` MCP (127.0.0.1, telemetri kapalı; Blender'da "Start MCP Server" gerekir).
- Dış asset: kullanıcı onayı (dosya adı, kaynak, boyut), `assets/licenses/<id>.json` ve `ASSET_LICENSES.md` kaydı.
- Büyük asset dosyalarını bağlama (context) okuma; sayıları `assets/registry/*.json`'dan al.
