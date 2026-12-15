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

## Çalışma yöntemi (§47)

Her oturumda projeyi baştan analiz etme: önce `PROGRESS.md` başındaki **Durum özeti**, sonra `TASKS.md`; gerisini yalnız işin gerektirdiği ölçüde oku. Çalışan sistemi yeniden yazma; mevcut özellikleri bozmadan genişlet. Bir özellik bitmeden başka özelliğe geçme.

### Kod standartları
- TypeScript strict; `any` ve sessiz `catch` yok (yedek davranış gerekiyorsa yorumla belirt). Kısa, düz fonksiyonlar; kullanıcıya görünen metin Türkçe, kod ve yorum İngilizce.
- Sabitler ve kurallar `packages/game-config`, paylaşılan türler `packages/shared`; sihirli sayı kullanma. Ayarlanabilir değerleri `tunables.ts` üzerinden yönetim paneline aç.

### Mimari kuralları
- Sunucu otoritedir: bakiye, konum, ödül ve yetki istemciden gelen sonuçla yazılmaz. Para her zaman `ledger.ts` üzerinden çift taraflı hareket eder; yeni transfer nedeni için göçte `ledger_transfers_reason_check` genişletilir (örnek: `088_goals.sql`).
- Yazan uç noktalar tekrar korumalıdır (`X-Request-Id`) ve bir karakter işlemi satır kilidiyle sırayla çalışır.
- Şema değişikliği yalnız numaralı göçle (`infrastructure/migrations`); eski göçü düzenleme.

### Güvenlik kuralları
- Girdiyi sunucu sınırında şemayla doğrula; yetkiyi kontrol et; kritik işlemi denetim kaydına yaz. Ayrıntı ve risk tablosu `SECURITY.md`.
- Sır, gerçek parola, `.local/`, `.claude/launch.json`, `.agents/`, `.codex/` commit edilmez. Test kimlik bilgileri yalnız yerel.

### Dosya düzeni
- `apps/game-client` (React, three.js, HUD), `apps/game-server` (Fastify, Colyseus), `packages/{game-config,game-engine,shared,world-system}`, `infrastructure/migrations`, `tools/` (asset hattı, Blender), `tests/` (`*.test.ts` Vitest, `*.spec.ts` Playwright), belgeler kökte ve `docs/`.

### Test zorunlulukları
- Değişen kural için Vitest; kullanıcı akışı için gerektiğinde masaüstü ve mobil Playwright (`TESTING.md`). Tam Playwright paketini yalnız kullanıcı isteyince çalıştır; hedefli spec'ler serbest.
- Testte deftere elle yazarsan `life_state` ile dengeli yaz (global tutarlılık kontrolü paralel testleri bozar). Test edilmeyeni raporda açıkça yaz.

### Asset kullanım kuralları
- Dış asset için önce kullanıcı onayı (dosya adı, kaynak, boyut), sonra `assets/licenses/<id>.json` ve `ASSET_LICENSES.md`; CC BY ise oyundaki "Emeği geçenler" (`credits.ts`) güncellenir. Kabul sırası: CC0, atıfsız ticari, CC BY 4.0. NC, ND, SA ve GPL reddedilir (`docs/assets/LICENSE_POLICY.md`).

### Geliştirme öncelikleri
1. Ana prompt başlıkları sırayla (§1–§50) ve `ROADMAP.md` faz bağımlılığı. 2. Önce çalışan, test edilebilir dilim; sonra cila. 3. Ekonomi ve güvenlik, görsel cilanın önünde. 4. Cezalandırıcı tutundurma, sahte kıtlık ve kumar benzeri ödül yok (§45).

### Oturum sonu
`PROGRESS.md` güncellenir: tamamlananlar, kalanlar, teknik borçlar, sonraki adım. Kapsam durumu `MASTER_SCOPE.md`, görev durumu `TASKS.md`, kararlar `DECISIONS.md`, değişiklik özeti `CHANGELOG.md`.
