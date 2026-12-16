# Dünya göçü planı (V2.1)

Amaç: oyunun dünyası (`packages/world-system`) Unity'de aynı yerde, aynı ölçüde dursun; harita tek sahnede topluca yüklenmesin.

## Hiyerarşi ve bugünkü durum
| Seviye | Durum |
|---|---|
| World | `manifest.json` (`world: life`) |
| Country | **Kaynak veride yok** (F1-07: kurgusal ülke + bayrak bekliyor). Manifestte açıkça "yok" yazıyor |
| City | Tek şehir; her mahalle (`hood:<id>`) manifestte listeli |
| Hood | 40 bölge (`specs`): `hoods/<id>.json`; `origin` = dünya yerleşimi, `extent` = mahalle sınırı |
| Chunk | 20 m'lik ızgara, kimlik `<hood>/c<ix>_<iz>`; yalnız yakın parçalar kurulur |
| Parcel | **Kaynak veride yok**: bina arsaları veritabanında (inşaat sistemi). Sonraki iş |
| Building / öğe | `district:building:<id>` ya da `<hood>:<tür>:<x>,<z>` kararlı kimliği |
| Interior | `rooms/<id>.json`: 35 oda (dükkân, ofis, okul, iş yerleri `w_*`, apartman/ev/villa): zemin ölçüsü, mobilya ve duvarlar (kutu). Mobilya türü/yüksekliği kaynak veride yok, hepsi 0,9 m; duvarlar 2,6 m |

## Araçlar
- **Dışa aktarıcı:** `node --experimental-strip-types tools/world-exporter/export-world.mjs` → `apps/unity-client/Assets/StreamingAssets/World/`. `--check` bayat dosyayı yakalar (`tests/world-export.test.ts`). Bugünkü çıktı: 40 mahalle, 1389 öğe, ~480 KB.
- **İçe aktarıcı:** `WorldImporter` (Unity; `LoadHood`, `LoadAround`, `LoadRoom`). `LoadHood(id)` ve `LoadAround(x,z,yarıçap)`; yalnız yarıçap içindeki parçalar kurulur, uzaklaşınca silinir. Test: market binası doğru yerde/ölçüde, tüm harita aynı anda yüklenmiyor.
- Geometri bilerek **kutu**: gerçek binalar Blender fabrikasından gelecek (ASSET_ART_BIBLE sonrası). Çarpışma Unity'de yok; çarpışmayı sunucu yapar.

## Eksen ve ölçek (belgelenmiş ve testli)
- Sunucu/Three.js: sağ elli, Y yukarı, zemin (x,z), metre. Unity: sol elli, Y yukarı, metre.
- Dönüşüm tek yerde (`Coordinates.cs`): `unity.x = -x`, `unity.z = z`, yön `-θ`. Genişlik/derinlik değişmez. glTF içe aktarıcılarının X aynalamasıyla uyumlu.
- Bu seçimle Unity'deki kamera aynı dünyayı **180° dönmüş** (ayna değil) görür: kamera güneyden kuzeye (+z) bakıyorsa ekranda sağ = sunucu −x. Web istemcisiyle aynı yönden bakmak için kamera +z tarafına konur.
- `face` (kapı yönü) şimdilik kullanılmıyor; kutular döndürülmüyor. Gerçek binalarla birlikte eklenecek.

## Bilinen sınırlar / sıradaki işler
1. ~~Bölge değişimi~~ Yapıldı (aşağıda). Kalan: oda/ev iç mekânları dışa aktarılmıyor, içerideyken dış dünya boş.
2. Parçalar şu an hep önceden JSON'dan okunuyor; büyük dünyada Addressables'a geçilecek.
3. Parcel ve Country seviyeleri veri gelince eklenecek.
4. Çok oyunculu bölge geçişinde komşu mahalle ön yükleme (§27) Unity'de yok.
5. Performans yalnızca kutularla ve başsız editörde görüldü; gerçek cihaz ölçümü yok.

## Bölge geçişi (Unity, 15 Aralık 2026)
- `WalkController.Travel(PortalWay)` sunucuya `portal` mesajı yollar (kapı `enter/exit`, `gate`, `metro`, `taxi`); karar sunucuda (`passage` kuralı). Cevap `travel` mesajıyla gelir (`problem` boşsa başarılı). Yeni yer sunucu durumundaki `zone` alanından okunur.
- `PlayableBootstrap` kendi `zone` değerini izler: dış mekân ise `WorldImporter.LoadHood`, oda/ev ise `Clear`. Yer değişince tahmin sıfırlanır ve sunucunun verdiği noktadan başlar.
- Testle doğrulandı: kilitli komşu mahalleye taksi `LOCKED` ile reddedilir (yeni karakterde yalnız başlangıç mahallesi açık), markete yürüyüp girilir (dış dünya boşalır), çıkınca merkez mahalle yeniden kurulur ve gövde kapının önünde durur.
- Doğrulanmadı: mahalleden mahalleye gerçek geçiş (yeni karakter için kilitli; içe aktarıcı başka mahalleyle doğrudan test edildi), araçla geçiş, komşu mahalle ön yükleme.

## İç mekânlar (15 Aralık 2026)
- Dışa aktarıcı `portals`'taki 35 odayı yazar: yarım ölçüler `edges`'ten, mobilya/duvarlar `solid`'den (evlerde duvarlar `homePlans`'tan ayrılır), giriş/doğuş noktaları.
- `WorldImporter.LoadRoom`: zemin, dört alçak dış duvar (açık hava işyerinde yok; kamera içeri görsün diye 1,2 m), mobilya ve iç duvarlar kutu olarak. Bootstrap oda kimliği `zone` olunca bunu çağırır.
- Test: markete girince oda çizilir, dış parçalar boşalır, karakter zeminin içinde; ev odasının zemin ölçüsü kaynaktan beklenen (10,9 × 8,5). Ekran görüntüsü alındı.
- Eksik: mobilya türleri/boyutları (kasa, raf, yatak ayrımı yok), ışık/doku, kapı çizimi, oda içi etkileşim noktaları (`spots`), karakterin evi seçme (`place`) farkı: her ev türü aynı planı kullanır.

## Araçlar (Unity, 15 Aralık 2026)
- Oyun sayıları artık dışa aktarılıyor: `config.json` (yürüme/koşu hızı, adım süresi, tüm araç ölçüleri/renkleri). `GameConfig` okur; Unity'deki elle kopya hızlar kaldırıldı. `tests/world-export.test.ts` bunu kaynakla karşılaştırır.
- `CityView` sunucudaki tüm araçları kutu olarak çizer (ölçü `config.json`'dan; yön `Coordinates.VehicleYawToUnity`: sunucu yönü h → (cos h, −sin h), Unity'de aynalanmış). Araçtaki kişinin gövdesi gizlenir, araç çizilir. Yer değiştiren gövde süzülmek yerine zıplar.
- `WalkController.Vehicle(action, model, vehicleId, garage)` `vehicle` mesajı yollar (`take`, `enter`, `leave`, `ride`, `open`, `close`); cevap `vehicle` mesajıyla gelir (`VehicleAnswer`, sözleşmede). Sürüşte girdi `drive:true`: adım `[gaz, direksiyon]`, D = sağa dönüş.
- Testle doğrulandı (başsız, yerel sunucu): doğu garajına yürüyüp bisiklet kiralama, sürüş (2 sn'de 7,6 m, hız üst sınırda 6,5), sağa direksiyon aracı saat yönünde döndürür (yaw artar), fren, inme ve yürüme tahmininin geri gelmesi.
- Sürüşte yerel tahmin YOK: araç yalnız sunucu durumundan çizilir. 6,5 m/s'de görsel gecikme ~0,9 m (20 Hz yama + yumuşatma); aradeğerleme sonraki iş.
- Denenmedi: sahip olunan araç (`vehicleId`), yolcu (`ride`/`open`), benzin/bakım, çarpışma ve duvara sürtme, kiralık otomobil (ehliyet gerekir), mahalle sınırı geçişi araçla.

## Oyun içi arayüz (Unity, 15 Aralık 2026)
- Sözleşmeler: `LifeSummary` (cüzdan + dokuz ihtiyaç; `GET /api/life`'ın HUD'un okuduğu kısmı), `ChatSend`, `ChatEvent`. C# `Messages.cs`'e üretilir.
- `LifeClient` (açılışta, 15 sn'de bir ve `needs` mesajında okur), `ChatClient` (`chat`/`chat_error`), `HudView` (uGUI, kodla kurulur): sol üst cüzdan + dokuz ihtiyaç çubuğu (stres yüksekse, diğerleri düşükse kırmızı), sol alt sohbet kutusu (Enter ile yaz, yakınlık kanalı). Yazarken yürüme girdisi kapanır. Salt okunur: HUD oyun durumunu değiştirmez.
- Testle doğrulandı: yeni karakter 250,00 ₺ ile başlar, ihtiyaçlar 0-100, hazır mesaj sunucudan geçip kutuda görünür; ekran görüntüsü alındı. On bir Unity testi GEÇTİ (önceki "17" sayısı test gruplarını da sayıyordu).
- Yok: sohbet kanalı seçimi (yalnız yakınlık), serbest yazı yaş kapısı hata mesajı görsel testi, envanter, görevler, harita, ayarlar, dokunmatik düzen, Türkçe yazı tipi dışında font/ikon; mobil ölçek denenmedi.

## Envanter ve görevler (Unity, 16 Aralık 2026)
- Sözleşmeler: `LifeSummary.inventory`, `GoalState`/`GoalView`. Ürün adları `config.json` (`products`) ile sunucu ayarından gelir.
- HUD: Envanter (I) ve Görevler (G) panelleri; "Kullan" `POST /api/life/action` (consume), "Ödülü al" `POST /api/goals/claim`. Kurallar ve para yalnız sunucuda; ret kodları Türkçe gösterilir ve 4 sn sonra silinir.
- Test (başsız, yerel sunucu): olmayan ürün reddedilir; markete girip su alınır (dışarıdan alım `WRONG_PLACE`), kullanılır, su ihtiyacı artar; "marketten bir şey al" görevi tamamlanıp ödülü bir kez ödenir; bitmemiş görev reddedilir. 12/12 Unity testi GEÇTİ.
- Yok: Unity'de market satın alma ekranı (test alımı doğrudan API ile yaptı), ürün ikonları, görev süresi sayacı, iş görevleri (vardiya, kurye, berber vb.), dokunmatik/mobil.

## Market satın alma (Unity, 16 Aralık 2026)
- Market içindeyken "Market (M)" düğmesi: üç ürün, fiyat (`config.json`), "Satın al" (`consume` ile aynı uç, `buy`). Dışarıda düğme yok; sunucu yine de `WRONG_PLACE` ile reddeder. Döngü: al → envanter → kullan → görev ödülü.
- Testler arası kalıntı düzeltildi: görünüm, harita, arayüz ve güneş, sahibi silinince birlikte silinir.
- 12/12 Unity testi GEÇTİ. Dokunmatik/mobil denenmedi.
