# MOBILE_PERFORMANCE_REPORT — mobil performans

Durum: 17 Aralık 2026. **Bu raporda ölçülmüş hiçbir mobil değer yoktur.** V2.1 kuralı: mobil performans yalnız gerçek cihazda ölçülür; Editör FPS'i ya da tahmin başarı sayılmaz.

## Ölçülmedi (gerçek cihaz gerekli)
FPS (hedef 30, güçlü cihazda 60), kare süresi, bellek, ısınma/pil, açılış ve mahalle yükleme süresi, ağ gecikmesi — iPhone ve düşük/orta Android için.

## Şimdiye kadar alınan tasarım önlemleri (ölçüm değil)
- Mahalleler 20 m'lik parçalara bölünür; yalnız yakın parçalar kurulur (`WorldImporter.LoadAround`).
- Model ve doku bütçesi ve LOD kuralları `ASSET_ART_BIBLE.md`'de; varlık bütçe doğrulayıcısı `tools/asset-pipeline/validate.mjs`.
- Dokunmatik yürüme çubuğu (`TouchStick.cs`) ve ölçeklenen arayüz var; dokunmatik cihazda denenmedi.
- Grafik kalitesi/30-60 FPS ayarı: arayüzde **yok** (eşitlik planında).

## Bilinmeyenler / riskler
Addressables yok; Unity Editor'de 540p test ekran görüntüleri dışında görsel/performans taraması yapılmadı; iOS derlemesi henüz alınmadı.

## Yapılacak
1. iOS/Android derleme (eşitlikten sonra). 2. Üç cihaz sınıfında FPS/bellek/ısınma ölçümü. 3. Sonuçları bu dosyaya tarihle yaz; eşiği geçmezse kalite profilini düşür. 4. Steam (Windows/macOS) için ayrı ölçüm.
