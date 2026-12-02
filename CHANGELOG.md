# Değişiklikler

## 0.1.0 — 1 Aralık 2026

İlk yerel mahalle, animasyonlu karakter ve NPC'ler, market iç mekânı, klavye ve dokunmatik hareket, kamera, fizik, rota ve HUD. Fastify sağlık uç noktası, workspace ve yerel veritabanı şeması.

## 0.2.0 — 1 Aralık 2026

Misafir oyununa hesap menüsü eklendi. E-posta ile kayıt ve giriş, dört başlangıç kıyafeti, sunucu tarafından atanan 16 yaş ve PostgreSQL’de kalıcı karakter profili.

## 0.3.0 — 1 Aralık 2026

Kalıcı cüzdan, market alışverişi, tüketilebilir envanter ve üç ihtiyaç göstergesi. Başlangıç fonu ve alışverişler çift taraflı defterde saklanır.

## 0.4.0 — 1 Aralık 2026

Çınar Bankası para yatırma ve çekme. İlk raf düzenleme işi sunucu süresi, ihtiyaç maliyeti ve muhasebe defterine işlenen ücretle eklendi.

## 0.5.0 — 1 Aralık 2026

Raf düzenleme görevinde ürün ve raf eşleştirme, kalıcı vardiya ilerlemesi, mesleki XP ve son beş vardiya.

## 0.6.0 — 1 Aralık 2026

Market kariyerine üç rütbe, rütbe ilerleme göstergesi, fiyat etiketi kontrolü ve görev türüne göre vardiya geçmişi eklendi.

## 0.7.0 — 1 Aralık 2026

Çınar Market’ten alınan kurye paketleri, üç dönüşümlü teslimat adresi, motosiklet, mini harita hedefi, teslimat ücreti ve kurye XP’si.

## 0.8.0 — 1 Aralık 2026

Çınar Berberi iç mekânı, üç NPC müşteri talebi, model ve alet seçimine dayalı kesim görevi, hizmet ücreti ve berber XP’si.

## 0.9.0 — 1 Aralık 2026

Şantiye deposu ve yerleştirme alanı, üç malzemeli inşaat görevi, görünür yük, taşıma hızı, ücret ve inşaat XP’si.

## 2026-12-01 — Ofis çalışanı

- Ofis iç mekânı, belgeleri doğru klasörlere ayırma ve kıdemde arşiv vardiyası eklendi.
- Vardiya ilerlemesi, ofis XP'si, ihtiyaç maliyeti ve ücret muhasebesi sunucuya taşındı.
- `010_office.sql` migration, hata mesajları ve masaüstü/mobil ofis akışı eklendi.

## 2026-12-01 — Sunucu otoriteli konum

- Karakter konumu ve bölgesi sunucuda saklanır. Hız bütçesi, yürünebilirlik, duvar sıçraması ve sıra numarası denetlenir. Reddedilen rapor istemciyi sunucunun konumuna geri çeker.
- Bölge geçişi sunucu onaylı kapı isteğiyle yapılır. Görev işlemleri sunucudaki konuma bağlandı (`WRONG_PLACE`). Yenilemede karakter kaldığı yerde açılır.
- `011_presence.sql`, `/api/presence`, `/api/presence/move`, `/api/presence/portal`, birim, entegrasyon ve masaüstü/mobil tarayıcı testleri eklendi.

## 2026-12-01 — Şehir odası

- Colyseus `CityRoom`: iki oyuncu aynı sokakta birbirini görür. Konumlar yalnızca sunucu doğrulamasından sonra yayınlanır, giriş tek kullanımlık biletledir.
- `/api/presence/ticket`, `rooms.ts`, `tickets.ts`, `presence-bus.ts`, istemci `city.ts` ve uzak oyuncu çizimi eklendi. Oda ve iki tarayıcılı senaryo testleri eklendi.

## 2026-12-01 — Oda ölçeği

- Şehir odasında görüş alanı filtreleme (StateView), kopan bağlantının 20 saniye yer koruması ve oturum devamı, sunucu açılışında tek oda oluşturma.
- Yük ve gecikme ölçüm betiği `tests/load/city-load.ts`.

## 2026-12-01 — Sunucu hareketi

- Sunucu, istemcinin 60 Hz adım akışını aynı Rapier denetleyicisiyle oynatır ve konumu kendisi belirler. İstemci tahmin eder, sunucu yanıtıyla uzlaştırır. Hız sınırı adım kovasıyla uygulanır.
- `movement.ts`, `seats.ts`, istemci `move-net.ts`, `input`/`portal` mesajları, konum defteri, kapıların oda içinde denetimi.

## 2026-12-01 — Şirketler

- Oyun takvimi ve yaş, şirket kurma, iş ilanı, başvuru, işe alma, bordro (alacak ve rezervle), şirket paneli. `012_companies.sql`, `/api/company` ve `/api/company/action`.

## 2026-12-02 — Karakter temelleri

- §6 açıkları: ortak takvim, başlangıç görevleri, gardırop, çıraklık, yaş hakları, emeklilik, profil paneli. `018_character_foundations.sql`.

## 2026-12-03 — İhtiyaçlar

- §7: altı yeni ihtiyaç, beş faaliyet, zaman kuralı, ihtiyaç paneli. `019_needs.sql`, `/api/life/activity`.
