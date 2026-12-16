# Blender üretimi ve set onayı

16 Aralık 2026 güncellemesi. İlk marketin tarzı kabul edildi. Aşağıdaki adımlar yalnızca daha önce teslim edilen örneği yeniden üretir. Market betiği FBX dosyasını doğrudan Unity içine yazdığı için yeni setin üretiminde kullanılmaz. Yeni tasarımlar ve inceleme görüntüleri Unity klasörü dışında tutulur. Setin tümünü kullanıcıya göster, açık set onayını kaydet, ardından Unity aktarımını başlat.

## İlk örneğin üretimi

1. [Görsel kuralları](ASSET_ART_BIBLE.md) ve dünya kaydını kontrol et. Yalnız district:building:market için cb_market_v21 kimliğini kullan. Özgün kaynak ve lisans proje sahibine aittir. Dış içerik yok.
2. Blender’da aynı metre ölçekli kaynaktan düzenlenebilir .blend, web için GLB ve Unity için FBX çıkar. FBX seçimi ek paket gerektirmez. Üç ayrıntı düzeyinde en yakın model 6000 üçgeni aşmasın. Basit çarpışma sınırı dünya kaydına uysun. Hareketi sunucu belirler.
3. tools/asset-pipeline ile yalnız bu örneği üret, optimize et, doğrula ve kaydet. Kaynak, sürüm, parametreler, ölçüler, üçgen sayıları, önizleme ve lisans izlenebilir olmalı. Büyük ikili dosyaları Git LFS ile sakla.
4. Unity’de Coordinates.ToUnity ile merkez (11, 0, -11), giriş (11, 0, -6.5) olmalı. Yükleme sonrası boyutları ölç, vitrinin +Z yönünde olduğunu kontrol et. Yanlış ölçek, pembe malzeme, zeminde boşluk ya da üst üste iki bina kabul edilmez.
5. Web laboratuvarını ve Unity sahnesini kontrol et. Yakın ve uzak görüntüleri, gerçek test sonuçlarını ve açıkları V2_PROGRESS.md içinde kaydet. Kullanıcı kabulü ayrı bir adımdır. Gerçek cihaz ölçülene kadar mobil performans bilinmiyor.

## Çınar Market örneğini yenileme

Depo kökünde yalnız bu kimliği üret. Son iki komut diğer varlıkları da okur, modellerini yeniden üretmez.

```sh
node tools/asset-pipeline/generate.mjs tools/asset-pipeline/batches/market.json
LIFE_ONLY_GLB=buildings/cb_market_v21.glb node tools/asset-pipeline/optimize.mjs
node tools/asset-pipeline/validate.mjs
node tools/asset-pipeline/registry.mjs
```

Blender ön yüzü −Y, glTF ve Unity ön yüzü +Z. FBX üç ağ içerir. Unity renkleri malzeme adındaki altı basamaklı renk kodundan okur. Taban ve oynanış sınırı 9 × 7 m, çatı kenarı 4 m. Tente ve çatı ekipmanı dahil dış ölçü yaklaşık 9,12 × 7,77 × 4,37 m. MarketFacesStreet üç seviyenin tabanını, genişliğini ve tente yönünü sınar. PL_MARKET_SHOTS bir klasörse Unity kamerası near.png ve far.png yazar. Web kontrolü için asset-lab.html?only=cb_market_v21&profile=web kullanılır.
