# Karar izlenebilirliği — V2 ana prompt, 48 onaylı karar

Kaynak: `Project_Life_Master_Development_Prompt.md` bölüm 1. Durumlar 15 Aralık 2026'da kodla doğrulandı (git grep, mevcut testler). "Var" = kodda çalışan ve testli; "Kısmi" = bir bölümü var; "Yok" = kod yok; "ÇELİŞKİ" = bugünkü davranış yeni karara aykırı; "Doğrulanacak" = kanıt bulunamadı.

| # | Karar | Durum | Kanıt / not | Hedef |
|---|---|---|---|---|
| 1 | Başlangıçta tek ülke | Var | Kurgusal cumhuriyet (government.ts, ardicova anayasası); tek ülke. | Yeni ülkeler Faz 6 |
| 2 | Ülke savaşları sezonluk, özel bölgelerde | Yok | Kod ve veri yok. | Faz 7 (önkoşul: 2. ülke) |
| 3 | Mahalle hâkimiyeti: şirket, çete, devlet | Yok | Mahalle canlılığı/hizmet var (hoods-life), nüfuz ekseni yok. | Faz 2 (devlet+şirket), Faz 3 (yeraltı) |
| 4 | Binalar: sabit seviye + modüler özelleştirme | Kısmi | Mülk geliştirme 0–3 (propertyRules.maxDevelopment) var; 3D görünüm seviyeye göre değişmiyor, modüler özelleştirme yok. | Faz 2: ilk bina ailesi |
| 5 | PvP yenilgisi yalnız iyileşme + maç ödülü | Yok | PvP yok. | Faz 3 |
| 6 | Sezon sonu yalnız rekabet puanı sıfırlanır | Yok | Sezon altyapısı yok. | Faz 2 (sezon), kural kodda baştan |
| 7 | Illegal organizasyonlar ulusal etkinliklere katkı | Yok | Yok. | Faz 3/7 |
| 8 | Dünya liderliği: ekonomi/teknoloji/refah/savunma | Yok | Yok. | Faz 8 |
| 9 | Savaş ödülü: geçici kontrol + kaynak hakkı | Yok | Yok. | Faz 7 |
| 10 | Legal ve illegal kariyer eşzamanlı | Kısmi | Legal kariyer ve çoklu meslek var; illegal taraf yok. | Faz 3 |
| 11 | Bireysel gerçek zamanlı PvP + organizasyon savaşı | Yok | Yok. | Faz 3 |
| 12 | Küçük yükseltme otomatik, büyük = multiplayer proje | Kısmi | Mülk geliştirme otomatik; inşaat müteahhit sözleşmesi (construction/contracting) var; proje durum makinesi tam değil. | Faz 2 |
| 13 | Ülkeler bağımsız medeniyet, teknoloji ticareti | Yok | Teknoloji ağacı yok. | Faz 4/6 |
| 14 | Emekli yaşamı veya yeni nesil | Kısmi | Emeklilik, emekli maaşı var (retire/claim_pension); yeni nesil yok. | Faz 5 |
| 15 | Sezon 90 gerçek gün | Yok | Yok. | Faz 2 |
| 16 | Çete rekabeti + ayrı polis güvenlik etkinlikleri | Yok | Polis ihlal/gözaltı var (§25); etkinlik ve çete yok. | Faz 3 |
| 17 | 14 gerçek gün = 1 karakter yılı | Var (15 Aralık) | Migration 092: 168 oyun günü/yıl, `activity_at` + `touch_activity`, 5 dk'lık oturum sayılır; tests/character.test.ts. Gerçek zamanlı uzun soak ölçülmedi. | F1-01 ☑ |
| 18 | Stratejik bölge kontrolü 14 gün | Yok | Yok. | Faz 7 |
| 19 | Tek vatandaşlık, ülke değiştirilebilir | Yok | Tek ülke; vatandaşlık kaydı yok. | Faz 6 |
| 20 | Devlet teknolojileri ve özel patentler | Yok | Yok. | Faz 4 |
| 21 | Adalet: oyuncu kararı + sistem denetimi | Kısmi | Mahkeme, hâkim kararı, sistem itirazı (§25) var. | Doğrulama + boşluk giderme Faz 3 |
| 22 | PvP ekipmanı sınırlı avantaj | Yok | Yok. | Faz 3 |
| 23 | Farklı organizasyonlar kurallı ittifak | Yok | Yok. | Faz 3 |
| 24 | Yeni nesle sınırlı servet, mülkiyet, aile geçmişi | Yok | Miras/vergi yok. | Faz 5 |
| 25 | Nihai Legacy: prestij, tarih, özel sosyal içerik | Yok | Rozet/başarı sistemi (achievements.ts) var; Legacy yok. | Faz 2 (temel), Faz 5 |
| 26 | Ulusal savaş gönüllü, mesleğe özel teşvik | Yok | Yok. | Faz 7 |
| 27 | Cumhurbaşkanlığı 30 gerçek gün | Var (15 Aralık) | Migration 093: presidency_election_calendar.cycle_days=30. | F1-04 ☑ |
| 28 | En fazla 2 ardışık dönem | Var (15 Aralık) | `CANDIDACY_TERM_LIMIT`; tests/elections.spec.ts. | F1-04 ☑ |
| 29 | Uzun çevrim dışında yaşlanma durur | Var (15 Aralık) | Migration 092: 168 oyun günü/yıl, `activity_at` + `touch_activity`, 5 dk'lık oturum sayılır; tests/character.test.ts. Gerçek zamanlı uzun soak ölçülmedi. | F1-01 ☑ |
| 30 | Emeklilik belirli yaştan sonra isteğe bağlı | Var | ageRequirements.retirement=60, retire eylemi. | — |
| 31 | Oyuncu ekonomisi + dinamik NPC desteği | Var | npcEconomy, tedarik, ayarlanabilir değerler, testli. | Sürekli ölçüm |
| 32 | Ulusal paralar + ortak uluslararası para | Yok | Tek para. | Faz 6 |
| 33 | Oyuncu sözleşmeleri, sistem doğrulaması, emanet | Var (itiraz kararı hariç) | Sunucu: 094 + tests/contracts.test.ts; ekran: telefon > Sözleşmeler, tests/contracts.spec.ts. İtirazda sistem kararı yok. | F1-05c |
| 34 | Artan oranlı miras vergisi | Yok | Yok. | Faz 5 |
| 35 | Mega projeler | Yok | Yok. | Faz 4 |
| 36 | Cumhuriyet başlangıcı, ileride anayasal değişiklik | Var | Anayasa nesnesi (ardicovaConstitution) var; sürümlü değişiklik yok. | Faz 4+ |
| 37 | Otomatik haberler + oyuncu medya şirketleri | Kısmi | news.ts otomatik haber var; oyuncu medya şirketi yok. | Faz 2 |
| 38 | Tek ana premium üyelik, sezon bileti, paketler | Kısmi | Premium eşyalar ve bakiye (premium.ts) var; Life Plus üyeliği ve sezon bileti yok. | Faz 2 |
| 39 | Aktif, pasif, multiplayer çalışma | Kısmi | Pasif vardiya ve aktif mini görev (minis.ts) var; çok oyunculu görev yok. | Faz 2 |
| 40 | Gönüllü emeklilik 60 | Var | 30 ile aynı. | — |
| 41 | 14 gün çevrim dışında yaşlanma duraklar | Var (15 Aralık) | Migration 092: 168 oyun günü/yıl, `activity_at` + `touch_activity`, 5 dk'lık oturum sayılır; tests/character.test.ts. Gerçek zamanlı uzun soak ölçülmedi. | F1-01 ☑ |
| 42 | Silahlı PvP ve illegal kariyer 18 yaşından | Yok | Henüz yok; kapı baştan kodlanacak. | Faz 3 |
| 43 | NPC ve gerçek oyuncu aileleri | Yok | Aile/evlilik mekaniği yok. | Faz 5 |
| 44 | Yönetim kapasitesine bağlı çoklu şirket + holding | Kısmi | Holding türü ve bağlı şirket var (business.ts); kapasite sınırı sertifikaya/yönetim kapasitesine bağlı değil. | Faz 2 |
| 45 | Maaş ve fiyatı oyuncu belirler, sistem dengeyi korur | Var | Maaş/fiyat sınırları ve NPC taban hizmeti. | Sürekli ölçüm |
| 46 | Premium: sınırlı hızlandırma, kapasite, prestij | Kısmi | Kozmetik premium var; hızlandırma ve tavan yok. | Faz 2 |
| 47 | Sosyal medya: paylaşım, haber, reklam, etkinlik | Kısmi | Mesajlaşma, arkadaş, etkinlik var; paylaşım akışı ve reklam yok. | Faz 2 |
| 48 | Sınırlı kapalı beta, aşamalı yayın | Süreç | Beta kapısı ölçütleri henüz tanımlı değil. | Faz 2 sonu |

Özet: Var 6, Yok 24, Kısmi 12, ÇELİŞKİ 0, Doğrulanacak 2, Süreç 1 (toplam 48).

Bu tablo yalnızca denetimdir; "Var" satırları bile yeni kararlarla birlikte yeniden doğrulanır (ör. 31, 45 ekonomi simülasyonu Faz 1).
