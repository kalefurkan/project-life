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
| Interior | Ayrı oda bölgeleri (`w_*`, ev iç mekânları); dışa aktarılmıyor |

## Araçlar
- **Dışa aktarıcı:** `node --experimental-strip-types tools/world-exporter/export-world.mjs` → `apps/unity-client/Assets/StreamingAssets/World/`. `--check` bayat dosyayı yakalar (`tests/world-export.test.ts`). Bugünkü çıktı: 40 mahalle, 1389 öğe, ~480 KB.
- **İçe aktarıcı:** `WorldImporter` (Unity). `LoadHood(id)` ve `LoadAround(x,z,yarıçap)`; yalnız yarıçap içindeki parçalar kurulur, uzaklaşınca silinir. Test: market binası doğru yerde/ölçüde, tüm harita aynı anda yüklenmiyor.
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
