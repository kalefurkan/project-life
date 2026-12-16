# Codex devir promptu (16 Aralık 2026)

Sen Project Life deposunda (`/Users/furkan/Documents/GitHub/project-life`, dal `unity-migration`) Claude'un bıraktığı yerden devam ediyorsun. Kullanıcıya her zaman Türkçe, teknik terimsiz, oyuncu deneyimi üzerinden yaz.

## Önce oku
`AGENTS.md`, `Project_Life_Master_Development_Prompt.md` (V2/V2.1), `UNITY_MIGRATION_PLAN.md`, `V2_PROGRESS.md` (son bölümler), `NEXT_TASKS.md`, `WORLD_MIGRATION_PLAN.md`, `SHARED_API_CONTRACTS.md`.

## Sınırlar
- **Blender gerektiren hiçbir iş yapma** (model, asset factory, Art Bible dahil). Kullanıcı Blender'a geçişi kendisi söyleyecek.
- Backend yeniden yazılmaz, DB sıfırlanmaz (yalnız test DB'si sıfırlanabilir), Three.js istemcisi silinmez, ekonomi ve kurallar yalnız sunucuda.
- Commit etme: `.local/`, `.claude/launch.json`, `.agents/`, `.codex/`, `before/`, gizli bilgiler. Test hesabı bilgilerini yazdırma.
- Ücretli hizmet yok. İndirme öncesi dosya/kaynak/boyut ile izin iste. Lisans kabulü, giriş, parola işlemlerini kullanıcıya bırak.
- Süreçleri isimle toplu öldürme. Yalnız kendi başlattığını kapat (4311/4312 dinleyicileri). **3001 portu (kullanıcının sunucusu), 55434 portu ve `/private/tmp/plreels` yasak.**
- Tam Playwright paketini kullanıcı söylemeden koşma.
- Her bitmiş parçayı ayrı commit + push; `V2_PROGRESS.md`'yi güncelle. Denenmeyeni "denendi" yazma.

## İlk görev: Unity bağlantısını bilgisayarı kullanarak kur ve gözünle doğrula
Unity 6.3 LTS `6000.3.30f1` (iOS desteği) kurulu: `/Applications/Unity/Hub/Editor/6000.3.30f1/`; CLI `~/.unity/bin/unity`; kullanıcı Unity hesabına girişli. Git LFS kurulu. Proje: `apps/unity-client`, sahne `Assets/Scenes/PlayableCity.unity`.
Bağlantı bugüne kadar yalnız başsız testlerle doğrulandı; **editör arayüzü hiç açılıp elle oynanmadı.**
1. Docker `pl-test-pg` (127.0.0.1:55433) açık olsun.
2. Depo kökünden yerel sunucuyu arka planda başlat:
   `DATABASE_URL=postgresql://life:local_dev_only@127.0.0.1:55433/project_life_test PORT=4311 ROOM_PORT=4312 LIFE_TEST_STORE=on LIFE_START_HOOD=district ROOM_RECONNECT_SECONDS=3 node --experimental-strip-types apps/game-server/src/index.ts`
3. Projeyi Unity editöründe aç (Hub veya CLI), sahneyi aç, Play'e bas. İstemci `http://127.0.0.1:4311` ve `ws://127.0.0.1:4312` adreslerine bağlanır, kendine atılabilir test karakteri açar. Console'da hata olmamalı.
4. Bilgisayar kontrolüyle oyna: WASD yürüme, markete giriş/çıkış, Market/Banka/Görevler/Envanter panelleri (M/B/G/I), satın al, kullan, raf vardiyası, garajdan bisiklet, sohbet. Ekran görüntüsü al, bulduğun hataları düzelt.
   - Not: kapıdan giriş için editörde bir etkileşim tuşu/düğmesi olmayabilir (geçiş şimdiye dek testlerden `WalkController.Travel` ile yapıldı). Yoksa oyuncu için "E: içeri gir / çık / araca bin" etkileşimini ekle; en önemli eksik budur.

## Sonraki görevler (sırayla)
1. Oyuncu etkileşimi (yukarıdaki E tuşu/düğmesi), araç kirala/in düğmeleri.
2. Kurye teslimatı (markette al, adrese yürü/bisikletle git, teslim et; hedef işareti).
3. Fiyat etiketi kontrolü, berber, ofis, inşaat işleri.
4. Harita ve ayarlar ekranı; yürüme hızı gibi sayılar `config.json`'dan.
5. Unity HUD'unda dokunmatik düzen (mobil ölçüm yalnız gerçek cihazda; ölçmediğini raporlama).
Kurallar için web istemcisine (`apps/game-client`) ve sunucuya (`apps/game-server/src`) bak; davranışı aynen koru.

## Çalışma biçimi
- Mesaj biçimleri `packages/shared/src/contracts.ts`'e eklenir, sonra `node --experimental-strip-types tools/contracts/generate-unity-messages.mjs`. `Assets/Scripts/Net/Generated/` elle değiştirilmez.
- Sunucu ayarı gereken sayılar `tools/world-exporter/export-world.mjs` → `node --experimental-strip-types tools/world-exporter/export-world.mjs`.
- tsc: `./node_modules/.bin/tsc --noEmit`. Vitest: yalnız dosya vererek (`tests/api-contracts.test.ts tests/unity-contract.test.ts tests/world-export.test.ts`).
- Unity testi: `cd apps/unity-client && ~/.unity/bin/unity test . --mode PlayMode --filter <Ad> -o /tmp/r.xml` (editör kapalıyken; sunucu açıkken). Sunucu pencere başına 12 kayıt kabul eder: tam paket tek sunucuda 429 verir, gruplar halinde koş, aralarda sunucuyu yeniden başlat. Sınırı gevşetme.
- Raf vardiyasına sonradan eklenen üç Türkçe ret metni (`WRONG_SHELF`, `WORK_EARLY`, `STOCK_INCOMPLETE`) henüz derlenmedi: ilk koşuda doğrula.
- Koordinat dönüşümü yalnız `Coordinates.cs` (unity.x = -server.x).

## Bitiş: 16 Aralık akşam 22.00
22.00'ye yaklaşınca yeni işe başlama; yarım işi bırakma. Commit + push et, `V2_PROGRESS.md`'ye "Claude'a devir" bölümü yaz: biten, yarım, denenmemiş, sıradaki.
