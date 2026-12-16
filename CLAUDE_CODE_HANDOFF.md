# Claude Code için devir promptu

`/Users/furkan/Documents/GitHub/project-life` deposunda `unity-migration` dalında çalış. Önce `git pull --ff-only` çalıştır. `CODEX_HANDOFF.md`, `AGENTS.md`, `V2_PROGRESS.md` ve bu dosyayı oku. Kullanıcı görsel setin tamamını onayladı ve kalan Unity aktarımını sana bıraktı. Görsel kaynak [tasarım kataloğunda](docs/design/index.html), modeller [varlık listesinde](ASSET_CATALOG.md). Yeni bir görsel yön seçmeden onaylı görünümü uygula.

## Başlangıç noktası

- Çınar Market dış cephesi özel FBX ve üç LOD ile sahnede. Diğer eşleşen bina ve iç mekânlar `Assets/Resources/WorldArt` içinden yükleniyor. Blender dışa aktarımı `tools/design-review/unity-world.py`, yerleşim `WorldImporter.cs`. Varlıklar zemin merkezine göre dışa aktarılıyor. Orijinal oyun koordinatları ve sunucu çarpışmaları korunuyor.
- WorldArt içinde 196 FBX var. Bunların bir bölümü henüz belirli oyun nesnelerine bağlanmadı. İlk iş, katalog ile çalışma zamanı eşleşmesini çıkar. Sabit örnek maketleri sahneye olduğu gibi kopyalamak yerine ilgili oyun verisine bağla. Ham `room.solids` verisinde mobilyanın türü bulunmadığı için bazı odalarda sıra ve görsel tema kullanılıyor. Ayrıntılı eşleme gerekiyorsa dünya dışa aktarıcısında anlamsal varlık alanı ekle ve oyunun çarpışma alanlarını değiştirme.
- On sürülebilir araç FBX olarak uygulanmış. Tekerlek dönüşü, sürücü görünüşü ve kalan trafik araçları açık. `CityView.cs` araçları oyuncunun bölgesine göre gösteriyor.
- Geçici küpler eşleşmeyen dünya nesneleri için hâlâ kullanılıyor. Katalogdaki tüm iç mekân eşyalarının, iş ekipmanlarının ve bina gelişim aşamalarının sahnede kullanıldığı varsayılmamalı.

## Kalan aktarım

1. Bina ve iç mekân eşleme açıklarını kapat. İş yerlerinde onaylı ekipmanı doğru işlem noktalarına koy. Market rafları, kasa, bankacılık, vardiya ve kapı akışlarını yerel sunucuda doğrula. Bina gelişim aşamalarını yalnız mevcut oyun durumuyla ilişkilendirilebildiği yerde bağla.
2. Doğa, sokak eşyaları, geçişler, yol ve kaldırım parçalarını mahalle verisine bağla. Üç mahalle kompozisyonu görsel referans. Yol genişliklerini, kapı erişimini, çarpışma geometrisini ve dünya koordinatlarını koru.
3. Kalan trafik araçlarını, karakterleri ve 20 üniforma görünümünü bağla. Katalogdaki karakter GLB dosyaları sabit poz önizlemesi. İskeletli Blender kaynaklarını ve mevcut CC0 klipleri kullan. Sekiz hareketi, aksesuar bağlarını ve araçla bölge geçişini Unity'de denetle.
4. Onaylı HUD ve telefon yerleşimini mevcut Unity etkileşimlerine bağla. Arayüz HTML dosyasındaki fiyat ve oyuncu değerleri örnek. Oyun sunucusundan gelen değerler korunacak.
5. Gündüz, gün batımı ve gece ışığını ve mevcut kayıtların ses yerleşimini uygula. Yeni kayıt edinme veya ücretli hizmet kullanma.

`PlayableCity` sahnesini Unity 6000.3.30f1 ile aç. Yerel servis uçları `http://127.0.0.1:4311` ve `ws://127.0.0.1:4312`. Unity Play Mode testlerini tamamla ve ekran görüntülerini görsel olarak değerlendir. Her tamamlanmış grubu ayrı commit ile gönder. Durumu ve kalan işleri `V2_PROGRESS.md` içinde kaydet.

## Son doğrulama notu

[Çınar sokak görüntüsü](docs/design/unity-review/district.webp) ve [market içi](docs/design/unity-review/market.webp) yerel sunucuya bağlı Unity Play Mode oturumundan. Market cephesi, dünya parçaları ve canlı kapı akışı geçti. Bisiklet testi araç paketiyle geçmişti. Bina paketi sonrasında tekrarlandığında mesafe ve yön beklentilerinde başarısız oldu. Kalan araç işine başlamadan önce boş veya izole bir test oturumunda tekrar üret ve nedenini ayır.
