# Project Life

Çınar Mahallesi, tarayıcıda çalışan Türkçe bir 3B yaşam simülasyonu prototipi. Deniz Kaya ile mahalleyi keşfet, market kapısına yaklaş ve içeri gir.

## Yerel oyun

Node.js 22.12 veya üzeri, pnpm 11.25 ve WebGL 2 destekli tarayıcı gerekir.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Tarayıcıda `http://localhost:5173` adresini aç. Bağımlılıklar kurulduktan sonra yerel dünya internetsiz açılır. WASD, yön tuşları ve D-pad ile hareket et. Zemine tıklamak veya dokunmak rota oluşturur. E veya etkileşim düğmesi kapıyı kullanır. Shift veya Koş düğmesi hareketi hızlandırır. Tekerlek, iki parmak ve kamera düğmeleri yakınlaştırır. R kamerayı döndürür.

## Hesap ve karakter

PostgreSQL ve Fastify çalışırken oyunun alt menüsündeki **Hesap** düğmesini aç. **Yeni hesap oluştur** ile kaydol, karakterinin adını ve başlangıç kıyafetini seç ve **Mahalleye katıl**. Bir sonraki girişte aynı karakter yüklenir. Karakter oluşturmadan misafir olarak mahalleyi keşfedebilirsin.

## Market ve ihtiyaçlar

Kayıtlı karakter ile markete gir ve **Alışveriş** düğmesini aç. Su, elma ve sandviç cüzdandan ödenir ve çantaya eklenir. Ürünü **Çanta** menüsünden tüket. Bakiye, ürün adedi ve tokluk, su, enerji değerleri yeniden girişte geri yüklenir.

## Banka ve ilk market işi

Kayıtlı karakterle üstteki bakiyeye tıkla. Çınar Bankası menüsünde tutarı girerek cüzdandan bankaya para yatırabilir veya bankadan cüzdana para çekebilirsin.

Marketin içindeki **Alışveriş → Market görevleri** menüsünden raf vardiyasını başlat. Üç ürünü sırayla doğru raflara yerleştir. Altı saniyelik asgari süre dolunca işi tamamla. Vardiya ₺15 ve 10 meslek XP’si kazandırır, tokluk, su ve enerji tüketir. **Son vardiyalar** bölümünde tamamlanan işleri görebilirsin. 20 XP ile **Market görevlisi** olunca **Fiyat etiketi kontrolü** açılır. Katalogla eşleşen üç etiketi seçerek ₺20 ve 15 XP kazanırsın. 60 XP, **Kıdemli market görevlisi** rütbesini açar.

## Kurye

Marketin içindeki **Alışveriş → Kurye siparişleri** menüsünden paketi al. Dışarı çıkınca **Kurye rotası → Motosikletle git** ile adrese sür veya motosiklete binip yön tuşları ve D-pad ile kendin git. Hedefi mini haritadaki turuncu işaret gösterir. **Teslimat noktası** menüsünde motosikletten inip paketi teslim et. Her teslimat ₺24 ve 12 kurye XP’si kazandırır. Açık sipariş sayfa yenilendiğinde korunur.

## Berber

Berber tabelalı dükkânın kapısına yaklaş ve **Berbere gir**. İçeride **Müşteri koltuğu → Müşteriyi karşıla** ile talebi aç. İstenen modeli seç, üç kesim aşamasında doğru aletleri kullan ve **Kesimi bitir**. Hizmet ₺28 ve 14 berber XP’si kazandırır. Açık kesime sayfa yenilemesinden sonra dükkâna dönerek devam edebilirsin.

## Şantiye

Kayıtlı karakterle **Harita → Şantiyeye yürü** seçeneğini kullan. Depoya varınca **Şantiye → Şantiye işine başla** düğmesine bas. Kereste, tuğla ve çimentoyu sırayla depodan alıp yerleştirme alanına taşı. Bir malzeme taşırken hareket yavaşlar. Üçüncü yerleştirme **₺36 ve 18 inşaat XP’si** kazandırır. Açık iş ve eldeki malzeme sayfa yenilendiğinde korunur.

## Şirket

Alt menüdeki **Şirket** düğmesi iş ilanlarını ve şirket yönetimini açar. Karakterler oyun takvimiyle yaşlanır (14 gerçek gün bir karakter yılıdır: 18 yaş yaklaşık 28 gerçek günde; 14 gün hiç oynamayan karakterin yaşlanması durur ve döndüğünde kaybolan zaman geri verilir). 18 yaşında yeterli sermaye ile şirket kurabilir, ilan yayınlayabilir, başvuruları kabul edip çalışan alabilirsin. Ücretler her oyun günü (2 gerçek saat) şirket hesabından çalışanın cüzdanına ödenir. Şirket hesabında ücret rezervi bulunmalıdır.

Geliştirme sunucusu, testler ve yerel altyapı için [TESTING.md](TESTING.md) ve [DEPLOYMENT.md](DEPLOYMENT.md) dosyalarına bak.
