# Kararlar

1. Yeni repo çalışma alanında `project-life` klasöründe kuruldu.
2. Erken görsel üretim için kodla oluşturulan modüler parçalar seçildi. İthal modeller eklendiğinde dosya bazında lisans takibi yapılacak.
3. Oyun bağımsız olarak yerel açılır. Fastify ve veri servisleri geliştirme sırasında ayrı çalışır.
4. İstemci kamerası, HUD ve etkileşimler ilk mahallede doğrulanır. Sunucu taşıması için ortak girdi sözleşmesi ayrıdır.
5. **Tek bağlı harita, 30 mahalle.** Mahalleler eşit hizmet sunar; kilit kuralları herkese simetriktir (§27).
6. **Kurgusal ülke.** Ardıçova Cumhuriyeti, tek ilde 3–4 ilçe; seçilmiş makam boşken NPC vekil, yöneticiler atanır (§20).
7. **Üç tedarik zinciri.** Gıda, inşaat ve üçüncü zincir; önce oyuncu stoğu, sonra NPC (§19).
8. **Ekonomi çift taraflı defterdedir.** Her para hareketi `ledger_transfers` ile; ödül ve vergi hazine hesabıyla (§15).
9. **Sosyal güvenlik.** 18 yaş altına hazır başlıklar, 18+ için filtreli serbest yazı; karşılıklı arkadaşlık; yönetici ve otomatik susturma (§33).
10. **Gelir modeli.** Test mağazası, gerçek para yok (`LIFE_TEST_STORE=on`); makbuz sunucuda doğrulanır (§36).
11. **Ses gerçek kayıttan.** Kodla üretilen sesler reddedildi; Meta Open Sound deposundan CC BY 4.0 ve CC0 kayıtlar, sekiz ayrı kategori. Yağmur görünmez, saate bağlı hava durumudur ve oyun kuralını etkilemez (§44).
12. **Tutundurma cezasız.** Günde 3 ve haftada 3 hedef; kaçırılan hedef kapanır, seri ve kayıp yok; rozetler mevcut verilerden çıkarılır (§45).
13. **Mobil kabuk Capacitor.** Paketler ağ erişimi olunca kurulur; `platform.ts` paketsiz çalışır (§43).
14. **Tam Playwright yalnız kullanıcı isteyince.** Hedefli spec'ler serbest.
15. **Düz three.js, R3F ve Recast yok.** Sahne React döngüsünün dışında; yol bulma kendi A*'ımız. Sorun çıkarsa yeniden değerlendirilir (§48).
