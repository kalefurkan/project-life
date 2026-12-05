# Codex ile devam — Project Life

Bu dosyayı Codex'e ilk mesaj olarak ver (ya da "docs/CODEX_DEVAM.md dosyasını oku ve uygula" de).

---

Project Life deposunda çalışıyorsun (`kalefurkan/project-life`, dal `main`). pnpm monorepo: React + Vite + Three.js istemci (`apps/game-client`), Fastify sunucu (`apps/game-server`), PostgreSQL, paylaşılan paketler (`packages/world-system`, `game-config`, `game-engine`, `shared`). Önce `AGENTS.md`, `PROGRESS.md`, `TASKS.md`, `MASTER_SCOPE.md` dosyalarını oku.

## Kurallar (kullanıcının kalıcı kararları)
- Bütün yanıtlar Türkçe. Dürüst rapor: test etmediğin, gözle görmediğin her şeyi açıkça "denenmedi" diye yaz. Sahte/yer tutucu özellik yok.
- Ana şartname `.local/MASTER_PROMPT_*.md` dosyalarındadır (git dışı, asla commit etme). 50 başlık sırayla uygulanır; her başlığın her satırı eksiksiz karşılanır.
- Tasarım kararı gereken her yerde kullanıcıya sor, önerini ilk seçenek yap. Kendi kafana göre kapsam genişletme.
- Her bölüm sonunda `PROGRESS.md`, `TASKS.md`, `MASTER_SCOPE.md` (ve şema değiştiyse `DATABASE_SCHEMA.md`) güncellenir.
- Commit ve push yalnızca kullanıcı isteyince. Commit mesajı sonunda ortak yazar satırı kullanılır.
- Ücretli servis, geri dönüşsüz işlem ve gizli anahtar: önce onay; anahtarlar asla Git'e girmez. Dış servislere kişisel veri gönderilmez.
- Test: Vitest (`npx vitest run tests/*.test.ts` — düz `npx vitest run` Playwright dosyalarını da alır, yapma) ve Playwright masaüstü + mobil (`npx playwright test`, ~30 dk). Playwright'ın webServer'ı Vite dev sunucusudur: koşu sürerken istemci/paket kodunu düzenleme, sıcak yükleme sonucu bozar. Kullanıcı limit için tam Playwright'ı her küçük adımda değil, bir bölüm bitince bir kez istiyor.
- Test ortamı: yerel PostgreSQL `127.0.0.1:55433` (veritabanları `project_life`, `project_life_test`), ortam değişkenleri `LIFE_TEST_DATABASE_URL=postgresql://life:local_dev_only@127.0.0.1:55433/project_life_test LIFE_TEST_BROWSER=chrome LIFE_START_HOOD=district`. Göçler `infrastructure/migrations/` altında sıralı SQL; hem test hem geliştirme veritabanına uygulanır. Tip denetimi: `npx tsc --noEmit -p .`.
- Karakter adlarında rakam olamaz (testlerde harf etiketleri kullan). Yönetici paneli `users.is_admin` ile açılır.

## Nerede kaldık
- §6–§20 uygulandı (§19 üretim/tedarik, §20 devlet ve yönetim; ayrıntı `PROGRESS.md`).
- Plan dışı "Kent yenilemesi" (5 faz) bitti ve bu commit'te: tam hizalı 2'li bağlantı yolları + tünel/köprü/viyadük; ortak trafik ışığı döngüsü (`packages/world-system/src/signals.ts`, polis mesleği bunu kullanacak), kavşakta dönen/sıraya giren araçlar ve yeni araç türleri; görev döngülü NPC'ler (kapıdan girer, içeride aynı görünümle dolaşır); her iş ayrı binada; doğuda doğum olmayan 4 niş mahalle (Organize Sanayi, Gökyüzü, Arena, Begonvil). Mahalle sayısı 34, doğum yerleri `birthIds` (30).
- Bilinen açıklar (PROGRESS.md'de yazılı): yeni niş mahalleler ve saha çizimleri tarayıcıda gözle kontrol edilmedi; 7 sınırda tek geçiş var (tek yollu kenarlar); trafik simülasyon testi saati sabit tutar.

## Güncel devir

Çınar pilotu onaylandı ve ortak görsel dil 34 mahalleye yayıldı. §21'den önce karakter yüzü ve saçları baştan tasarlanacak. Öncelikli kapsam ve kabul ölçütleri [Claude Code devir promptunda](CLAUDE_DEVAM.md).

## Sıradaki iş 1 — Görsel dil yenilemesi (§21'den önce)
Kullanıcı oyunun bütün görsel dilinin, projenin başında verilen referanslara göre yeniden kurulmasını istiyor. Referans görsel `.local/referans/gorsel-dil-referanslari.png` dosyasında (4 pano: şehir yaşamı, bina içleri, inşaat, karakter). Referansların özeti:
- **Açık dünya ve şehir yaşamı:** oyuncak gibi tıknaz, doygun ve canlı renkli (pastel + parlak) binalar; her dükkânın büyük tabelası, neon/ışıklı süsleri, tenteleri; çatılarda klima, depo, baca gibi ayrıntılar; taş/tuğla döşeli kalabalık meydanlar; tezgâh, masa, şemsiye, saksı, bisiklet, scooter gibi sokak eşyası bolluğu; kalabalık yaya.
- **İş yerleri ve bina içleri:** çatısı açık kesit görünümü, kalın koyu duvar kenarları, odalara bölünmüş dolu iç mekânlar (çalışma bölmeleri, mutfak, yemekhane, sunucu dolabı vb.).
- **İnşaat ve üretim:** turkuaz zemin üstünde ayrıntılı şantiye; kule vinç, iskele, beton karkas katlar, malzeme yığınları, sarı iş makineleri, konteyner ofisler.
- **Karakter ve sosyal yaşam:** koyu mor temalı kıyafet/kimlik ekranı, daha ayrıntılı karakter modelleri, gece mekânı ışıkları.

Yöntem: Three.js ile koddan modelleme sürer (Higgsfield kredisi kullanılmaz). Önce Çınar ve bir iç mekânda örnek yap, kullanıcıya masaüstü + mobil ekran görüntüsü göster, onay alınca bütün mahallelere ve odalara yay. Performansı (mobil FPS) her adımda ölç. Kullanıcının 34 mahalle görseline verdiği düzeltmeler de bu adımda uygulanır (kullanıcıya sor).

## Sıradaki iş 2 — §21
`.local/MASTER_PROMPT_3_bolum_20-29.md` içindeki **§21 Siyasi parti sistemi** ile devam et. §20'nin kararları: kurgusal ülke Ardıçova, tek oynanan il (Çınar), 4 ilçe, boş makamda NPC vekil, makamları şimdilik yönetici atar, seçimler §22'de. Başlamadan önce §21'in her satırını mevcut kodla karşılaştırıp kullanıcıya tasarım sorularını sor; sonra uygula, Vitest + Playwright ile test et, belgeleri güncelle ve kullanıcının commit/push onayını iste.
