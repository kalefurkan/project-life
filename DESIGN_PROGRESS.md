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
