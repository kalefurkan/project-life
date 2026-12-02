# Project Life çalışma kuralları

- TypeScript strict kullan. Dünya verileri ve kuralları kendi workspace paketlerinde tut. Görselleştirme ve HUD istemciye aittir.
- Oyuncunun çevrim içi konumunu veya bakiyesini istemciden gelen sonuçlarla yazma. Sunucu sınırında girdi doğrula, yetkiyi kontrol et, kritik işlemleri denetim kaydına yaz. Sırları Git'e ekleme.
- Tek bir özelliği uçtan uca tamamla. Önce PROGRESS.md ve TASKS.md belgelerini oku. Her oturum sonunda ikisini güncelle.
- Değişen kuralları Vitest ile, kullanıcı akışlarını gerektiğinde masaüstü ve mobil Playwright ile doğrula. Test edilmemiş hedefleri raporda belirt.
- Varlıklar özgün veya ticari kullanıma uygun olmalı. Dış model, ses ve doku eklenince lisans ve kaynak bilgilerini ASSET_LICENSES.md dosyasına yaz.
- Ana geliştirme promptu kapsam ve kabul ölçütlerinde birincil kaynaktır. İşe başlamadan önce ilgili bölüm ve §49 kabul koşullarını kontrol et. Bölüm eşlemesini MASTER_SCOPE.md, uygulama durumunu TASKS.md ve doğrulama kanıtını PROGRESS.md içinde güncelle.
