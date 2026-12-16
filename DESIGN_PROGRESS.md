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
