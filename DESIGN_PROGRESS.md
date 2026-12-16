# Tasarım ilerlemesi — 16 Aralık 2026

Kullanıcı Çınar Market'in tarzını kabul etti. Son talep setin tamamının önce Unity dışında tasarlanması, gösterilmesi ve onaylanması. Set henüz onaylanmadı. Daha önce eklenen tek market dışında oyun sahnesine aktarım yok.

## Binalar
[İnceleme kataloğu](docs/design/index.html) ve [kaynak listesi](ASSET_CATALOG.md). Mevcut özgün şehir üreticisinden 58 bina yeniden üretildi. Web paleti, iş yeri tabelaları, tente şeritleri, kapı çerçeveleri ve berber direği eklendi. Referans marketle 59 görünüm var. Eski market ile ilk deneme binaları sayılmadı. Bunlar ayrı taslak dosyalarıdır, 59 yeni özgün mimari iddiası değildir.

- Kaynaklar ve önizleme modelleri assets/review/buildings, görseller docs/design/buildings. 59 model hatasız ve uyarısız doğrulandı. Katalogda görsellerin açılması, arama, büyütme ve taşma 390 ve 1366 piksel genişlikte denendi. Gerçek cihaz ölçümü yok. Tüm modellerin elle sanat kontrolü ve oyun içi ölçek denemesi yapılmadı.
- Yenileme sırası aşağıda. Blender ve Chrome yerel kurulumları kullanılır. İlk komut bina taslaklarını yeniden üretir. Elle düzenlenmiş kopyaları ayrı sakla.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/design-review/buildings.py
node tools/design-review/render.mjs buildings
node tools/design-review/catalogue.mjs
node tools/design-review/test-catalogue.mjs
```

## Sıradaki
İç mekân, raf ve iş ekipmanını aynı kataloğa ekle. Sonra karakter, araç (özgün bisiklet eksik), doğa, yollar, geçişler, arayüz, atmosfer ve eksik sınıfları tamamla. Kayıttaki eski prototipleri ve aynı modelin renk/kalite sürümlerini ayrı özgün model olarak sayma. Araç ölçülerini dünya verisiyle karşılaştır. Tüm seti kullanıcıya sunmadan Unity'ye başka varlık aktarma.

## İç mekân ve ekipman — 16 Aralık
- 58 mevcut mobilya çeşidi ve 76 iş ekipmanı Blender kaynağıyla incelemeye alındı. Yeni su şişesi, elma, ekmek ve süt kutusu eklendi. Katalogda binalarla birlikte 197 kayıt var. Mevcut modellerin tamamı yeni tasarım sayılmıyor.
- Çınar Market paleti, fiyat kartları, kasa okuyucuları ve berber aynaları eklendi. Görsel incelemede soğutucuların içinin kapalı kaldığı görüldü. Arka paneller geri çekildi, şarküteri ve tatlı bölmesi camları saydamlaştırıldı. Kavanozlu raf 2296 üçgene indirildi.
- 138 GLB dosyasında doğrulama hatası ve uyarı yok. Mobilya başına 2500 sınırının altındalar. Yeni ürünler 60–96 üçgen. Katalogda arama, açma, kapama, görsel yükleme ve genişlik testleri geçti. Birkaç örnek gözle incelendi. Tüm modeller için tek tek sanat kabulü yapılmadı. Unity aktarımı yok.
- Yenileme için Blender ile tools/design-review/furnishings.py çalıştırılır. Ardından node tools/design-review/render.mjs interiors ve node tools/design-review/render.mjs workrooms çalıştırılır. Kataloğu ve testini yukarıdaki komutlarla yenile.

## Mekân çalışmaları — 16 Aralık
- [Market](docs/design/rooms/market.webp), [berber](docs/design/rooms/barber.webp), [ofis](docs/design/rooms/office.webp) ve [derslik](docs/design/rooms/school.webp) için Blender kesitleri hazırlandı. Dört görüntü katalogda ayrı bölümde. 197 parçaya tekrar dahil edilmedi.
- tools/design-review/rooms.py mevcut dışa aktarılmış oda ölçülerini ve sabit mobilya yerlerini okur. Blender içinde mobilya yerleşimini kurar. Sandalyeler ve duvar ayrıntıları görsel öneridir. Oyuncunun hareket alanı, çarpışma veya yetki kuralları değişmedi. Oda başına birleştirilmiş GLB yalnız inceleme içindir. Bunlar Unity sahnesi veya performans ölçümü değildir.
- Görsel kontrol sırasında kapalı kalan kitaplık ve saç bakım standının önü açıldı. Dört GLB uyarısız doğrulandı. Dört görüntü gözle kontrol edildi. node tools/design-review/render.mjs rooms ile görüntüleri oluştur, ardından katalog ve test komutlarını çalıştır. Sırada araç ve karakter tasarımları var. Kullanıcının set onayı olmadan Unity’ye aktarım yapılmaz.

### 16 Aralık 2026 • Araçlar
- Sepetli bisikleti sıfırdan modelledim. Mevcut şehir üreticisinden 24 aracı uyarladım. Her tekerleğin dönüş merkezi ayrı. Ön camları ve yan camları katalog görüntülerinde kontrol ettim, minibüs ve karavandaki yüzey çakışmasını giderdim.
- Üretim için `blender -b --factory-startup --python-exit-code 1 -P tools/design-review/vehicles.py`, ardından `node tools/design-review/render.mjs vehicles` ve `node tools/design-review/test-vehicles.mjs` çalıştırılır. 25 modelde tekerlekler ve zemin, 10 sürülebilir modelde ayrıca uzunluk ve genişlik denetlendi.
- 222 model ve 4 oda düzeni mevcut. Karakterler ve çevre tasarımı devam edecek. Yeni araçlar henüz oyunda denenmedi.

### 16 Aralık 2026 • İlk sekiz karakter görünümü
Depodaki Quaternius Modular Men/Women ve Universal Animation Library kaynaklarını (CC0, docs/assets/ART_BIBLE.md §10–11) kullandım. İki iskelette sekiz farklı baş, iş kıyafetleri, gündelik giysiler ve takım elbiseler kullanıldı. Her görünümün baş, gövde, ten, saç ve kumaş tarifi tools/design-review/characters.py içindeki looks listesinde.

Blender dosyalarını test-characters.py ile yeniden açarak her birinde dört parçanın aynı iskelete bağlı olduğunu ve 16 klibin korunduğunu doğruladım. Katalog GLB dosyaları sabit pozlu önizlemelerdir. Sekiz görüntüyü inceledim. Hareketlerin görsel denetimi, yeme ve içme pozları ile ek meslek aksesuarları henüz tamamlanmadı.

### 16 Aralık 2026 • Meslek kıyafetleri
- Depodaki Quaternius CC0 iskeletlerini ve modüler giysileri kullanarak professions.ts içindeki 20 kıyafet için görünüm oluşturdum. Şapka, baret, aşçı bonesi, hasır şapka ve siperlikler baş kemiğine, önlük ve cübbe parçaları kalça kemiğine bağlı. Kurye ve temizlik gibi bazı roller ortak gündelik kesimin renklerini kullanıyor.
- İlk incelemede denizci pantolonunun koyu kaldığını gördüm. Blender renk çarpanını düzelttim, önceki iki karakterin pantolonlarını da yeniden dışa aktardım. Son 20 görünümü birlikte inceledim.
- Üretim için Blender ile tools/design-review/uniforms.py, ardından Node ile render.mjs uniforms, test-uniforms.mjs ve catalogue.mjs çalıştırılır. test-characters.py toplam 28 iskeleti denetler. 20 GLB uyarısız geçti. Oturma ve koşma sırasında önlük ile cübbenin bacaklarla kesişmesi henüz sınanmadı.

### 16 Aralık 2026 • Hareket incelemesi
Altı karakterde bekleme, yürüme, koşma, oturma, diz çökerek çalışma ve selamlama kliplerini katalogda oynatılabilir hale getirdim. Kaynaklar mevcut CC0 iskeletlerdeki Quaternius klipleri. Her klipten dört kareyi görsel olarak inceledim. İki ekran genişliğinde tarayıcıda oynatmayı doğruladım. Oturma ve çalışma pozları sahne eşyaları olmadan gösteriliyor.

Tekrar üretmek için `blender -b --factory-startup --python-exit-code 1 -P tools/design-review/motion.py` ve `node tools/design-review/motion.mjs` çalıştırılır. Geçici GLB dosyaları .local/motion altında kalır. Katalog için catalogue.mjs ve test-catalogue.mjs çalıştırılır.

### 16 Aralık 2026 • Elma yeme ve çay içme
Depodaki CC0 mahalle sakininin bekleme hareketi üzerine iki özgün sağ kol ve parmak hareketi hazırladım. Elma ve karton bardak sağ bileğe bağlı. Her döngü 24 kare/sn hızında üç saniye sürüyor. Parmak kavrayışını ve bardağın eğimini önizleme karelerine bakarak düzelttim. Yüz ve çiğneme animasyonu yok, döngüde elmanın biçimi ve içecek miktarı değişmiyor.

Blender ile tools/design-review/gestures.py ve test-gestures.py çalıştırılır. Test iki kaynağı yeniden açarak her karede bilek mesafesini, hareket sürekliliğini, orta karede tahmini ağız hizasını ve döngü sonunda başlangıca dönüşü denetler. Sonra motion.py ve motion.mjs ile iki klip üretilir. Katalogdaki sekiz videoyu iki ekran genişliğinde oynattım.

### 16 Aralık 2026 • Doğa, sokak eşyaları ve geçişler
Mevcut şehir üreticilerinden 19 doğa ve sokak öğesi ile dört geçişi Blender ve GLB olarak inceleme setine aldım. Lambanın direk merkezi ve geçişlerin yol kotu korundu. 23 önizlemeyi görsel olarak kontrol ettim. GLB doğrulaması ve kataloğun iki ekran genişliğindeki testi geçti. Yol, kaldırım ve mahalle yerleşimleri ayrı tasarım işi olarak devam ediyor.

### 16 Aralık 2026 • Yol parçaları
Düz yol, yaya geçidi, T kavşak, dört kollu kavşak ve sokak levhası için Blender kaynakları ve GLB önizlemeleri hazır. Yol genişliği mevcut sınır geçişlerindeki 4,4 metreyi izliyor. Düz yolun 1,35 metrelik kaldırımı görsel inceleme ölçüsü. Kavşaklarda parkur ve araç dönüşleri oyun içinde henüz denenmedi. Beş GLB doğrulandı ve katalog tarayıcı testi geçti.

### 16 Aralık 2026 • Bina gelişimi
Mahalle evinin başlangıç, yenilenmiş ve ayrıntılı cepheleri hazır. Temel 7 × 5 m, çatı 4,3 m ve giriş üç sürümde aynı yerde. Sürüm farkını renk, kepenk, söve ve saksılar gösteriyor. BUILDING_EVOLUTION_SYSTEM.md depoda bulunmadığı için bu üç aşamayı görsel öneri olarak hazırladım. GLB ve katalog denetimleri geçti.

### 16 Aralık 2026 • Arayüz
Katalogdan erişilen bağımsız HTML taslağında cüzdan, ihtiyaçlar, sohbet, envanter, market, banka, görevler ve vardiya yer alıyor. 390 ve 1366 piksel genişlikte panel gezinmesini, yatay taşmayı ve E etkileşim tuşunu tarayıcıda kontrol ettim. Fiyatlar ve oyuncu bilgileri örnek veri. Unity için panel yerleşimi ve durumların eşleştirilmesi set onayından sonra yapılacak.

### 16 Aralık 2026 • Mahalle yerleşimleri
Merkez, konut ve sanayi için 35 × 26 m üzerinde üç sokak düzeni hazırladım. Merkezde banka ve dükkânlar, konutta yeşillik ve bisiklet, sanayide atölye ve yük aracı kullanıldı. Üç Blender dosyası ve GLB kataloğa alındı. Yerleşimler kompozisyon çalışmasıdır, bina ölçeği oyun sahnesindeki ölçüleri temsil etmez.

### 16 Aralık 2026 • Atmosfer ve ses yerleşimi
Merkez mahallesini gündüz, gün batımı ve gece ışığında karşılaştırdım. Güneş alçalırken gölgeler uzuyor. Gece lambalar girişleri ve kaldırımın bir bölümünü aydınlatıyor. Kafe uğultusu, adımlar ve atölye sesi için yerleşim notları mevcut kayıtlarla eşleştirildi. Görüntüler tarayıcıdaki sahne taslağına ait. Ses geçişleri, ışık şiddeti ve efektler oyun içinde sınanmayı bekliyor.
