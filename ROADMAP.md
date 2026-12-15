# Yol haritası (§46)

Her faz çalışır ve test edilebilir bırakılır; sonraki faz öncekinin üzerine kurulur. Durum sütunu kodda ve testlerde gördüğümüzdür; ayrıntılı kanıt `PROGRESS.md`, kapsam satırları `MASTER_SCOPE.md` içindedir. **Var** = uygulandı ve bir testle denendi; **Kısmi** = çalışıyor ama brief'in tamamı değil; **Yok** = yapılmadı. Son güncelleme: 15 Aralık 2026.

| Faz | Teslim | Durum |
|---|---|---|
| 0 | Workspace, yerel sunucu, migration, içerik stratejisi ve prototip | Var |
| 1 | Oynanabilir dünya (şehir, karakter, kamera, hareket, NPC, HUD) | Var, iç mekân ve arayüz Kısmi |
| 2 | Hesap, karakter, ihtiyaç, banka, market, görevler | Var |
| 3 | Beş ilk meslek uçtan uca | Var |
| 4 | Çok oyunculu (odalar, senkron, sohbet, arkadaş, yeniden bağlanma) | Var, gerçek çok kullanıcılı deneme Yok |
| 5 | Şirket, ilan, başvuru, çalışma sözleşmesi ve bordro | Kısmi |
| 6 | Gayrimenkul | Kısmi |
| 7 | İnşaat, malzeme, üretim, depo, ticaret | Kısmi |
| 8 | Kamu meslekleri, rütbe, yetki | Kısmi |
| 9 | Siyaset ve devlet | Var |
| 10 | Premium: mağaza, abonelik, doğrulama | Kısmi (gerçek ödeme Yok) |
| 11 | Capacitor, performans, yayın hazırlığı | Kısmi (mağaza derlemesi Yok) |

## Madde madde

**Faz 0** — Repository analizi (`AGENTS.md`, `ARCHITECTURE.md`), teknoloji doğrulama (`DECISIONS.md`), pnpm monorepo, geliştirme ortamı (`compose.yaml`, `.env.example`), PostgreSQL ve numaralı göçler (88), belgeler, asset stratejisi (`docs/assets/`), teknik prototip: hepsi Var.

**Faz 1** — Var: izometrik şehir, karakter modeli ve animasyonları, kamera (§30), WASD ve dokunmatik kontrol, yol bulma (`findPath`), çarpışma, binalar, NPC hareketi. Kısmi: bina iç mekânları (§31, diğer bina türleri ve düzenlenebilir iç mekân), ana arayüz (§35).

**Faz 2** — Var: kayıt ve giriş, karakter oluşturma ve kaydetme, dokuz ihtiyaç, envanter, para ve çift taraflı defter, banka, market, başlangıç görevleri ve günlük/haftalık hedefler (§45). Kısmi: ana oyun döngüsünün eğitim, mülk, toplum ve kamuya bağlanması (§5).

**Faz 3** — Market çalışanı, kurye, berber, inşaat işçisi, ofis çalışanı: görev, vardiya, maaş, deneyim ve her biri için test var. Brief'teki diğer meslekler veri olarak tanımlı, bazıları uçtan uca değil (§10 Kısmi).

**Faz 4** — Var: oyuncuları görme, konum senkronu ve yakınlık filtresi, sohbet, arkadaşlık, Colyseus odaları, yeniden bağlanma, sunucu doğrulaması. Yok: gerçek kullanıcılarla çok oyunculu deneme; yük testi yalnız yerel (§38).

**Faz 5** — Var: şirket kurma, ilan, başvuru, çalışan yönetimi, maaş, şirket finansı. Kısmi: departmanlar ve İK ayrıntıları (§13, §14).

**Faz 6** — Var: satın alma, kiralama, ev içi düzenleme, arsa. Kısmi: iş yeri sahipliği ve mülk türlerinin iç mekânları (§17, §31).

**Faz 7** — Var: inşaat projeleri, iş makineleri, malzeme, üç üretim zinciri, depo, ticaret. Kısmi: zincirlerin NPC/oyuncu dengesi gerçek oyuncuyla denenmedi (§18, §19).

**Faz 8** — Belediye çalışanları, polis, asker, rütbe ve yetkinin kodu var (`police.ts`, `military.ts`, `municipal-staff.ts`). `MASTER_SCOPE.md` §25 ve §26 satırları hâlâ "Açık" yazıyor; kodla karşılaştırılıp güncellenmeli.

**Faz 9** — Var: partiler, seçimler, belediye yönetimi, parlamento, devlet başkanlığı, vergiler, kamu bütçesi (§20–§24).

**Faz 10** — Var: premium mağaza, abonelik, sunucuda makbuz doğrulama, avantajlar (test mağazası). Yok: gerçek ödeme sağlayıcısı, ekonomi dengelemenin gerçek veriyle ayarı.

**Faz 11** — Var: kalite ayarları, kare sınırı, yaşam döngüsü, `capacitor.config.json`, `MOBILE.md`, güvenlik önlemleri (`SECURITY.md`). Yok: Capacitor paketlerinin kurulumu (kayıt defterine ulaşılamadı), iOS ve Android derlemesi, mağaza uyumluluğu, beta test, harici güvenlik testi, gerçek cihazda ölçüm.

## Sıradaki işler (bağımlılığa göre)

1. **Faz 11 engelleri**: ağ erişimi olan makinede `MOBILE.md`'deki komutlarla Capacitor kurulumu, iOS/Android derlemesi ve gerçek cihaz ölçümü. Sonraki her mobil iş buna bağlı.
2. **Faz 4 kanıtı**: birkaç gerçek oyuncuyla kısa deneme; sonuçlar faz 5–7 dengesini besler.
3. **§25/§26 satırlarını koda göre yenile** (Faz 8 kapanışı).
4. **Faz 10**: gerçek ödeme için sağlayıcı kararı (kullanıcı kararı gerektirir).
5. **Kısmi satırları kapat**: §10, §13, §14, §17–§19, §31, §35 (`MASTER_SCOPE.md`'deki "kalan ana işler").
