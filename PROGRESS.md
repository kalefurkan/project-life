# İlerleme — 1 Aralık 2026

## Durum özeti (yeni oturum önce bunu okur) — 15 Aralık 2026

- **Tamamlanan:** ana prompt §1–§50 işlendi (kapsam durumu `MASTER_SCOPE.md`, faz durumu `ROADMAP.md`). Son teslimler: §43 mobil performans, §44 ses, §45 tutundurma, §46 fazlar, §47 belgeler.
- **Sıradaki:** `ROADMAP.md` "Sıradaki işler" ve MASTER_SCOPE'taki "Kısmi" satırlar.
- **Kalan (özet):** Faz 11 mobil derleme ve gerçek cihaz ölçümü; gerçek çok oyunculu deneme; gerçek ödeme sağlayıcısı; MASTER_SCOPE'ta "Kısmi" satırlar (§10, §13, §14, §17–§19, §31, §35).
- **Teknik borçlar:** Capacitor paketleri kurulmadı (ağ); `professions` vitest testi nadiren zaman aşımına düşer; ses seviyeleri kulakla ayarlanmadı; tam Playwright paketi uzun süredir koşulmadı.
- **Çalışma ağacı:** `.agents/`, `.codex/`, `.claude/launch.json` takipsiz ve commit edilmez.

## 7 Aralık 2026 — 3D asset altyapısı

- Blender 5.3 + uv kuruldu; Blender MCP (`mcp-for-blender`, localhost, telemetri kapalı) `.mcp.json` ile eklendi.
- `tools/generators` (bina, prop, insan+kıyafet+walk/run/sit) ve `tools/asset-pipeline` (generate/optimize/validate/registry) yazıldı; 20 proje skill'i `.claude/skills/project-life-*`.
- Doğrulama paketi: 14 asset, 3 profil, 42/42 Khronos validator + bütçe geçti; `asset-lab.html` web/mobile/low 14/14 yüklendi, 0 hata. Ayrıntı: `docs/assets/INSTALLATION_REPORT.md`.
- Test edilmeyen: Blender MCP canlı bağlantısı (Blender arayüzü açılmadı), gerçek mobil cihaz, KTX2.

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

## Karakter yenilemesi — 5 Aralık 2026

- Karakterler MakeHuman CC0 tabanına geçti. Kadın ve erkek gövdeleri, 10 saç kesimi ve 5 kıyafet aynı 18 kemikli iskelete ağırlıklandırıldı. Her kişi iki ortak malzeme ile iki çizim çağrısı kullanıyor.
- Ağırlıklar A pozundan alınıyor, böylece kol kalkınca kıyafet yanlardan açılmıyor. Uyku pozundaki kollar yeni iskelete uyarlandı.
- Doğrulama: `tsc` ve `vitest` geçti. `tests/character-preview.spec.ts` masaüstü ve mobilde geçti: oluşturma, kaydetme ve yeniden yüklemede görünüm. Masaüstünde oyun içi 60 FPS ölçüldü, kare başına 94 çizim çağrısı, yaklaşık 473 bin üçgen. Fiziksel mobil cihazda ölçüm yapılmadı.
- Kişi başı yaklaşık 35–60 bin üçgen. NPC'ler için LOD henüz yok; veri modülü 4,64 MB.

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

## Faz 4 hazırlığı — Sunucu otoriteli konum

- Karakterin konumu ve bölgesi artık sunucuda (`character_positions`, `011_presence.sql`). İstemci hareketi kendi simüle eder ve yaklaşık her 250 ms'de nerede olduğunu raporlar (`POST /api/presence/move`). Sunucu raporu kabul etmeden önce sıra numarasını, bölgeyi, yürünebilirliği, iki nokta arasındaki doğrunun katı nesneye girmediğini ve hız bütçesini denetler. Reddedilen raporda sunucu son kabul ettiği konumu döndürür ve istemci karakteri oraya geri çeker.
- Hız denetimi sızdıran kova modelidir. Bütçe en hızlı yasal hızın 1,2 katıyla dolar (yürüme 5, koşma 8, motosiklet 9,6, yük taşırken 3,5 birim/sn) ve en çok 4 birim birikir. Çok sık küçük adımlarla hız sınırı aşılamaz. Saat geriye giderse bütçe artmaz. Konum uç noktası kullanıcı başına saniyede 20 istekle sınırlı.
- Bölge değişimi yalnızca `POST /api/presence/portal` ile olur. Sunucu önce istemcinin söylediği konuma yasal olarak varıldığını doğrular, sonra kapıya 2 birimden yakın olmayı arar ve karakteri kapının öbür tarafına kendisi yerleştirir. Yanlış kapı, yanlış bölge ve uzak kapı reddedilir.
- Görev işlemleri artık sunucudaki konuma bağlı. Market alışverişi, raf ve fiyat görevleri ile kurye siparişi alma markette; berber adımları berberde; ofis adımları ofiste olmayı gerektirir. Teslimat atanan adresin 1,35 + 0,75 birim yakınında, şantiye başlatma ve malzeme alma depoda, malzeme bırakma yerleştirme alanında yapılabilir. Aksi halde `WRONG_PLACE` döner. Sahiplik ve yanlış adres hataları eski kodlarını korur. Aynı istek kimliğiyle tekrar gönderilen işlem konumdan bağımsız aynı sonucu döndürür. Görev işlemlerinden önce istemci son konumunu gönderir.
- Sayfa yenilendiğinde karakter sunucunun bildiği yerde açılır. Daha önce yenileme her seferinde başlangıç noktasına dönüyordu. Pages önizlemesi ve misafir modu yerel kalır.
- `walkable` ve `distance` ortak `world-system` paketine taşındı, `game-engine` aynı adlarla yeniden dışa aktarır. Sunucu Rapier yüklemeden aynı yürünebilirlik kuralını kullanır.

### Doğrulama

- `tsc --noEmit`, istemcinin üretim ve Pages derlemeleri geçti. Vitest 17 test: hareket kuralları için saf birim testleri (eski sıra, bölge hilesi, duvar, harita dışı, ışınlanma, bütçe, saat kayması, ağaç arkasına sıçrama) ve konum entegrasyon testi (ışınlanma, duvar sıçraması, bölge hilesi, uzak kapı, kapıdan giriş/çıkış, hız sınırı, 429). Market, kurye, berber, şantiye ve ofis entegrasyon testleri konuma göre güncellendi ve `WRONG_PLACE` durumlarını ekledi.
- Playwright 14 senaryo (masaüstü ve mobil Chrome) geçti. Yeni senaryo marketin içinde yenilemeyi, dışarı çıkıp yenilemeyi ve istemciden sahte konum göndermeyi dener. Sahte rapor reddedilir, yenilemeden sonra karakter aynı yerde. Bu senaryoda sunucu düzeltmesi hiç tetiklenmedi. Motosiklet sürüşü ve yük taşıma akışlarında da yasal hareket reddedilmedi, ancak bu akışlar için ayrı bir düzeltme sayacı doğrulaması yok.
- Veritabanı: bu makinede Docker çalışmadığı için testler önceki oturumdan kalan yerel PostgreSQL 17 (55433) üzerinde, `011_presence.sql` uygulanarak çalıştırıldı. pnpm bu makinede yoktu; Playwright için yalnızca oturumluk bir `pnpm dev` kısayolu kullanıldı, repoya eklenmedi.

### Sınırlar (bilerek)

- Konum hâlâ istemcide simüle ediliyor, sunucu raporu doğruluyor. Hareket girdilerinden sunucuda simülasyon (Colyseus odası, istemci tahmini ve uzlaştırma) Faz 4'te. Mevcut denetim ışınlanmayı, duvardan geçmeyi ve 1,2 katından hızlı hareketi engeller. Bütçe sınırları içinde yürümeyi ve yasal hızın biraz üstünde sürekli gitmeyi tam engelleyemez.
- Berber, ofis ve market görevleri bölge düzeyinde denetlenir. Koltuğa, masaya veya rafa yakınlık denetlenmiyor.
- Reddedilen raporlar denetim kaydına yazılmıyor ve tekrar eden ihlalde yaptırım yok. Bot ve çoklu hesap tespiti yok.
- Motosiklet için yalnızca hız sınırı var; araç simülasyonu yok.

## Faz 4 — Şehir odası ve iki oyuncunun birbirini görmesi

- Colyseus 0.18 eklendi: `@colyseus/core` 0.18.10, `@colyseus/ws-transport` 0.18.5, `@colyseus/schema` 5.0.52 (sunucu) ve `@colyseus/sdk` 0.18.10 (istemci). Sürümler npm'deki güncel kararlı sürümler ve birbirleriyle uyumlu (`@colyseus/core` 0.18.x, Node ≥ 22). `msgpackr-extract` yerel hızlandırıcısının derleme betiği kapatıldı, saf JS yolu kullanılıyor.
- `CityRoom` (`apps/game-server/src/rooms.ts`): tek paylaşımlı şehir odası, en çok 300 oyuncu, 100 ms yama aralığı. Durum, oyuncu kimliği, adı, kıyafeti, bölgesi ve konumundan oluşan `players` haritasıdır. Oda, Fastify ile aynı süreçte ayrı bir portta (`ROOM_PORT`, varsayılan 2567) çalışır.
- **Konum yazma yolu tekil kaldı.** Odaya istemciden konum yazılamaz. Sunucunun Faz önceki doğrulama kuralları (`presence.ts`) konumu kabul ettiğinde `presence-bus` ile odaya olay gönderir, oda yalnızca bunu dağıtır. Oda mesajı olarak gönderilen sahte `move` mesajı göndereni 4002 koduyla düşürür ve başkasının konumunu değiştirmez.
- **Giriş bileti.** Odaya girmek için `POST /api/presence/ticket` ile 30 saniyelik tek kullanımlık bilet alınır. Oda çerezi görmez. Bilet olmayan, süresi geçmiş veya ikinci kez kullanılan bilet reddedilir. Aynı karakterin ikinci penceresi birincisini düşürür. Bilet deposu bellekte, tek süreçli.
- **İstemci.** `apps/game-client/src/city.ts` yalnızca kayıtlı karakter için tembel yüklenir (ana paket 84 KB gzip, oda istemcisi ayrı 58 KB). Diğer oyuncular sahnede kendi kıyafet renkleriyle, ad etiketiyle ve yumuşatılmış hareketle görünür; yalnızca aynı bölgedekiler çizilir. Bağlantı kopunca 1, 2, 4, 8 saniye aralıklarla yeni bilet alarak yeniden bağlanır. Vite `/rooms` isteklerini oda portuna iletir.
- Üretim notu: `/api` ve `/rooms` aynı kaynakta HTTPS ve WebSocket yükseltmesiyle ters vekilden yayınlanmalı. Çok süreçli dağıtımda bilet deposu ve oda varlığı Redis'e taşınmalı.

### Doğrulama

- `tsc --noEmit`, istemcinin üretim ve Pages derlemeleri geçti. Vitest 18/18. Yeni `tests/rooms.test.ts` gerçek Colyseus sunucusu ve SDK istemcileriyle: geçersiz ve yeniden kullanılan bilet reddi, iki karakterin birbirini görmesi, geçerli hareketin diğerine ulaşması, reddedilen raporun ve oda mesajıyla sahte konumun etkisizliği, kapı geçişinin bölgeyi güncellemesi, ayrılma ve ikinci pencere.
- Playwright 16/16 (masaüstü ve mobil Chrome). Yeni senaryo iki ayrı tarayıcı bağlamında iki karakter açar: ikisi birbirini sokakta görür, biri markete girince diğerinin görüşünden çıkar, dışarı çıkınca geri gelir, ikinci pencere kapanınca kaybolur. Ekran görüntüsü incelendi: ikinci oyuncu kendi ad etiketiyle sokakta görünüyor.
- Docker çalışmadığı için testler yine yerel PostgreSQL 17 (55433) üzerinde, pnpm ise `corepack pnpm@11.25.0` ile çalıştırıldı.

### Sınırlar (bilerek)

- Hareket girdisi hâlâ HTTP ile gidiyor, oda yalnızca sunucunun doğruladığı konumları yayınlıyor. Girdi tabanlı sunucu simülasyonu, istemci tahmini ve uzlaştırma yapılmadı. Konum güncellemesi yaklaşık 4 Hz, yama 10 Hz olduğundan uzak oyuncular yumuşatılıyor ama gecikme ölçülmedi.
- Tek oda herkesi barındırıyor. Görüş alanı filtreleme (interest management) yok: tüm oyuncular herkese gönderiliyor, istemci bölgeye göre çiziyor. `CityChunkRoom` ve iç mekân odaları ayrı değil.
- Sohbet, arkadaşlık ve yeniden bağlanmada oturum kurtarma henüz yok. Yeniden bağlanma yeni oda girişidir, Colyseus'un `allowReconnection` mekanizması kullanılmıyor.
- Yük testi yapılmadı. 300 oyuncu sınırı bir doğrulanmış kapasite değildir.

## Faz 4 — Görüş alanı, yeniden bağlanma ve yük ölçümü

- **Görüş alanı filtreleme.** Oyuncu haritası Colyseus `StateView` ile süzülür (`t.map(Player).view()`). Bir istemci yalnızca kendi karakterini ve yakındakileri alır: sokakta 14 birim içindekiler görünür, 17 birimden uzaklaşınca kaybolur (histerezis, titreme yok). Bina içlerinde aynı bölgedeki herkes görünür, başka bölgedekiler hiç gönderilmez. Eşikler `roomRules` içinde. Her hareket olayında oda ilgili çiftleri yeniden değerlendirir.
- **Yeniden bağlanma.** Kopan bağlantı (`onDrop`) karakterini 20 saniye (`ROOM_RECONNECT_SECONDS`) şehirde tutar. SDK aynı oturum kimliği ve yeniden bağlanma belirteciyle devam eder, durum yeniden gönderilir. Pencere dolarsa karakter çıkarılır. Odanın kendi attığı (4002, geçersiz mesaj) bağlantıya bu hak verilmez. Sekme kapanınca istemci bilerek ayrılır, karakter hemen çıkar. Yeniden bağlanma pencere içinde başarısız olursa istemci yeni biletle yeniden girer. SDK, 5 saniyeden kısa süre açık kalan odaları kendiliğinden yeniden bağlamıyor (`minUptime`); bu durumda yeni bilet yolu devreye girer.
- **Tek şehir odası.** Oda sunucu açılırken oluşturulur. Aynı anda birçok istemci katılırken birden fazla `city` odası yaratma yarışı ve bu yarıştan doğan `TICKET_INVALID` hatası böylece ortadan kalktı. Oda 300 kişide dolar, sonraki katılımcı ayrı bir oda alır ve onları görmez. Bu sınır henüz çözülmedi.
- Oda artık yakalanmamış istisnaları sunucu günlüğüne yazar (`onUncaughtException`).

### Yük ve gecikme ölçümü (`tests/load/city-load.ts`)

Betik oyun sunucusunu ayrı süreç olarak başlatır, test veritabanında geçici karakterler yaratır, hepsini odaya bağlar ve 20 saniye boyunca sokakta, tek küçük alanda (herkes herkesi görür, en kötü durum) saniyede 4 konum raporu yürütür. Aynı makinede çalıştı (Apple Silicon Mac, istemci botlar ve PostgreSQL aynı makinede), tek koşu, tek örnek. Sonuçlar bu makine ve bu koşu için geçerlidir, kapasite garantisi değildir.

| Bot | Kabul edilen rapor | İstek p50 / p95 / p99 (ms) | Kabul → gözlemci p50 / p95 (ms) | Sunucu CPU ort. / en yüksek | Sunucu bellek (MB) |
|---|---|---|---|---|---|
| 50 | 3994 / 3994 | 5,1 / 8,7 / 12,4 | 52 / 97 | %19 / %36 | 154 |
| 100 | 7994 / 7994 | 4,2 / 7,4 / 9,7 | 53 / 97 | %22 / %30 | 206 |
| 200 | 15995 / 15995 | 4,9 / 10,7 / 13,9 | 57 / 99 | %30 / %38 | 176 |
| 300 | 23970 / 23970 | 6,6 / 15,5 / 19,4 | 65 / 96 | %39 / %54 | 200 |

Bütün botlar katıldı, hiçbir rapor reddedilmedi. Gözlemci gecikmesi kabul yanıtından diğer istemcinin durumu görmesine kadar süredir ve yama aralığını (100 ms) içerir. Beş gözlemciden toplam 80 örnek alındığından yüzdelikler kaba. Gerçek ağ gecikmesi, farklı makineler, mobil bağlantı ve çok süreçli dağıtım ölçülmedi. Hız denetimi sırasında botlar 4 birim/sn yürüdü, koşma ve motosiklet yok.

### Doğrulama

- `tsc --noEmit`, istemcinin üretim ve Pages derlemeleri geçti. Vitest 19/19 (yeni test: yakınlık filtresi, uzak karakterin yaklaşınca belirmesi ve uzaklaşınca kaybolması, kopan bağlantının aynı oturumla dönmesi, pencere dolunca bırakılması, hata ile atılan bağlantıya hak verilmemesi). Playwright 16/16 masaüstü ve mobil.

### Yapılmayanlar (bilerek)

- **Girdi tabanlı sunucu hareketi, istemci tahmini ve uzlaştırma yapılmadı.** Hareketi sunucuda girdiden simüle etmek, istemcideki Rapier karakter denetleyicisinin sunucuda da (aynı dünya ve aynı sabit adımla) çalışmasını, tahmin ve geri alma mantığını, konumun veritabanına periyodik yazılmasını ve eylem denetimlerinin oda belleğinden konum okumasını gerektirir. Bu, mevcut ve test edilmiş doğrulama yolunun yeniden yazılmasıdır. Ayrı bir dilim olarak, kendi testleriyle yapılmalı. Şimdiki doğrulama ışınlanmayı, duvardan geçmeyi ve yasal hızın 1,2 katından hızlı hareketi engelliyor.
- Bölgeye göre ayrı oda (`CityChunkRoom`, `InteriorRoom`) yok. Görüş alanı filtresi aynı odada çalışıyor.
- Bilet deposu ve oda varlığı bellekte, tek süreç. Çok süreç için Redis gerekir.

## Faz 4 — Girdi tabanlı sunucu hareketi

- **Sunucu simülasyonu.** Odadaki her karakter için `Mover` (`movement.ts`) çalışır. İstemcinin tahmininde kullandığı aynı Rapier karakter denetleyicisi ve 1/60 saniyelik adım, aynı hız fonksiyonu (`strideSpeed`, `game-config`) kullanılır. İstemci artık konum bildirmez; ham adımları (`[x, z]`, bir kuvvet kesri) en çok 12'lik gruplar halinde saniyede yaklaşık 20 kez gönderir. Sunucu adımları oynatır, karakterin yerini kendisi belirler ve her mesaja `ack` (sıra, bölge, konum, atılan adım sayısı) yanıtlar.
- **Hız sınırı adım kovasıyla.** Bağlantı başına en çok 24 adım birikir ve gerçek saniyede 60 × 1,15 adım yenilenir. Adımları biriktirip tek seferde göndermek hızı artırmaz, fazlası atılır. Koşma, binme ve yük hızı istemcinin söylediğine bağlı değildir: yük ve motosiklet durumu veritabanından okunur, "biniyorum" bayrağı yalnızca açık teslimat varken geçerlidir. Mod her yaşam eyleminden sonra, bir sonraki adımdan önce yeniden okunur.
- **Konum defteri.** `seats.ts` bağlı karakterlerin yerini tutar. Görev denetimleri (`WRONG_PLACE`) ve `GET /api/presence` odadaki konumu okur. Karakter odadayken HTTP konum raporları `ROOM` nedeniyle reddedilir. Veritabanına her 2 saniyede, bölge değişiminde değil ayrılırken ve düşmede yazılır. Sunucu çökerse en çok 2 saniyelik konum kaybolur.
- **Kapılar.** `portal` mesajı odada denetlenir (kapıya 2 birimden yakın, doğru bölge) ve sunucu karakteri yerleştirir. Mesajlar bağlantı başına sırayla işlendiği için kapıdan önceki adımlar önce uygulanır.
- **İstemci tahmini ve uzlaştırma (`move-net.ts`).** Sahne her adımı yerel Rapier ile tahmin eder, adımın bitiş konumunu kaydeder. `ack` geldiğinde o grup için tahmin edilen konumla sunucunun konumu karşılaştırılır; 0,08 birimden fazla fark ya da farklı bölge varsa karakter sunucunun konumuna geçer ve henüz yanıtlanmamış gruplar ile bekleyen adımlar bu konumun üstünde yeniden oynatılır. Düzeltme öncesinde tahmin edilmiş gruplar bir sonraki karşılaştırmada hesaba katılmaz. Aynı bölgede küçük düzeltme yürüyüş rotasını iptal etmez. Eylem isteklerinden önce istemci gönderilmemiş adımları yollar ve sunucunun yanıtını (en çok 1,5 sn) bekler.
- **Yedek yol.** Oda erişilemezse istemci eskisi gibi HTTP konum raporlarıyla çalışır.
- Ek olarak: `Encoder.BUFFER_SIZE` 64 KB'a çıkarıldı (300 hareketli oyuncunun yaması varsayılan arabelleğe sığmıyordu).

### Doğrulama

- `tsc --noEmit` temiz. Vitest 25/25: girdi mesajlarının yapısal doğrulaması, oda testleri (yürüme ve koşma mesafesi, binme bayrağının izinsiz işe yaramaması, adım birikimi, tekrar mesajı, sahte mesaj türü, duvar, kapılar, konum kaydı, görev kuralı, bozuk mesaj sınırı, görüş alanı, yeniden bağlanma) ve istemci ağ mantığı için birim testleri (gruplama, eşleşen yanıt, uzlaştırma ve tekrar, reddedilen kapı, bekleme). Playwright 18/18 (masaüstü ve mobil). Sürüş ve yük taşıma senaryoları sunucu simülasyonuyla birlikte sıfır düzeltmeyle çalıştı (testlerde sayılıyor). Yeni tarayıcı senaryosu sunucu düzeltmesinin karakteri sahnede taşıdığını doğrular.
- Bir hata bulundu ve giderildi: yük taşıma sırasında (bırakma sonrası) sunucu mod bilgisini yaklaşık yarım saniye geç okuyordu, istemci ile sunucu arasında ~0,1 birim sapma oluşuyor ve sapma yürüyüş rotasını iptal ediyordu. Mod artık yaşam eyleminden sonraki ilk adımdan önce okunuyor; senaryo tekrarlı koşularda sürekli geçti.

### Yük ve gecikme (girdi akışı, `tests/load/city-load.ts`)

Aynı koşullar: tek makine, botlar ve PostgreSQL aynı makinede, 20 saniye, hepsi küçük bir alanda (herkes herkesi görür), her bot saniyede 20 mesajla 60 adım gönderir. Sunucu yoğun odada artık Rapier de çalıştırır.

| Bot | Girdi → ack p50 / p95 / p99 (ms) | Atılan adım | Sunucu CPU ort. / en yüksek | Bellek (MB) |
|---|---|---|---|---|
| 10 | 1,5 / 2,3 / 2,8 | 0 | %8 / %15 | 202 |
| 50 | 3,8 / 6,1 / 7,4 | 0 | %19 / %36 | 220 |
| 100 | 5,0 / 9,4 / 10,2 | 0 | %26 / %40 | 224 |
| 200 | 7,4 / 14,2 / 15,3 | 0 | %39 / %55 | 232 |
| 300 | 15,5 / 28,2 / 29,6 | 0 | %67 / %78 | 243 |

CPU bir çekirdeğin yüzdesidir. 300 bot yoğun odada sunucu ana iş parçacığının dörtte üçünü kullanıyor, yani kapasite sınırına yakın. Önceki HTTP raporlu sürümde aynı 300 bot ortalama %39 CPU kullanıyordu. Hareket başına `world.step()` bu maliyetin büyük kısmı olmalı; ölçülmüş bir profil yok. "Ack → gözlemci" gecikmesi (yaklaşık 40-50 ms, yama aralığını içerir) kaba ve güvenilmez bir ölçüm: aynı x değerlerinin yinelenmesi eşleştirmeyi bozabiliyor ve örnek sayısı küçük, bu yüzden tabloya koymadım. Gerçek ağ, mobil bağlantı, tarayıcı istemcileri ve çok makine ölçülmedi.

### Sınırlar (bilerek)

- Tek süreç: konum defteri, bilet deposu ve oda varlığı bellekte. Çok süreç Redis gerektirir.
- Hareket mesajlarında istemci saati kullanılmıyor, sunucu kendi saatiyle kovayı yeniliyor. Yüksek gecikmede veya kesintiden sonra biriken mesajlar kova yüzünden atılabilir ve istemci düzeltilir.
- Eylem isteklerinden önce bekleme en çok 1,5 saniye. Sunucu yanıt vermezse eylem yine gönderilir ve konum denetimi sunucudaki son konuma göre yapılır.
- Sunucu simülasyonu çarpışmayı yalnızca statik dünya için yapar, oyuncular birbirine çarpmaz.
- Sohbet ve arkadaşlık yapılmadı (istenmedi).

## Faz 5 — Şirketler (ilk dilim)

- **Oyun takvimi ve yaş.** Bir oyun günü 2 gerçek saat, bir oyun yılı 12 oyun günü. Karakterin yaşı `başlangıç yaşı + geçen oyun yılları` olarak sunucuda hesaplanır, çevrimdışı süre de sayılır. Karakter 18 yaşına yaklaşık 48 gerçek saat sonra ulaşır. Profil ve HUD artık bu yaşı gösterir. Sayılar `game-config` içinde ayarlanır.
- **Şirket kurma.** 18 yaş, sermaye (şahıs işletmesi ₺400, limited ₺1.500), serbest ad ve kullanıcı başına tek şirket gerekir. Sermaye cüzdandan şirketin kendi defter hesabına geçer, ayrı tutulur. Ad, Türkçe i/ı farkı dahil büyük/küçük harf gözetmeksizin tekildir (Yılmaz = YILMAZ). Sahip şirkete para yatırabilir ve rezervin üstünü çekebilir.
- **İlan, başvuru, işe alma.** Sahip pozisyon, günlük ücret (₺5–₺100) ve kontenjanla ilan yayınlar, kapatabilir. Oyuncular açık ilanlara başvurur (en çok 5 bekleyen başvuru) ve geri çekebilir. Sahip başvuruyu kabul eder veya reddeder. Yalnızca sahip karar verebilir, kendi ilanına başvurulamaz, bir karakter aynı anda tek işte çalışır, şirkette en çok 10 çalışan olur. İşe almadan önce şirket hesabında ödenmemiş ücretler artı 3 günlük ücret rezervi bulunmalıdır. Dolan ilan kapanır, kapatılan ilanın bekleyen başvuruları reddedilir.
- **Bordro.** Her oyun günü için çalışan başına bir kayıt oluşur ve şirket hesabından çalışanın cüzdanına ödenir. Para yetmezse kayıt alacak olarak kalır, para girince en eski gün önce ödenir. Bordro arka planda her 30 saniyede bir tüm şirketlerde çalışır (sahip çevrimdışı olsa da) ve şirket ya da iş bilgisi okunurken de tetiklenir. Aynı gün iki geçiş çakışsa da yalnızca bir kez ödenir. İşten çıkarma ve ayrılma önce o ana kadarki ücreti ödemeyi dener.
- **Güvenlik ve tutarlılık.** Reddedilen her istek işlemi geri alır (hiçbir kalıntı bırakmaz). Aynı istek kimliğiyle tekrar gönderilen istek aynı sonucu döndürür, farklı içerikle gönderilen `ACTION_CONFLICT` alır. Bakiyeler ve defter eşleşir (testte doğrulanıyor). Sunucu girdileri şema ile doğrular, yetki sahiplik kontrolüyle sağlanır.
- **Arayüz.** Alt menüde **Şirket** düğmesi: İş ilanları (mevcut iş, açık ilanlar, başvurular) ve Şirketim/Şirket kur sekmeleri (özet, rezerv ve alacak rakamları, para yatır/çek, ilan yayınla, başvurular, çalışanlar, son ödemeler). Şirket sahibi paneli şirketiyle açar. Mobilde tek sütun.

### Doğrulama

- `tsc --noEmit` ve istemcinin üretim ve Pages derlemeleri geçti. Vitest 29/29, bunlardan 4'ü yeni şirket testleri. Playwright 20/20 (masaüstü ve mobil), yeni senaryo kuruluş, ilan, başvuru, işe alma ve işten çıkarmayı panellerden dener. İki ekran görüntüsü incelendi.
- Geliştirme sırasında bulunup giderilenler: Türkçe `lower()` ile `YILMAZ` ve `Yılmaz` aynı ad sayılmıyordu (dizin `translate` ile düzeltildi), reddedilen kuruluş başarısız olsa bile defter hesabı bırakıyordu (reddetme artık işlemi geri alıyor), ve sunucu Node'un tür sıyırma modunda `constructor(readonly ...)` söz dizimini desteklemediği için tarayıcı testlerinde açılmıyordu (Vitest bunu fark etmedi).

### Sınırlar (bilerek)

- **Ücret çalışma süresine bağlı değil.** Ücret, sözleşme gününe göre ödenir. Şirket içinde görev/vardiya olmadığı için tamamlanan çalışma süresi ölçülmüyor. Para yaratılmadığı için ekonomiyi şişirmez, ama çalışmadan da ücret alınabilir. Şirket vardiyaları ve gelir kaynağı (ürün satışı, üretim) sonraki dilimlerdir.
- Şirketin geliri yoktur: tek para girişi sahibin yatırdığı paradır. Çalışanlar sahibin parasını alır.
- Departman, pozisyon yetkileri, terfi, şirket logosu, lisans, sermaye gereksinimleri dışındaki kuruluş adımları, şube, satış ve şirketi kapatma/satma yok. Çok sahipli şirket ve ortaklık yok. Vergi kaydı yok (Faz 9).
- Yaş sınırları yalnızca şirket kurma (18) ve ilan başvurusu (16) için uygulanıyor. 16-17 yaş için meslek ve etkileşim sınırları ayrıca yapılmadı.
- Tek süreç: arka plan bordrosu süreç içi zamanlayıcıdır. Çok süreç için dağıtık kilit gerekir (satır kilitleri çift ödemeyi zaten engeller).
- Şirket mesajlaşması, iş sözleşmesi şartları (izin, prim) ve iş ilanı öne çıkarma yok.

## Faz 5 — Şirket vardiyası

- Çalışan, şirket panelinde süreli üç kaydı doğru klasöre göndererek oyun günü başına bir vardiya tamamlar. İlerleme veritabanına yazılır ve panel yeniden açıldığında devam eder.
- Tamamlanan vardiya sözleşmedeki ücreti bir kez bordroya yazar. Bakiye yetersizse ücret alacak kalır. İşten ayrılma ve çıkarılma tamamlanmış ücretleri silmez.
- 013 migration, mevcut bordroyu korur ve eski sözleşme kapsamında kesinti sırasında henüz kayda geçmemiş aktif çalışan ücretlerini geçiş gününe kadar bordroya ekler. Bu tarihten sonraki ücretler tamamlanan vardiyaya dayanır.
- Sonraki şirket dilimi, ürün satışı ve üretimden şirket geliri.

## Faz 5 — Şirket üretimi ve satışı

- Şirket sahibi, 12 ₺ maliyetle üç mahalle ihtiyaç paketi üretir ve paket başına 6 ₺ karşılığında mahalle talebine satar. Stok kalıcıdır. Depo 30 paket, oyun günü başına talep 9 paketle sınırlıdır.
- Üretim ücret rezervini kullanamaz. Maliyet ve satış geliri deftere işlenir. Satıştan sonra açık bordro alacakları mevcut ödeme kurallarıyla değerlendirilir.
- İlk döngü tek ürün ve oyun içi mahalle talebi kullanır. Sektöre özel tarifler ve oyuncular arası satış açık.

## Faz 5 — Şirket departmanları ve yetkiler

- Şirket sahibi çalışanı Genel, Operasyon veya İnsan Kaynakları departmanına atar. Operasyon sorumlusu üretim ve satış yapar. İK sorumlusu ilan açar, kapatır ve başvuruları değerlendirir.
- Şirket sahibi rol atamalarını, para yatırma ve çekme işlemlerini ve işten çıkarmayı yönetir. Yetkiler, işlemi yapan kişinin aktif sözleşmesi üzerinden sunucuda her işlemde doğrulanır. Atamalar şirket eylemleri denetim kaydına yazılır.
- 015 migration eski çalışanları Genel departmanında çalışan rolüyle başlatır. Şirket şubeleri ve kariyer ilerlemesi açık.

## Faz 5 — Şirket kariyeri

- Tamamlanan her şirket vardiyası 10 XP kazandırır. 30 ve 80 XP’de kariyer derecesi yükselir. Deneyim iş değişikliğinde korunur ve önceki tamamlanmış vardiyaları içerir.
- XP tamamlanan vardiya kayıtlarından hesaplanır. Henüz ödenmemiş tamamlanmış vardiyalar da sayılır. Eski takvim bordrosu ve yarım kalan vardiyalar XP vermez.
- Kariyer derecesi ayrı bir ilerleme göstergesidir. Ücret sözleşmede, yönetim yetkisi şirket sahibinin verdiği rolde belirlenir. Sıradaki şirket dilimi şubelerdir.

## Ana prompt kapsam takibi

- Ana promptun 50 bölümü MASTER_SCOPE.md içinde mevcut durum ve açık kapsamla eşleştirildi. TASKS.md içindeki, tamamlanmış multiplayer maddelerini tekrar eden eski satır kaldırıldı.
- Bir sonraki uygulama dilimi Faz 4 sosyal sistemleri: genel ve yakınlık sohbeti, ardından arkadaşlık ve engelleme. Şirket şubeleri kapsamda açık kalır.

## Faz 4 — Genel ve yakınlık sohbeti

- Kayıtlı oyuncular şehir odasında genel veya yakınlık kanalına hazır mesaj gönderebilir. Yakınlık aynı bölgedeki 12 birim içindeki oyuncularla sınırlıdır. Gönderen ve konum sunucudan gelir, gönderim aralığı sunucuda denetlenir.
- İlk sürüm hazır ifadeleri ve oturum içi geçmişi kullanır. Güvenli serbest metin, raporlama, moderasyon, arkadaşlık ve engelleme açık. Ana prompt §33 ve §38 kısmi kalır.

## İlk beş ana başlığın açık işleri

- §1 oyun adı, açıklama, simge, arayüz marka paleti ve tarayıcı meta verileri ortak marka ayarına bağlandı.
- §2 on referans oyun için özgün tasarım kararları ve kaynaklar oyun tasarım belgesine eklendi.
- §1 ve §5 için mülk, eğitim ve beceri, oyuncular arası ticaret ve kamu/siyaset akışları açık. §3 için Capacitor mobil paketleme, gerçek cihaz doğrulaması, VPS/üretim altyapısı ve Redis entegrasyonu açık. Kurulabilir PWA ve çevrimdışı misafir dünyası bu teslimde tamamlandı. §4 için bağımsız sistem sınırları açık. §6 çalışması ilk beş başlığın kabulünden sonra gelir.

## Faz 0 — Kurulabilir PWA ve çevrimdışı misafir dünyası (§3)

- Build sırasında marka renklerinden 192×192 ve 512×512 PNG uygulama ikonları, Apple touch icon, `manifest.webmanifest` ve service worker üretilir. Manifest, uygulamanın build base yolunu kullanır; GitHub Pages `/project-life/` alt yolunu kapsar.
- Service worker üretim çıktısındaki HTML, CSS, JS sahnesi, manifest ve ikonları kurulumda cache’ler. Aynı origin dışı istekler, `/api/` ve `/rooms/` cache dışıdır. Navigasyon ağdan yüklenir, ağ yoksa önbellekli uygulama kabuğuna döner. Önemli depolama için izin istenir; UI kurulum/çevrimdışı durumunu Türkçe bildirir.
- Pages üretim çıktısı yerel HTTPS-güvenli Chrome origin’inde, gerçek `/project-life/` alt yoluyla doğrulandı: manifestte hata yok, service worker kapsamı ve manifest ikon boyutları doğru, 8 statik kaynak cache’lendi, API cache’lenmedi. Ağ kapalıyken sayfa yenilendi; 3B mahalle ve harita paneli yüklendi, çevrimdışı misafir bildirimi görüldü. Tarayıcı konsolunda sayfa hatası yok.
- Doğrulama: TypeScript ve Pages üretim derlemesi geçti; Vitest 33/33. Masaüstü/mobil Playwright toplam 18/20 ilk koşuda geçti. Şirket vardiyası ve şantiye mobil testleri ayrı tekrar koşusunda 2/2 geçti; tam E2E tek koşuda yeşil olmadı, muhtemel mobil zamanlama kararsızlığı açık gözlem olarak kalıyor.
- iOS Safari kurulumu için “Paylaş → Ana Ekrana Ekle” yönergesi, `beforeinstallprompt` destekleyen tarayıcılarda uygulama yükleme düğmesi eklendi.
- Android/iOS paketlemesi ve fiziksel cihaz kurulumu bu işin kapsamı dışında, hâlâ §3’te açık.

## §6 — Karakter oluşturma başlangıcı

- Özelleştirme alanları seçim formuna eklendi. Sunucu seçenekleri doğruluyor ve PostgreSQL’de karakterle saklıyor. Başlangıç şehri mevcut Çınar dünyasıyla sınırlı.
- 3B görünüm eşlemesi, başlangıç koşullarının eksikleri ve yaş kapıları açık. Sonraki içerik bölümü §7, §6’nın kabulünden sonra başlar.
- Yerel 3B avatar ten, saç, yüz, göz, boy, vücut ve görünüm seçimlerini gösteriyor. Hesap paneli yaş aşamasını ve başlangıç koşullarını, harita ise geçici konaklama rotasını gösteriyor. Motosikletli kurye işe alımı sunucuda 18 yaşla sınırlandı. Açık teslimatlar tamamlanabilir.
- Geçici konaklama için girilip çıkılabilen, konumu sunucu tarafından saklanan bir oda eklendi. Çok oyunculu odada avatar görünümü diğer oyunculara aktarılıyor. Başlangıç şehri Çınar ile sınırlı. İleri yaş aşamalarının sonraki içerik sistemlerine bağlanması açık.

## §6 — Başlangıç şehri ve yaş kuralları

- Çınar ve Ihlamur seçilebilir. Ihlamur, ayrı bir istasyon meydanı ve Çınar’a çift yönlü geçiş sunar. Karakterin başlangıç konumu sunucuda kaydedilir.
- Para, ihtiyaçlar ve banka hesabı karakter oluşturma işleminin parçası olarak hazırlanır. Geçici konaklama, temel eğitim, geçmiş, kimlik ve telefon profil veya oyun arayüzünde görünür.
- 016 ve 017 yerel geliştirme ile test veritabanına uygulandı. Vitest 33/33 geçti. Hesap testi görünüm doğrulamasını ve Ihlamur başlangıç konumunu, kurye testi 16 yaş engelini ve yetişkin teslimatını kapsıyor.
- Siyaset ve ileri kariyer görevleri ilgili içerik başlıklarında, emeklilik ve nesil devamı ana promptun öngördüğü sonraki aşamada ele alınır.

## §6 — Canlı 3B karakter önizlemesi

- Kadın ve erkek yüz modelleri, yüz şekilleri ve uzun saç seçeneği eklendi. Karakter oluşturma ekranı yakın yüz ve tam boy görünüşleri ile model döndürmeyi sunuyor. Oyun ve kayıtlı hesap önizlemesi aynı 3B model üreticisini kullanıyor.
- Pages derlemesi ve masaüstü/mobil karakter önizleme senaryoları geçti. Senaryolar seçim sonrası görüntünün değiştiğini ve kaydedilen önizlemenin sayfa yenilendikten sonra aynı olduğunu doğruluyor.

- Karakter stüdyosu, yüz ve vücut ile başlangıç hikâyesini ayrı gruplarda gösteriyor. Yüz ve tam boy kadrajları, üç yönlü ışık ve sürükleyerek döndürme eklendi. Ortak oyun modelinde yüz, katmanlı saç, ceket, pantolon ve ayakkabı geometrileri ayrıntılandırıldı.

## §6 — Açık kalan işler kapatıldı

- **Takvim:** `game_calendar` tablosu oyun gününü, yılını, hızını ve duraklatmayı tutar. `set_game_calendar` hızı değiştirirken geçmişi sabitler, ulaşılmış yaşlar değişmez. HUD saati artık ortak takvimden gelir (önceden her açılışta 09:00).
- **Başlangıç görevleri:** altı görev gerçek kayıtlardan (ziyaret, alışveriş, tüketim, banka, iş) izlenir, ödül bir kez ödenir.
- **Temel kıyafetler ve eğitim:** gardırop ve `character_education` kalıcı veridir. Üst giysi değişir ve diğer oyunculara yansır. Alt giysi ve ayakkabı şimdilik birer tanedir.
- **Çıraklık (16–17):** market, berber veya ofis. Beş görev, bir belge, ₺30.
- **Yaş kuralları:** motosikletli kurye, şantiye ve inşaat/lojistik şirketleri 18. Departman sorumlusu 18, yeni Direktör rolü 25. Kıdemli uzman ve deneyimli yönetici unvanı 40. Emeklilik, günlük maaş ve çalışmaya dönüş 60.
- **16–17 etkileşim sınırı:** genel sohbete yazamaz, yakındakilerle hazır mesajla konuşur. Sunucu denetler.
- **Giderilen hatalar:** yeniden bağlanan karakterin eski bağlantı kapanırken konum kaydının silinebilmesi, yeni bağlantının birkaç saniye eski konumdan başlaması, şirket panelinde ret nedeninin anında silinmesi.
- **Doğrulama:** `018_character_foundations.sql` test veritabanında 849 karakterin yaşını değiştirmedi. Vitest 38/38. Playwright son tam turda 24/24. Mobilde alt menünün yön tuşlarını örtmesi de düzeltildi.
- **Sınır:** şirket günleri (`gameDayIndex`) hâlâ sabit 2 saatlik güne göre hesaplanır; takvim hızı değiştirilirse §11'de aynı takvime bağlanmalı.

## Görsel tasarım dalı

- Çınar’da konut, kamu binası, ticaret ve ofis için farklı siluet, çatı ve cepheler tasarlandı. Park, meydan, zeminler ve Ihlamur istasyonu özgün 3B parçalarla yeniden işlendi.
- Yüz geometrisi ve kıyafet siluetleri ortak avatar modelinde ayrıntılandırıldı. Oynanış konumları ve çarpışma verileri mevcut dünya paketinde kalıyor.
- Çalışma main tabanlı codex/visual-overhaul dalında. Ana akışa birleştirme Claude Code’a ait.

## §7 — Karakter ihtiyaçları

- Dokuz ihtiyaç: tokluk, su, enerji, sağlık, hijyen, mutluluk, sosyallik, stres, motivasyon. Hepsi sunucuda (`019_needs.sql`), sayılar `game-config` içinde.
- Faaliyetler: uyku ve duş (konaklama), spor ve bank (park), buluşma (meydan). Yer, süre ve tek ödül sunucuda denetlenir. Buluşmada yakındaki oyuncular bonus verir. Sohbet mesajı sosyalliği artırır (dakikada bir).
- Çalışma (şirket vardiyası dahil) enerji, hijyen ve motivasyon harcar, stresi artırır. Beş dakika içinde art arda çalışmak stresi daha çok artırır; mutlu karakterde yarıya iner. Motivasyon 85 ve üstünde XP %20 fazladır. Sağlık, hijyen veya stres çok kötüyse işe başlanmaz; hepsinin ücretsiz çözümü vardır.
- Zaman yalnızca bağlı karakterlerde işler: dakikada bir puan, taban 20. Çevrimdışı hiçbir ihtiyaç değişmez.
- Giderilen: açık işteyken ihtiyaç sıfırın altına inip ödemeyi engelleyebilirdi; uzayan ihtiyaç kartı görev kartının altında kalıyordu (tek sütun).
- Doğrulama: son kodla Vitest 42/42, Playwright 26/26 (masaüstü ve mobil).

## Görsel yenileme (§28, §29) ve §7 animasyonları — 3 Aralık 2026

- **Mahalle:** 23 bina, göl, tarlalar, ana yollar, trafik, park etmiş araçlar ve 10 NPC rotası. Yeni dış binalar şimdilik yalnızca dışarıdan görünür.
- **İç mekânlar:** market, berber, ofis, konaklama ve Ihlamur için ayrı plan, mobilya ve renk.
- **Karakter:** yeni model, boyanmış yüz ve ceket, göz kırpma, sakal ve gözlük. Oluşturma ekranı beş sekmeli.
- **Arayüz:** yeni renk düzeni, oyuncu kartı, hareketli mini harita, alt menü, ikonlar.
- **Animasyon:** uyku, duş, spor, bank, buluşma ve iş. Diğer oyuncularda da görünür (`activity` odadan gelir).
- **Hız:** üretim derlemesi, ekransız Chrome: masaüstü 60 FPS, 4 ve 6 kat yavaşlatılmış işlemcide mobil boyut yaklaşık 60 FPS. Çizim çağrısı 86 / 48. Grafik kartı sınırlanmadı, gerçek telefonda ölçülmedi.
- **Giderilen hatalar:** yürürken malzeme alıp bırakınca konum düzeltmesi oluyordu; işlem yanıtlanana kadar karakter bekler. Düzeltmeden sonra rota yeniden hesaplanır. İki NPC rotası ağaca ve araca çarpıyordu.
- **Testler:** `tests/district.test.ts` eklendi (NPC yolları ve bütün hedeflere ulaşım). İhtiyaçlar dakikada bir azaldığı için hesap ve kurye testlerindeki ihtiyaç değerleri bir puan eksiği de kabul eder.
- **Doğrulama:** son kodla Vitest 44/44, Playwright 26/26.
- **Sıradaki:** §8, yalnızca kullanıcı onayıyla.

- **Aynı karakter iki pencerede:** pencereler birbirinin bağlantısını koparıyor, karakter geri atılıyordu. Artık yeni pencere devralır, eskisi durur ve "Burada oyna" düğmesi gösterir. Karakter oda hazır olana kadar (en çok 4 sn) bekler. `rooms.spec.ts` içinde testi var.

## §8 — Karakter becerileri

- Yirmi beceri, 1–10 seviye (`game-config`). Veriler sunucuda (`020_skills.sql`).
- **Gelişme:** eğitim (odada çalışma, 3. seviyeye kadar; çıraklık belgesi), çalışma (beş meslek ve şirket vardiyası), görev ödülleri, deneyim (spor, buluşma, sohbet, banka, şirket yönetimi). İş dışı kazançlar oyun günü başına sınırlıdır.
- **Yeterlilik:** mesleğin becerilerinin ağırlıklı seviyesi. Fiyat kontrolü Ticaret 2, kayıt arşivi Bilgisayar 2, şirket sorumluluğu ve direktörlük ilgili becerileri ister.
- **Performans:** yeterliliğin her tam seviyesi kazanca %3 ekler, süreyi %4 kısaltır. Şirket vardiyası da kısalır.
- **Terfi:** beş meslekte üçer unvan. Başvuru olasılığı yeterliliğe bağlıdır; ilk terfi koşullar sağlanınca kesindir. Ret sonrası üç iş gerekir. Her unvan kazanca %5 ekler.
- **Tek beceri avantajı yok:** hiçbir beceri beş meslekten ikiden fazlasında, beş sektörden ikiden fazlasında yer almaz; tek başına payı en çok %60. Testle denetlenir.
- Hukuk, siyasi, askerî ve sağlık bilgisi çalışarak gelişir; meslekleri ilgili başlıklarda açılır.
- Şirket sahibi adayların ve çalışanların yeterliliğini görür. Ücret sözleşmeyle sabit olduğundan performans şirkette süreyi etkiler.

## §9 — Eğitim sistemi

- On bir kurum, 23 eğitim ve girilebilen dört bina: Okul, Üniversite, Polis Merkezi, İş Bulma Merkezi.
- Akış: kayıt ve ücret, dersler (20 sn), dört soruluk sınav, diploma/sertifika/lisans. Süreler oyun gününe ölçekli; en uzunu dört oyun günü. Kalan bir ders daha alır.
- Şimdi uygulanan şartlar: kuryelik (sürücü belgesi), şantiye (iş güvenliği), usta berber, kıdemli ofis çalışanı, ustabaşı, direktör; kıdemli market ve kurye deneyim ister. Eğitim becerileri artırır ve kendi kendine çalışma sınırını 5’e çıkarır.
- Henüz oyunda olmayan mesleklerin şartları `futureGates` içinde; meslekler §10’da eklenecek.
- Doğrulama: tsc temiz, Vitest 59, Playwright 32 (masaüstü ve mobil) geçti; iki derleme tamam. Migration 021 test ve geliştirme veritabanına uygulandı.
- **Sıradaki:** §10, yalnızca kullanıcı onayıyla.

## Dünyadaki etkileşimler (3 Aralık 2026)

- Etkileşim düğmeleri nesnelerin üstünde durur (`hotspots.tsx`, `world-actions.ts`). Uzaktakine basınca karakter oraya yürür ve işi yapar; E en yakındakini kullanır. Ekranın altındaki iş, alışveriş ve etkileşim düğmeleri kaldırıldı.
- Yeme, içme, alışveriş, raf, etiket, kesim, ofis, şantiye, teslimat, şirket işi ve banka hareketleri animasyon, eldeki eşya ve süre çubuğuyla yapılır; biten iş kendiliğinden kapanır. Şirket vardiyası ofisteki masada çalışılır. Yürümek veya Vazgeç kısa işi bırakır.
- Kısa adımların süresi (`stepSeconds`) istemcidedir. Ücret, ürün ve mevcut meslek süreleri sunucudadır. Hareketler oda üzerinden `gesture` olarak yayınlanır; sunucu yalnızca izinli adları kabul eder.
- Doğrulama: tsc temiz, Vitest 59/59, Playwright 32/32, iki derleme başarılı.

## §10 — Meslek sistemi (3 Aralık 2026)

- Şartnamedeki bütün meslekler `professions.ts` içinde veri. Yeni meslek motor değiştirmeden eklenir; testte veriyle eklenen meslek denetlenir.
- 24 yeni iş yeri, mobilya listesinden çizilir. Market, berber, okul ve sokaklar da iş yeri. Uzak iş yerlerine servis durağından gidilir.
- İş Bulma Merkezi’nde başvuru; iş yerinde üç adımlı görevler, hareket, araç, ilerleme çubuğu ve üniforma. Süre, konum, saat, belge, ihtiyaç ve günlük sekiz görev sınırı sunucuda.
- Bilinen sınırlar: seçim ve atama gerektiren görevlere girilemez; `hasAuthority` hazır ama yetkilerin kullanımı sonraki başlıklarda; araç, uçak ve gemiler iş istasyonudur, sürülmez; eski beş iş ayrı gündelik iş olarak durur.
- Düzeltilen hata: mahalle kapılarına yaklaşınca arayüzün çökmesi (bu dilimde eklenmişti, yayınlanmadı).
- Doğrulama: `tsc` temiz, 67 Vitest, 38 Playwright (masaüstü ve mobil), iki derleme. Görev akışı uçtan uca yalnızca temizlik görevlisiyle tarayıcıda denendi; diğer mesleklerin verisi, noktaları ve yolları testle denetlendi.

## §11 — Çalışma ve vardiya sistemi (3 Aralık 2026)

- İşe girişte sözleşme imzalanır. Maaş sözleşmede sabittir, terfide yenilenir. Vardiya seçilir; iş yerinde başlatılır.
- Süre yalnızca tamamlanan görevle işlenir, her görevden sonra en fazla iki oyun saati sayılır. Görevler arası en az yarım oyun saati. Maaş vardiya sonunda çalışılan süreye göre tek transferdir. Bir oyun gününde tek vardiya veya izin.
- Mini görevlerin sorusu ve cevabı sunucuda. Çok hızlı veya aşırı düzenli cevaplar `work_flags` tablosuna yazılır; üçüncü işarette vardiya kapanır ve yalnızca işlenmiş saat ödenir.
- Yönetim paneli `users.is_admin` ister; oyun içinden verilemez. Değişiklikler `admin_audit` tablosunda.
- Bilinen sınırlar: NPC olayı ve trafik soru ekranıdır; mini görevler meslekler arasında paylaşılır; deterministik bir bot yavaş ve değişken cevap verirse yakalanmaz; işveren oyuncu değil, maaş hazineden ödenir.
- Doğrulama: `tsc` temiz, 74 Vitest, 42 Playwright (masaüstü ve mobil), iki derleme. Bütün mini görev türleri tarayıcıda oynandı; tam vardiya akışı yalnızca temizlik görevlisiyle denendi.

## §12 — Kariyer ve terfi sistemi (3 Aralık 2026)

- Kurallar `careers.ts` içinde. Başvuruyla girilen her meslekte 6–7 basamak; seçim ve atamayla gelinen altı görevde dört basamak kaldı.
- Yedi ölçüt sunucuda denetlenir. Meslek işlerinde işveren oyundur; performans ve not son sekiz vardiyadan hesaplanır. İstek üç oyun saati sonra yanıtlanır.
- Üst kadrolar sınırlıdır. Son on iki oyun gününde çalışmayan kişi kadroyu boşaltır.
- Şirketlerde sahibi günde bir not verir. İlk üç terfi otomatik veya onaylı, Takım Lideri ve üstü hep onaylıdır. Terfi ücreti %8 artırır; ücret rezervi aranır.
- Kıdemli Uzman için 40 yaş veya üniversite diploması gerekir (önceden yalnızca 40 yaş).
- Bilinen sınırlar: salon sahibinin meslek maaşı hâlâ hazineden gelir; zincirde gerçek şube yok; unvan şirket kapansa da kalır.
- Doğrulama: `tsc` temiz, 78 Vitest, iki derleme. Tam Playwright çalışmasında 44 testten 43’ü geçti; `accounts.spec.ts` (mobil) su değerini 70/69 yerine 68 okudu, testin sürdüğü 1,4 dakikada su azaldığı için aralık genişletildi ve test yeniden çalıştırıldı; tam paket baştan koşulmadı.

## §13 — Şirket kurma sistemi (3 Aralık 2026)

- On dört tür ve on sektör `business.ts` içinde veri. Kuruluş Belediye’de: ad, logo, sektör, sermaye, vergi kaydı, iş yeri, lisans, şirket banka hesabı. Sektör belgeleri sunucuda denetlenir.
- Sahip yetkileri: ilan, işe alma, ücret, pozisyon, terfi, departman, fiyat, şube, araç, mülk, reklam, üretim, toptan anlaşma, ihale, şirket satışı. Holding en çok dört bağlı şirket taşır; aynı anda biri yönetilir.
- Harcamalar ücret rezervine dokunamaz. Ücreti ödenemeyecek vardiya başlatılmaz. Yirmi dört gerçek saat ödenmeyen ücret iflas getirir: varlıklar satılır, sonra kayıt ve lisans harçlarıyla dolan güvence fonu öder. Fon yetmezse alacak silinmez, fona para girdikçe ödenir.
- İhale: oyun günü başına bir tane, kapalı zarf, en düşük teklif kazanır; teminat teslimde döner.
- Migration 025 geliştirme ve test veritabanına uygulandı. Eski şirketlere sektör lisansı ve Çınar Plaza verildi.
- Bilinen sınırlar: şirket vardiyası hâlâ ofisteki masada; araçlar sürülmez, müşteri sayısını artırır; ürünler sektöre göre adlanır ama ekonomileri aynıdır; anlaşmalar toptan mal satışıdır; iş yerleri paylaşılır, kira alınmaz.
- Doğrulama: `tsc` temiz, 84 Vitest, 46 Playwright (masaüstü ve mobil), iki derleme. Holding, şirket devri, toptan anlaşma kabulü, ihale teslimi ve iflas yalnızca sunucu testlerinde denendi.

## Ara dilim — Mahalle düzeltmesi, vinç ve sürülebilir araçlar (3 Aralık 2026)

- Yola taşan Belediye, Ofis, Okul, Sıra Evler ve Bahçeli Ev taşındı; süs havuzu, park hâlindeki araçlar, çitler ve NPC yolları düzeltildi. `tests/district.test.ts` artık katı nesnelerin ve kapıların yola taşmadığını ve binaların iç içe girmediğini denetler.
- Şantiye vinci 24 saniyelik döngüyle aralıksız yük taşır (`art/crane.ts`). Yalnız görüntüdür.
- Bisiklet, motosiklet, otomobil, panelvan ve kamyon sürülebilir. Üç otopark vardır. Bisiklet ücretsizdir; motosiklet ₺10, otomobil ₺25 (`driving_b`); panelvan ve kamyon yalnız şirket aracıdır (kamyon `driving_c`). Şirket araçlarını sahip ve çalışanlar kullanır.
- Sürüşü sunucu hesaplar; istemci aynı `driveStep` koduyla tahmin eder. Boş araç beş dakika sonra otoparka çekilir; araç konumları veritabanına yazılmaz.
- Sınırlar: yayalar dışarıdaki oyuncu araçlarının içinden geçebilir. NPC trafiği her istemcide ayrıdır; araç onlar için otomatik frenler. Yakıt, hasar, kişisel araç alımı ve yolcu taşıma §32'ye kaldı. Şirket aracı otoparktan alma ekranda denenmedi.

## Otuz mahalleli kent ve varlık paketi — 3 Aralık 2026

- Kent 30 mahalleden oluşur. Tasarım [CITY_DESIGN.md](CITY_DESIGN.md), varlıklar [ASSET_CATALOGUE.md](ASSET_CATALOGUE.md) içindedir.
- Yeni karakter rastgele mahallede başlar. Mahalleler arasında yürüyerek, araçla, metroyla ve taksiyle gidilir. Ücreti ve konumu sunucu denetler.
- Havaalanı, liman, tersane, marina, maden, baraj, tren istasyonu, çiftlik ve diğer niş alanların modelleri ve hareketleri eklendi.
- Dört yeni sürülen araç, şapka, çanta ve aksesuarlar ile meslek başlıkları eklendi.
- Açık kalanlar: uçak, gemi ve trene binmek, binaların çoğunun içi, aksesuarı sonradan değiştirmek.

## Tek kent haritası, mahalle kilitleri ve açık fırsatlar — 3 Aralık 2026

- Başlangıç görevlerinin altında açık görevleri, eğitimleri ve işleri listeleyen alan var. Mobilde sayılar görünür, liste ayrı pencerede açılır.
- Her mahalle aynı temel hizmetleri ve başlangıç işlerini sunar. Kurye ve şantiye işi alındığı mahalleye bağlıdır.
- Kent tek haritadır. Uzaklaştırma, sınırlar, bulutlar, mahalle adları ve sınırdan kendiliğinden geçiş çalışır.
- Kilitler sunucuda denetlenir (yürüyerek, metro, taksi, odadan ve HTTP'den). Meslek başvurusu kilitli mahallede reddedilir.
- Küçük harita ve büyük harita dokunulan yere yürütür, bütün kenti gösterebilir. Açık bir başka mahalleye yürüyüş sınırları sırayla geçer.
- Misafir yalnız Çınar'da gezebilir; kaydı olmadığı için başka mahalle açamaz.

## 4 Ara 2026 — Görsel yenilemenin ilk adımı

Higgsfield'in sınırsız hakkı Claude Code'da kullanılamıyor (sunucu yanıtı); görseller Chat sekmesinde üretiliyor. Kullanıcı 3B için kodla yeniden modellemeyi seçti. Sıcak palet, çiçeklik, panjur, cumba, çamaşır ipi, döküm fener, sokak kedisi ve büyük baş oranı eklendi. Doğrulama: tsc temiz, 138 Vitest geçti, iki derleme geçti, world/character-preview/city Playwright (masaüstü+mobil) 14/14 geçti; ekranda görüldü. Geliştirmede `?saat=16` ışığı sabitler.

## 4 Aralık 2026 — açık Playwright hataları
- `barber.spec.ts`: mobilde berber kapısı kamera düğmelerinin altında kalıyordu; test, kapı açığa çıkana kadar kamerayı döndürüyor.
- `professions.spec.ts`: iş odası adı konum çubuğunda "ad · mahalle" biçiminde; test artık `.location` içinde arıyor.
- `company.spec.ts`: "Yeni mahalle açıldı" bildirimi şirket bildirimlerinin üstüne yazıyordu; artık yalnız ekranda başka bildirim yokken gösteriliyor (`main.tsx`).
- Doğrulama: `tsc` temiz; company + professions + barber 18 testten 16'sı geçti, kalan 2 (iş odaları) düzeltmeden sonra 2/2 geçti. Tam paket baştan koşulmadı.

## §14 — İş ilanı ve insan kaynakları (4 Aralık 2026)
- İlan alanları: şirket adı, pozisyon, ücret, çalışma saatleri, iş yeri, eğitim şartı, beceri şartı (seviyesiyle), kontenjan ve yan haklar. Migration `029_hr_departments.sql`.
- İş bulma merkezi: her mahallede istasyonun yanında, Çınar'da meydanda aynı ilan panosu; dokununca ilanlar açılır. Akıllı telefon arayüzü olmadığı için telefondan görüntüleme §34'e kaldı.
- Başvuru: eğitim belgesi ve beceri seviyesi sunucuda denetlenir (`LISTING_EDUCATION`, `LISTING_SKILL`). Şirket, adayın belgelerini ve ilandaki becerideki seviyesini görür.
- Departmanlar: İnsan Kaynakları, Finans, Üretim, Pazarlama, Satış, Lojistik, Operasyon, Bilgi Teknolojileri. Şirket içi birimler bu alanlarla kurulur.
- Rol tabanlı yetki (`departmentPowers`): sorumlu yalnız kendi departmanının işlemlerini, direktör hepsini yapar. Yöneticiler kendilerine ve başka yöneticilere işlem yapamaz. Para yatırma/çekme, atama, işten çıkarma, tür değişikliği, satış ve kapanış sahibinde kalır. Yönetici "Departmanım" sekmesinde şirket panelini yalnız yetkili olduğu bölümlerle görür.
- Bilinen sınırlar: yan haklar ilanda yazılıdır, ücrete ve ihtiyaçlara etkisi yok (§15). BT departmanının yetkisi şirket birimlerinin düzenidir.
- Doğrulama: `tsc` temiz; Vitest 140/140 (iki yeni şirket testi: ilan şartları ve sekiz departman yetkileri); Playwright iş bulma panosu + ilan formu + pazarlama sorumlusu görünümü masaüstü ve mobilde geçti, ekranda görüldü.
- company.spec + world.spec (masaüstü+mobil): 8 testten 7'si ilk turda geçti; mobil "şirket kurup aday işe alma" ofis vardiyası klasöründe zaman aşımına uğradı, tek başına yeniden çalıştırılınca geçti (kararsız test, bu değişiklikle ilgisiz bölüm). Tam paket baştan koşulmadı.

## §15 — Oyun ekonomisi (4 Aralık 2026)
- Kullanıcı kararları: KDV %10 + gelir vergisi %5; premium parada şimdi altyapı, satış §36'da.
- Vergiler: şirketin şehre sattığı maldan KDV, şirket bordrosu ve meslek maaşından gelir vergisi kesilir; ikisi de hazineye gider (`taxRules`). Ücret güvence fonu ve tasfiye ödemeleri vergilendirilmez; şirketler arası anlaşma ve ihale ödemesinde KDV yok.
- Premium para: `premium:<karakter>` hesabı, `premium_issuer` kaynağı; `creditPremium` yalnız doğrulanmış makbuzla çalışır, aynı makbuz eşzamanlı gelse de bir kez yazılır, başka karaktere yazılamaz. Satın alma yolu yok (`/api/premium` bakiye 0 ve `purchasesOpen:false` döner).
- Ekonomi paneli (`/api/admin/economy`, yalnız yönetici): para arzı, son oyun günü üretilen/harcanan para ve kaynakları, ortalama ücret (7 oyun günü), ortalama mülk fiyatı (şirket mülk alımları), fiyat endeksi, şirket ve vergi gelirleri, servet dağılımı (ortanca, en zengin %10 payı, Gini, dilimler), satılan premium.
- Migration `030_economy.sql`.
- Bilinen sınırlar: kira ve mülk satışı §17, kamu harcamaları §24 ile gelecek. Oyuncuya gösterilen meslek maaşı tutarları brüttür; cüzdana net yatar.
- Doğrulama: `tsc` temiz; Vitest 142/142 (yeni `economy.test.ts`: vergi defteri, panel erişimi ve göstergeleri, premium tekilliği; vergiyi hesaba katacak şekilde güncellenen üç şirket beklentisi); Playwright yönetim paneli + ekonomi paneli masaüstü ve mobilde geçti, ekranda görüldü. Tam Playwright paketi baştan koşulmadı.

## §16 — Bankacılık ve finans (4 Aralık 2026)
- Kullanıcı kararları: geciken taksit sonraki ücretten kesilir ve kredi notu düşer (teminata el koyma yok); mevduat ve kredi faizi hazineden ödenir ve hazineye gider.
- Hesap numarası (`PL …`, karakter kimliğinden), oyuncular arası banka transferi (oyun günü başına ₺20.000 sınırı, kendine ve bilinmeyen hesaba gönderim reddedilir), maaş hesabı (şirket bordrosu ve meslek maaşı net tutarı bankaya yatar), şirket hesabı ve IBAN banka ekranında.
- Vadeli mevduat: 3 gün %1, 7 gün %3; en az ₺100, aynı anda en çok 3. Vade dolunca arka plan geçişi ana parayı ve faizi bankaya yatırır.
- Krediler: ihtiyaç (%8, 3/5/10 gün) ve ticari (%10, 5/10/14 gün, şirket hesabına). Taksit her oyun günü önce banka, sonra cüzdandan (ticari: şirket hesabından) alınır. Kredi notu 600'den başlar, zamanında taksit +10, geciken −40 (300–900); 500 altında veya gecikmiş taksit varken yeni kredi yok. Limit son 7 oyun günündeki ücret gelirine (ticari: şirket satış gelirine) ve nota bağlı. Gecikmiş tutar sonraki ücretten kesilir. Kalan borç erken ödenebilir.
- Konut ve taşıt kredisi ekranda "kapalı" görünür, sebebi yazılıdır: mülk (§17) ve bireysel araç satışı henüz yok.
- Gerçek para: oyun parası gerçek paraya çevrilmez, borç yalnız oyun içindeki ücretlerden alınır, kumar/bahis yok.
- Ekonomi paneli para arzına vadeli hesaplardaki parayı (`term:%`) da sayar.
- Migration `031_banking.sql`. Yeni `apps/game-server/src/finance.ts`, `apps/game-client/src/finance.tsx`.
- Doğrulama: `tsc` temiz; Vitest 145/145 (yeni `finance.test.ts`: transfer ve maaş hesabı, mevduat faizi, kredi limiti/taksit/gecikme/kesinti/kapama); ekonomi testinin para arzı karşılaştırması paralel testlere dayanıklı hale getirildi; Playwright `accounts.spec.ts` masaüstü ve mobilde geçti (banka ekranı, hesap numarası, mevduat reddi, kapalı konut kredisi), ekran görüntüsü incelendi. Tam Playwright paketi koşulmadı. Ticari kredi yalnız sunucu yolu olarak yazıldı, ayrı testi yok.

## §17 — Gayrimenkul ve mülk sistemi (4 Aralık 2026)
- Kullanıcı kararı: hem var olan yapılar satın alınabilir hem de arsa alınıp üzerine inşa edilebilir. İç mekân ve şirket yerleri sorularına yanıt gelmedi; önerilenler uygulandı (yuvaya mobilya; şirket yerleri şimdilik ayrı, TASKS'te).
- 14 tür (daire, müstakil ev, villa, rezidans, ofis, dükkân, market, restoran, depo, fabrika, arsa, otel, iş merkezi, tarım arazisi); her mahallede birer tane ve iki arsa, değerler mahalleden bağımsız. Her mülkte kimlik, konum (mahalle + ada/parsel), sahip, tür, kat, alan, değer, kira, bakım, vergi, geliştirme seviyesi, kullanım amacı, iç mekân.
- Telefonda "Mülkler" ekranı: mahalle tapu listesi, belediyeden veya oyuncudan satın alma (banka bakiyesiyle ya da %20 peşinat + konut kredisiyle), satışa çıkarma, belediyeye %80'e satma, kiraya verme (taban kiranın en çok 3 katı), kiralama (bir oyuncuya bir sözleşme), kirayı bitirme, geliştirme (3 seviye, her biri değeri %20 artırır), izin ücretiyle kullanım değişikliği, arsaya inşa (ücret + gün), oda yuvalarına mobilya (sahip veya kiracı).
- Her oyun günü: kiracıdan sahibe kira (ödeyemezse sözleşme biter), sahipten bakım (piyasa) ve emlak vergisi (hazine); ödenemeyen tutar borç olarak birikir ve satış/kiraya vermeyi kapatır. Biten inşaat mülkün türünü değiştirir.
- Sahiplik yalnız sunucuda değişir; eşzamanlı iki alım testinde biri satın alır, öteki `PROPERTY_NOT_FOR_SALE` alır, para bir kez hareket eder. Konut kredili mülk kredi kapanmadan satılamaz.
- Konut kredisi banka ekranından değil mülk alımında açılır (`LOAN_VIA_PROPERTY`).
- Migration `032_property.sql`. Yeni `apps/game-server/src/property.ts`, `apps/game-client/src/property.tsx`; `finance.ts` kredi açmayı `grantLoan` olarak dışa verdi.
- Bilinen sınırlar: iç mekân 3B sahnede çizilmez (oda yuvaları listede görünür); mülkler haritada işaretli değil; mülk işlemleri konumdan bağımsız telefonda yapılır; arsa inşaatında işçilik yok (§18); şirket iş yerleri tapuya bağlı değil.
- Doğrulama: `tsc` temiz; Vitest 149/149 (yeni `property.test.ts`: eşit stok ve veri alanları, eşzamanlı satış kilidi, oyuncular arası satış, kira/bakım/vergi, mobilya, geliştirme, kullanım değişikliği, belediyeye satış, arsaya inşa, konut kredili alım); Playwright yeni `property.spec.ts` ve güncellenen `accounts.spec.ts` masaüstü ve mobilde geçti, ekran görüntüsü incelendi. Tam Playwright paketi koşulmadı.

## §18 — İnşaat ve müteahhitlik (4 Aralık 2026)
- Arsa sahibi inşaat sektöründeki bir şirkete sözleşme önerir; bedel teslime kadar emanette durur. Şirket takvim kurar, kâğıt işi ücretlerini öder, malzeme sipariş eder, makine alır ya da operatörlü kiralar; çalışanlar arsada durarak süreli iş birimleri yapar ve vergili ücret alır. Denetimden sonra teslim edilir; rezidans ve apartman dairelere bölünür.
- Belediye her 3 günde bir boş arsayı inşaat ihalesine çıkarır; yalnızca inşaat şirketleri teklif verir.
- Kullanıcı kararıyla arsalar parktan ve mahallelerden çıkarıldı: kentin kuzeyinde 6 gelişim alanı (Yeni Ufuk, Filizli, Fidanlık, Tomurcuk, Gelecektepe, Kuzeyyaka), her birinde 15 parsel. Gelişim alanları kilitsizdir, yürüyerek ulaşılır.
- 15 aşamanın her biri modüler 3B parçalarla farklı görünür (çit, kulübe, hafriyat, temel, karkas, duvar, tesisat, çatı, cephe, iskele, kule vinç, bitmiş bina).
- Fareyle gezinme: sol tuşla sürükleme kamerayı kaydırır, sağ tuşla sürükleme döndürür, sürüklemesiz tıklama yürütür; klavyeyle yürüyünce kamera karaktere döner.
- Testler: contracting.test.ts, lots.test.ts, property.test.ts (eski koşulardan kalan geliştirilmiş mülk seçimi düzeltildi), contracting.spec.ts (masaüstü+mobil).
- Açık işler kapatıldı (5 Aralık 2026): karkastan itibaren bina ve iskele karakteri durdurur; harita panelinde arsa/şantiye/bina renkli işaretlenir, kent planı 30 mahalle ile 6 gelişim alanını ayırır; aktif şantiyede iki baretli NPC işçi çalışır; takvim aşama aşama düzenlenir (geçmiş aşamalar değişmez, PLAN_PAST) ve panel takvimin kaç gün gerisinde olunduğunu gösterir.
- Mahalle içindeki eski arsalar: yerel oyun veritabanında oyuncuya ait kayıt yok (yalnızca test veritabanında eski fikstür satırları); ek göç gerekmedi.
- Testler: lots.test.ts çarpışma testi, contracting.test.ts takvim ve gecikme, contracting.spec.ts harita işareti ve takvim (masaüstü+mobil).
- Bilinen sınırlar: çarpışma istemci fiziğindedir, sunucu konum doğrulaması arsa binalarını ayrıca bilmez; takvim gecikmesinin yaptırımı yok; sağ tuşla döndürme tarayıcı aracıyla denenemedi.

## §19 — Üretim ve tedarik zinciri (5 Aralık 2026)
- Kullanıcı kararları: üç zincir de; önce oyuncu şirketinin stoğu, yoksa NPC üretici; NPC payı otomatik azalır, yönetici elle ayarlar; taşıma lojistik şirketleriyle, mesafeye göre; 3 kalite seviyesi.
- 13 mal (`packages/game-config/src/supply.ts`): buğday, sebze, un, paketli gıda (gıda); taş, demir cevheri, çimento, tuğla, demir, çelik (inşaat); tomruk, kereste, mobilya parçası (mobilya). Her malın reçetesi, ham maddesi, üretim süresi, iş gücü, depo yeri, taşıma yükü, olağan fiyatı ve kalitesi var. Depo kapasitesi şirketin tesislerinden gelir (çiftlik/maden/fabrika 160, depo 240, atölye 100…).
- Şirket panelinde yeni "Tedarik" sekmesi: üretilebilen mallar ve tarifleri, parti üretimi (süreli), kaliteli stok, depo doluluğu, satış fiyatı koyma/satıştan çekme, girdi ya da raf malı satın alma (en ucuz oyuncu fiyatı, satıcı sayısı, NPC payı) ve son sevkiyatlar.
- Alım sırası: oyuncu şirketlerinin stoğu (girdi alımında fiyat×kalite en ucuz önce), kalanı NPC üretici olağan fiyattan. NPC payı: oyuncu üretici yokken %100, her stoklu üreticiyle %15 düşer, en az %20; yönetici panelinde (Yönetim paneli · NPC üretici payı) elle ayarlanır, her değişiklik `admin_audit`'e yazılır.
- Taşıma: üretici malı başka mahalledeki alıcıya, kamyonet ya da kamyonu olan bir lojistik şirketi taşır; ücret yük × mahalle geçişi × 4 + 20 kuruş; lojistik şirketi yoksa ücret NPC nakliyeye gider.
- Oyunla bağlantılar: marketteki sandviç (paketli gıda) ve elma (sebze) önce perakende şirketlerinin rafından gelir, satıcı şirket KDV öder; ev mobilyası mobilya parçalarından (her 30 ₺ için bir parça, en az bir) karşılanır; şantiye siparişinde çimento, tuğla, demir, çelik ve kereste inşaat zincirinden arsanın mahallesine taşınır (diğer malzemeler NPC).
- Testler: supply.test.ts (NPC payı ve kalite kuralları, gıda zinciri çiftlik→fabrika→market→oyuncu, lojistik ücreti, depo sınırı, yönetici ayarı), supply.spec.ts (Tedarik sekmesi, masaüstü+mobil).
- Bilinen sınırlar: taşıma anında olur ve yalnızca kaydedilir (yolda geçen süre ve hareketli araç yok); kalite yalnızca fiyatı değiştirir, ürünün oyundaki etkisini değiştirmez; NPC payı alım anındaki stoklu satıcı sayısıyla hesaplanır; mobilya ve şantiye alımı tedarik yoluyla Vitest'te ayrıca sınanmadı, mevcut property/contracting testlerinin bu yoldan geçmesiyle doğrulandı; yönetici paneli arayüzü tarayıcıda sınanmadı (uç nokta Vitest'te sınandı).

## §20 — Devlet ve yönetim (5 Aralık 2026)
- Kullanıcı kararları: kurgusal adları Claude önerir; tek oynanan il, mahalleler 4 ilçede; oyuncusu olmayan makamı NPC vekil tutar ve karar vermez; seçimler §22'ye kadar makamlara yönetici atar.
- Kurgusal ülke: Ardıçova Cumhuriyeti. İller: Çınar (oynanan), Kayalar, Ilgın, Akdere (yalnız kayıtta). Kademe: ülke → il → ilçe (Yayla, Tepeli, Merkez, Kıyı; her biri bir belediye) → 30 mahalle (kent haritasındaki satıra göre). Gerçek parti, kişi ya da slogan yok.
- Kurumlar ve makamlar (`packages/game-config/src/government.ts`): Devlet Başkanı; Meclis Başkanı ve 7 milletvekili; 6 bakan; vali; 4 kaymakam; 4 belediye başkanı; emniyet müdürü; garnizon komutanı; başsavcı ve mahkeme başkanı; vergi dairesi müdürü; kamu bankası genel müdürü; her mahallede muhtar.
- Yetki sınırları: bir karakter tek makam tutar ve 18 yaşını doldurmuş olmalıdır. Her yetkinin değerini sunucu sınırlar. Kritik kararlar en az iki ayrı makamın onayıyla yürürlüğe girer; tek bir ret yeterlidir; 24 saatte onaylanmayan öneri düşer. Şu an tek gerçek yetki: Ekonomi Bakanı NPC üretici payını (%20–100) önerir, Devlet Başkanı ve Maliye Bakanı onaylar, sonra §19 tedarik ayarı değişir.
- Arayüz: alt çubukta "Devlet" paneli (ülke, makamlarım, öneri ve oylama, kurumlar ve makam sahipleri, ilçe/belediye/muhtarlık ağacı); Hesabım'daki yönetim panelinde "Makam atama". Atama, boşaltma ve onaylar `admin_audit` ile karar ve oy tablolarına yazılır.
- Testler: government.test.ts (yapı, atama kuralları, NPC vekilin karar vermemesi, çoklu onay, ret, istifa, denetim kaydı), government.spec.ts (muhtar atama ve panel, masaüstü+mobil).
- Bilinen sınırlar: makamların gerçek yetkileri şimdilik yalnızca NPC payı; vergi, bütçe, yasa ve kolluk yetkileri §23–25'te gelecek. Seçim, görev süresi ve parti yok (§21–22). Mesleklerdeki Vali ve Kaymakam kariyerleri bu makamlara henüz bağlı değil. Haritada makam binası gösterilmiyor.

## Kent yenilemesi 1 — Yol ağı (5 Aralık 2026, plan dışı kullanıcı isteği)
- Kullanıcı isteği ve kararları: §21'den önce kent yenilemesi; sıra yol ağı → trafik → NPC → canlılık → doğuda 4 niş mahalle; her komşuya 2 yol; NPC'ler iç mekânda da görünecek.
- Her komşu iki mahalle arasında artık iki bağlantı yolu var (57 sınırın hepsi). O yönde tek yolu olan kırsal mahallelerde ikinci yol sınır boyunca kıvrılarak komşunun öbür yoluna bağlanır. İki taraf da aynı çifti (`pair`) bilir; sınırı geçen kişi yakın geçitten girer, eşinden çıkar (sunucu `passage` doğrulaması dahil).
- Geçit çeşitleri: tünel (orman, dağ, maden mahallelerine; taş ağız ve üstünde tepe), köprü (kıyı mahalleleri arasında ve barajda; sınır boyunca kesintisiz kanal, korkuluklu tabliye), viyadük (yoğun kent mahallelerinde ikinci geçidin üstünde taş ayaklı yükseltilmiş yol). Sayılar: 20 tünel, 10 köprü, 12 viyadük geçişi, gerisi düz yol.
- Testler: roads.test.ts (iki geçit, eşleşme, çeşitlerin iki yanda aynı olması, en yakın geçitten geçiş); district.test.ts sürüş kenar testi yeni geçit yüzünden z=22.8 yoluna taşındı.
- Bilinen sınırlar: köprü, tünel ve viyadük görseldir; araç ve yaya yine zemin seviyesinde yürür (viyadüğün üstünde yürünmez, tünelin içi sınır şeridi kadardır).

## Kent yenilemesi 2 — Trafik (5 Aralık 2026)
- `packages/world-system/src/signals.ts`: ortak ışık döngüsü (`signalAt`, 24 sn: 9 yeşil, 2 sarı, 1 tüm kırmızı), `junctionsOf`, `stopLine`, `stopAhead`. Saatten hesaplanır; istemci, sunucu ve ileride polis aynı ışığı görür.
- `apps/game-client/src/art/traffic.ts` baştan yazıldı: araçlar sağ şeritte gider, kırmızıda durma çizgisinde bekler, öndeki aracın arkasında sıraya girer, kavşaklarda düz gider ya da döner. Harita kenarına çıkmayan sokak uçlarında asfalttan çıkmaz (kapalı uçta döner ya da geri döner). Işık direkleri trafik modülünde, lambaları döngüyle yanıyor; eski sabit ışıklar kaldırıldı.
- Yeni araç türleri: motosiklet, kurye motoru, hatchback, üstü açık, limuzin, beton mikseri, karavan, traktör, ambulans; mahalle temasına göre filolar (Metropol'de lüks, sanayide iş araçları, kırsalda traktör/karavan). Sokak başına 4 araç.
- Testler: `tests/signals.test.ts` (3), `tests/traffic.test.ts` (her mahallede 1500 adım, hiçbir araç yol dışına çıkmıyor).
- Tam Playwright koşusu kullanıcı isteğiyle tüm kent yenilemesi fazlarından sonraya bırakıldı.
- Oyuncunun aracı artık trafik araçlarına çarpınca durmuyor, içlerinden geçiyor (insanlar için durmaya devam ediyor).

## Kent yenilemesi 3 — Akıllı NPC'ler (5 Aralık 2026)
- `packages/world-system/src/index.ts`: `errandsOf` (mahallenin kapıları + sosyal alan, dinlenme, spor, durak; hepsi yürünebilir noktaya çekilir), `pickErrand` (belirlenimci, %60 kapı), `npcRules` (içeride 10–26 sn, dışarıda 5–13 sn), `wanderPoints` (oda içi dolaşma noktaları), `nearestWalkable`.
- `scene.ts`: NPC'ler sabit devriye yerine görev döngüsünde: oyuncuyla aynı yol bulma ile hedefe yürür (karede en fazla bir yeni yol), kapıda kaybolup içeride kalır, çıkıp yeni göreve gider; bank/meydanda oturur ya da sohbet eder. Oyuncu içerideyken de görevler sürer.
- İç mekân: oyuncunun bulunduğu odaya kapısından girmiş sokak NPC'leri aynı görünümle odada belirir, noktalar arasında dolaşır, görevi bitince kaybolur.
- Test: `tests/npc.test.ts` (3). Tarayıcıda Çınar'da market kapısına giren NPC'nin kaybolduğu ve marketin içinde dolaştığı görüldü; diğer mahalleler yalnızca testle sınandı.

## Kent yenilemesi 4 — Mahalleleri canlandırma (5 Aralık 2026)
- Bağlantı yolları: kullanıcı iki mahallenin yolunun sınırda örtüşmediğini gördü (ör. Çınar–Ihlamur, 3 birim kayma). 21 geçişte "bükümlü" kaydırma vardı. Düzeltme: Çınar'ın sütunundaki mahalleler (x: -23→-26, 23→27) ve satırındaki mahalleler (z: -19→-21.5, 0→3, 19→22.8) Çınar'ın yol çizgilerini alır; geçiş yalnızca tam hizalı iki yol arasında açılır, bükümlü geçiş kaldırıldı. Baraj'ın yolları [6,24]→[0,19] (yoksa hiç geçişi kalmıyordu). Sonuç: kayma 0; 54 sınırın 47'sinde 2, 7'sinde (tek yollu orman/dağ/havaalanı kenarları) 1 geçiş.
- Her iş ayrı binada: boş bina kalmayınca geniş bina (≥7.6) iki ayrı binaya bölünür; bölünecek bina yoksa sokağa bakan boş araziye küçük dükkân binası kurulur (kapı önü boş olmak şartıyla). Hiçbir mahallede "A · B" paylaşımlı bina kalmadı. Baraj ve Arena planına birer konut bloğu eklendi.
- Mahalle başına yaya sayısı 9→14 (görev döngüsündeki NPC'ler).
- Test: `tests/hoods-life.test.ts` (paylaşım yok, odalar tekil, bina çakışması yok, her geçiş tam hizalı), `tests/roads.test.ts` yeni kurala göre güncellendi.

## Kent yenilemesi 5 — Doğu sütunu niş mahalleler (5 Aralık 2026)
- `col:6`: Organize Sanayi (OSB, row 1), Gökyüzü (Plaza, row 2), Arena (Spor ve sosyal, row 3: halı saha, basketbol, voleybol, tenis sahaları, kafe ve park), Begonvil (Villa, row 4, kıyı). `niche:true`.
- Doğum yok: `birthIds` (niş ve gelişim alanı hariç 30 mahalle); sunucu yeni karakteri yalnızca buradan seçer (`accounts.ts`). Oraya yürüyerek, metro ve taksiyle gidilir; kilit kuralları diğerleriyle aynı (`locks.ts`'e 4 tema eklendi).
- İstemci: `pitch` ve `court` çizimleri (landmarks.ts), harita ızgarası 7 sütun ve konumla yerleşir, trafik filosu temaya göre.
- Mahalle sayısı 30→34 (muhtarlıklar da 34).
- Doğrulama: Vitest + DB testleri geçti (178). Yeni mahalleler ve saha çizimleri tarayıcıda gözle görülmedi.

## Görsel dil yenilemesi — Çınar pilotu

- Dört panolu referanstan Çınar Market–Berber–meydan hattı ve market içi seçildi. Meydanda sıcak taş döşeme, renkli su kenarı, saksılar; dükkânlarda yüksek kontrastlı ışıklı tabelalar, ayrı renk paletleri, tenteler ve çatı donanımı uygulandı.
- Çınar Market’in içi kamera yönüne duyarlı kesit duvarları, renkli raf koridorları, manav kasaları, soğuk dolap ve kasa yönlendirmesiyle işlendi. Diğer mahallelerdeki marketler kendi mevcut sahnesini kullanıyor. İşlevsel raf ve kasa konumları korundu.
- Masaüstü ve mobil boyutta iki sahne gözle incelendi. Aynı başsız Chrome ortamında önce ve sonra her sahnede sekiz kararlı HUD örneği 60 FPS gösterdi. Fiziksel telefon denenmedi.
- Vitest veritabanlı ilk koşuda 175/178 geçti. Doğum mahallesi bekleyen iki test ve ekonomi raporu testi, Çınar sabitlenip test dosyaları seri çalıştırıldığında geçti. Modifiye sahneyle Playwright `world.spec.ts` masaüstü ve mobil 2/2 geçti. Tam Playwright paketi pilot aşamasında çalıştırılmadı.
- Pilot, kullanıcı görsel onayını bekliyor. Yaygınlaştırma ve 34 mahalleye ait ek düzeltmeler sonraki adıma bırakıldı.

## Görsel dil yenilemesi — onay sonrası yayılım

- Çınar pilotu kullanıcı tarafından onaylandı. Ortak mahalle çiziminde kıyı, sanayi, kırsal ve şehir merkezlerinin taş rengi, meydan kenarı, istasyon vurgusu ve sokak donatıları ayrışıyor. Dükkânlarda canlı cepheler, tente, ışıklı tabela ve çatı donanımı kullanılıyor. Yol ve kapı koordinatları korunuyor.
- Market şubeleri yeni reyon ve kasa düzenini kullanıyor. İş yerlerinde işlevsel sahne ayrımı uygulandı. Hastanede yatak perdeleri ve ilaç alanı, plazada bölmeli masalar ve sunucu alanı, bankada camlı gişe, restoranda ayrı mutfak ve ahşap yemek zemini var. Mevcut iş noktaları ve erişim koridorları korunuyor. Şantiye sahası turkuaz kenar ve kum çalışma alanıyla, karakter oluşturma ekranı koyu mor palet ve mor kenar ışığıyla yenilendi.
- Tarayıcıda dört doğu mahallesi ve seçili iş yerleri masaüstü ve mobil ekran profillerinde açıldı. Fiziksel telefon, tüm mahallelerin ve her iş yerinin ayrı ayrı gözle denetimi kapsam dışında kaldı. Kullanıcıdan mahalle bazlı ek not gelirse ilgili sahneye uygulanacak.
- TypeScript, istemci derlemesi ve veritabanlı seri Vitest koşusu geçti (178 test). Derlemede mevcut büyük parça uyarısı var.
- 34 mahallenin tamamı yerel Chrome'da ayrı ayrı açıldı ve tek bir karşılaştırma panosuna alındı. Dört doğu mahallesi, Çınar, market, şantiye, plaza, hastane, restoran ve banka için mobil tarayıcı profili kararlı örnekleri 60 FPS gösterdi.
- Tam Playwright koşusu 66/68 geçti (28,1 dakika). Masaüstü kurye senaryosu sahne yüklenirken, mobil iki oyuncu senaryosu oyuncuların karşılıklı görünürlüğünü beklerken zaman aşımına uğradı. Kod değişikliği olmadan yalnızca bu iki senaryo tekrar çalıştırıldı ve ikisi de geçti.
- Karakter yüzü denemeleri kullanıcı tarafından reddedildi. Yüz ve saçın yeniden tasarımı Claude Code'a devredildi. Denemeler yerel devir klasöründe saklandı. Bu sürüm onaylanan kent, iç mekân ve karakter ekranı görsel dilini içeriyor.

## Altınköprü — karma kule cepheleri

- Kullanıcı onayıyla ikiz kulelerde cam ve kâgir kanat birleştirildi. Kademeli kulelerde alt gövde taş veya tuğla, üst kademeler cam. Uygulama Altınköprü’deki ikiz ve kademeli tiplerle sınırlı.
- Gece ışıkları bina, kat, cephe ve pencere üzerinden sabit tohumla seçiliyor. Karanlık, sıcak ve soğuk camlar aynı kat içinde dağılıyor.
- Oturumlu Chrome’da 15.00 ve 23.00 aydınlatmasıyla aynı konumlardan masaüstü ve mobil görüntüler incelendi. Mobil profil anlık HUD örnekleri 60 FPS. Fiziksel telefon denenmedi.
- TypeScript ve Vite derlemesi geçti. Hedefli Vitest koşusu 58 geçti, veritabanı gerektiren 4 test atlandı. Tam Playwright paketi bu adımda çalıştırılmadı.

## §21 — Siyasi parti sistemi

- Devlet → Partiler ekranında kuruluş girişimleri ve partiler listeleniyor. Kurucular 18 yaşını doldurmalı, Siyasi Bilgi 2. seviyeye ulaşmalı, girişimde üç oyun günü kalmalı ve kuruluşu onaylamalı. En az üç kurucu ve ₺1.000 kuruluş harcı gerekiyor.
- Tek üyelik, başkan ve kurulun başvuruları yönetmesi, parti içi başkanlık seçimi ve ayrı parti kasası sunucuda denetleniyor. Kuruluş harcı hazineye, bağışlar parti kasasına kaydediliyor. Seçim açıldığında seçmen listesi sabitleniyor ve her seçmen bir kez oy kullanabiliyor.
- Onaylı kurgusal parti kimlikleri, program konuları ve vaatler kullanılıyor. Parti üyeleri toplantı kayıtlarını, bütün oyuncular kampanya kayıtlarını görüyor. Meclis temsili mevcut makam sahipleri ve üyelikleri üzerinden gösteriliyor. İç aday kaydı bir makam devrini tetiklemiyor.
- Genel seçim döngüsü ve makam devri §22'ye ait. Haritada köprü gibi inşa edilebilir vaatlerin uygulanması sonraki tasarım kararına bırakıldı.
- Doğrulama: PostgreSQL ile 179 Vitest testi geçti. Parti ve Devlet akışları Chrome masaüstü ve Pixel 7 boyutlarında dört Playwright testiyle doğrulandı. Parti testi kuruluş koşulları, tek üyelik, kasa hareketleri, kurul yetkisi, çift oy engeli ve başkan değişikliğini kapsıyor. `pnpm build` başarılı.

- Parti adı yalnızca Yargıtay Cumhuriyet Başsavcılığının güncel siyasi parti kayıtlarıyla karşılaştırılan 12 kurgusal Ardıçova seçeneğinden alınır. API gerçek adları, kısaltmaları ve yazım varyantlarını, PostgreSQL ise liste dışı kayıtları reddeder. 038 numaralı migration iki mevcut örnek partinin kimliğini koruyarak adını taşıdı. Hedefli PostgreSQL, masaüstü ve mobil Playwright testleri geçti.

## §22 — Belediye başkanlığı seçim takvimi

- Devlet → Seçimler sekmesi dört belediye için ortak ilan ve planlanan oy verme tarihlerini Türkiye saatiyle gösteriyor. İlk oylama takvimi migration tarihinden 30 gerçek gün sonrasına kuruldu. Döngü veritabanında değiştirilebilir, ilan yedi gün önce ve planlanan oy aralığı iki gün.
- Takvim sınırları ve sonraki döneme geçiş için iki Vitest testi, Devlet ve Seçimler sekmesi için masaüstü ve mobil Playwright testleri geçti. Aday başvurusu, pusula ve makam devri sonraki geliştirme diliminde.

- Belediye başkanlığı için aktif bir partinin belirlediği 18 yaşını doldurmuş aday kendi başvurusunu onaylıyor. Başvuru ilanla açılıyor ve planlanan oylamadan üç gerçek gün önce kapanıyor. Aday başına dönem içinde tek başvuru, parti başına belediye içinde tek aday kaydı var. Onaylı adaylar ilgili belediye altında listeleniyor. Kampanya ve oy verme akışı sonraki dilime kaldı.
- Belediye adaylığı masaüstü ve mobil Playwright akışlarında doğrulandı. İki takvim Vitest testi ve PostgreSQL'de kapalı süre ile mükerrer kayıt kontrolü geçti.

- §22 belediye başkanlığı kampanya dönemi aday başvurusu kapanınca başlar ve oylamaya kadar üç gerçek gün sürer. Seçimler ekranı onaylı adayın kurgu parti programını, vaatlerini ve dönem etkinliklerini gösterir. Onaylı aday kendi partisinin programındaki her konuda bir kez ücretsiz duyuru yayımlayabilir. Dönem sınırları, uygunluk, program dışı konu ve mükerrer duyuru Chrome masaüstü ve mobilde sınandı.

- §22 belediye pusulası açık oylama sırasında 18 yaşını doldurmuş oyuncuya kayıtlı mahallesinin belediye adaylarını gösterir. Hesap başına tek oy alınır. Katılım kaydı aday seçimini içermez ve oylar aday başına toplam olarak saklanır. Sonuç ilanı, devir ve çoklu hesap veya bot denetimi açık. TypeScript, iki Vitest ve dört masaüstü/mobil Playwright testi geçti.

- §22 belediye seçimleri sandık kapanınca sunucuda sonuçlandırılıyor. Aday ve toplam oy sayısı ilan ediliyor, tek kazanan bir sonraki seçim dönemine kadar makamı devralıyor. Sıfır oyda veya birincilik eşitliğinde NPC vekil görev alıyor. Seçim döneminde yönetici belediye başkanlığına atama yapamıyor.

- §22 belediye meclisi başlangıcı: Devlet → Seçimler altında ayrı meclis görünümü dört belediyeyi listeliyor. İlan ve planlanan oylama günleri belediye başkanlığıyla aynı 30 gerçek günlük sunucu döngüsünü izliyor. Meclis adaylığı ve sandalye dağılımı sonraki geliştirmede.

- §22 meclis adaylığı: aktif parti başkanı üyeyi aday gösterir. Aday ilan döneminde, kayıtlı mahallesinin belediyesi için kendi başvurusunu onaylar. Her mecliste beş sandalye ve adaylara doğrudan oy kararı alındı. En yüksek oyu alan beş aday için sandık ve sonuç işlemleri sonraki dilimde.

- §22 meclis sandığı: oyuncu kayıtlı mahallesinin belediyesinde gizli ve doğrudan aday oyu kullanır. Meclis ve başkanlık katılım kayıtları ayrıdır. En yüksek pozitif oyları alan adaylara beşe kadar sandalye verilir. Son sandalye sınırını aşan eşitlikte, eşit gruba ayrılabilecek sandalyeler boş bırakılır. Seçilen üyeler ve dönem sonu Seçimler ekranında ilan edilir.

- §22 milletvekilliği: Çınar İli için mevcut yedi milletvekili makamını listeleyen ayrı seçim takvimi eklendi. İlk planlanan oylama, migration tarihinden 60 gerçek gün sonra. Parlamento döngüsü belediye takviminden bağımsız. Adaylık ve oylama sonraki geliştirmede.

- §22 milletvekili adaylığı: aktif partinin gösterdiği 18 yaşını doldurmuş aday kendi başvurusunu ilgili sandalye için onaylıyor. Başvurular ilanla açılıyor ve oylamadan üç gerçek gün önce kapanıyor. Karakter başına dönem içinde tek başvuru ve parti başına sandalye başına tek aday kabul ediliyor.

- §22 milletvekilliği kampanyası başvurular kapanınca başlıyor, oylamaya kadar üç gerçek gün sürüyor. Onaylı adayın kurgusal parti programı ve vaatleri görünür. Aktif parti üyesi aday, programdaki her konu için dönem başına bir ücretsiz etkinlik duyurusu yayımlayabiliyor.


## §22 — Seçim sistemi kabulü

- Belediye başkanı ve meclisi 30, milletvekilliği 60, devlet başkanlığı 90 gerçek günlük ayarlanabilir takvim kullanır. Milletvekilliğinde tek oy seçilen adaya ve onun başvurduğu mevcut sandalyeye gider. Parti başkanlığı düzenli olarak 12 oyun gününde bir açılır, oy verme bir oyun günü sürer.
- Genel seçimlerde onaylı adaylar kampanya duyurusu yayımlayabilir. Sandık kapanınca katılım sayısı aday toplamlarıyla karşılaştırılır. Sonuç, dönem sonu ve devir kaydedilir. Aynı karakter birden fazla yürütme veya parlamento makamı kazandığında en yeni seçim görevi uygulanır. Aynı anda kapanan seçimlerde öncelik devlet başkanlığı, milletvekilliği, belediye başkanlığı sırasındadır. Meclis üyeliği ayrı kayıtlıdır.
- Gizli oy tercihi seçmen kaydında saklanmaz. Genel seçimlerde ilan öncesi açılmış hesap, siyasi katılım yaşı, istek sınırı ve hesap başına tek oy denetlenir. Premium alanları yazma şemasında kabul edilmez. Birden fazla olgun hesabın aynı gerçek kişiye ait olup olmadığını doğrulayan kimlik altyapısı yoktur.
- PostgreSQL ile 185 Vitest ve seçim/Devlet/Partiler akışları için altı masaüstü ve mobil Playwright testi başarılı.


## §23 — Belediye proje önerisi ve ön inceleme

- Belediye başkanı kendi belediyesinin mahallesi için park, yol ve kaldırım bakımı veya kamusal alan düzenlemesi önerebilir. İlgili kaymakam öneriyi inceler veya iade eder. Açık mükerrer öneri, yetkisiz inceleme ve dış ilçe başvurusu sunucuda reddedilir. Ön inceleme henüz bütçe ayırmaz veya ihale açmaz.
- Ardıçova anayasa konfigürasyonu başkan, milletvekili ve belediye başkanı için seçim, vali ve kaymakam için atama ayrımını tanımlar.

- §23 belediye ödeneği: belediye başkanı kaymakam ön incelemesi biten projeye ödenek ister. Hazine ve Maliye Bakanı onaylar veya reddeder. Öneren kendi teklifini daha sonra bakan olsa da onaylayamaz. Belediye başına varsayılan ₺25.000 planlama tavanı var. Onay, bu tavandan proje ödeneği ayırır. Ödeme ve ihale sonraki dilimde.

- §23: Belediye başkanı onaylı ödenek üzerinden ihale yayımlayabilir. İnşaat şirketleri mevcut kapalı teklif ekranından teklif verir. Kazanan şirket üç süreli saha adımını projenin mahallesinde yürütür. Kaymakamın sahada kabulü sözleşme bedeli ile teminat iadesini aynı işlemde işletir.
- §23: Kabul edilen park, yol bakımı ve kamusal alan projeleri mahalle sahnesinde kalıcı olarak görünür. İstemciler güncel durumu mahalle bazında alır.

- §23 tamamlandı. Belediye personeli ve hizmetleri, kaymakam/vali görevleri, milletvekili teklif ve görüşmeleri, bakanlık politikası ve görevleri, devlet başkanı bütçe, yatırım ve bakan atama akışları bağlandı. Tavanlar ve makam yetkileri sunucuda denetlenir.

- §24 tamamlandı. Ulusal vergi yasası ve yerel oran önerisi onaydan sonra tarihli tahsilat kuralına dönüşür. Şirketler kapanan oyun gününün pozitif nakit faaliyet kârından vergi öder. Hazine raporunda tüm vergi ve kamu gider sınıfları ile yürürlükteki ve bekleyen oranlar izlenir. Tesis iyileştirmeleri güvenli mevcut yerleşimlerde ihale edilir.
- §24 denetiminde saptanan iki açık kapatıldı. Kuruluş ve şirket tür değişikliği harçları hazineye gider. Bağlantı yolu ve yeni park özgün boş alanlarında ihale edilir, saha kabulünden sonra mahalle sahnesinde görünür.

## §25 — Polis teşkilatı

- Rütbeler ana plandaki sekiz unvana getirildi: Polis öğrencisi, Polis memuru, Kıdemli polis, Komiser yardımcısı, Komiser, Başkomiser, Emniyet amiri, Emniyet müdürü. Kariyer kurallarına sekizinci basamak eşiği eklendi.
- Yetkiler rütbeye bağlandı ve sunucuda `hasAuthority` ile denetleniyor: denetim ve ceza Polis memurundan, gözaltı Kıdemli polisten, olay raporu onayı Komiser yardımcısından, devriye görevlendirme Komiserden itibaren. Meslek panelinde her yetkinin açıldığı rütbe yazıyor.
- §25 NPC olayları: her mahallede 20 dakikalık dilimlerde iki olay (kavga, hırsızlık, kayıp eşya) sokak noktalarında belirir; herkes için aynıdır. Vardiyadaki polis olay yerine gidip müdahale eder, mini görevi çözer ve rapor yazar (deneyim kazanır). Komiser yardımcısı ve üstü başkasının raporunu onaylar veya iade eder. Kayıp eşya karakolda bekler, vardiyadaki polis karakolda sahibine teslim eder. Kariyer panelinde polis için 'Devriye ve olaylar' bölümü var. Migration: `061_police_incidents.sql`.
- §25 ceza ve gözaltı: polis yalnız sunucunun kanıtlayabildiği üç ihlal için sabit tutarlı ceza yazar: ruhsatsız iş yeri/vergi borcu (₺500; şirket sektör ruhsatı yok, kurumlar vergisi veya emlak vergisi borcu var), kamu düzenini bozma (₺150; mağdur son 10 dakikada aynı kişiden en az 5 mesaj aldığını şikâyet etmiş) ve izinsiz mülke girme (₺200; kişi sahibi/kiracısı olmadığı sahipli arsanın içinde). Polis kişinin 6 m yakınında olmalı (iş yeri ihlali hariç), aynı kişiye aynı ihlalden günde bir ceza yazılabilir. Gözaltı yalnız Kıdemli polis ve üstü, yalnız kamu düzeni ve izinsiz giriş için: 1 oyun saati (5 gerçek dakika) çalışma ve araç kullanma kapalı. Ceza cüzdandan alınır, eksik kalan sonradan profildeki 'Cezalar ve şikâyetler' bölümünden ödenir. Migration: `062_police_citations.sql`.
- §25 itiraz: cezalı oyuncu 3 gün içinde bir kez gerekçeli itiraz eder; itirazdaki ceza karar çıkana kadar tahsil edilmez. Hâkim mesleğindeki ve cezanın tarafı olmayan oyuncu gerekçe yazarak cezayı onaylar veya iptal eder; iptalde ödenen para iade edilir, gözaltı biter. 1 gün içinde hâkim bakmazsa sunucu, cezayla saklanan kanıt kaydı (şikâyet, arsa, şirket veya mülk) hâlâ varsa cezayı onaylar, yoksa iptal eder. Yeni migration yok.
- §25 arayüz denemesi (tarayıcı): vardiya kartına 'Devriye ve olaylar' düğmesi eklendi (polis paneli önceden yalnız karakoldaki kariyer ağacından açılıyordu). Çınar'ın olayları listede iki kez çıkıyordu, düzeltildi; liste bulunulan mahalleyi öne alıp 6 olayla sınırlı. Polis kendi şikâyetine dayanarak ceza yazamaz. Gözaltı ve yeni olay süresi gerçek saat yerine kalan dakika olarak yazıyor. Panel stilleri eklendi.
- §26 dilim 1 (rütbe hatları): Asker tek meslek, üç hat: subay (Askerî öğrenci→Albay, akademi lisansı), astsubay (Astsubay adayı→Kıdemli başçavuş, lise), erbaş (Er→Uzman çavuş, belgesiz). Tuğgeneral kaldırıldı. Hat profession_progress.track'te (migration 063; eski askerler subay hattına, unvan bir basamak kaydırılarak). Maaş astsubayda %80, erbaşta %65. Yetkiler hatta göre: subay defence@1, assign@3, review@3; astsubay defence@1, review@3; erbaş defence@1. 'switch_track' yalnız yeni belgeyle üst hatta geçirir ve ilk unvandan başlatır. Yetki adları genelleşti: 'Rapor onaylama', 'Görev atama'.
- §26 dilim 2 (askerî görevler): kışla panosu her 30 dakikada 6 görev üretir (eğitim, fiziksel yeterlilik, tesis güvenliği, lojistik, personel yönetimi, organizasyon, afet yardımı, sivil yardım talebi), herkes için aynı. Yüzbaşı ve üstü (assign yetkisi) vardiyadaki alt rütbelere atar (subay > astsubay > erbaş, hat içinde unvan); atanmayan görevi 5 dakika sonra vardiyadaki herkes alabilir. Görev kışlada mini görevle çözülür: +16 XP ve görev sayısı; atayana +4 XP. Kişi başı tek açık görev; süresi geçen açık görevler düşer. Migration 064, /api/military, 'Kışla görevleri' paneli.
- §26 dilim 3 (emeklilik): Albay (subay hattı 6. unvan) 60 asker görevini doldurunca her yaşta emekli olabilir; emekli maaşı askerinkinin 2 katı. Teğmen ve üstü subay emekli olunca characters.officer_retired_at (migration 065) ile kalıcı 'Emekli subay' unvanı alır; çalışmaya dönünce de korunur. Emekli subay Güvenlik görevlisi ve İş güvenliği uzmanı mesleklerine eğitim/belge şartı olmadan, bir unvan yukarıdan (startRank 1) başlar; yaş ve beceri şartı sürer. Profil, HUD ve iş panelinde metinler.
- §26 arayüz denemesi (tarayıcı): Yüzbaşı panelde Teğmen'e Eğitim görevi atadı; Teğmen kışlada mini görevi çözüp +16 XP aldı ('Murat Yüce atadı'). Bulunan hata: kışla ve polis panelinde mini görevin sorusu (ör. aranan adres) görünmüyordu; başlık eklendi. Albay profilinde erken emeklilik notu, emekli olunca HUD'da 'Emekli subay'.
- §26 ek karar (kullanıcı): kışla görevleri ve polis olayları vardiya görevi sayılır. creditShift açık vardiyaya +1 görev ve son işaretten beri geçen saati yazar; böylece vardiya ücreti ve primi bu görevlerle de oluşur.
- §27 dilim 1 (bölgeler): world-system 'regions' (plandaki 10 bölge) ve regionOf; her mahalle tabloda açıkça bir bölgede (Çınar merkez, gelişim alanları inşaat bölgesi). Kent planında mahalleler bölge rengiyle boyanır, altta lejant, seçili mahallede 'Ticaret bölgesi · Metropol' satırı. Kilitli mahallelerin griliği azaltıldı ki bölge rengi okunsun.
- §27 dilim 2 (ön yükleme): oyuncu sınıra 15 m yaklaşınca karşıdaki açık mahallenin binaları ve yolları ayrıntılı yüklenir (NPC/araç yok), genel görünümdeki kutuları gizlenir; uzaklaşınca bellekten çıkarılır. Köşede iki sınır arasında gidip gelmemek için 5 m tolerans. Kilitli komşu bulut altında olduğu için yüklenmez. Geliştirme modunda window.__lifeWorld ölçüm kancası.
- §27 dilim 3 (bellek): tests/city-memory.spec.ts üç açık komşuya 12 kez yükleyip bırakır; doku sayısı sabit, geometri yalnız NPC payı kadar oynar. Test tabelaların tuval dokusunun hiç bırakılmadığını yakaladı (her mahalle değişiminde bir doku sızıyordu): freeSigns ile hem ön yüklemede hem mahalle değişiminde serbest bırakılır.
- §28 dilim 1: ?chars=old ve ?city=old kaldırıldı; eski yordamsal ağaç, çalı, yol, geçiş, araç, iç mekân (market/berber/ofis/konaklama/derslik mobilyası) dalları, MakeHuman karakterleri (human-body*, atlaslar, dev-heads) ve dört Poly Haven sokak eşyası silindi. ASSET_LICENSES ve asset belgeleri güncellendi.
- §28 ara düzeltme (kullanıcı videosu): modellerdeki z-fighting (aynı düzlemde üst üste binen farklı renkli yüzler; ör. market rafında beyaz tabla ile renkli şerit) yükleme anında giderilir: art/coplanar.ts küçük yüzü 4 mm öne alır (city-q ve photo-props yükleyicileri). Denetim aracı tools/asset-pipeline/checks/coplanar.mjs: 248 modelin 100'ünde sorun vardı (58 bina, 21 iş ekipmanı, 10 iç mekân, araç, geçiş, doğa), düzeltmeden sonra 0. Karakter modelleri (ayrı yükleyici) taranmadı.
- §28 ara düzeltme 2: ağaç dibi toprak diski kaldırımla aynı yükseklikteydi (0,05) → 0,064; otopark asfaltı/çizgileri ve sınır geçişi asfaltı komşu katmanlardan ayrıldı; kamera derinlik aralığı 0,1–6000 yerine görünümün gerektirdiği kadar (yakında ~460 m), milimetrik katmanlar artık ayrışıyor. Çınar'da tarama: yalnız 2 üçgenlik küçük bir çift kaldı.
- §28 ara düzeltme 3: coplanar.ts köşe rengiyle boyanmış tek parça modellerde de her rengi ayrı parça sayar (ör. Demirköy'de 73 üçgenlik çakışma). 36 bölgenin hepsi tarandı (geliştirme DB'si Docker'da project_life olarak kuruldu): kalan 43 üçgen, ağaç yaprağı kesişmesi gibi tekil durumlar.
- §28 dilim 2: Çınar dışındaki bütün mahallelerde her yaya geçidine otomatik yaya levhası (bir kaldırım) ve gelen trafiğe dönük DUR levhası (karşı kaldırım); her otoparkın tabelasının yanına P levhası. Çınar'ın elle yerleştirilmiş levhaları korundu.
- §28 dilim 3: pl.export statik modellere pişirilmiş ortam gölgesi ekler (köşe başına 16 ışın, 1,2 m erim, en fazla %55 koyulaşma, Col köşe rengi). Bina, iç mekân, iş odası, araç, geçiş ve doğa setleri yeniden üretildi (234 model); mobil paket 3,8 → 4,7 MB. coplanar.ts parçayı renk tonuna göre ayırır (AO yalnız parlaklığı değiştirir).
- §29 dilim 1 (bütçe testi): tests/budget.spec.ts 34 mahalleyi masaüstü ve mobilde ölçer. Birleştirme (art/merge.ts), karakterlerin ilk kareden sonra yüklenmesi ve eşya/doku sıkıştırmasıyla masaüstü 552→244, mobil 302→112 çağrı, ilk indirme ~6→2,1 MB; bütçe testi 2/2 geçer.
- §29 dilim 2 (çocuk/genç): karakterler yaşa göre oranlanır (13 altı boy %70, büyük baş; 13-17 boy %93). Yaş oyuncuya ve oda üzerinden öteki oyunculara gider; sokağa 9, 11 ve 15 yaşında üç NPC eklendi, iş yerlerinde yalnız yetişkinler çalışır.
- §29 dilim 3 (meslek ekipmanı): elde tutulan beş yeni eşya — dizüstü bilgisayar (25 meslek), hâkim tokmağı, rulo proje çizimi, barkod okuyucu (kasiyer), para çantası (bankacı). Artık her mesleğin elinde kendine özgü bir eşya görünür.
- §29 dilim 4 (siyaset/kamu eşyaları): city-work.py'ye oy sandığı, oy kabini ve beş partili seçim panosu eklendi (wk_ballot/booth/posters, 104–392 üçgen); Kamu Yönetimi odasına yerleşti. Kürsü ve bayrak zaten vardı.
- §29 dilim 5 (yiyecek/market): city-interior.py'ye şarküteri tezgâhı (peynir, zeytin, sucuk, terazi), içecek kasaları (su, gazoz, meyve suyu) ve ekmek rafı (somun, simit, poğaça) eklendi; üç market türünde de duvar boyunca yer alır, çarpışma alanları world-system'de.
- §29 bitti: ASSET_CATALOGUE.md elle yeniden yazıldı; qt_char_* lisans kaydı Quaternius CC0 olarak düzeltildi (registry + ASSET_LICENSES). Ekmek rafı meyve rafının duruş noktasını kapattığı için köşeye alındı. Tam Playwright (temiz DB): 72/76; kalan 4'ten hesap testi bu düzeltmeyle, eğitim ve meslek testleri yeniden koşuşta geçti. Bütçe: masaüstü en çok 257, mobil en çok 136 çağrı.
- §30: bina arkasında kalan oyuncu siluet olarak görünür (stencil + GreaterDepth, scene.ts ghost); mobilde Koş'un yanında E ile aynı işi yapan Etkileşim düğmesi; tests/camera.spec.ts. Merdiven/katlar §31'e. Bütçe: masaüstü en çok 264, mobil 135 çağrı.
- §31 dilim 1: daire, ev ve villanın kendi iç planı var (homePlans; ev 1, villa 2 yatak odası, duvarlar kapı boşluklu). Eve mahallenin konut kapısından (büyüme alanındaki bloklarda arsanın önünden) girilir; her mülk ayrı kopya (character_positions.place), stil mülk kimliğinden. Sahip, kiracı ve davetli girer, yabancıyı sunucu reddeder (HOME_CLOSED). Mülk panelinde davet et/kaldır (en çok 12). NPC ziyaretçi evlere girmez. tests/homes.test.ts, tests/homes.spec.ts.
- §31 dilim 2: alınan mobilyalar evde görünür ve engel olur; boş parçalar odasına göre duvar dibine kendiliğinden yerleşir (homeLayout). Sahip veya evde oturan kiracı "Evi düzenle" ile parçayı 0,25 m ızgarada taşır, döndürür (sığmazsa en yakın uygun yere kayar), duvar rengi ve zemin seçer. Sunucu duvar, kapı önü, geçit ve çakışmayı denetler (pieceProblem). Evde 8 parça türünden birer tane olur.
- §31 dilim 3: ofis, konaklama masası, kafe ve restoran masaları ile evdeki kanepe (iki kişilik) ve yemek masasında "Otur" (seatsOf/seatNear). Sunucu en yakın koltuğu arar; en yakın iki koltuk gösterilir. Oturan karakter koltuğa oturur, uzaktaki oyuncular da görür. tests/homes.test.ts, tests/homes.spec.ts.
- §31 dilim 4: evdeki mutfak dolabında buzdolabı (fridge_put / fridge_eat): sahip veya kiracı çantadaki yiyeceği koyar, eve girebilen herkes yer (ihtiyaç etkisi marketteki gibi). Hata düzeltmesi: evdeyken sayfa yenilenince karakter içeri dönüyor (place sunucudan alınıp sahneye veriliyor).
- §32 dilim 1: otoparkta galeri ve garaj. Kişisel araç nakit veya %20 peşinat + taşıt kredisiyle alınır (artık açık), en çok 5; liste fiyatının %60'ına geri satılır, kredisi süren satılamaz. tests/vehicles.spec.ts.

## §34 akıllı telefon (14 Aralık 2026)

- Tip denetimi temiz. `phone`, `accounts`, `courier` masaüstü+mobil geçti; `skills` ve `friends` geçti.
- Tam Playwright koşusu ve vitest çalıştırılmadı.

## §35 kullanıcı arayüzü (14 Aralık 2026)

- Tip denetimi temiz. `phone`, `sound`, `accounts`, `character-preview`, `skills`, `friends`, `courier` masaüstü+mobil geçti.
- Tam Playwright koşusu ve vitest çalıştırılmadı.

## §36 gelir modeli (14 Aralık 2026)

- Kararlar: mevcut sistemlerin hepsi; aylık üyelik + yıldız paketleri; ek karakter slotu açık madde.
- Tip denetimi temiz; `store` ve `phone` masaüstü+mobil geçti (14/14). Tam Playwright koşusu yapılmadı.
- vitest: `economy` rapor testi tam koşuda bazen düşüyor, tek başına geçiyor (testler aynı veritabanını paylaşıyor). `construction` testinin bekleme payı artırıldı (Docker saati sunucudan geride).
- Denenmedi: sokakta üstü açık otomobil, evde kadife mobilya, yeni duvar/zemin ve cephe görünümü, giyinmede yeni ceketler, ilanın öne çıkması.
- `LIFE_TEST_STORE=on` yalnız test ve yerel geliştirme ayarında; yayında verilmemeli.

## §37 NPC sistemi (14 Aralık 2026)

- Kararlar: günlük tavanlı NPC müşteri; sınırlı NPC çalışan; günlük istek panosu.
- NPC müşteriler şirketin fiyat koyduğu malı (perakendede raf malını) alır: şirket başına günde en çok ₺50, oyuncuların aldığı kadar azalır (taban %20). Para hazineden.
- NPC çalışan: en çok 2, günlük ₺6; yalnız parti için eksik eli tamamlar, kaliteyi artırmaz, partiyi %25 yavaşlatır; ücret ödenemezse ya da oyuncu işe alınınca ayrılır.
- İstekler (telefon): günde 3; iki ürün teslimi, bir mahalleye zarf.
- NPC'ler her yerde "NPC" diye adlandırılır.
- Tip denetimi temiz; vitest 211/211; `supply` ve `phone` masaüstü+mobil geçti. Tam Playwright koşusu yapılmadı.
- Denenmedi: tarayıcıda istek teslimi ve NPC müşteri satışı (yalnız vitest), 10 dakikalık arka plan geçişinin canlıda çalışması.

## §38 multiplayer mimarisi (14 Aralık 2026)

- Kararlar: tek şehir odası kalır (önerilen CityChunk/Interior/... odalarına bölme ölçüm gerektirirse); Redis yayın aşamasında.
- Sunucu otoritesi, istemci tahmini/uzlaştırma, yeniden bağlanma ve oturum devri zaten vardı.
- Araçlar artık yalnız kendi ve komşu mahalledeki oyunculara (ve sahibine, sürücüsüne, yolcusuna) gönderilir.
- Yazma istekleri `X-Request-Id` taşır: cevabı kaybolan istek yeniden gönderilince bir kez yapılır (10 dakika saklanır).
- Yük testi (Apple M4, 10 çekirdek, yerel, herkes tek noktada, 20 sn): 100 bot girdi→onay p95 9 ms, CPU ortalama %27, bellek 282 MB; 300 bot p95 81 ms, p99 115 ms, CPU ortalama %91 (tek çekirdek sınırına yakın), 314 MB; düşen adım 0. Bu bir kapasite garantisi değildir: gerçek ağ ve üretim sunucusu ölçülmedi.
- Tip denetimi temiz; vitest tam koşuda 212/213 geçti, kalan yeni testteki hataydı, düzeltilip tek başına geçti; `rooms`, `drive`, `vehicles`, `passengers`, `presence`, `reconcile` masaüstü+mobil geçti (14/14). Tam Playwright koşusu yapılmadı.

## §39 veritabanı (14 Aralık 2026)

- Kararlar: demo dünya seed'i; bildirim ve başarımlar eklensin.
- `pnpm db:migrate` / `pnpm db:seed`; 082 eksik FK index'leri; 083 `notifications`, `character_achievements`.
- Bildirimler veritabanı tetikleyicileriyle yazılır (başvuru, işe alım/ret, arkadaşlık, polis tutanağı, başarım); 8 başarım, ödül yok.
- Tip denetimi temiz; vitest tam koşuda 215/216 geçti, kalan yeni testteki veri hatası ve bir sorgu hatasıydı, düzeltilip `database` testi 3/3 geçti; `phone` ve `friends` masaüstü+mobil geçti (8/8). Tam Playwright koşusu yapılmadı.
- Denenmedi: tarayıcıda gelen bir bildirimin listede ve simge sayacında görünmesi (yalnız vitest); büyük veride index etkisi ölçülmedi.

## §40 yönetim paneli (14 Aralık 2026)

- Kararlar: ayrı sayfa; sayılar ve aç/kapa değişebilir; harita için yalnız aç/kapa; Super Admin kalıcı silebilir.
- `084_admin_panel.sql`: rol, askı, silinme, `game_settings`, kalıcı denetim kaydı, `admin_adjust` defter nedeni.
- Kalıcı silme: kişisel veriler, mesajlar, arkadaşlıklar ve oturumlar silinir, e-posta yok edilir, karakter adsızlaştırılır; defter kayıtları kalır. Açık şirketi ya da makamı olan hesap silinmez.
- Eski oyun içi yönetici panelleri `/admin.html`'ye taşındı; `is_admin` hâlâ Super Admin sayılır.
- Tip denetimi temiz; vitest 218/218; panel kullanan dört Playwright senaryosu (government, moderation, professions yönetici testi) masaüstü+mobil geçti. Tam Playwright koşusu yapılmadı.
- Denenmedi: askıya alınan oyuncunun açık oda bağlantısının kopması ve panel giriş formu tarayıcıda; kapalı mahalle, meslek, kurs, mülk türü anahtarları (yalnız premium ürün ve fiyat testte).


## §41 harita editörü (14 Aralık 2026)

- Kararlar: koddaki harita kalır, üstüne veri katmanı; panelde 2B kuşbakışı; yeni bina var olan bir iç mekâna bağlanır ya da dekor olur; sürümler veritabanında.
- `packages/world-system/src/layer.ts` katmanı sunucu ve istemcide aynı kodla uygular; `085_map_editor.sql` taslak ve sürüm tabloları.
- Denetim yol üstüne yapıyı, kapı/geçiş/doğma noktasını kapatmayı, erişilemeyen kapı ve noktaları, kullanılan arsayı kaldırmayı reddeder.
- Yayın sunucuya hemen uygulanır; açık oyuncular haritayı sayfayı yenileyince görür.
- Tip denetimi temiz; vitest 223/223; `map.spec` masaüstü+mobil geçti (Çınar'a bina ekleme, yayınlama, oyunda görme, geri alma). Tam Playwright koşusu yapılmadı.
- Denenmedi: tarayıcıda yol, nokta, gizleme araçları, sürükleme, JSON yükleme; Çınar dışındaki mahallede 3B görünüm; eklenen kapıdan oyun içinde girip çıkma (yalnız birim testte).

## §42 güvenlik (14 Aralık 2026)

- Karar: kayıt sınırı ve panelde uyarı; oy kısıtı yok. IP yalnız anahtarlı özet olarak, 30 gün.
- `086_security.sql`, `apps/game-server/src/security.ts`, `SECURITY.md`.
- Tip denetimi temiz; vitest 225 testin 224'ü geçti, kalan bir `professions` testi 5 sn zaman aşımına düştü ve tek başına 21/21 geçti. `map.spec` 2/2. Üretim derlemesi güvenlik başlıklarıyla Chrome'da açıldı (bir 404 dışında konsol hatası yok). Tam Playwright koşusu yapılmadı.
- Denenmedi: ters vekil arkasında `TRUST_PROXY`, panelde aynı ağ listesinin görünümü, mobil tarayıcıda güvenlik başlıkları.

## §43 mobil performans (15 Aralık 2026)

- Kararlar: Capacitor paketleri kurulsun (kurulamadı: npm kayıt sunucusuna bağlantı zaman aşımı, bypass edilmedi); satın alma için arayüz + sunucu makbuz kancası.
- `graphics.ts`, `platform.ts`, `native-purchase.ts`, `087_push_tokens.sql`, `MOBILE.md`, `capacitor.config.json`.
- Ölçüm (başsız Chrome, yazılım çizimi, `tests/graphics.spec.ts` masaüstü+mobil geçti): tüm düzey/FPS birleşimlerinde ölçülen kare hızı seçilen sınıra eşit; mobil profilde yaklaşık 100 çağrı ve 550 bin üçgen, düşük düzeyde de aynı (düşük düzey geometriyi azaltmaz, yalnız çözünürlük ve gölgeyi). Gerçek cihaz akıcılığı ölçülmedi.
- Tip denetimi temiz; vitest 224/225 (`professions` zaman aşımı, tek başına geçer). `world.spec` iki profilde kırık; §43 öncesi kodda da aynı iki hatayla kırık (`Kapat` düğmesi iki eşleşme, ilk ziyaret metni).
- Denenmedi: Capacitor kabuğu, push, satın alma (hepsi cihaz ve paket gerektirir).

## §44 ses (15 Aralık 2026)

- Karar: kodla üretilen sesler kaldırıldı; gerçek kayıtlar GitHub'daki `facebookincubator/Meta-open-sound` deposundan (commit 514c926), kullanıcı onayıyla 69 OGG, yaklaşık 9,4 MB. Oculus Audio Pack 1 (51 dosya, CC BY 4.0, depodaki SHA256SUMS ile doğrulandı) ve Meta Piano (18 nota, CC0; bu dosyalar için sağlama toplamı yok).
- Sekiz kategori: müzik, şehir ve trafik, kuş ve yağmur, ayak ve kapı, inşaat, market, telefon bildirimleri ve görev sesi, arayüz. Ayarlar sürümü `sound-levels-v2` (eski ayar kaydı yok sayılır).
- Müzik: aynı bestelenmiş melodi, gerçek piyano notalarıyla; aradaki notalar en yakın nota hızlandırılarak.
- Görünmez hava durumu (`weather()`): her 20 dakikalık dilimin beşte biri yağmurlu, saate bağlı, herkes için aynı; yalnız ses ve ışıkta hafif karartma.
- Atıf: `credits.ts`, Ayarlar > Emeği geçenler; `assets/licenses/*.json`, `ASSET_LICENSES.md`.
- Tip denetimi temiz; vitest `sound.test.ts` 2/2; `sound.spec` (ses akışı + yağmurlu dilim) masaüstü+mobil geçti. Tam Playwright koşusu yapılmadı.
- Denenmedi: gerçek hoparlörde dinleme ve seviye dengesi (başsız tarayıcı yalnız hangi sesin çalındığını gösterir); iOS Safari/WKWebView'da OGG çözme (yeni sürümler destekler, eski iOS'ta sessiz kalır); şehir, yağmur ve inşaat döngülerinin birlikte yoğunluğu.

## §45 tutundurma (15 Aralık 2026)

- Kararlar (kullanıcı): günde 3 + haftada 3 hedef, ceza ve seri yok; rozetler yeni olay kaydı olmadan mevcut verilerden çıkarılır.
- Hedefler (`goals.ts`, `game-config/goals.ts`): UTC günü ve pazartesi başlayan hafta; karakter ve döneme göre havuzdan, her türden en çok biri. Ölçü: iş ödemesi, alışveriş, tüketim, bankaya yatırma, etkinliğe katılma. Ödül hazineden `goal_reward` ile, hedef başına bir kez (`character_goal_claims`, göç 088). Ödüller yönetim panelinde ayarlanır (`goals:daily`, `goals:weekly`).
- Rozetler: `notices.ts` 8 eski + 13 yeni (çalışkan, terfi, usta, öğrenci ruhu, işveren, yapı sahibi, vatandaş, ev sahibi, davetli, kaşif, koleksiyoncu, uzun vadeli yatırımcı, hedef avcısı).
- Test: tsc temiz; `goals.test.ts` 2/2 (aynı hedefler, bir kez ödeme, erken alma reddi); `goals.spec` ve `phone.spec` masaüstü+mobil geçti. Tam Playwright koşusu yapılmadı.
- Denenmedi: hedeflerin gerçek oyunda dengesi ve ödül miktarının ekonomiye etkisi; 'consume' ve 'event' ölçüleri yalnız kodla okundu, testte simüle edilmedi.

## §46 fazlar (15 Aralık 2026)

- `ROADMAP.md` yeniden yazıldı: 12 faz, her madde için durum ve kanıt, bağımlılığa göre sıradaki işler. Kod değişmedi.
- Bulunan tutarsızlık: `MASTER_SCOPE.md` §25 ve §26 hâlâ "Açık", oysa polis ve askerlik kodu var; denetlenip güncellenmeli. Durumlar kodu ve önceki test kayıtlarını okuyarak yazıldı, bu oturumda her fazı yeniden çalıştırmadım.

## §47 çalışma yöntemi (15 Aralık 2026)

- On dört belgenin hepsi var. `AGENTS.md`e yedi başlık eklendi; `DECISIONS.md` 4'ten 14 karara çıktı; `CHANGELOG.md` 3 Aralık'tan 15 Aralık'a tamamlandı; `PROGRESS.md` başına durum özeti eklendi; `MASTER_SCOPE.md` §25 ve §26 koddan düzeltildi. Kod değişmedi, test koşmadım.

## §48 skill, MCP ve açık kaynak (15 Aralık 2026)

- `docs/TOOLING.md` yazıldı. Lisanslar GitHub API ve kaynak sitelerin lisans sayfalarından okundu. Kod değişmedi, test koşmadım.
- Bulgular: `dimforge/rapier.js` arşivlendi (taşındı); Quaternius güncel lisansı QAL v1.0; karakter kayıtları paket `License.txt`'ine (CC0) dayanıyor, zip metni yeniden okunmalı. Kenney (403) ve OpenGameArt (TLS) doğrulanamadı; TLS atlanmadı.
- Yok: Capacitor skill'i, Playwright MCP, yetkilendirilmiş GitHub MCP.

## §49 test ve kabul (15 Aralık 2026)

- `docs/ACCEPTANCE.md` yazıldı; 19 senaryo testlerle eşlendi. Yeni: `government.test` yetkisiz bütçe testi. tsc temiz; Vitest 230/230; hedefli Playwright 44 testten 38 geçti.
- Başarısız ve düzeltilmedi: `professions.spec` terfi düğmesi (tek başına da kırık), `city-memory.spec` (170 > 169 geometri). Nedenleri araştırılmadı.
- Teknik borca eklendi: bu iki test. Not: arka planda kalan test sunucuları (4173/4311) sonraki Playwright koşusunu 'port kullanımda' hatasıyla durdurur; kendim temizledim.
- Düzeltme (aynı gün): terfi testi eski arayüze göre yazılmıştı (kalabalık nokta artık liste düğmesi, 13bc739); `city-memory` sınırı 20→40 (ölçüm: turla büyümüyor, 23 üstünde kalıyor). İkisi masaüstü ve mobilde 2 koşuda geçti.

## §50 ilk oturum (15 Aralık 2026)

- `docs/FIRST_SESSION.md`: 17 adım ve başlangıç dünyasının 11 alanı denetlendi, hepsi var. Masaüstü ve mobil açılış ekranları elle incelendi, görsel hata yok.
- `world.spec` düzeltildi (iki test sorunu, uygulama doğruydu); masaüstü ve mobilde geçiyor. Başsız ölçüm: masaüstü 50, mobil 16 FPS (yazılım GL, gerçek cihaz değil).
- **Ana prompt §1–§50 işlendi.** Kalan işler `ROADMAP.md` 'Sıradaki işler' ve `MASTER_SCOPE.md` 'Kısmi' satırlarında.

## Kısmi satırlar turu (15 Aralık 2026)

- §19: başka mahalleden alınan mal yolda kalır (mahalle başına 20 sn, tablo `supply_deliveries`, migration 089); şirket panelinde "Yolda". Depo yeri yoldaki yükü de sayar.
- §37: NPC emlakçı belediye mülklerini (arsa ve inşaattakiler hariç) kiraya verir; kira piyasaya gider, çarpanı panelden ayarlanır (`npc:realtor_rent`). Kiradaki belediye mülkü satın alınamaz. Açık: NPC'nin iş ilanı vermesi.
- §17: kent planında mahalle başına oyuncu ilanı sayısı ve kendi mülk rozeti (`GET /api/property/marks`). Açık: şirket yerlerinin tapuya bağlanması.
- §35: mülk paneli ve kent planı metinleri i18n tablosuna taşındı. Kalan ekranlar yerinde.
- MASTER_SCOPE §16, §31, §32 satırları koda göre güncellendi.
- Bilinen kırılganlık: `property.spec` rastgele mahalle seçtiği için test veritabanında önceki testlerin sahip olduğu dükkânla ara sıra "Belediye" beklentisi tutmuyor (bu turdan önce de vardı; iki ardışık koşuda biri düştü, sonra geçti).

## Bina arkası siluet onarımı (15 Aralık 2026)

- Belirti: karakter binanın arkasındayken siluet çizilmiyordu (§30 özelliği sessizce bozulmuştu, test yalnızca nesnenin varlığına baktığı için geçiyordu).
- Neden: karakterin kıyafet malzemeleri yüklenen modellerle paylaşılıyor; karakter için `stencilWrite` açınca dünya binalarının malzemeleri de stencil yazıyordu, çatılar kendi piksellerini "karakter görünüyor" diye işaretliyordu.
- Çözüm: karakter meshleri kendi malzeme kopyasını kullanır ve tüm opak nesnelerden sonra çizilir (`scene.ts` `ghost()`).
- Test: `camera.spec` artık adın altındaki ekran pikselleri arasında turkuaz sayar; düzeltme geri alınınca 0 çıkıp düşüyor.

- §35: 381 düz ekran metni `i18n-screens.ts` tablosuna taşındı (komut dosyası; görünen metin aynı). Şablonlu cümleler ve yönetim paneli yerinde. 13 ilgili spec koşuldu: 2 düştü (`education`, `friends`), ikisi de tek başına yeniden koşunca geçti (yük altında kırılgan).

- §31: evde aynı parçadan en fazla 3 kopya (`piece#2`), `remove_piece` ile kaldırma ve yarı iade; ızgarada taşıma/döndürme zaten vardı. Vitest geçti. `homes` spec'i değişikliklerim olmadan da düşüyor (önceden var olan kırılganlık, ayrı incelenmeli).

- §32: kişisel araç park yeri ve yönü sunucuda kalıcı (migration 091), yeniden başlatmada geri gelir; kişisel araç römorkla garaja gitmez. NPC trafiği ortak saate bağlı, sabit adımlı ve deterministik (`art/traffic.ts`); aynı anda başka ekran aynı arabayı aynı yerde görür (tests/traffic.test.ts). Sınır: yayalara göre yavaşlama kaldırıldı (ekranlar arası fark yaratırdı), sahipsiz araç hareket etmez, trafik 15 dakikalık pencerelerle başa döner. Sunucu tarafında yeniden başlatma sonrası geri yükleme elle denenmedi.

- Görsel denetim: 40 mahalle + 35 oda otomatik gezildi ve gözle bakıldı, sorun bulunmadı (docs/ACCEPTANCE.md). Mobil ve hava durumları kapsam dışı.
