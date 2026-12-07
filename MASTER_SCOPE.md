# Ana prompt kapsam ve kabul kaydı

Kaynak: **PROJECT LIFE — MULTIPLAYER GERÇEK HAYAT SİMÜLASYONU MASTER DEVELOPMENT PROMPT**. Aşağıdaki numaralar kaynak metindeki bölümlerdir. Bu tablo bir kapsam dizinidir. Ayrıntılı kabul koşulları kaynak metinde geçerlidir ve geliştirme sırasında ilgili bölümden tek tek çıkarılır.

Durumlar: **Var** = çalışan temel mevcut, tam kabul ayrıca denetlenir. **Kısmi** = çalışan bir alt küme mevcut. **Açık** = bu kapsam için henüz doğrulanmış bir oyun akışı yok. **Süreç** = geliştirme ve kabul kuralı. Bölüm sayısından tamamlanma yüzdesi hesaplanmaz.

| § | Kapsam | Durum | Kapatmak için kalan ana işler |
|---|---|---|---|
| 1 | Rol ve sorumluluk | Süreç | Her teslimi ana prompt ve kabul ölçütlerine bağla. |
| 2 | Referans oyunlar | Süreç | On referansın değerlendirmesi GAME_DESIGN_DOCUMENT.md içinde kayıtlı. Özgünlük ve varlık lisansı her teslimde kontrol edilir. |
| 3 | Teknik gereksinimler | Kısmi | PWA manifesti/kurulumu, iOS/Android ikonları ve çevrimdışı misafir dünyası uygulandı; Capacitor paketleme, gerçek cihaz doğrulaması ve üretim altyapısı açık. |
| 4 | Dosya mimarisi | Kısmi | Henüz uygulanmayan sistemlerin modüllerini geliştikçe ekle. |
| 5 | Ana oyun döngüsü | Kısmi | Eğitim, mülk, toplum ve kamuyu karakter döngüsüne bağla. |
| 6 | Karakter ve yaş | Var | Bütün satırlar uygulandı. Siyasi katılımın yaş eşiği (18) tanımlı ve profilde görünür, §21–22 geldiğinde oradan denetlenecek. Nesil devamı prompt gereği sonraki aşama. |
| 7 | İhtiyaçlar | Var | Dokuz ihtiyaç, yedi örnek etki, zaman ve çevrimdışı kuralları uygulandı. Spor salonu, kafe gibi yeni mekânlar §31 ve §33 ile genişler. |
| 8 | Beceriler | Var | Yirmi beceri; eğitim, çalışma, görev ve deneyimle gelişir; yeterlilik, performans ve terfi olasılığını etkiler. Hukuk, siyaset, askerlik ve sağlık mesleklerini açan başlıklar kendi ağırlıklarını ekler; okul eğitimi §9. |
| 9 | Eğitim | Var | On bir kurum, ders, sınav ve belge; mevcut işler belge veya deneyim ister. Yeni mesleklerin kendisi §10. |
| 10 | Meslekler | Kısmi | Listedeki bütün meslekler on sekiz alanıyla veri olarak tanımlı; başvuru, görev, maaş, terfi ve emeklilik tek motorla çalışır. Seçimle veya atamayla gelinen görevlere giriş §20–21’i, yetkilerin oyun içi etkisi ilgili başlıkları bekler. Sözleşme ve vardiya §11, kariyer ağacı görünümü §12. |
| 11 | Çalışma ve vardiya | Var | On bir alanlı sözleşme, sekiz oyun saatlik vardiya, etkin görev ve pasif süre, on yedi mini görev, süreye göre maaş, prim, ücretli izin, sunucu denetimi ve oyun zamanı için yönetim paneli. NPC olayları soru olarak oynanır; sahnede NPC olayı ve gerçek trafik yönetimi yok. Oyuncu işveren sözleşmeleri şirket başlıklarında. |
| 12 | Kariyer ve terfi | Kısmi | Meslek başına kariyer ağacı, dokuz basamaklı şirket kariyeri, yedi terfi ölçütü, otomatik ve onaylı terfi, görsel ağaç. Zincir işletme şimdilik en az dört çalışanlı limited şirkettir; gerçek şubeler işletme başlıklarını, seçim ve atamayla gelinen görevler §20–21’i bekler. |
| 13 | Şirket kurma | Kısmi | On dört şirket türü, kuruluş adımları, on beş sahip yetkisi, ücret rezervi, güvence fonu ve iflas çalışır. Şirket vardiyası hâlâ ofisteki masadadır; araçlar sürülmez. Gerçek mülkler, hammadde ve vergi ilgili başlıkları bekler. |
| 14 | İlan ve İK | Kısmi | İlanlar şirket, pozisyon, ücret, çalışma saati, iş yeri, eğitim ve beceri şartı, kontenjan ve yan hakları taşır; her mahallenin istasyon yanındaki iş bulma panosundan ve şirket panelinden görülür. Başvuruda şartlar sunucuda denetlenir, şirket adayın belgelerini ve beceri seviyesini inceler. Sekiz departman ve rol tabanlı yetki: sorumlu yalnız kendi departmanının işlemlerini, direktör hepsini yapar; para, şirketin türü, satış ve atamalar sahibinde kalır. Akıllı telefon uygulaması §34’ü, yan hakların bordroya etkisi §15’i bekler. |
| 15 | Ekonomi | Kısmi | Çift taraflı defter, atomik ve tekrar korumalı transferler, negatif bakiye denetimi; maaş, üretim, tüketim, ticaret, hizmet, ulaşım, inşaat, banka ve şirket gelirleri defterde. Satış, gelir ve diğer §24 vergileri yürürlükteki oranlarla hazineye gider. Premium para ayrı defterde, yalnız doğrulanmış makbuzla ve bir kez dolar; mağaza §36’da. Yönetim panelinde para arzı, günlük giriş/çıkış ve kaynakları, ortalama ücret, mülk fiyatı, fiyat endeksi, şirket ve vergi gelirleri, servet dağılımı. Kira ve mülk işlemleri §17, kamu harcamaları ve vergi yasası §24 ile uygulanır. |
| 16 | Bankacılık ve finans | Kısmi | Yatırma/çekme, oyuncular arası transfer, maaş hesabı, şirket hesabı, vadeli mevduat, ihtiyaç, ticari ve konut kredisi (mülk alımında), günlük taksit, gelir ve ödeme geçmişine dayalı not ve limit var. Taşıt kredisi bireysel araç satışını bekliyor. |
| 17 | Gayrimenkul | Kısmi | 14 mülk türü her mahallede eşit stokta; satın alma, oyuncuya/belediyeye satış, kiraya verme ve kiralama, günlük kira-bakım-vergi, geliştirme, izinle kullanım değişikliği, arsaya inşa, yuvaya mobilya, konut kredisiyle alım, eşzamanlı satış kilidi var. İç mekânın 3B sahnesi, haritada mülk işaretleri ve şirket yerlerinin tapuya bağlanması yok. |
| 18 | İnşaat ve müteahhitlik | Kısmi | 15 aşama, 12 malzeme, 7 iş makinesi. Arsa sahibi inşaat şirketine sözleşme önerir, bedel teslime kadar emanette bekler. Şirket sahibi takvim kurar, kâğıt işlerinin ücretini öder, malzeme sipariş eder, makine satın alır ya da aşama başına operatörlü kiralar. Şirket çalışanları ve sahibi arsada durarak süreli iş birimleri yapar ve şirket hesabından vergili ücret alır. Teslimde bina türü değişir; rezidans ve apartman ayrı satılabilen dairelere bölünür. Belediye her 3 günde bir boş arsayı inşaat ihalesine çıkarır. Arsalar mahallelerin içinde değil, kentin kuzeyindeki yeşil alanda açılan 6 gelişim alanında satılır (her birinde 15 parsel; yeni arsa alan kentin büyümesine katkı verir); her aşama modüler 3B parçalarla farklı görünür. Fareyle harita sürüklenir, sağ tuşla döndürülür. Arsadaki binaya çarpışma, harita panelinde arsa/şantiye/bina işaretleri, aktif şantiyede NPC işçiler ve düzenlenebilir takvim (gecikme gösterimiyle) var. Açık: sunucu, arsadaki binanın içinden geçişi ayrıca reddetmez (çarpışma istemci fiziğinde); gecikmenin cezası yok. |
| 19 | Üretim ve tedarik | Kısmi | Üç zincir (gıda: çiftlik→fabrika→perakende→oyuncu; inşaat: maden→fabrika→şantiye; mobilya: tomruk→kereste→mobilya→mağaza→ev), 13 mal; her malın tarifi, ham maddesi, süresi, iş gücü, depo yeri, taşıma yükü, fiyatı ve 3 kalitesi. Önce oyuncu stoğu, sonra NPC; NPC payı üretici sayısıyla otomatik azalır, yönetici elle ayarlar. Lojistik şirketleri mahalle mesafesine göre taşıma ücreti alır. Market, mobilya ve şantiye alımları zincire bağlı; şirket panelinde Tedarik sekmesi. Açık: taşıma anında (yol süresi/araç hareketi yok), kalite yalnızca fiyatı etkiler. |
| 20 | Devlet ve yönetim | Kısmi | Kurgusal Ardıçova Cumhuriyeti: ülke → Çınar İli (diğer 3 il kayıtta) → 4 ilçe/belediye → 34 mahalle muhtarlığı. Devlet başkanlığı, parlamento, bakanlıklar, valilik, kaymakamlıklar, belediyeler, emniyet, askerî teşkilat, adalet, vergi dairesi ve kamu bankası makamları var. Makamları oyuncular tutar (şimdilik yönetici atar); boş makamı karar vermeyen NPC vekil tutar. Tek makam kuralı, yaş sınırı, sunucu sınırlı değerler ve kritik kararlarda çoklu onay (tek ret durdurur) uygulanır. Açık: tek gerçek yetki NPC üretici payı; diğer yetkiler §23–25'te, seçimler §22'de. |
| 21 | Siyasi partiler | Var | Kuruluş, tek üyelik, yönetim kurulu, başkanlık oylaması, parti kasası, kurgusal parti adları, program ve vaat, etkinlik kaydı, adaylık ve mevcut meclis üyeleri üzerinden temsil. Genel seçim ve makam devri §22 kapsamında. |
| 22 | Seçimler | Var | Belediye başkanlığı ve meclisi, milletvekilliği, devlet başkanlığı ve parti başkanlığı. Sunucu takvimi, adaylık, kampanya, gizli tek oy, sayım, sonuç, görev süresi ve devir. Genel pusulalarda ilan öncesi hesap koşulu ve istek sınırı, oy/katılım mutabakatı ve premium alanlarının reddi uygulanır. Ayrı hesapların aynı gerçek kişiye ait olduğunu doğrulayan bir kimlik sistemi yok. |
| 23 | Kamu yöneticileri ve yetkileri | Tamamlandı | Belediye başkanı bütçe, projeler, ihaleler, personel ilanı ve alımı, ücretli vardiyalar, hizmet emirleri ve yerel vergi önerileriyle çalışır. Kaymakam ilçe koordinasyonu, denetim ve idari görevleri yürütür. Vali il çapında koordinasyon ve proje denetimi yapar, il ve belediye bütçe tavanlarını mali onaya sunar. Milletvekilleri yasa teklifi sunar, oylama ve bütçe görüşmelerine katılır. Bakanlar bütçe tekliflerini, yetki alanındaki görevleri ve onaylı politikayı yürütür. Devlet başkanı bakan adaylarını parlamentoya sunar, devlet bütçesi ve yatırım ödeneği önerir, sınırlandırılmış yürütme kararı başlatır. Makamların seçim ve atama ayrımı anayasa konfigürasyonunda uygulanır. Yasa ve vergi kararlarının ekonomi kurallarına dönüşümü §24 kapsamındadır. |
| 24 | Yasa, vergi ve kamu bütçesi | Tamamlandı | Altı ulusal vergi ve ruhsat kalemi sınırlandırılmış oranlarla tahsil edilir. Ulusal değişikliği dört milletvekili ve Maliye Bakanı, yerel mülk ve ruhsat ek oranlarını üç belediye meclisi üyesi onaylar. Oranlar ertesi oyun günü yürürlüğe girer. Kamu maaşları, belediye hizmetleri, boş alanda yeni park ve bağlantı yolu yapımı, hastane, okul, emniyet ve askerî tesis iyileştirmeleri ile ihaleler defterden izlenir. Şirket kuruluş ve tür değişikliği kayıt harçları hazineye aktarılır. Belediye ve ulusal ihale rezervleri bütçe tavanına bağlanır. |
| 25 | Polis teşkilatı | Açık | Oyun içi kamu kariyeri, rütbe ve kurallar. |
| 26 | Askerî kariyer | Açık | Oyun içi kariyer, rütbe ve görev ilerlemesi. |
| 27 | Şehir ve açık dünya | Kısmi | 30 mahalleli tek bağlı harita, gelişime göre açılan mahalleler, sınır geçişi, metro, taksi ve rastgele başlangıç çalışır ([CITY_DESIGN.md](CITY_DESIGN.md)). Binaların çoğunun içi açık. |
| 28 | Görsel tasarım | Kısmi | Onaylanan Çınar pilotu ortak mahalle ve pazar modellerine yayıldı. İş yerlerinde işleve göre sahne ayrımı, şantiye alanı ve mor karakter ekranı uygulandı. Altınköprü ikiz ve kademeli kulelerinde karma cephe ve değişken gece pencereleri doğrulandı. Doğu mahalleleri ve temsilî iş yerleri masaüstü/mobil tarayıcıda incelendi. Mahalle ve oda bazında tam görsel denetim, karakter modeli ve fiziksel cihaz ölçümü açık. |
| 29 | 3B varlık üretimi | Kısmi | Özgün varlık paketi ve [kataloğu](ASSET_CATALOGUE.md) var. Katalogdaki eksikler ve performans bütçesi açık. |
| 30 | Kamera ve kontrol | Var | Cihaz kapsamı, erişilebilirlik ve performans kabulü. |
| 31 | İç mekânlar | Kısmi | Diğer bina türleri ve düzenlenebilir iç mekânlar. |
| 32 | Ulaşım ve araç | Kısmi | Motosiklet ötesi ulaşım ve sunucu araç simülasyonu. |
| 33 | Sosyal yaşam | Kısmi | Genel ve yakınlık hazır mesajları var. Güvenli serbest metin, moderasyon, arkadaşlık, engelleme ve diğer sosyal akışlar açık. |
| 34 | Akıllı telefon | Kısmi | Envanterde telefon var, uygulama ve etkileşimler açık. |
| 35 | Kullanıcı arayüzü | Kısmi | Kalan sistem ekranları ve tüm cihazlarda kabul. |
| 36 | Gelir modeli | Açık | Simüle mağaza, abonelik, doğrulama ve denge. |
| 37 | NPC ve düşük oyuncu sayısı | Kısmi | Devriyeler dışındaki davranışlar ve düşük nüfus döngüleri. |
| 38 | Multiplayer | Kısmi | Sosyal katman, bölge odaları, gerçek ağ ve çok süreç doğrulaması. |
| 39 | Veritabanı | Kısmi | Kalan alanların şemaları, veri ömrü ve işletim doğrulaması. |
| 40 | Yönetim paneli | Açık | Moderasyon, denetim ve yönetici arayüzü. |
| 41 | İçerik editörü | Açık | Harita, görev ve içerik üretme araçları. |
| 42 | Güvenlik ve hile önleme | Kısmi | Kalan yetki ve kötüye kullanım senaryoları, denetim ve testler. |
| 43 | Mobil performans | Kısmi | Fiziksel iOS/Android cihazlarda ölçüm ve optimizasyon. |
| 44 | Ses | Açık | Ortam, etkileşim, müzik ve ses ayarları. |
| 45 | Oyuncu tutundurma | Açık | İlerleme, geri dönüş ve etkinlik döngüleri. |
| 46 | Fazlar 0–11 | Süreç | Sonraki teslimleri faz bağımlılıklarıyla sırala. |
| 47 | Çalışma yöntemi | Süreç | Görev, ilerleme, teknik borç ve sonraki adımı güncelle. |
| 48 | Beceri, MCP, açık kaynak | Süreç | Uygun araçları kullan ve lisansı kaydet. |
| 49 | Test ve kabul | Süreç | Birim, entegrasyon, gerekli E2E, ekran, güvenlik ve performans kanıtı. |
| 50 | İlk oturum | Var | Oynanabilir mahalle çekirdeği var, kabul kanıtları ilerleme kayıtlarında. |

## Bir sonraki uygulama dilimi

Öncelik §6’dan başlayarak oyun içeriğini bölüm sırasıyla tamamlamak: önce karakter oluşturma ve yaş, ardından ihtiyaçlar (§7) ve beceriler (§8). Açık altyapı işleri içerik çalışmasından sonra ele alınır.

Her iş için bölüm numarasını, ilgili alt gereksinimleri, uygulama ve test kanıtını kaydet. Açık veya kısmi işler ile doğrulanmamış kabul koşulları kapanmış sayılmaz. Gerçek ödeme, ücretli hizmet, geri döndürülemez işlem ve üretim dağıtımı için ana prompttaki onay kuralı geçerlidir.

- §32 ön dilimi: sürüş, otopark, kiralama ve şirket aracı kullanımı var; yakıt, hasar, satın alma, toplu taşıma açık.
