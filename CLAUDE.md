# Project Life — Claude Code notları

Genel kurallar için önce `AGENTS.md` dosyasını oku; bu dosya yalnız asset üretimine dair kısa yönlendirmeleri ekler.

## Asset üretimi
- Giriş noktası: `docs/assets/ASSET_INFRASTRUCTURE.md`. Stil: `docs/assets/ART_BIBLE.md`. Lisans: `docs/assets/LICENSE_POLICY.md`.
- Görev skill'leri `.claude/skills/project-life-*` altında; yalnız ilgili olanı yükle.
- Yeni asset için sıra: mevcut üreticiye parametre/seed → batch dosyası → `tools/asset-pipeline` (generate, optimize, validate, registry) → `apps/game-client/asset-lab.html` ekran görüntüsü.
- Blender: `blender -b -P tools/generators/<üretici>.py -- ...` (arka plan) veya `.mcp.json` içindeki `blender` MCP (127.0.0.1, telemetri kapalı; Blender'da "Start MCP Server" gerekir).
- Dış asset: kullanıcı onayı (dosya adı, kaynak, boyut), `assets/licenses/<id>.json` ve `ASSET_LICENSES.md` kaydı.
- Büyük asset dosyalarını bağlama (context) okuma; sayıları `assets/registry/*.json`'dan al.

## V2 ana prompt (15 Aralık 2026'dan itibaren bağlayıcı)
- Ana referans `Project_Life_Master_Development_Prompt.md` (V2 çelişkide Ek A'nın önündedir). Oturum başında `V2_PROGRESS.md` oku; oturum sonunda orayı güncelle.
- 48 onaylı karar `DECISION_TRACEABILITY.md`'de; tekrar sorma. Kullanıcıya teknik terimsiz, oyuncu deneyimi üzerinden Türkçe soru sor.
- **V2.1 (15 Aralık 2026):** Unity + Blender hibrit mimari; bağlayıcı özet `UNITY_MIGRATION_PLAN.md`. Three.js istemcisi silinmez, backend yeniden yazılmaz, ekonomi tek yerde (sunucu). Oturum başında ayrıca `NEXT_TASKS.md` oku.
