# BUILDING_EVOLUTION_SYSTEM — gelişen binalar (V2.1 bölüm 14)

Durum: 17 Aralık 2026. Bu belge yalnız gerçekten yapılanı ve açık kalanı yazar.

## Sunucu kuralları (tek kaynak, `apps/game-server/src/property.ts`)
- Mülk kimliği hiç değişmez; sahip, kiracı, envanter, mobilya ve geçmiş bina gelişirken korunur.
- **Seviye 1–3 (küçük işler):** sahip öder (`develop`, bankadan, değerin %25'i × seviye), anında tamamlanır.
- **Seviye 4–5 (büyük yükseltme = proje):** yalnız sahip açar (`start_upgrade`, ancak seviye 3'e gelmişse); gereken tutar = tür değeri × `projectCost` (0,5) × hedef seviye. **Herkes** bankasından katkı yatırabilir (`fund_upgrade`, kalan tutarı aşamaz); tutar dolunca seviye bir artar, proje kapanır. Tablolar: `property_upgrades`, `property_upgrade_funds` (migration 095; `development` kısıtı 0–5).
- Ödenen para ledger'da `property_development` olarak piyasaya gider (mevcut sebep). Çift ödeme/çoğaltma yok: satır kilidi + tek açık proje (kısmi benzersiz indeks).
- Test: `tests/property.test.ts` (iki oyuncu, aşırı katkı reddi, yetersiz bakiye, seviye 5 sonrası yeni proje reddi).

## Görünüm (Unity)
- Büyüme bölgesi arsaları: ev türü seviyeye göre üç model (`ev_home_basic/renewed/finished`); diğer türler seviye başına ~%12 yükselir.
- Eski mahalleler: dışa aktarıcı her mülk türünü haritadaki ilk uygun binaya bağlar (`propertyBuildingKinds`); Unity `OldHoodProperties` bina yüksekliğini seviyeye göre değiştirir (5 seviyede %60'a kadar). `district` (başlangıç mahallesi) henüz bağlı değil.
- "Mülk" paneli (`HudEstate.cs`): sahibi, seviye, açık proje ilerlemesi; sahip için Geliştir / Proje başlat; herkes için Katkı. Test: `UpgradeProjectIsFundedByTwoPlayersAndTheBuildingGrows` (iki ayrı hesap, gerçek sunucu).

## Açık işler
- Gerçek modüler katlar/cepheler (Blender): şimdiki yükselme tek modelin uzatılmasıdır, V2.1'in "yeni kat, yeni bölüm, iç mekân genişlemesi" hedefini karşılamaz.
- Projeye emek/malzeme katkısı (mimar, mühendis, nakliyeci) ve katkı payı/ödülü yok; yalnız para.
- Seviye bazında kapasite/üretim/depo etkileri yok (iç mekân ve işletme bağlantısı).
- Bina içindeki oyuncuların yükseltme sırasında sıkışmaması: henüz ele alınmadı (yükseltme anlık ve yalnız dış görünümü değiştiriyor).
- Web istemcisi seviye 4–5'i göstermiyor (Three.js'e yeni büyük özellik eklenmiyor).
