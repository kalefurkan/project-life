# Project Life çalışma kuralları

- TypeScript strict kullan. Dünya verileri ve kuralları kendi workspace paketlerinde tut. Görselleştirme ve HUD istemciye aittir.
- Oyuncunun çevrim içi konumunu veya bakiyesini istemciden gelen sonuçlarla yazma. Sunucu sınırında girdi doğrula, yetkiyi kontrol et, kritik işlemleri denetim kaydına yaz. Sırları Git'e ekleme.
- Tek bir özelliği uçtan uca tamamla. Önce PROGRESS.md ve TASKS.md belgelerini oku. Her oturum sonunda ikisini güncelle.
- Değişen kuralları Vitest ile, kullanıcı akışlarını gerektiğinde masaüstü ve mobil Playwright ile doğrula. Test edilmemiş hedefleri raporda belirt.
- Varlıklar özgün veya ticari kullanıma uygun olmalı. Dış model, ses ve doku eklenince lisans ve kaynak bilgilerini ASSET_LICENSES.md dosyasına yaz.
- Ana geliştirme promptu kapsam ve kabul ölçütlerinde birincil kaynaktır. İşe başlamadan önce ilgili bölüm ve §49 kabul koşullarını kontrol et. Bölüm eşlemesini MASTER_SCOPE.md, uygulama durumunu TASKS.md ve doğrulama kanıtını PROGRESS.md içinde güncelle.

## Claude Code ile çalışma devri

- Codex ve Claude Code aynı proje üzerinde sırayla çalışır. Claude Code aktif olarak bir değişiklik geliştirirken onun değişikliklerine müdahale etme. Kullanıcının devir talebini bekle.
- Kullanıcı “son commit’i incele” dediğinde önce çalışma ağacını ve GitHub’daki son commit’i kontrol et. Son Codex tesliminden sonraki ilgili commit’leri ve diff’i oku. Bekleyen yerel değişiklikleri koru.
- Değişiklikleri ana geliştirme promptunun ilgili bölümü, §49 kabul ölçütleri ve MASTER_SCOPE.md ile karşılaştır. Tamamlanan maddeleri, açık gereksinimleri ve doğrulama durumunu belirle. Bu ifadeyi bir geliştirme devri olarak ele al ve sıradaki açık içerik işinden devam et.
- İçerik sırası §6, §7, §8 ve devamıdır. Aktif başlığın açık içerik işleri kapandıktan sonra sıradaki başlığa geç. Altyapı işleri içerik sonrasında ele alınır.

## Asset üretimi (Codex ve Claude Code ortak)
- Asset altyapısı `docs/assets/` altında (giriş: `ASSET_INFRASTRUCTURE.md`). Görev talimatları `.claude/skills/project-life-*/SKILL.md` dosyalarında araçtan bağımsız yazılmıştır; Codex de bu dosyaları okuyarak aynı adımları izler.
- Üretim hattı `tools/asset-pipeline` (Node) + `tools/generators` (Blender Python). Doğrulama: `node validate.mjs` hatasız ve `asset-lab.html` ekran görüntüsü.
