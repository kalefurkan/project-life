# Testler

```sh
pnpm build
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
```

Vitest geçilebilirliği, geçersiz hedefleri, rotayı ve fizik çarpışmasını doğrular. Playwright masaüstü ve mobil Chromium profillerinde hareket, markete giriş ve çıkış, harita ile ekran görüntülerini kapsar. FPS ölçümü ilk raporlama aralığından alınır. Fiziksel cihaz karşılaştırması için cihaz, çözünürlük, tarayıcı ve uzun süreli kare süresi dağılımı kaydedilmelidir.

## Hesap akışı

Yerel geliştirme verilerinden ayrı, yalnızca test amacıyla kullanılan PostgreSQL veritabanına hesap ve yaşam migration’larını sırayla uygula. Ardından bağlantıyı `LIFE_TEST_DATABASE_URL` ile ver.

```sh
docker compose exec -T postgres createdb -U life project_life_test
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/002_accounts.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/003_life.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/004_bank_work.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/005_market_shifts.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/006_market_career.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/007_courier.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/008_barber.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/009_construction.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/010_office.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/011_presence.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life_test < infrastructure/migrations/012_companies.sql
export LIFE_TEST_DATABASE_URL=postgresql://life:local_dev_only@127.0.0.1:55432/project_life_test
pnpm test
pnpm test:e2e
```

Bağlantı değişkeni yoksa hesap testleri atlanır. Hesap testleri rastgele `example.test` adresleriyle doğrulama kayıtları oluşturur. Fastify entegrasyon testi oturum iptali, eşzamanlı tek karakter kısıtı ve sunucu yeniden oluşturulduktan sonra profil sorgusunu denetler. Playwright iki ekran profilinde kayıt, kıyafet seçme, sayfa yenileme, çıkış ve yeniden giriş akışını çalıştırır.

Varsayılan çalıştırma Playwright Chromium kullanır. Kurulu Google Chrome ile çalıştırmak için `LIFE_TEST_BROWSER=chrome pnpm test:e2e` kullanılabilir.

Ekonomi entegrasyon testi aynı istek kimliğinin tekrarını, eşzamanlı alımı, yetersiz bakiyeyi, fiyat alanının reddini ve kalıcı tüketimi doğrular. Tarayıcı testi marketten su alır, çantadan tüketir ve sayfa yenilemesinden sonra bakiye ile su göstergesini kontrol eder.

Banka ve iş senaryoları kuruşlu yatırma ve çekmeyi, eşzamanlı çekimlerde bakiyeyi, süre dolmadan tamamlama reddini ve çift ücret önlemini kapsar. Playwright banka bakiyesi, raf işi ücreti ve değişen ihtiyaçları yenilemeden sonra kontrol eder.

Raf görevi testleri yanlış rafı, sıradaki ürün kontrolünü, tekrar gönderilen yerleştirmeyi, eksik ya da erken tamamlamayı, eski vardiya kimliğini, eşzamanlı ücret taleplerini ve vardiya kaydını kapsar. Tarayıcı testleri raf seçimini dokunmatik ve masaüstü profillerinde çalıştırır.

Market kariyerinde düşük XP ile fiyat görevi reddedilir. İki raf vardiyası rütbeyi açar. Yanlış fiyat ilerletmez ve tekrar gönderilen doğru fiyat tek adım sayılır. Üç doğru fiyatın ardından farklı ücret, XP ve görev türü geçmişte görünür. Tarayıcı senaryosu aynı akışı masaüstü ve mobilde oynar.

Kurye entegrasyon testi sipariş sahipliğini, atanan adresi, erken teslimatı ve yinelenen ödülü denetler. Rota testi her teslimat noktasına marketten ve başlangıç konumundan ulaşır. Playwright açık siparişin yenilemede korunmasını, motosikletle rota izlemeyi, inmeden teslimat engelini ve ücret kaydını masaüstü ve mobil profillerde doğrular.

Berber testi doğru model, doğru alet sırası, erken bitirme, sahiplik ve tekrarlanan tamamlamayı denetler. Playwright iki ekran profilinde dükkâna girme, yanlış model ve aleti reddetme, kesime yenilemeden sonra devam etme ve parayı alma akışını çalıştırır.

Şantiye testi malzeme sırasını, taşıma süresini, taşıma durumunun korunmasını ve yinelenen ücretin engellenmesini doğrular. Playwright iki ekran profilinde depoya gidip üç yükü alır ve yerleştirir. İlk yükün yenileme sonrası karakterde kaldığını doğrular.

## Sunucu otoriteli konum

`011_presence.sql` test veritabanına da uygulanmalıdır. `tests/presence.test.ts` hareket kurallarını saf birim testleriyle ve konum uç noktalarını veritabanıyla doğrular. Görev testleri `tests/support.ts` içindeki `place` yardımcısıyla karakteri belirli bir yere koyar. Bu yardımcı yalnızca testtedir ve hareket kurallarını atlar. `tests/presence.spec.ts` yenileme sonrası konum korunmasını ve sahte konum raporunun reddini masaüstü ve mobilde çalıştırır.

## Çok oyunculu oda

`tests/rooms.test.ts` Fastify ile birlikte gerçek bir Colyseus sunucusu başlatır (`createServer`'ın dördüncü parametresi oda portudur) ve SDK ile bağlanır. `tests/rooms.spec.ts` iki tarayıcı bağlamıyla iki oyuncunun birbirini görmesini masaüstü ve mobilde dener. Playwright yapılandırması oda portunu 4312 olarak ayarlar ve Vite'ın `/rooms` vekilini oraya yönlendirir.

## Yük ve gecikme

```sh
LIFE_TEST_DATABASE_URL=postgresql://life:local_dev_only@127.0.0.1:55432/project_life_test \
  node --experimental-strip-types tests/load/city-load.ts 100 20
```

İlk sayı bot, ikincisi süre (saniye) olarak verilir. Betik yalnızca test veritabanında geçici karakter yaratıp siler. `pnpm test` içinde çalışmaz. Çıktı JSON'dur: katılma süresi, hareket isteği süresi, kabul → gözlemci gecikmesi, sunucu CPU ve belleği. Sonuçlar makineye bağlıdır.

`tests/rooms.test.ts` odanın girdi tabanlı hareketini gerçek Colyseus ve SDK ile sınar. `tests/move-net.test.ts` istemcinin gruplama, uzlaştırma ve bekleme mantığını Node'da sınar. `tests/reconcile.spec.ts` sunucu düzeltmesinin karakteri sahnede taşıdığını doğrular. Tarayıcı senaryolarında sürüş ve yük taşıma, istemci tahmini ile sunucu simülasyonunun sıfır düzeltmeyle uyuştuğunu (`window.__moveNet.corrections`) denetler; bu kancalar yalnızca geliştirme sunucusunda bulunur.

## Şirketler

`012_companies.sql` test veritabanına da uygulanmalıdır. `tests/company.test.ts` kuruluş kurallarını, ilan ve başvuru yetkilerini, rezerv kuralını, bordroyu (aynı oyun gününde iki geçişin tek ödeme yapması, alacak birikmesi ve tahsili) ve işten çıkarma/ayrılmayı sınar. Oyun günleri `payrollSweep(db, now, [şirket])` ile ileri sarılır, böylece testler gerçek zamanı beklemez. `tests/support.ts` içindeki `grow` karakteri oyun yılı kadar yaşlandırır, `credit` cüzdana hazineden para yazar. İkisi yalnızca testtedir. Şirket adları test başına rastgele ekler. `tests/company.spec.ts` iki tarayıcı bağlamında kuruluş, ilan, başvuru, işe alma ve işten çıkarma panellerini masaüstü ve mobilde dener. Test veritabanında önceki koşulardan kalan şirketleri kapatmak gerekirse `UPDATE companies SET closed_at=now() WHERE closed_at IS NULL` çalıştırılabilir.
