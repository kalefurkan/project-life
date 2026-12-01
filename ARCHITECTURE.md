# Mimari

- `apps/game-client` React ve Zustand ile HUD durumunu, Three.js ile WebGL sahnesini yönetir. React çizim döngüsünün dışında kalır.
- `packages/game-engine` A* ve Rapier kinematik hareketini içerir. Hareket simülasyonu 60 Hz sabit zaman adımı kullanır.
- `packages/world-system` binaları, katı engelleri, kapıları ve bölgeleri ortak tanımlar. Bölge içeriği veriden beslenir. İlk mahalle tek dış bölgedir, market ayrı bir fizik dünyasıdır. Çoklu mahalle yükleme daha sonraki aşamadadır.
- `packages/game-config` marka, başlangıç değerleri ve ilk Türkçe metinleri taşır.
- `apps/game-server` Fastify sağlık ve hesap uç noktalarını sunar. PostgreSQL kullanıcıyı, karakteri ve oturumları kalıcı tutar. Redis gelecek çevrim içi durum için ayrılmıştır.
- `packages/shared` gelecekteki Colyseus odalarının girdileri ve anlık durumları için TypeScript sözleşmesini tanımlar. Uygulama aşamasında oda çalışma zamanında girdinin şemasını, sırasını ve sıklığını doğrular. Konumu ve bölge geçişini sunucu hesaplar (Faz 4). Kimlik doğrulama, görüş alanı filtreleme ve bağlantı kurtarma Faz 4 kapsamındadır.

Rapier compat paketi WASM verisini JavaScript paketinde taşıyarak yerel çevrimdışı kurulumda ayrı WASM isteklerine olan ihtiyacı kaldırır. Izgara tabanlı A* mevcut düz yürüyüş alanı için yeterlidir. Farklı yükseklikler eklendiğinde navmesh kararı yeniden değerlendirilir. Capacitor, PWA kurulabilirliği, admin paneli ve Colyseus uygulaması yol haritasındadır.

## Resmî teknik referanslar

- [Vite geliştirme rehberi](https://vite.dev/guide/)
- [Three.js ortografik kamera](https://threejs.org/docs/pages/OrthographicCamera.html)
- [Rapier JavaScript kurulumu](https://rapier.rs/docs/user_guides/templates/getting_started_js/)
- [Colyseus sunucusu ve odalar](https://docs.colyseus.io/getting-started/server)

Hesap API’si aynı kaynakta `/api` altında çalışır. Scrypt parola özetini üretir, oturum belirteçleri istemciye HttpOnly ve SameSite=Strict çerezle gelir. Veritabanı yalnızca belirteç özetini saklar. Yazma uç noktaları aynı kaynak istemci başlığını gerektirir. Kayıt ve giriş sınırlaması yerel sunucu sürecindeki IP ve eşzamanlı parola işlemlerine uygulanır. Çok süreçli yayın öncesinde paylaşımlı sınırlama ve HTTPS dağıtımı doğrulanacak.

Yaşam API’si oturumdan karakteri seçer. Katalog, fiyatlar ve etkiler merkezî config paketindedir. Cüzdan, ihtiyaç ve envanter değişiklikleri karakterin durum satırını kilitleyen tek işlem içinde yürütülür. Başlangıç fonu eski ve yeni karakterler için ilk yaşam isteğinde aynı işlemde bir kez oluşturulur.

Konum doğrulama: `apps/game-server/src/presence.ts` istemcinin bildirdiği konumu hız bütçesi, yürünebilirlik ve duvar kesişimi kurallarıyla kabul eder veya son kabul edilen konumu döndürür. `location.ts` görev işlemlerini bu konuma bağlar. Bu, Colyseus odasındaki girdi tabanlı sunucu hareketine geçişten önceki ara adımdır. HTTP taşıması geçicidir. Ortak kurallar `world-system` içinde olduğundan oda uygulaması aynı doğrulamayı kullanır.

Çok oyunculu katman: `apps/game-server/src/rooms.ts` Colyseus 0.18 ile tek `CityRoom` çalıştırır (ayrı port, `ROOM_PORT`). Oda konumu kendisi hesaplamaz. `presence.ts` bir konumu kabul ettiğinde `presence-bus` üzerinden olay gönderir ve oda bunu oyuncu durumuna yazıp yayınlar. İstemci odaya `POST /api/presence/ticket` ile aldığı tek kullanımlık biletle girer. Bu tasarım konum yazma yolunu tek tutar ve oda mesajlarıyla konum sahteciliğini imkânsız kılar. Girdi tabanlı sunucu hareketi ve görüş alanı filtreleme sonraki adımlardır.

Görüş alanı: `CityState.players` `.view()` ile işaretlidir. Oda her istemciye bir `StateView` verir ve yalnızca yakındaki karakterleri görünüme ekler (`rooms.ts`, `canSee`). Kopan bağlantılar `onDrop` içinde `allowReconnection` ile yer korur.
