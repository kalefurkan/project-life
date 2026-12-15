# İlk oturum görevleri (§50): durum

Son kontrol: 15 Aralık 2026. Brief'in 17 adımı ve başlangıç dünyasının 11 alanı, bugünkü kodla karşılaştırıldı. Ekran görüntüleri `tests/world.spec.ts` ile üretildi ve elle incelendi (masaüstü ve mobil).

## 17 adım

| # | Adım | Durum | Kanıt |
|---|---|---|---|
| 1 | Teknik mimariyi belirle | Var | `ARCHITECTURE.md`, `DECISIONS.md` |
| 2 | Dokümantasyon dosyaları | Var | 14 kalıcı belge (§47) |
| 3 | Monorepo | Var | pnpm workspace: `apps/*`, `packages/*` |
| 4 | Geliştirme ortamı | Var | `pnpm dev`, `compose.yaml`, `.env.example` |
| 5 | Temel oyun motoru | Var | `packages/game-engine` (sabit 60 Hz adım, Rapier) |
| 6 | İzometrik kamera | Var | `camera.spec` |
| 7 | Kaliteli başlangıç şehir bölgesi | Var | Çınar Mahallesi; kendi Blender setlerimiz (§28–§29) |
| 8 | Animasyonlu karakter | Var | karakter modeli ve yürüme/koşma/oturma animasyonları |
| 9 | WASD | Var | `world.spec` (masaüstü) |
| 10 | Dokunarak hareket | Var | `city.spec` (haritaya dokunma), `world.spec` (mobil) |
| 11 | Mobil D-pad | Var | `world.spec` mobil: "Yukarı" düğmesi karakteri hareket ettirir |
| 12 | Çarpışma ve yol bulma | Var | `unit.test` (Rapier cephe, A*), `presence.test` |
| 13 | Bir binaya giriş ve çıkış | Var | `world.spec`: markete gir, "İlk ziyaret tamamlandı", dışarı çık; berber, ofis, ev de |
| 14 | Temel HUD | Var | profil, konum, saat, bakiye, görev, mini harita, menü, kamera ve ses düğmeleri |
| 15 | Masaüstü ve mobilde test | Var | `world.spec`, `budget.spec` her iki profilde |
| 16 | Ekran görüntülerini incele, hataları düzelt | Yapıldı | Aşağıya bak |
| 17 | Yapılanları belgele | Var | `PROGRESS.md`, `CHANGELOG.md`, `ROADMAP.md` |

## Başlangıç dünyasının alanları

Küçük şehir meydanı (çeşmeli meydan, iş bulma merkezi panosu), park (oyun alanı, göl parkı), apartman, market, berber, banka, belediye binası, ofis, şantiye (`buildings` tanımında `site`), yollar, kaldırımlar, yaya geçitleri, trafik ışıkları ve hareket eden NPC'ler: hepsi var ve ekran görüntüsünde görünüyor. Bugünkü dünya bunun çok ötesinde (30 mahalle, hastane, okul, üniversite, polis, kışla vb.).

## Ekran incelemesi (adım 16)

Masaüstü (1440×960) ve mobil (dar, dikey) açılış ekranına bakıldı: meydan, çeşme, park, şantiye iskelesi, yollar ve NPC'ler okunuyor; HUD öğeleri üst üste binmiyor; mobilde D-pad, "Etkileşim" ve "Koş" düğmeleri ekranda ve dokunulabilir boyutta. Görüntüden çıkardığım hata yok.

## Ölçüm uyarısı

Başsız Chrome'da (yazılım GL) ilk bildirilen kare hızı masaüstünde 50, mobil profilde 16 FPS çıktı. Bu bir gerçek cihaz ölçümü değildir; gerçek cihaz FPS, GPU ve bellek ölçümü hâlâ yapılmadı (`TASKS.md`).

## Bu oturumda düzeltilen test

`world.spec` iki nedenle kırıktı: "Kapat" düğmesi iki eşleşme veriyordu (artık yalnız penceredeki düğme aranıyor) ve dar ekranda görev kartı katlandığı için "İlk ziyaret tamamlandı" metni görünmüyordu (mobilde yalnız sayfada olması bekleniyor). Uygulama doğruydu. Düzeltmeden sonra masaüstü ve mobilde geçiyor.
