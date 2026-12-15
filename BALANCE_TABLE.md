# Dengeleme tablosu — açık sayısal değerler

Hiçbir değer kesin üretim kuralı değildir; yerel prototip değerleridir. Onay, beta simülasyonundan sonra kullanıcıdan alınır.

| Değer | Bugünkü ayar | V2 önerisi | Kanıt | Onay |
|---|---|---|---|---|
| Karakter yılı | 14 gerçek gün (168 oyun günü, uygulandı) | 14 gerçek gün (karar 17) | tests/character.test.ts | Onaylı, uygulandı |
| Yaşlanma duraklaması | 14 gün çevrim dışı, 5 dk oturum "oynadı" sayılır (uygulandı) | karar 41 | tests/character.test.ts | Onaylı, uygulandı |
| 18 yaş / 60 yaş | 18 gün sonra… (bugünkü hızla) | 28 gün / 616 gün (hesap) | — | Onaylı (formül) |
| Sezon | — | 90 gerçek gün (karar 15) | — | Onaylı |
| Cumhurbaşkanlığı | doğrulanacak | 30 gerçek gün, en çok 2 ardışık dönem | — | Onaylı |
| Stratejik bölge | — | 14 gün | — | Onaylı |
| Maaş, fiyat, vergi | `tunables.ts` | aralıklar şeffaf | Ekonomi simülasyonu bekliyor | Beklemede |
| Miras vergisi, aktarım sınırı | — | artan oran; oran ve sınır açık | — | Beklemede |
| Premium bonus oranları | — | örnek %20/15/15/10, kesin değil | — | Beklemede |
| NPC oranı | `npcEconomy` | sektör/saat bazlı | Simülasyon bekliyor | Beklemede |
| Vatandaşlık bekleme | — | açık | — | Beklemede |
| Savaş, iyileşme süreleri | — | açık | — | Beklemede |
| Sunucu kapasitesi | ölçülmedi | ölçüme bağlı | Yük testi bekliyor | Beklemede |
| Market raf vardiyası ödülü | ₺15/vardiya, 10 XP | — | tests/first-session.test.ts | Beklemede |
| Çalışma stresi (iş başı +3…+13, tavan 90, azalma 1/dk) | `needRules.work` | art arda ~9 vardiya sonrası 10+ dk bekleme yeni oyuncuya ağır mı? | F1-08 | Beklemede (oyuncuya sorulacak) |
