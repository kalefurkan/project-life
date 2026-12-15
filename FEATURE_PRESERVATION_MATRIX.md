# Özellik koruma matrisi (V2.1 bölüm 5 kategorileri)

1 = değişmeden korunur, 2 = küçük düzenleme, 3 = Unity bağlantısı gerekir, 4 = istemciden sunucuya taşınmalı, 5 = Unity'de yeniden kurulmalı, 6 = hatalı/eksik, 7 = yok.

| Alan | Kategori | Not |
|---|---|---|
| Hesap, kimlik doğrulama, oturum | 3 | Çerez/oturum Unity için jeton akışına uyarlanmalı |
| Karakter, yaş, eğitim, meslek, XP | 1 (sunucu) + 3 | Unity okur/yazar API ile |
| Ekonomi, banka, defter, vergi | 1 + 3 | |
| Envanter, mülk, kiralama, mobilya | 1 + 3; mobilya yerleşimi UI 5 | |
| Şirket, holding, tedarik, NPC ekonomisi | 1 + 3 | |
| Sözleşme+emanet (F1-05) | 1 + 3; ekran 5 | |
| Seçim, parti, devlet, kamu yönetimi | 1 + 3; ekran 5 | |
| Polis, askerlik, yargı | 1 + 3 | |
| Sosyal, sohbet, arkadaş, etkinlik | 1 + 3 | |
| Multiplayer hareket (Colyseus) | 3 | Unity istemcisiyle gerçek test şart |
| Mahalle verisi, parseller | 2 | JSON'a dökülür (World Exporter) |
| Three.js sahneleri, kamera, ışık, trafik görseli | 5 | Web'de kalır |
| Karakter modeli/animasyon | 5 | Ortak rig + .blend kaynağı |
| Bina gelişimi (fiziksel) | 6/7 | Sayı var (maxDevelopment 3), görünüm yok → F2-01 |
| Araçlar, park, yakıt | 1 + 3; fizik 5 | |
| Sezon, Legacy, yeni nesil, PvP, medeniyet, ülkeler | 7 | V2 fazlarında, Unity'ye uygun tasarlanır |
| Admin paneli | 1 | Web'de kalır |
