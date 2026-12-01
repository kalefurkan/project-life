# İlerleme — 1 Aralık 2026

## Tamamlanan

- Faz 0 ve Faz 1'in ilk oynanabilir dilimi. Yeni pnpm workspace, strict TypeScript ve yerel React/Vite istemcisi.
- Özgün 3B Çınar Mahallesi. Meydan, park, apartman, market, berber, banka, belediye, ofis, şantiye, yollar, kaldırımlar ve dört gezinen NPC.
- Hareket ve kamera. WASD, yön tuşları, D-pad, zemine dokunarak A* ile rota, koşma, döndürme, tekerlek ve pinch yakınlaştırma. Rapier kinematik çarpışma ve etkileşim mesafesi.
- Market ziyaret görevi ve ayrı iç mekân. HUD, oyun saati, mini harita, yardım ve başlangıç çantası.
- Fastify sağlık uç noktası, PostgreSQL migration ve seed, Redis servisi ve gelecekteki sunucu otoritesi için ortak TypeScript mesaj tipleri.

## Doğrulama

- `pnpm build` geçti. HUD girişi yaklaşık 73 KB, sonradan yüklenen Three.js/Rapier sahnesi yaklaşık 968 KB gzip. Vite büyük sahne paketi uyarısı veriyor.
- `pnpm test` geçti. Dört navigasyon/fizik testi ve Fastify entegrasyon testi.
- `pnpm test:e2e` geçti. 1440 × 960 masaüstü ve 393 × 852 dokunmatik Chromium profilleri, harici ağ istekleri engelliyken yürüyüş, markete giriş/çıkış, görev ve harita akışını doğruladı. `test-results` altındaki mahalle ve market ekran görüntüleri incelendi.
- PostgreSQL ve Redis yerel Docker servisleri sağlıklı. Migration ve seed uygulandı, iki bölge satırı sorgulandı. Redis PING ve Fastify HTTP 200 doğrulandı. Bu makinede Docker Compose eklentisi bulunmadığı için geçici Compose çalıştırılabilir dosyası kullanıldı.
- Yüklü Chrome başsız çalışırken, her ekran boyutunda yaklaşık 3,2 saniyedeki sekiz HUD örneğinin tamamı 60 FPS. Playwright headless shell başlangıç ölçümleri 5 ve 6 FPS. Profiller farklı çalışma koşullarını ölçer. Fiziksel mobil donanım, uzun süreli kare zamanları ve çok oyunculu kapasite ölçülmedi.

## Açık işler

- Prototip yerel ve tek oyunculu. Konum, görev ve HUD değerleri oturum belleğinde. Diğer binalar dış mekânda görülebilir. Yerel ekonomi işlemleri Faz 2'de başlayacak.
- Rapier WASM sahne paketinin büyük bölümünü oluşturuyor. İndirme ve ilk çizim süresini gerçek cihazda ölç.
- Sonraki dilim hesap ve karakter oluşturma, kalıcı kayıt, ihtiyaç ve çift taraflı cüzdan. Colyseus oda doğrulaması, PWA kurulumu ve native paketler yol haritasında.

## Faz 2 — Hesap ve karakter profili

- Misafir girişinin yanına hesap menüsü eklendi. Oyuncu e-posta ve parola ile kayıt olup giriş yapabilir. Her hesap bir karakter yaratabilir. Sunucu yaşı 16 atar. Oyuncu ad ve soyad ile dört kıyafetten birini seçer. Profil adı ve seçilen renk HUD ile 3B karaktere yansır.
- PostgreSQL kullanıcı, karakter, oturum ve hesap denetim kaydını saklar. Oturum süresi yedi gün. Çıkışta oturum iptal edilir. Yazma işlemleri doğrulama, aynı kaynak başlığı ve hesap işlemlerinde deneme sınırlaması kullanır.
- `002_accounts.sql` yerel geliştirme ve ayrı test veritabanına uygulandı. 5173 portundaki Vite sunucusu API proxy ile yeniden başlatıldı. `/api/session` oturumsuz isteğe beklenen 401 yanıtını veriyor.
- `pnpm build`, 6 Vitest testi ve kurulu Chrome ile 4 Playwright senaryosu geçti. Masaüstü ve dokunmatik mobil profillerde kayıt, yenileme, çıkış ve yeniden giriş doğrulandı. Mevcut misafir hareket ve market senaryoları da geçti. Karakter formunun iki ekran görüntüsü incelendi.
- Oyun konumu ve görev ilerlemesi oturum belleğinde kalıyor. Gelir ve envanter yazma işlemleri yok. E-posta doğrulama ve parola kurtarma sonraki hesap iyileştirmeleridir. Sıradaki oynanış işi kalıcı ihtiyaç, envanter ve defter tabanlı cüzdan.

## Faz 2 — Market, envanter, cüzdan ve ihtiyaçlar

- Kayıtlı karaktere bir defa ₺250 başlangıç fonu veriliyor. Marketten su, elma ve sandviç alınabiliyor. Çantadan tüketim tokluk, su ve enerjiye etki ediyor. Bakiye, çanta ve ilk üç ihtiyaç PostgreSQL’de kalıcı. Yeni ve mevcut hesaplar ilk yüklemede aynı kurallarla başlatılır.
- Sunucu ürün fiyatını ve etkisini merkezî katalogdan alıyor. Karakter durumunun kilidi, defter aktarımı ve stok değişikliği tek veritabanı işlemi kullanıyor. Başarılı işlem kimlikleri yeniden gönderildiğinde ikinci tahsilat veya tüketim yapılmıyor.
- `003_life.sql` yerel geliştirme ve test veritabanlarına uygulandı. Test veritabanında 17 transfer karşılaştırıldı. Dengesiz transfer veya defter-cüzdan farkı bulunmadı.
- `pnpm build`, 7 Vitest testi ve 4 masaüstü/mobil Playwright senaryosu geçti. Tarayıcı akışı su satın alma, çantadan tüketme, bakiye ve ihtiyacın yenilemeden sonra korunmasını kapsıyor. Market ekran görüntüsü incelendi. Chrome test açılış ölçümü masaüstünde 55, mobil ekran profilinde 58 FPS. Fiziksel cihaz testi yapılmadı. Vite’ın mevcut sahne paketi boyut uyarısı sürüyor.
- Marketin arayüzü iç mekânda açılıyor. Sunucu konum otoritesi gelene kadar alışveriş API’si fiziksel konum şartı kullanmıyor. İhtiyaçlar bu dilimde tüketimle değişiyor. Sıradaki dilim banka hareketleri ve ilk iş faaliyetine bağlı ihtiyaç değişimleri. Ek ihtiyaçlar, kalıcı görev ilerlemesi ve sunucu otoriteli konum açık.

## Faz 2 — Banka ve ilk market işi

- Cüzdan menüsünden erişilen Çınar Bankası, aynı karakterin cüzdanı ve banka hesabı arasında kuruş hassasiyetinde para yatırma ve çekme yapıyor. Her transferin iki tarafı tek veritabanı işleminde yazılır. Aynı işlem kimliğiyle yinelenen talep tekrar para taşımaz. `004_bank_work.sql` yerel ve test veritabanlarına uygulandı. Önceki karakterlerin banka bakiyesi sıfırdan başlar.
- Marketin **Alışveriş → Raf düzenleme** menüsü altı saniyelik ilk zamanlı işi açıyor. Tamamlama zamanı sunucuda saklanır. Yeterli ihtiyaçla başlatılan iş tamamlandığında ₺15 öder, tokluktan 6, sudan 8 ve enerjiden 3 düşürür. Açık iş ve banka bakiyesi yeniden girişte korunur.
- Entegrasyon testleri erken tamamlama, eşzamanlı ücret alma ve bakiye sınırlarını doğruladı. Test veritabanında banka ve cüzdan bakiyeleriyle defter arasında fark bulunmadı.
- Raf düzenleme bu dilimde zamanlı bir etkileşim. Fiziksel konum kontrolü ve raf yerleştirme mini görevi sonraki iş sistemi diliminde ele alınacak. Sıradaki meslek geliştirmesi etkileşimli raf görevi, vardiya kaydı ve iş deneyimi.
- Son doğrulamada TypeScript/Vite derlemesi, 7 Vitest testi ve 4 Playwright senaryosu geçti. Banka ekranı incelendi. Son başsız Chrome açılış örneği masaüstünde 60, mobil profilde 13 FPS verdi. Bu tek örnek fiziksel cihaz performansını temsil etmez. Sahne paketi boyut uyarısı önceki fazdan sürüyor.

## Faz 3 — Etkileşimli market vardiyası

- Üç ürün vardiya başında sunucuda karıştırılır. Oyuncu sıradaki ürünü doğru rafa yerleştirir. Yanlış raf, eski vardiya kimliği ve aynı ürünü yeni işlemle tekrar yerleştirme reddedilir. Açık vardiya ve ilerleme kalıcıdır.
- Tüm ürünler yerleştiğinde ve altı saniyelik asgari süre dolduğunda vardiya ₺15 ve 10 XP kazandırır. Ücret, XP, ihtiyaç maliyeti ve vardiya kaydı aynı veritabanı işlemiyle güncellenir. Market paneli son beş vardiyayı gösterir.
- Derleme, 7 Vitest testi ve 4 Playwright senaryosu geçti. Masaüstü ve mobil profillerde yanlış ve doğru raf seçimi, ücret, XP ve vardiya geçmişi doğrulandı. Test veritabanında XP ve banka/cüzdan-mutabakat farkı sıfır. Chrome ilk örnekleri 53 FPS masaüstü ve 41 FPS mobil profil. Fiziksel cihaz ölçülmedi.
- Önceki Docker örneği erişilemediği için uygulama ve testler ayrı yerel PostgreSQL 17 veritabanlarıyla, 55433 portunda doğrulandı. 5173 önizlemesi geçici geliştirme veritabanını kullanır. Önceki Docker verileri taşınmadı. Migration, eski sürümden açık bir işi yeni vardiyaya taşıyan test verisiyle doğrulandı. [Yerel PostgreSQL paketi](https://github.com/leinelissen/embedded-postgres)
- Raf seçimi market görev panelinde gerçekleşir. Sunucu fiziksel konumu doğrulamıyor. Sıradaki iş mesleki rütbeler ve ek market görevleri.

## Faz 3 — Market kariyeri ve fiyat etiketi

- Market çırağı 0 XP, market görevlisi 20 XP, kıdemli market görevlisi 60 XP. Panel mevcut rütbeyi ve bir sonraki rütbe için kalan XP’yi gösteriyor. Eşikler ortak oyun konfigürasyonunda.
- Fiyat etiketi kontrolü 20 XP’de açılır. Vardiyada üç etiketi görev başındaki katalogla eşleştir. Yanlış fiyat ilerlemez. Başarılı vardiya ₺20 ve 15 XP verir. Tokluk, su ve enerjiyi azaltır. Geçmişte görev türü ve ücreti görünür.
- `006_market_career.sql` mevcut yerel ve test veritabanlarına uygulandı. Eski vardiyalar raf görevi olarak kalır. Açık fiyat görevinin ürün sırası, katalog fiyatları ve ilerlemesi kaydedilir.
- Sonraki meslek dilimi kurye siparişi alma ve teslimat döngüsüdür.
- TypeScript/Vite derlemesi, 7 Vitest testi ve ilk tam turda 4 Playwright senaryosu geçti. Masaüstü ve mobil akış iki raf vardiyasından sonra rütbe açılmasını, yanlış ve doğru fiyatı, yeni ücreti ve 35 XP’yi doğruladı. Veritabanında XP toplamı ile vardiya ödülleri arasında fark bulunmadı. Başsız Chrome başlangıç örnekleri masaüstünde 64, mobil profilde 62 FPS. Fiziksel mobil cihaz ölçülmedi. Vite sahne paketi uyarısı sürüyor.
- Ekran görüntüsü incelemesinde görev panelinin başlığı aktif göreve bağlandı. Güncellenen başlık ve tam kariyer akışı masaüstü ve mobilde tekrar geçti.

## Faz 3 — Motosikletli kurye

- Çınar Market siparişi, üç dönüşümlü adresten birine atanır. Aktif paket ve adres kaydedilir. Mini harita ve sokaktaki turuncu halka hedefi gösterir. Paket açıkken market vardiyası başlatılamaz.
- Kurye paketi aldıktan sonra dışarıda motosiklete binebilir veya **Motosikletle git** düğmesiyle çarpışmalara uyan otomatik rotayı izleyebilir. Motosiklet 9,6 birim/sn hızla hareket eder. Klavye ve D-pad çalışır. Modelde kask, yük kutusu ve dönen tekerlekler var. Teslimat için istemci hedef yakınlığını ve motosikletten inmeyi arar.
- Sunucu karakter sahipliği, atanmış adres, açık sipariş ve beş saniyelik asgari süreyi doğrular. ₺24, 12 kurye XP’si ve tokluk/su/enerji değişimleri tek işlemde kaydedilir. Sunucu fiziksel konumu veya araç hareketini doğrulamıyor. Motosiklet prototipi yürüyüşteki çarpışma gövdesini kullanır.
- `007_courier.sql` mevcut geçici yerel PostgreSQL geliştirme ve test veritabanlarına uygulandı. Bir sonraki meslek işi berber hizmet döngüsü. Sunucu otoriteli konum ve araç simülasyonu ayrı takip ediliyor.
- TypeScript/Vite derlemesi, 9 Vitest testi ve 6 Playwright senaryosu geçti. Her iki ekran profilinde yeniden yükleme sonrası motosikletle sürüş, inmeden teslimat engeli ve ödeme doğrulandı. Yerel test verisinde kurye XP’si ve defter tutarları eşleşti. Başsız Chrome açılış örnekleri masaüstünde 65, mobil profilde 61 FPS. Fiziksel cihaz ölçülmedi.

## Faz 3 — Çınar Berberi

- Yürünebilir salon, aynalar, çalışma tezgâhları, iki berber koltuğu ve oturan NPC eklendi. Mahallede berber kapısı ve market kapısı ayrı geçişler kullanır.
- **Müşteri koltuğu** üç dönüşümlü NPC talebi sunar. Oyuncu doğru modeli seçer ve kesim için doğru sırayla üç alet kullanır. Yanlış seçim ilerletmez. Açık hizmet sayfa yenilendiğinde ve dükkâna tekrar girildiğinde kaldığı adımdan devam eder.
- Tamamlanan hizmet ₺28 ve 14 berber XP’si verir. Tokluk, su ve enerji maliyetleri ücretle aynı veritabanı işlemiyle kaydedilir. Karakter başına yalnızca bir meslek işi açık kalabilir. Fiziksel konum denetimi istemcide yapılır. Saç kesimi alet seçimine dayalı bir panel mini oyunudur.
- `008_barber.sql` mevcut yerel PostgreSQL geliştirme ve test veritabanlarına uygulandı. Sıradaki meslek dilimi inşaatta malzeme taşıma ve yerleştirmedir.
- Son derleme ve 11 Vitest testi geçti. Sekiz Playwright senaryosu doğrulandı. İlk turda HMR ile kapanan masaüstü market akışı ayrı çalıştırmada geçti. Berber akışı iki ekran profilinde de yenileme sonrası kaydedilen alet adımına döndü. Test verisinde berber XP’si ve defter tutarları arasında fark yok. Başsız Chrome açılış örnekleri iki profilde 63 FPS. Fiziksel cihaz testi yapılmadı.

## GitHub yayını

- Kaynak kodu, SQL migration zinciri, testler ve proje belgeleri yeni GitHub reposu için hazırlandı. GitHub Pages derlemesi hesap ve meslek API çağrıları olmadan mahalle ile dükkân önizlemesini sunar.
- Statik çıktı ile yerel Fastify ve PostgreSQL geliştirme ortamı aynı kaynak ağacında bulunur.

## Faz 3 — Şantiye malzeme taşıma

- Kayıtlı karakter haritadan depoya yürüyebilir. İş açıkken kereste, tuğla ve çimento sırayla alınır ve şantiyenin işaretli alanında bırakılır. Yük karakterin önünde görünür ve hareket hızı düşer. Açık iş ve yük sayfa yenilemesinden sonra geri yüklenir.
- Üçüncü yerleştirme ₺36 ve 18 inşaat XP’si verir. Sunucu malzeme sırasını, her taşımanın asgari süresini ve tek seferlik ödülü doğrular. Fiziksel yakınlık istemcide denetlenir.
- `009_construction.sql` yerel geliştirme ve test veritabanlarına uygulandı. Pages derlemesi, 13 Vitest testi ve şantiye için masaüstü ve mobil Playwright geçti. İki tarayıcı profili de ilk yükü yenilemeden sonra taşıyıp üç yerleştirmeyi tamamladı.
- Pages önizlemesine şantiye rotası ve çevre ayrıntıları girer. Ücretli görev yerel Fastify ve PostgreSQL ile çalışır. Sıradaki meslek dilimi ofis çalışanı.

## Faz 3 — Çınar Ofis vardiyası

- Ofis binası artık haritadan rota çizilerek girilebilen, çalışma masaları ve belge arşivi olan ayrı bir iç mekâna sahip. Masaüstü ve dokunmatik kontrolleri ortak portal akışını kullanıyor.
- Ofis stajyeri üç gelen evrakı mali işler, insan kaynakları ve yönetim klasörlerine sıralıyor. 12 XP'de personel kayıtları arşivleme vardiyası açılıyor. Her iki iş de belge türü/klasör eşleşmesini, adımları ve asgari vardiya süresini sunucuda denetliyor.
- Vardiya, ilerleme, rütbe XP'si, ihtiyaç maliyeti ve çift taraflı ücret defteri PostgreSQL'de kalıcı. Aynı istek tekrar ödül vermez; açık bir meslek işi varken ofis vardiyası açılamaz. `010_office.sql` yerel geliştirme ve test veritabanlarına uygulandı.
- Derleme ve dünya/API kuralları doğrulandı. Sunucu entegrasyon testi yanlış klasör, idempotency, açık iş kilidi, erken bitirme reddi ve rütbe açılmasını kapsıyor. Playwright masaüstü ile mobil Chromium'da ofise giriş, evrak sınıflandırma, ücret/XP ve çıkışı geçti.
- Sıradaki meslek dilimi restoran çalışanı için ilk görev döngüsü.
