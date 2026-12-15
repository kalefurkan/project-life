# Ekonomi denetimi — V2 F1-03 (15 Aralık 2026)

İki ayrı araç var; ikisi de bilerek **farklı şey** ölçer. Hiçbiri gerçek oyuncu davranışının ölçümü değildir.

## 1. Canlı sunucu yükü ve defter bütünlüğü (ölçüm)
`LIFE_ECONOMY_LOAD=1,10,50,100,250 LIFE_TEST_DATABASE_URL=... vitest run tests/economy-load.test.ts` — her sentetik ajan kendi adresinden kayıt olur, karakter açar, üç ürünü alır ve tüketir (gerçek sunucu, süreç içi). Sonra her cüzdanın bakiyesi defterden hesaplanan bakiyeyle karşılaştırılır. Rapor `.local/economy-load.txt`.

| Ajan | İstek | Süre | p50 | p95 | Defter |
|---|---|---|---|---|---|
| 1 | 9 | 0,3 sn | 4 ms | 268 ms | tutuyor |
| 10 | 90 | 0,3 sn | 8 ms | 233 ms | tutuyor |
| 50 | 450 | 1,3 sn | 10 ms | 705 ms | tutuyor |
| 100 | 900 | 2,5 sn | 9 ms | 1371 ms | tutuyor |
| 250 | 2250 | 6,2 sn | 9 ms | 3463 ms | tutuyor |

Okuma: para yaratılmıyor/kaybolmuyor (250 cüzdanın hepsi defterle eşit). Tipik istek 10 ms civarı; p95 ajan sayısıyla büyüyor, çünkü aynı anda kayıt olurken parola işleme (en fazla 4 eşzamanlı) kuyruk yaratıyor. **Ölçülmedi:** ağ gecikmesi, Colyseus odası/hareket yükü, 500+ ajan, gerçek zamanlı yüzlerce saatlik oynanış. Sunucu kapasitesi hakkında sonuç çıkarılamaz.

## 2. Günlük ekonomi modeli (tahmin, ölçüm değil)
`node --experimental-strip-types tools/economy-sim/model.ts` — oyunun kendi sayılarından (maaş, fiyat, kira, vergi, NPC talebi) ajan başına günlük gelir/gider hesaplar. Bilinmeyenler (günde kaç saat oynanır, oynanan saatin ne kadarı işe gider) parametredir. Model doğrusaldır: ajan sayısı sonucu neredeyse değiştirmez (yalnızca NPC müşteri tavanından). 1000 ve 5000 ajan bu yüzden **modelden ekstrapolasyondur**, canlı değil.

Ana bulgu (varsayımlara bağlı): başlangıç maaşı ortancası ₺340/oyun günü, oynanan saatin yemek-içme maliyeti ₺67, daire kirası ₺108/gerçek gün (kira çevrim dışıyken de işler, gün 2 gerçek saat). Günde 1–2 saat oynayan ve daire kiralayan oyuncu için model **günlük net −₺54 ile −₺127** veriyor; kirasız ise +₺27. Yani ya kira, ya da çevrim dışı maliyetler yeni oyuncuyu eksiye iterek baskılıyor olabilir.

**Bu bulgu kesin değil.** Çelişen kanıt: pazar görevi "Raf düzenleme" 6 saniyede ₺15 ödüyor (saatte ₺900), meslek maaşıyla aynı ölçekte değil. Gerçek oynanışta bir saatte ne kazanıldığı canlı ölçülmeden dengeye karar verilmemeli. Bu yüzden:

## Karar bekleyen / sıradaki ölçümler
- F1-08 (ilk 30 dakika) sırasında gerçek tarayıcı oyuncusuyla bir saatlik kazanç ve harcama ölçülecek; model parametreleri oradan güncellenecek.
- Kira, maaş, yemek fiyatı değerleri `BALANCE_TABLE.md`'de "Beklemede"; kullanıcıya oyuncu deneyimi diliyle sorulacak ("yeni oyuncu ilk haftada kirasını çıkarabilmeli mi?") — ölçümden sonra.
- Enflasyon/para arzı: bu turda yalnızca birkaç ürünlük kapalı döngü ölçüldü; 90 günlük sezon simülasyonu Faz 2 (sezon) işi.
