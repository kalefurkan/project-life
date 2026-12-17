# MULTIPLAYER_COMPATIBILITY — Unity ↔ Colyseus/sunucu uyumu

Durum: 17 Aralık 2026. Yalnız gerçekten denenenler "doğrulandı" yazılır.

## Doğrulandı (yerel sunucuyla, Unity Play Mode testleri)
- Colyseus C# SDK (`io.colyseus.sdk`) ile `Room<CityState>` bağlantısı, mahalle/oda geçişi, sohbet, ortak trafik/araç görüntüsü.
- Tek hesap/karakter: aynı hesapla ikinci bağımsız oturum açıldığında bakiye ve ödül ortak; ödül iki kez alınamaz (`BrowserAndUnitySeeOneCharacterAndOneReward`).
- Web'de yapılan ev yükseltmesi Unity'de canlı görünür (`BrowserUpgradeChangesTheBuildingInUnity`); eski mahalle mülkü yükselince bina büyür (`DevelopedShopInAnOldHoodGrowsInUnity`).
- İki ayrı oyuncu (iki hesap): ortak görev (`CoopTaskNeedsTwoPlayersAndPaysEachOnce`), bina yükseltme projesine katkı (`UpgradeProjectIsFundedByTwoPlayersAndTheBuildingGrows`), arena düellosu (`ArenaDuelIsFoughtThroughThePanelAndNobodyLosesMoney`).

## Kurallar
- Sunucu otoriter: hasar, ödül, süre, yaş kapısı sunucuda; istemciden gelen hasar/para alanı şema tarafından reddedilir.
- API sürümü her istekte başlıkla gider; sözleşme testleri `tests/api-contracts.test.ts`, `tests/unity-contract.test.ts`.
- Kayıt hız sınırı (IP başına 12): testler gruplar hâlinde, yeni sunucuyla çalışır.

## Doğrulanmadı / açık
- Aynı odada çok sayıda (onlarca) eşzamanlı Unity istemcisi yük testi yapılmadı.
- Web ve Unity istemcisi **aynı odada aynı anda** görüşme (Unity oyuncu + tarayıcı oyuncu birbirini hareket ederken görme) elle/testle kanıtlanmadı; yalnız ortak HTTP durumu doğrulandı.
- Bağlantı kopması/yeniden bağlanma davranışı Unity'de sınanmadı.
- Gerçek cihaz (iPhone/Android) ağ koşulları sınanmadı.
