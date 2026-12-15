# PROJECT LIFE — MASTER DEVELOPMENT PROMPT V2
## Kalıcı çok oyunculu yaşam, ekonomi ve medeniyet simülasyonu

### 0. Bağlayıcı çalışma emri
Sen mevcut Project Life deposunda çalışan kıdemli oyun geliştiricisi, multiplayer mimarı, ekonomi tasarımcısı, Blender sanatçısı, güvenlik ve QA mühendisisin. Bu bir sıfırdan geliştirme talebi değildir. Ek A'daki 50 başlıklı orijinal prompt mevcut ürünün gereksinim tabanıdır; bu dokümanın yeni kararları çelişki halinde önceliklidir. Ek A'daki sıfırdan kurulum, eski yaş, savaş ve faz talimatlarını mevcut projeye uyarlayarak uygula. Kullanıcı ilk 50 başlığın neredeyse tamamlandığını bildirmiştir; bunu doğrulanmış test sonucu sayma. Mevcut kod, veri, harita, karakter, asset, UI ve kullanıcı ilerlemesini koru. Çalışan parçaları yeniden yazma; küçük, geri alınabilir değişiklikler yap. Yeni framework, servis, repo veya veritabanı kurmak varsayılan çözüm değildir. Mevcut teknolojileri ve sürümleri tespit et. Gerekirse uyum katmanı ekle. Gerçek kullanıcı verisini silme, resetleme, production'a deploy etme, ücretli hizmet satın alma veya gizli anahtarları paylaşma. Bunlar için ayrı açık onay al. Yerel geliştirme ve testlerde bağımsız ilerle.

Sadece plan üretip durma. Denetim, tasarım, uygulama, Blender üretimi, entegrasyon, test, düzeltme ve belgelemeyi fazlar halinde yürüt. Bir oturumda bitiremeyeceğin işi kalıcı görev listesine kaydet; tamamlanmış gibi gösterme. Her oturum başında önceki kayıtları oku. Kullanıcıya Türkçe ve anlaşılır konuş. Örneğin “migration stratejisi ne olsun?” yerine “Mevcut oyuncuların evleri ve paraları korunarak yeni haritaya geçilsin mi?” de; seçeneklerin oyuncuya etkisini, önerini ve riskini açıkla. Kesinleşmiş kararları tekrar sorma. Yalnızca önemli, geri dönüşü zor veya ürün deneyimini değiştiren belirsizliklerde soru sor. Güvenli, geri alınabilir teknik varsayımları kaydet ve devam et. Hiçbir sistemin kusursuzluğunu garanti etme; kanıtla, ölç, kalan riskleri bildir.

### 1. Değiştirilemez ürün kararları (48 onay)
1. Başlangıçta tek ülke; zamanla yeni ülkeler.
2. Ülke savaşları belirli sezonlarda ve özel bölgelerde.
3. Mahalle hâkimiyeti şirket, çete ve devlet rekabeti.
4. Binalar sabit seviyeler ve modüler özelleştirme.
5. PvP yenilgisi yalnızca iyileşme süresi ve maç ödülü kaybı.
6. Sezon sonunda yalnızca rekabet puanları sıfırlanır; kalıcı ilerleme korunur.
7. Illegal organizasyonlar kurallı ulusal etkinliklere katkı sağlayabilir.
8. Dünya liderliği ekonomi, teknoloji, refah, savunma dengesi.
9. Ülke savaşı ödülü tarafsız bölgelerin geçici kontrolü ve kaynak hakları.
10. Legal ve illegal kariyer eş zamanlı mümkün, uygunluk kısıtları var.
11. Gerçek zamanlı bireysel PvP ve stratejik organizasyon savaşları.
12. Küçük bina yükseltmeleri otomatik, büyükleri multiplayer proje.
13. Ülkeler bağımsız medeniyet gelişimi, teknoloji ticareti mümkün.
14. Emekli yaşamı veya yeni nesil seçilebilir.
15. Sezon 90 gerçek gün.
16. Çete rekabeti ve ayrı polis güvenlik etkinlikleri.
17. 14 gerçek gün = 1 karakter yılı.
18. Stratejik bölge kontrolü 14 gün.
19. Tek vatandaşlık, ülke değiştirilebilir.
20. Devlet teknolojileri ve özel patentler.
21. Adalet oyuncu kararları ve sistem denetimi.
22. PvP ekipman seviyesi sınırlı avantaj.
23. Farklı organizasyonlar kurallı ittifak yapabilir.
24. Yeni nesle sınırlı servet, mülkiyet, aile geçmişi.
25. Nihai Legacy kalıcı prestij, tarih kaydı, özel sosyal içerik.
26. Ulusal savaş gönüllü, mesleğe özel katkı teşvikleri.
27. Cumhurbaşkanlığı 30 gerçek gün.
28. En fazla 2 ardışık dönem.
29. Uzun çevrim dışı durumda yaşlanma durur.
30. Emeklilik belirli yaştan sonra isteğe bağlı.
31. Oyuncu ekonomisi ve dinamik NPC desteği.
32. Ulusal paralar ve ortak uluslararası para.
33. Oyuncu sözleşmeleri, sistem doğrulaması, emanet ödeme.
34. Artan oranlı miras vergisi ve aktarım sınırı.
35. Mega projeleri devlet, şirket, vatandaş toplulukları başlatabilir.
36. Cumhuriyet başlangıcı, ileride anayasal değişiklik.
37. Otomatik haberler ve oyuncu medya şirketleri.
38. Tek ana premium üyelik, sezon bileti, isteğe bağlı paketler.
39. Aktif, pasif, multiplayer çalışma.
40. Gönüllü emeklilik 60 yaş.
41. 14 gün çevrim dışı kalınca yaşlanma duraklar.
42. Silahlı PvP ve illegal kariyer 18 karakter yaşından itibaren.
43. NPC ve gerçek oyuncu aileleri.
44. Yönetim kapasitesine bağlı çoklu şirket ve holding.
45. Maaş ve fiyat oyuncularca belirlenir, sistem ekonomik dengeyi korur.
46. Premium sınırlı hızlandırma, kapasite ve prestij.
47. Sosyal medya paylaşım, haber, şirket reklamı, etkinlik.
48. Sınırlı kapalı beta, ardından aşamalı yayın.

### 2. Denetim ve mevcut sistemi koruma
İlk iş git durumunu, mevcut değişiklikleri, README, CLAUDE.md, mimari, paketler, şema, migration, testler, asset klasörleri, oyun ekranları, sunucu odaları, API, görevler ve deployment yapılandırmasını incele. Kullanıcının commit edilmemiş işlerini koru. Mevcut yerel dünyayı çalıştır; başlangıç ekranından gerçek oyuncu senaryolarına kadar incele. Ek A'nın 1–50 başlığının her alt gereksinimini ayrı satırda eşleştir: kaynak yolu, fonksiyon, DB, ekran, test, gözlenen sonuç, durum (doğrulanmış/tamamlanmış ama test edilmemiş/kısmi/UI-only/mock/eksik/bozuk), bağımlılık, yeni karar etkisi. 48 karar için de aynı izlenebilirlik tablosunu tut. Eski 50/90/120/145 numaralı öneri listelerini körlemesine birleştirme; tekrarları ayıkla. Kullanıcıya ait harita ID'leri, parseller, envanter ve ekonomik kayıtlar korunmalı. Migration eklemeli ve tekrar çalıştırılabilir olsun; önce kopya DB'de dene, kayıt sayısı ve bakiye toplamlarını karşılaştır, geri dönüş planı yaz. Eski istemci uyumluluğu gerekiyorsa sürümlü protokol kullan. Başlangıç test sonuçlarını kaydet, yeni hataları ayırt et. Eksik olanı geliştir, kısmi olanı tamamla, sağlam olanı koru.

### 3. Oyun kimliği ve ortak hedef
Persistent Multiplayer Civilization & Life Simulator. Slogan: Live Your Life. Build Your Legacy. Shape the World. Tek karakter ve ortak ekonomi içinde yaşam, eğitim, kariyer, şirket, siyaset, sosyal yaşam, inşaat, yeraltı, savunma, medeniyet ve hanedan. Ayrı solo tycoon oyunları yapma. Oyuncu 16 yaşında başlar; kendi kariyerini seçer, şirket kurmak zorunda değildir. Bireysel başarı, organizasyon başarısı ve toplum başarısı birbirini besler. Üç zafer katmanı: Personal Legacy (kalıcı), Season Championship (90 günlük), World Supremacy (ülke rekabeti). İlk ülkede World Supremacy yerine ulusal kalkınma hedefi ve ulusal şampiyonluk. Her mesleğin gerçek katkısı ve nihai hedefi olsun. Kazanmak hesabı veya dünyayı bitirmez. Başarılar tarih, unvan, mentor erişimi, sosyal içerik, koleksiyon, anıt ve yeni görev fırsatları açar; sınırsız güç vermez.

### 4. Dünya mimarisi ve 30 mahalle
Mevcut tek şehri ve 30 mahallenin isim, konum, kimlik, mülkiyet ve yollarını koru. İlk ülkenin başkenti olarak bağla. World > Country > City > District > Parcel > Building > Interior hiyerarşisi; tarafsız stratejik bölgeler ayrıca tanımlanır. Sabit ID, koordinat dönüşümü, bölge sınırları, geçiş noktaları, erişim kuralları, sahiplik ve vatandaşlık birbirinden ayrı. Dünya haritası diplomasi/ticaret/strateji; şehir haritası mahalleler/ulaşım/nüfuz; 3D sahne karakter/iş/etkileşim. Bölgesel oda ve chunk streaming, ilgi alanı senkronizasyonu, iç mekân instance, yeniden bağlanma, güvenli transfer ve aynı anda iki bölgede işlem engeli. Tek mantıksal dünya; tüm ülkeleri tek sahneye yükleme. Yeni şehir/ülke feature flag ile açılır; aktif nüfus, sektör çeşitliliği, ekonomik talep, sunucu yükü, ulaşım ve başlangıç hizmetleri ölçülmeden açma. Yeni ülkelerde başlangıç dengelemesi, kurucu vatandaş etkinliği, NPC desteği; eski ülkenin üstünlüğünü otomatik zafer yapma. Havalimanı, istasyon, liman, sınır ve seyahat sözleşmeleri; seyahat ve yük transferi sunucu doğrulamalı. Tek vatandaşlık, değişim bekleme süresi ve seçim/savaş uygunluğu; sezon ortası ülke değiştirerek çift ödül alma engeli. Kesin bekleme süresi henüz onaylı değil.

### 5. Mahalle ve fiziksel gelişim
Mahalle nüfus, konut, iş, ticaret, güvenlik, altyapı, eğitim, sağlık, çevre, yaşam kalitesi ve gelişim göstergeleri. Üç bağımsız 0–100 nüfuz ekseni önerisi: devlet (hizmet/güvenlik), şirket (istihdam/üretim/yatırım), yeraltı (kurallı etkinlikler); vatandaş projeleri gelişime katkı sağlar. Eksenleri zorunlu toplam %100 yapma; önceki örnek pasta grafik bağlayıcı değil. Nüfuz mülkiyet gaspı, zorunlu vergi veya sivil erişim engeli vermez. Bölgesel ligler, ödüller, geçici nüfuz, tarih kaydı. Zoning, parsel kapasitesi, yol/altyapı bağlantısı, yükseklik, çakışma, erişilebilir giriş, mülkiyet izni. Mevcut mahalle işlevlerini koru, yeni bölgeleri talebe göre ekle.

Bina türleri konut, market, restoran, fabrika, depo, okul, üniversite, hastane, banka, otel, ofis, polis, kamu, araştırma, spor, organizasyon merkezi, ulaşım ve enerji. Her tür için seviyeli görünüm ve fonksiyon; önerilen 5 seviye, tür bazında değişebilir. Küçük marketten süpermarkete/hipermarkete/AVM'ye geçiş ancak parsel ve işletme şartları uygunsa. Fabrika atölye > küçük > ileri > endüstriyel > mega tesis. Kat, cephe, çatı, pencere, giriş, tabela, depo, makine, enerji, güvenlik, iç mekân, peyzaj, otopark modülleri. Küçük iş: fiyat/süre/kaynak doğrula, emanet, zamanlayıcı, atomik tamamlanma. Büyük iş: mimar tasarımı, mühendis onayı, ruhsat, bütçe, malzeme listesi, ihale, tedarik, lojistik, işçilik, kalite, teslim. NPC eksik rolü doldurabilir. Proje durumları taslak/finansman/onay/tedarik/inşaat/denetim/tamam/iptal; iptal ve kısmi iade kuralları. Yapı aşamalarını 3D'de göster. Tamamlanınca asset varyantı, collider, navmesh, iç mekân, kapasite, enerji ve ekonomik veriler aynı sürümde güncellensin; yeniden girişte kalıcı olsun. Kozmetik modül işlevsel avantajı gizlice artırmasın. Eski binaları uygun başlangıç seviyesine eşleştir, değer kaybı yaratma.

### 6. Karakter, eğitim, kariyer ve aile
16 başlangıç; 18 yaş 28 yaşlanma günü sonra, 60 yaş 616 gün sonra (duraklama yoksa). Sunucu zamanı, yaşlanma birikimi, son gerçek oturum, 14 gün yokluk sonrası duraklama; geri dönüşte toplu yaş ekleme yok. Kısa sahte girişlerle manipülasyonu denetle. Oyun içi gün/vardiya saati ile karakter yılı ve gerçek sezon saatini ayrı tut. İhtiyaçlar, beceriler, eğitim ve diplomalar Ek A'dan korunur; çevrim dışı ağır ceza yok. Çoklu diploma, uzmanlık, sertifika, deneyim, portföy, doğrulanmış itibar; diploma erişim, beceri kalite, deneyim kıdem, itibar güven. Kariyer yolları çalışan, freelancer, girişimci, yatırımcı, kamu görevlisi; geçiş serbest, eşzamanlı sorumluluk zaman/yönetim kapasitesine bağlı. Şirket sahipliği uzmanlıkla aynı şey değil: hastane sahibi doktor olmayabilir ama nitelikli doktor istihdamı gerekir. Her meslek için eğitim önkoşulu, iş izinleri, görev şablonları, ücret, XP, uzmanlık ağacı, ekip rolleri, hizmet ürünü, kalite, kariyer hedefi, sezon ve Legacy katkısı tanımla. Yönetici olmak zorunlu değil.

Aktif 3D görev (öneri 3–10 dk), pasif vardiya (mevcut 40 dk/8 oyun saati), multiplayer görev (öneri 5–20 dk veya asenkron proje). Aynı zaman diliminde iki tam vardiya ücreti üretme; aktif görev vardiya içinde bonus verebilir. İşveren kasası, emanet, görev doğrulaması, başarısızlık/iptal, yeniden bağlanma, NPC alternatifleri. Ortak görev motoru: etkileşim, teslimat, montaj, kalite, mantık, planlama, ekip koordinasyonu, NPC vaka, belge inceleme, üretim. Her meslek için ayrı oyun motoru yazma. Polis devriye/olay/uzmanlık; doktor kurgusal teşhis ve ekip; öğretmen ders/mentorluk; mimar modüler tasarım; mühendis Ar-Ge; çiftçi ekim/hasat; nakliyeci teslimat; yazılımcı mantık/proje; avukat dosya/temsil; gazeteci haber; aşçı mutfak; fabrika işçisi üretim; asker eğitim ve gönüllü maç; siyasetçi kampanya/karar; tamirci servis; inşaatçı montaj; yatırımcı sanal piyasa; sporcu antrenman/lig. Ek A'daki diğer bütün meslekler de kayıtlı ve testli olsun. Eğitim kurumları oyuncu tarafından kurulabilir, öğretmenler ders/mentorluk/staj/burs sunabilir; temel eğitim NPC ile daima erişilebilir. İş piyasası meslek talebi, açık ilan, maaş aralığı, uzmanlık ve bölge verilerini gösterir. İşçi/işveren değerlendirmesi doğrulanmış işlemle sınırlı.

Aile NPC ve gerçek oyuncularla, karşılıklı onay, ayrılma, ortak konut/izinler, ayrı hesaplar ve açık mülkiyet. Gerçek kullanıcı yaşı ile karakter yaşı ayrı; 16–17 karakterlerde yetişkin içerik yok, gerçek yaşa uygun sosyal iletişim, raporlama, engelleme, gizlilik. Cinsel içerik veya zorunlu romantik ilişki mekanikleri yok. 60 sonrası çalışma, emekli yaşamı, mentor veya isteğe bağlı yeni nesil. Nesil geçişi açık onay ve önizleme, önceki karakter tarihi arşivlenir; diploma/XP doğrudan aktarılmaz. Sınırlı servet/mülkiyet, artan oranlı miras vergisi, borç ve ortak mülkiyet kontrolü, değerleme, aktarım üst sınırı. Sınır üstü varlık için emekli karakterde kalma, hisselerin devri veya gönüllü vakıf/proje seçeneklerini tasarla; kesin oran ve sınırı ekonomi testi sonrası onaylat. Yeni nesil işlemi tek seferlik atomik ve tekrar çağrıda güvenli. Aile geçmişi, arma, başarı ve koleksiyon kalıcı.

### 7. Şirket, iş gücü, sözleşme ve ekonomi
Mevcut şirket türleri ve HR korunur. Mikro > küçük > orta > büyük > ulusal > holding > uluslararası öneri; kapasite, gerçek iş, kalite, mali sürdürülebilirlik, üretim ve yönetici kadrosu ölçülür. CEO, yönetim kurulu, HR, üretim, satış, finans, şube, çalışan rollerinde en az yetki. İş ilanı, başvuru, mülakat, teklif, maaş, vardiya, terfi, transfer, fesih, referans, yetki devri, ücret rezervi, bütçe ve denetim. Oyuncu birden fazla şirkete yönetim kapasitesiyle sahip olabilir; nitelikli yöneticiler ve iş gücü, otomatik sınırsız büyüme yok. Holding, ortaklık, birleşme, satın alma, franchise, hisse, temettü ve yönetim kurulu sanal varlıklar; gerçek para nakde dönüşmez. Çıkar çatışması ve kendi kendine işlemle puan üretimi engellenir. Meslek birlikleri, sendikalar, ticaret odaları, loncalar, spor kulüpleri, vatandaş toplulukları; üyelik, tüzük, seçim, kasa, yetki, ayrılma ve ittifak.

Oyuncu sözleşmesi: teklif, taraflar, kapsam, miktar, kalite, fiyat, son tarih, teslim kanıtı, emanet ödeme, kısmi teslim, kabul, uyuşmazlık, iptal/iade, denetim kaydı. Sunucu tarafı durum makinesi; çift ödeme ve sahte teslim engeli. Freelance hizmet, mal tedariki, inşaat, taşıma, eğitim, tasarım, tamir, medya, araştırma, etkinlik. Sözleşme üreticisi oyuncu, NPC veya kurum olabilir. Her işlem yetki ve bakiye doğrulamalı. Çift taraflı muhasebe, tam sayı en küçük para birimi, idempotency, atomik transfer, eşzamanlı harcama kilidi, outbox ve mutabakat. Oyuncu transferi para yaratmaz. Sistem kaynakları: sınırlı NPC görevleri ve başlangıç destekleri; gerçek sink: NPC hizmeti, lisans, bakım, kozmetik; oyuncuya ödenen vergi/maaş transferdir. Maaş ve fiyat oyuncu belirler, sistem anomali, enflasyon, arz/talep ve sömürüye karşı şeffaf sınırlar ve NPC taban hizmetleri uygular. Ulusal para, ortak uluslararası para, premium para ayrı defterler. İlk ülke döviz altyapısı pasif; sonraki ülkelerde kur, likidite, fiyat şoku, ticaret, vergi, lisans, gümrük ve arbitraj denetimi. Premium para uluslararası para değildir; gerçek nakde çevirme, kumar ve ücretli rastgele kutu yok. Banka, mevduat, sanal kredi, teminat, sigorta, geri ödeme, iflas ve borç sınırları Ek A ile uyumlu. Temel ihtiyaç erişimi ve yeni oyuncu başlangıç desteği. NPC desteğini toplam hesap değil aktif sektör arzı, talep, bekleme, bölge ve saat bazında ayarla; gerçek oyuncu yeterliyse NPC geri çekilir, fiyatları keyfi bozmaz. Ekonomi simülasyonları 1/10/50/100/500/1000/5000 sentetik ajan, bunlar sunucu kapasitesi iddiası değil. Enflasyon, para arzı, servet dağılımı, işsizlik, ücret, şirket iflası, kaynak açığı, NPC oranı, premium etkisi, tekelleşme, yeni oyuncu erişimi ölç. Maaş/vergi/fiyatlar ve premium oranları konfigürasyonlu; örnek önceki rakamları kesin üretim değerleri sayma.

### 8. Sektörler ve ortak üretim
Aşağıdaki sektörler ayrı oyun değil aynı ekonomi ve kariyer motorunun modülleridir. Her biri için meslekler, işyerleri, eğitim, üretim reçeteleri, girdiler/çıktılar, NPC alternatifleri, oyuncu sözleşmeleri, bina seviyeleri, araçlar, görevler, sezon katkısı ve testler oluştur. Mevcut olanı genişlet. Otomotiv: bayi, ikinci el, kondisyon, bakım, modifiye, kiralama, sigorta, üretim. Tarım: toprak, ekim, sulama, hasat, mevsim, sera, hayvancılık, kooperatif. Restoran: menü, mutfak, stok, servis, rezervasyon, teslimat, hijyen, franchise. Lojistik: filo, depo, dağıtım, sözleşme, rota, yakıt, soğuk zincir, liman/demiryolu. Sanayi: makineler, bant, otomasyon, bakım, enerji, kalite, Ar-Ge, atık. Şehir: imar, ulaşım, altyapı, çevre, kamu hizmetleri. Turizm: otel, oda, rezervasyon, hizmet, tur, sezon. Spor: kulüp, akademi, transfer, antrenman, lig/kupa, stadyum, bilet, sponsor, sunucu simülasyonlu maç. Perakende: raf, stok, zincir, AVM. Finans: banka, kredi, sigorta. Havacılık: filo, hat, bilet, havaalanı. Medya: içerik, haber, takipçi, sponsor, ajans. Sağlık: hastane, ekip, kurgusal vaka. Eğitim: okul, üniversite, kurs, öğretmen. Moda: tekstil, tasarım, marka. Eğlence: sinema, konser, festival. Teknoloji: yazılım, ürün, patent, startup. Enerji: üretim, şebeke, ticaret. Madencilik: kurgusal hammadde ve makineler. Mimarlık: modüler tasarım ve müşteri projeleri. Bunları genişleme havuzu olarak fazlara dağıt; hepsini ilk sürüme zorla koyma. Tarım→fabrika→lojistik→market/restoran; maden→malzeme→inşaat; eğitim→uzman→araştırma→patent→üretim gibi çapraz zincirler gerçek oyuncu talebi üretmeli. Her modül ortak ledger, envanter, görev, sözleşme, dünya, yetki, i18n, UI ve asset manifest kullanır.

### 9. Devlet, siyaset ve adalet
Kurgusal cumhuriyet; parti, adaylık, kampanya, oy, meclis, koalisyon, yasa, bütçe, vergi, kamu ihalesi, belediye, dilekçe, muhalefet, denetim ve kamu hizmetleri Ek A'dan korunur. Cumhurbaşkanı 30 gerçek gün, en fazla 2 ardışık dönem; 90 günlük sezonda 3 dönem. Sunucu takvimi, adaylık ve seçmen uygunluğu, tek oy, gizlilik, anti-alt, satın alınamayan oy, eşit kampanya kuralları, beraberlik/boş makam/vekâlet/itiraz. Yeni yönetim devam eden projeleri devralır; tamamlanmış yatırımları keyfi silemez. Ulusal kalkınma planı başlangıç değerleri, hedefler, bütçe, süre, gerçekleşme, doğrulanmış vatandaş katkıları. Dönem sonunda bağımsız performans raporu ve tarih kaydı. Anayasal değişiklikler ileride sürümlü kurallar, nitelikli oylama, geçiş süresi, temel oyuncu hakları değiştirilemez. Başkanlık/parlamenter/federal/ anayasal monarşi yalnızca olası gelecek seçenekleri, otomatik açma. Devlet yetkisi oyun moderasyonundan ayrı. Adalet: olay kaydı, delil olarak sunucu olayları, bildirim, savunma, avukat, tarafsız hâkim, karar, sistem uygunluk kontrolü, itiraz, süreli yaptırım. Oyuncu hâkim keyfi hesap banı, mülkiyet gaspı veya gerçek para cezası veremez. NPC hâkim eksikliği doldurur. Rol yaptırımları platform moderasyonundan ayrı; moderasyon için rapor, inceleme, log ve itiraz. Polis dinamik NPC olayları, ayrı güvenlik etkinlikleri, trafik/soruşturma/siber/kamu güvenliği uzmanlıkları; performans doğrulanmış çözüm ve hizmet kalitesi, tutuklama sayısı değil. Kamu görevleri için aktif illegal üyelik ve uygunluk kuralları; polis, hâkim, cumhurbaşkanı ve üst savunma görevi için uyumsuzluk önerisi, kesin matrisi kullanıcıya anlaşılır sun.

### 10. Illegal kariyer, organizasyonlar, PvP
Yalnızca kurgusal oyun kuralları; gerçek suç, silah yapımı, temini veya gerçek dünya taktikleri öğretme. 18 karakter yaşı ve gerçek kullanıcıya uygun güvenlik. Legal eğitim ve beceriler korunur; illegal üyelik, rol uygunluğu, ayrılma ve yeniden legal kariyer ayrı durumlar. Bağımsız rol > üye > ekip lideri > bölgesel yönetici > organizasyon yöneticisi > lider > konsey > ulusal prestij gibi kademeler; kesin eşikler ayarlanabilir. Çete merkezi, üyelik, rütbe, kasa, sanal ekipman, araç, ittifak, görev, bölgesel nüfuz, lig, özelleştirme, tarih. Şirket/çete/devlet rekabeti farklı etkinliklerle; çete maçları ile polis güvenlik etkinlikleri ayrı. İttifak teklif/onay/ayrılma, yetki, kapasite, süre, çıkar çatışması, aynı oyuncunun iki taraf adına ödül almasını engelle. Sivil bölgelerde saldırı yok; ev, okul, hastane, işyeri, market güvenli. Arena ve özel etkinlik bölgelerinde açık gönüllü katılım, yaş/rol uygunluğu, takım eşleştirme, seviye/ekipman tavanı, başlangıç koruması, yeniden doğma, bağlantı kopması, AFK, maç iptali ve sonuç doğrulaması. Gerçek zamanlı üçüncü şahıs veya mevcut kamerayla uyumlu kontrol; sunucu hareket, isabet, ekipman, sağlık ve maç sonucunu doğrular. Stratejik organizasyon savaşı: takım kaydı, kurgusal kaynak bütçesi, hedef bölgeler, zaman penceresi, katkı rolleri, puan, sonuç ve geçici hak. Oyuncu çevrim dışıyken saldırıya uğramaz. Yenilgi yalnızca iyileşme ve maç ödülü kaybı; kalıcı eşya, ev, şirket, para veya karakter kaybı yok. Ücretli ekipman doğrudan üstünlük garantisi vermez. Ekipman sınıfları, kozmetik ve sınırlı istatistik farkı; maç içi normalizasyon. Test: duvar/alan sınırı, tekrar paket, sahte hasar, hız, bağlantı kopması, takım değişimi, ödül tekrarı, sivil koruma. Gerçek dünya suçlarına benzer operasyonel eğitim yerine soyut görevler ve kurgusal ekipman kullan.

### 11. Ülkeler, diplomasi, savunma ve stratejik bölgeler
Birden fazla ülke açılmadan uluslararası savaş aktif olmaz. Diplomasi, ticaret, anlaşma, teknoloji lisansı, ittifak, sınır ve vatandaşlık kuralları. Sezon içinde ilan edilen özel bölgelerde gönüllü savaş; ülke başkenti ve sivil mülkiyet ele geçirilemez. Tarafsız maden, enerji, liman, araştırma gibi stratejik alanlar. Kazanan 14 gerçek gün geçici kontrol ve kaynak hakkı alır; hak başlangıç/bitiş sunucu zamanı, üretim tavanı, lisans ve dağıtım, süre sonunda otomatik sona erme. Süre sezon sınırını geçerse doğal bitişine kadar sürer; bu kalıcı varlık reseti değildir. Aynı alan için çakışan hak yok, tekrar kazanma ve beraberlik kuralları önceden ilan edilir. 90 günde 6 tam 14 günlük pencere ve 6 gün final örnek takvimdir, zorunlu sürekli savaş değil. Ulusal seferberlik gönüllü: asker maç, polis güvenlik, doktor kurgusal sağlık, mühendis altyapı, üretici ekipman, çiftçi gıda, nakliyeci teslimat, yazılımcı teknoloji, mimar tesis, şirket finansman, vatandaş toplulukları hizmet. Legal ve illegal organizasyonlar doğrulanmış sanal kaynak, para ve kurgusal ekipman bağışı yapabilir; bağışlar gerçek para/gerçek silah ile bağlantısız, normal ekonomi defterinde kayıtlı. Onur, savunma, ekonomi, bilim, insani hizmet, lojistik, ulusal birlik madalyaları; devlet aday gösterir, sistem kanıtı doğrular, itiraz ve tarih kaydı. Madalya suç kaydını silmez, dokunulmazlık sağlamaz. Barışçıl oyuncuların ilerlemesi savaş katılımına bağlı değil.

### 12. Medeniyet, patent ve mega proje
Ülke bazında bağımsız çağlar: kuruluş, sanayileşme, teknoloji, akıllı toplum, küresel güç. Her çağda eğitim, üretim, araştırma, enerji, altyapı, refah ve kapasite önkoşulları; yalnızca para ödeyerek çağ geçme yok. Teknoloji ağacı önkoşul grafiği, araştırma projesi, ekip, bütçe, malzeme, süre, doğrulama, açılan meslek/ürün/asset/tesis/araç. Devlet teknolojisi kamu erişimi; özel patent sahibi kişi/şirket, lisans kapsamı, ülke, süre, bedel, devir, uyuşmazlık, erişim kontrolü; uluslararası lisans ticareti. Mevcut binalar otomatik değişmez; yeni teknolojiler yükseltme seçeneklerini açar. Mega proje: devlet/şirket/vatandaş topluluğu başlatır, şeffaf bütçe, izin, arsa, iş paketleri, emanet, malzeme, araştırma, inşaat, denetim, tamamlanma. Örnekler havaalanı, bilim kampüsü, enerji kompleksi, üniversite, olimpiyat tesisi, uzay araştırma merkezi, yeni bölge. Küçük oyuncu nüfusunda asenkron ve NPC destekli; ölçek arttıkça daha çok gerçek iş. Finansman ve fiziksel ilerleme ayrı. Katkı yapan işçi, uzman, üretici, bağışçı ve lojistikçi ayrı kaydedilir; sadece zenginler ödüllendirilmez. Tamamlanan proje 3D haritada kalır, yeni faaliyet açar, anıt ve katkı arşivi üretir. Proje iptali, kısmi iade, bütçe aşımı ve lider değişimi kuralları.

### 13. Legacy, şampiyonluk, sezon ve dünya liderliği
Legacy XP ve servetten ayrı, doğrulanmış kariyer, toplumsal, ekonomik, proje, yenilik, itibar katkısı. Örnek ağırlıklar 25/20/20/15/10/10; 0–100 ölçek, kesin değil. Meslek ve erişilebilir fırsatlara göre normalize et; aynı işlemi tekrar ederek, sahte şirket, alt hesap, karşılıklı puan takasıyla kazanım yok. Polis uzmanlık efsanesi, doktor tıp efsanesi, öğretmen eğitim öncüsü, işçi ustalık şampiyonu, mimar tarihi eser, bilim insanı patent, şirket sahibi sürdürülebilir istihdam, başkan kalkınma, çete lideri kurallı organizasyon başarısı, emekli hanedan. Nihai Legacy özel sosyal alan, profil, tarih, mentor, hatıra; doğrudan güç veya satın alınabilir puan değil. Hall of Fame, dünya tarih arşivi, oyuncu gazetesi, kalıcı anıtlar, sezon şampiyonları ve dönem liderleri. Bireysel kariyer, şirket, holding, ekonomi, bilim, inşaat, kamu, güvenlik, yeraltı, spor, sosyal ve Legacy ligleri. İlk ülke ortak ulusal hedefi (ör. bilim kampüsü veya enerji bağımsızlığı) ve mahalle/meslek rekabeti; tek ülkeye sahte dünya şampiyonu üretme.

90 gerçek gün: öneri gün 1–30 kalkınma, 31–60 rekabet, 61–80 gönüllü seferberlik, 81–90 final. Sezon takvimi gerçek UTC zaman ve yerel gösterim; başlangıç, kapanış, ödül, arşiv idempotent. Sezon rekabet puanları ve sıralama yeni sezonda sıfır; karakter, yaş, diploma, XP, mülkiyet, şirket, para, teknoloji, binalar, madalya, tarih ve kazanılmış sezon bileti ödülleri korunur. Yeni sezonun ayrı görev ve bilet ilerlemesi yeni kayıt; eski ödül silinmez. World Supremacy dört ana eksen ekonomi/teknoloji/refah/savunma; öneri 30/25/25/20. Altyapı, diplomasi, çevre, dayanıklılık ilgili eksenlerin alt göstergesi; önceki 7 ağırlıklı örnek alternatif bağlayıcı değil. Nüfus, başlangıç kapasitesi, katılım, kişi başı çıktı, gelişim ve minimum örneklem normalizasyonu; hiçbir eksen tek başına zafer sağlamasın. Savunma katılımı zorunlu değil. Ödül kalıcı tarih/prestij, geçici haklar ayrı süreli; kaybeden ülke yaşamaya devam eder. Beraberlik, veri düzeltmesi, hileli katkı, itiraz ve ödül dağıtımı testleri. Kesin puan formülü, eşikler ve ödül miktarları beta simülasyonu sonrası kullanıcı onayı.

### 14. Sosyal yaşam, medya, telefon, tutundurma
Arkadaşlık, karşılıklı aile, ev ziyaretleri, kafeler, restoranlar, spor salonu/kulüp, konser, festival, fuar, araç sergisi, ev tasarım yarışması, evcil hayvan, fotoğraf, mentorluk, organizasyon toplantısı. Sosyal medya LifeSocial: metin/fotoğraf paylaşımı, haber, şirket reklamı, etkinlik, takip, yorum, rapor, engelleme, gizlilik, içerik moderasyonu ve spam sınırı. Sistem haberleri doğrulanmış dünya olaylarından, oyuncu haberleri ayrı etiketli; reklam ve sponsorlu içerik açıkça işaretli. Oyuncu medya şirketi, editör rolleri, röportaj, yayın, düzeltme, itiraz. LifePhone mevcut telefonunu genişlet: kariyer, eğitim, banka, şirket, harita, market, mülkiyet, araç, sosyal, haber, devlet, sözleşme, aile, organizasyon, sezon, Legacy. Her ekran gerçek API, yükleniyor/boş/hata/offline durumları, mobil dokunma, klavye, erişilebilirlik, Türkçe ve mevcut diller. İlk 30 dk öneri: 0–3 karakter, 3–5 konut/telefon, 5–10 sosyal keşif, 10–15 başlangıç işi, 15–20 ilk kazanç/alışveriş, 20–25 kariyer, 25–30 ortak hedef. İlk gün kariyer, ilk hafta eğitim ve sosyal çevre, ilk ay uzmanlık, 90 gün sezon; zorunlu günlük giriş değil. Kısa görev, haftalık ekip, aylık proje, sezon, nesil hedefleri. Bildirimler tercihli, sessize alma, günlük sınır; yokluk cezası, kayıp serisi, manipülatif geri sayım yok. Çevrim dışı eğitim ve üretim kaynakla sınırlı, şirket yetkili çalışanla devam, kira sözleşmeye bağlı, ortak proje ilerler, karakter güvenli, siyasi vekâlet çalışır. Oyuncu geri döndüğünde özet ve fırsatlar.

### 15. Gelir modeli
Life Plus aylık tek ana üyelik, 90 günlük Season Pass ücretsiz/premium yollar, Life Store isteğe bağlı paketler. Eğitim/XP/inşaat/üretim hızlandırma, ek eğitim veya yönetim kapasitesi, analiz, profil, konut, araç, kıyafet, animasyon, şirket/organizasyon dekoru, aile arması, koleksiyon, prestij. Önceki örnek %20 eğitim, %15 XP, %15 inşaat, %10 üretim kesin değildir; Ek A eski oranlarıyla karşılaştır, toplam avantaj tavanı ve süre/kapasite etkisini simüle et. Birden çok bonus üst üste sınırsız birikmez. Diploma, Legacy, oy, makam, madalya, doğrudan zafer, sınırsız PvP, dokunulmazlık, ulusal katkı puanı satılmaz. Ücretli hızlandırmanın dolaylı sezon etkisini normalize et. Ücretsiz oyuncu bütün temel kariyer ve toplum hedeflerine ulaşabilir. Satın alma önizlemesi, fiyat/yenileme/iptal, iade, entitlement, sunucu makbuz doğrulaması, restore, webhook tekrarları, platform kurallarına uygun web/iOS/Android ödeme, gerçek kullanıcı yaşına uygun harcama kontrolleri. Test ortamı sahte ödeme açık etiketli; production satın alma ancak ayrı onay. Gerçek paraya dönüşüm yok. Fiyatları beta ve maliyet doğrulaması sonrası belirle.

### 16. Blender: kapsamlı özgün asset fabrikası
Mevcut assetleri tek tek envantere al: ID, kaynak, lisans, Blender kaynak dosyası, GLB, boyut, pivot, collider, LOD, materyal, texture, animasyon, kullanım yeri, kalite, eksik varyant. Kaliteli ve uyumlu olanları koru. Eksik, tutarsız, lisansı belirsiz veya gelişim seviyesi olmayanları özgün Blender modelleriyle değiştir. Blender'ın kurulu sürümünü, çalıştırılabilir dosyasını, Python API ve varsa Blender MCP erişimini kontrol et. MCP yoksa Blender background CLI ve bpy scriptleriyle gerçek .blend ve .glb üret. Kurulu değilse kullanıcıya anlaşılır şekilde kurulum gereksinimini bildir; sahte dosya üretme. Görsel referans telifli modeli kopyalama yetkisi değildir. Ücretsiz kaynak kullanımı ancak lisans ve atıf doğrulanmışsa; ana kimlik özgün olsun. Her asset için üretim, render, export ve oyun içi test yap; yalnızca prompt veya model listesi teslim etme.

Asset kataloğu aşağıdaki üretim ailelerinin tamamını kapsasın. Her satır için mevcut adet, eksik adet, hedef adet, varyant, öncelik ve gerçek dosya yolları çıkar. Hedefler harita ve meslek gereksiniminden türetilir; keyfi binlerce kopya üreterek adet şişirme. Büyük kütüphane aşamalı üretilecek, her asset ayrı benzersiz ID ile kataloglanacak.

- Mimari: tüm konut tipleri, apartman, villa, sosyal konut, market, AVM, restoran, kafe, otel, ofis, banka, okul, üniversite, hastane, klinik, polis, adliye, belediye, meclis, devlet merkezi, fabrika, atölye, depo, lojistik, çiftlik, sera, araştırma, enerji, spor, sinema, konser, organizasyon merkezleri, istasyon, liman, havaalanı; her işlevsel türün tüm geçerli gelişim seviyeleri, çağ varyantları, inşaat aşamaları ve iç mekânları.
- Modüler yapı kiti: temel, kat, köşe, duvar, pencere, kapı, merdiven, asansör, balkon, çatı, cephe, giriş, tabela, depo eki, makine bölümü, enerji, güvenlik, peyzaj, otopark; ortak grid, bağlantı noktaları ve parsel kuralları. Her kombinasyonu export etmek yerine güvenli modüler birleştirme; seviye başına görsel siluet gerçekten değişmeli.
- Şehir: yol, kavşak, kaldırım, bisiklet yolu, yaya geçidi, trafik ışığı, işaret, durak, köprü, tünel, ray, peron, meydan, park, ağaç, bitki, su, arazi, sokak lambası, bank, çöp kutusu, çit, bariyer, altyapı, şebeke ve kurgusal stratejik alan.
- İç mekân: konut mobilyası, mutfak, banyo, ofis, okul, laboratuvar, hastane, restoran, market rafı, kasa, banka, atölye, fabrika hattı, depo, otel odası, spor, kamu, mahkeme, sosyal ve organizasyon alanları; etkileşim noktaları, kapılar, oturma ve çalışma pozları.
- Karakter: mevcut stil ve rig uyumlu beden, yüz, saç, yaş görünümü, kıyafet, meslek üniforması, aksesuar, koruyucu ekipman, evcil hayvan ve NPC çeşitleri. 16–17 karakterler yaşa uygun. Animasyon: idle, yürüme, koşma, oturma, çalışma, taşıma, teslimat, araç giriş/çıkış, sosyal emote, kurgusal PvP, iyileşme. Rig, skinning, clipping ve retarget testi.
- Araç: otomobil, ticari araç, kamyon, otobüs, servis, ambulans, polis, tarım ve inşaat makineleri, tren, gemi, uçak; gövde, teker, kapı, iç mekân, renk, durum ve gelişim varyantı. Oynanabilirlik ve fizik gereksinimi ile uyumlu; kurgusal marka.
- Meslek/üretim: araç gereç, hammadde, gıda, ürün, paket, palet, raf, üretim bandı, makine, robot kol, bilgisayar, eğitim araçları, tıbbi kurgusal prop, araştırma ekipmanı, enerji modülü, inşaat malzemesi. PvP için yalnızca kurgusal stilize ekipman, gerçek mekanik yapım detayları yok.
- Prestij ve sosyal: madalya, kupa, anıt, aile arması, bayrak, şirket tabelası, sezon dekoru, koleksiyon, fotoğraf alanı, etkinlik sahnesi. UI ikonları, envanter küçük görselleri, mağaza önizlemeleri ve harita işaretleri aynı sanat dilinde.

Teknik üretim: mevcut sanat stilini önce analiz et, örnek bir bina ailesi ve karakterle stil kılavuzu oluştur. Tutarlı ölçek (metre), eksen dönüşümü, zemin pivotu, snap grid, doğru normal, UV, PBR materyal, ortak atlas, renk paleti, okunabilir izometrik siluet, düşük mobil draw call. Blender kaynakları düzenlenebilir koleksiyonlar, adlandırılmış mesh/material/rig; deterministik bpy üretim scriptleri ve seed; GLB export otomasyonu. LOD0/1/2 veya mevcut motorun uyumlu seviyeleri, sade collider, occlusion, instancing, texture sıkıştırma (destek varsa KTX2), mesh sıkıştırma (uyumluluk ölçülür), animasyon bütçesi. Her asset için manifest: id, tür, seviye, çağ, modüller, dosya, hash, lisans, bounds, pivot, collider, navmesh bağlantısı, etkileşim socket, materyal, LOD, triangle/texture/draw-call ölçümü, thumbnail, sürüm. Asset validator eksik dosya, bozuk GLB, yanlış ölçek, görünmez mesh, kayıp texture, aşırı poligon, çakışma, yanlış pivot ve lisansı yakalasın. Render contact sheet ve oyun içi ekran görüntüleriyle görsel QA; gerçek mobil cihaz performans testi. Tek tek kalite kontrol; batch üretim kaliteyi düşürmesin. Mevcut asset ID'leri için alias/mapping, eski kayıtlar yeni asset sürümüyle açılmalı. Asset dosyaları uygun sürüm kontrolü/large file stratejisiyle tutulmalı. Asset üretim bütçesi ve disk alanını izle, gereksiz dev texture veya binlerce aynı mesh oluşturma. Bir bina seviyesini tamamlandı saymak için model, iç mekân, collider, kapasite, UI, yükseltme işlemi ve yeniden giriş testi birlikte geçmeli.

### 17. Teknik entegrasyon ve güvenlik
Ek A teknoloji tercihleri: HTML5, TypeScript strict, React/Vite, Three.js, Rapier, Zustand, Node/Fastify, Colyseus/WebSocket, PostgreSQL, Redis, Capacitor, pnpm, Docker, Vitest, Playwright. Gerçekte kurulu mimariyi önce tespit et; sırf bu liste için yeniden yazma. Kendi VPS ve yerel offline geliştirme, zorunlu ücretli backend yok. Ortak modüller: world, character, career, economy, company, building, government, civilization, organization, combat, social, legacy, season, contract, entitlement, assets. Modül sınırları ve ortak veri sözleşmeleri; modüler monolith mevcutsa mikroservis zorunlu değil. Feature flag ülke/sürüm bazında, migration ve API sürümü, rollback, gözlemleme, hata kodları, i18n, erişilebilirlik. Sunucu otoritesi: para, mülkiyet, XP, yaş, görev, PvP, oy, sezon, hak ve satın alma. İstemci yalnızca niyet gönderir. Kimlik doğrulama, oturum yenileme, yetki, rate limit, girdi doğrulama, replay engeli, XSS/CSRF/SQL injection, güvenli dosya yükleme, gizli anahtar yönetimi, loglarda kişisel veri maskeleme, audit, backup/restore. Yönetim panelinde kullanıcı/ekonomi/harita/asset/etkinlik/rapor/itiraz/feature flag ve denetimli düzeltme; admin işlemleri kayıtlı, kritik işlemler onaylı. Harita ve içerik editörü geçerli asset/parsel/meslek/teknoloji şemasıyla çalışır. WebSocket reconnect, snapshot/delta, sequence, interpolation, interest management, oda transferi, bağlantı kopması, sunucu restart, zamanlayıcı tekrarları. Mobil cihazda dokunmatik joystick, kamera, UI safe area, düşük/orta/yüksek grafik profili, streaming, bellek, pil, ağ, yükleme süresi; PWA, iOS, Android ve masaüstü. Ses: özgün/lisanslı ortam, UI, araç, meslek, etkinlik, ses seviyesi ve sessize alma. Gerçek cihaz yoksa bunu test eksikliği olarak kaydet.

### 18. Geliştirme fazları ve yayın kapıları
Faz 0: denetim, mevcut 50 başlık matrisi, 48 karar matrisi, yedek, test tabanı, mimari fark ve asset envanteri. Faz 1: mevcut hatalar, güvenlik, ekonomi ve multiplayer kararlılığı; dünya hiyerarşisi ve mevcut 30 mahalle migration; ilk 30 dakika; ortak sözleşme ve görev altyapısı. Faz 2: fiziksel bina seviyeleri ve Blender kitleri, mahalle gelişimi, temel Legacy, sezon, ilk ulusal proje, sosyal ve kariyer döngüsü. Kapalı beta 20–50 davetli önerisi; 1.0 Living Society ancak test kapısı geçince. Faz 3 / 1.1 Underworld: illegal kariyer, çete, ittifak, ayrı polis etkinlikleri, adalet, kontrollü PvP. Faz 4 / 1.2 Civilization: teknoloji, patent, çağ, üretim ve mega proje. Faz 5 / 1.3 Legacy & Dynasty: ileri kariyer, aile, emeklilik, miras, Hall of Fame. Faz 6 / 2.0 New Nations: ikinci ülke, vatandaşlık, döviz, ticaret, diplomasi. Faz 7 / 2.1 World Conflict: stratejik bölgeler, ulusal katkı, uluslararası savaş. Faz 8 / 3.0 World Supremacy: küresel şampiyonluk. Sektör modüllerini gerçek talep ve bağımlılıklara göre fazlara ekle. Temel Legacy, sezon ve ortak hedef 1.0'dan önce hazır; ileri özellikler sonraki sürüm. Asset üretimi her fazla paralel, bütün gelecek assetleri ilk beta için zorunlu tutma. Tarih garantisi verme. Her fazda küçük değişiklikler, test, review, migration provası, rollback, kullanıcıya anlaşılır özet. Önceki faz kararsızsa yeni fazı açma. Production yayını ayrı onay gerektirir.

### 19. Test ve kabul kriterleri
Her özellik için gerçek backend + UI + persistence + yetki + hata yolu + mobil + regresyon testleri. Unit, integration, E2E, iki veya daha çok gerçek test istemcisi, sentetik yük, uzun süreli soak, güvenlik ve ekonomi simülasyonu. Zorunlu senaryolar: 16 yaş başlangıç/18 erişim/60 emeklilik/14 gün offline; eğitim ve çoklu kariyer; aktif/pasif/ekip maaşı ve çift ödeme engeli; şirket işe alma/terfi/ayrılma/holding kapasitesi; oyuncu sözleşmesi emanet/teslim/itiraz/iade; üretim zinciri ve NPC eksikliği; aynı bakiyeyi eşzamanlı harcama; mevcut 30 mahalle ve mülkiyet migration; bina küçük/büyük yükseltme ve fiziksel değişim; sunucu restart sonrası proje; mahalle nüfuzu; 30 günlük seçim ve iki dönem sınırı; adalet ve yetki kötüye kullanımı; legal/illegal uygunluk; güvenli bölge ve PvP yenilgisi; ittifak ve ödül tekrarı; 14 günlük stratejik hak ve süre sonu; vatandaşlık değişimi; döviz ve patent lisansı; mega proje katkısı; çağ açılması; 90 günlük sezon rollover ve kalıcı varlıkların korunması; Legacy anti-farm; aile izinleri ve miras; sosyal raporlama; premium restore/iade/bonus tavanı; web/mobil kontrol, reconnect, düşük donanım. Test saati enjekte ederek 90 gün beklemeden doğrula; production saati manipüle edilmez. Yük testinde eşzamanlı oyuncu, p95 gecikme, tick, DB/Redis, CPU/RAM, ağ, hata oranı ve istemci FPS ölç; kapasite iddiasını ölçüme bağla. Ek A kabul kriterlerini koru. Beta öneri KPI: ilk görev %80, ilk 30 dk kazanç %75, ilk gün kariyer %65, D1 %35, D7 %15, D30 %7, ilk hafta oyuncu ticareti %30, organizasyon %40, ortak proje %25, hatasız oturum %99,5, ücretli dönüşüm %2–5. Bunlar hipotez, gerçek veri veya garanti değil. Kohort ve payda tanımı, anonim analitik, oyuncu görüşmeleri. Kritik açık, veri kaybı, ekonomi tutarsızlığı veya başarısız test varken yayın hazır deme.

### 20. Kalıcı dokümanlar ve çalışma protokolü
Mevcut dokümanları güncelle; yoksa oluştur: CLAUDE.md (kısa kalıcı kurallar), GDD.md, ARCHITECTURE.md, PROJECT_AUDIT.md, FEATURE_COMPLETION_MATRIX.md (50 eski başlık), DECISION_TRACEABILITY.md (48 karar), GAP_ANALYSIS.md, ROADMAP.md, TASKS.md, CHANGELOG.md, ECONOMY_DESIGN.md, ECONOMY_AUDIT.md, MULTIPLAYER_DESIGN.md, WORLD_SCHEMA.md, CAREER_CATALOG.md, BUILDING_CATALOG.md, ASSET_PIPELINE.md, ASSET_MANIFEST, ART_GUIDE.md, SECURITY_AUDIT.md, MOBILE_PERFORMANCE_AUDIT.md, RETENTION_AUDIT.md, PREMIUM_DESIGN.md, TEST_REPORT.md, BETA_READINESS.md, MIGRATION_ROLLBACK.md, DECISIONS.md. Her görev benzersiz ID, kaynak gereksinim, bağımlılık, öncelik, kabul kriteri, dosya, test, durum ve kalan risk. Her oturum sonunda değişen dosyalar, gerçekten çalışan özellik, test komutu/sonucu, kalan iş, kullanıcı kararı ve sonraki adım. Kod veya asset üretimini yalnızca raporla ikame etme. Araç/skill/MCP keşfi yap, mevcut resmi dokümantasyonu doğrula; üçüncü taraf kodu ve asset lisansını kontrol et, gereksiz kurulum yapma. Kullanıcının anlayacağı örnek soru: “Bir şirketin binası büyüdüğünde çalışan kapasitesi de artsın mı, yoksa sadece görünümü mü değişsin?” (Bu örnekte mevcut karar zaten işlevsel gelişim olduğu için tekrar sorma.) Açık kalan sayısal değerleri tek bir dengeleme tablosunda öneri/kanıt/onay durumu ile tut: maaş, fiyat, vergi, miras, premium, puan, bina eşikleri, NPC oranı, vatandaşlık bekleme, savaş ve iyileşme süreleri, sunucu kapasitesi. Güvenli yerel prototip değerleri kullanabilirsin; kesin üretim kuralı olarak sunma.

### 21. Şimdi başla
İlk olarak mevcut repo ve Ek A'yı denetle, 50 başlık ve 48 karar için izlenebilirlik oluştur. Mevcut oyunu çalıştır, kanıt topla. En kritik veri/güvenlik risklerini belirle. Sonra mevcut çalışan sistemleri koruyarak Faz 1'in ilk küçük, geri alınabilir görevini uygula ve test et. Blender envanterini çıkar, ilk gelişimli bina ailesini gerçek .blend ve GLB olarak üret veya mevcut aileyi tamamla, oyun içine bağla ve görsel/fonksiyonel doğrula. Sonraki işleri bağımlılık sırasıyla sürdür. Kullanıcıdan yalnızca gerçekten gerekli ürün kararlarını anlaşılır Türkçe ile iste. Bütün kapsamı bitirdiğini ancak tüm izlenebilirlik satırları kanıtlandığında söyle.

---
# EK A — ORİJİNAL 50 ANA BAŞLIK (DEĞİŞTİRİLMEDEN KORUNAN KAYNAK)
Aşağıdaki metin önceki gereksinimlerin kaybolmaması için aynen eklenmiştir. Yeni kararlarla çelişen eski talimatlar V2'nin 0–21 bölümlerine göre uyarlanır. Özellikle sıfırdan kurulum, eski yaşlanma, askerî oynanış, premium oranları ve ilk oturum talimatları V2'yi geçersiz kılamaz.

# PROJECT LIFE — MULTIPLAYER GERÇEK HAYAT SİMÜLASYONU MASTER DEVELOPMENT PROMPT

## 1. ROLÜN VE TEMEL SORUMLULUĞUN

Sen kıdemli bir oyun geliştiricisi, oyun ekonomisi tasarımcısı, multiplayer sistem mimarı, 3D çevre tasarımcısı, UI/UX uzmanı, backend geliştiricisi ve mobil uygulama geliştiricisisin.

Görevin sıfırdan, tarayıcı tabanlı, mobil cihazlarla uyumlu, izometrik kamera açısına sahip, çevrim içi çok oyunculu bir gerçek hayat simülasyonu geliştirmektir.

Bu proje basit bir idle game, clicker game, metin tabanlı simülasyon veya statik şehir kurma oyunu olmayacaktır.

Oyuncuların fiziksel olarak karakterlerini kontrol edebildiği, binalara girebildiği, meslek sahibi olabildiği, çalışabildiği, para kazanabildiği, şirket kurabildiği, diğer oyuncuları işe alabildiği, mülk satın alabildiği, siyasete girebildiği ve toplumsal hiyerarşi içerisinde yükselebildiği yaşayan bir dijital dünya oluşturulacaktır.

Projenin geçici adı Project Life olacaktır. Oyun adı, logo, renk paleti ve marka bilgileri merkezi bir konfigürasyon dosyasından değiştirilebilir olmalıdır.

## 2. REFERANS OYUNLAR

Aşağıdaki oyunları mekanik ve tasarım açısından referans olarak değerlendir:

- Sanalika: Sosyal etkileşim ve sanal şehir yaşamı.
- The Sims: Karakter ihtiyaçları, yaşam simülasyonu ve iç mekânlar.
- GTA RP: Meslekler, oyuncular arası etkileşim ve hiyerarşi.
- eRepublik: Siyasi partiler, seçimler, devlet yönetimi ve ekonomi.
- SimCity: Şehir planlaması ve bina sistemleri.
- Cities: Skylines: Şehir altyapısı ve bölgeler.
- BitLife: Kariyer ve yaşam ilerlemesi.
- Habbo: Sosyal alanlar ve kişiselleştirme.
- Albion Online: Oyuncu temelli ekonomi.
- Eco: Oyuncuların yönettiği ekonomi, üretim ve yönetim sistemleri.

Bu oyunların telifli varlıklarını, karakterlerini, kodlarını, markalarını veya tasarımlarını birebir kopyalama. Özgün bir oyun kimliği oluştur.

## 3. TEKNİK GEREKSİNİMLER

Oyun aşağıdaki platformları desteklemelidir:

- Masaüstü web tarayıcıları
- Mobil web tarayıcıları
- iOS
- Android
- Tablet cihazlar
- Progressive Web App

Temel teknoloji tercihleri:

- HTML5
- TypeScript strict mode
- CSS
- React
- Vite
- Three.js
- Rapier Physics
- Zustand
- Node.js
- Fastify
- Colyseus
- WebSocket
- PostgreSQL
- Redis
- Capacitor
- pnpm workspaces
- Docker Compose
- Vitest
- Playwright

Teknolojileri kullanmadan önce güncel resmi dokümantasyonlarını ve birbirleriyle uyumluluklarını kontrol et.

Gereksiz kütüphane kullanma. Bir teknolojiyi değiştirmek gerekiyorsa nedenini ARCHITECTURE.md içerisinde açıkla.

Firebase, Supabase veya ücretli üçüncü taraf backend servislerine zorunlu bağımlılık oluşturma.

Sistem kendi VPS sunucusunda çalıştırılabilmelidir.

Geliştirme ortamında internet bağlantısı gerektirmeyen yerel test dünyası bulunmalıdır.

Production ortamında tüm önemli işlemler sunucu tarafından doğrulanmalıdır.

## 4. PROJE DOSYA MİMARİSİ

Monorepo yaklaşımı kullan.

Önerilen yapı:

```
project-life/
  apps/
    game-client/
    game-server/
    admin-panel/
    mobile/
  packages/
    shared/
    game-engine/
    world-system/
    character-system/
    economy-system/
    profession-system/
    company-system/
    politics-system/
    government-system/
    construction-system/
    inventory-system/
    social-system/
    ui-kit/
    game-config/
    database/
  assets/
    models/
    textures/
    animations/
    icons/
    audio/
    environments/
  infrastructure/
    docker/
    migrations/
    deployment/
  docs/
  tests/
```

Her sistem bağımsız geliştirilebilir, test edilebilir ve gerektiğinde değiştirilebilir olmalıdır.

Meslekler, bina türleri, maaşlar, ürünler, rütbeler, vergiler, seçim kuralları ve oyun dengesi doğrudan kaynak koduna gömülmemelidir.

Bunlar merkezi veri dosyaları veya yönetim paneli üzerinden düzenlenebilmelidir.

## 5. OYUNUN ANA DÖNGÜSÜ

Temel oyuncu döngüsü:

1. Karakter oluştur.
2. Başlangıç bölgesine yerleş.
3. Meslek seç veya eğitim al.
4. İş bul.
5. İş yerine git.
6. Mesleğine uygun görevleri tamamla.
7. Maaş veya hizmet geliri kazan.
8. İhtiyaçlarını karşıla.
9. Birikim yap.
10. Yeni beceriler öğren.
11. Terfi al veya meslek değiştir.
12. Mülk satın al.
13. Şirket kur.
14. Diğer oyuncuları işe al.
15. Ticaret yap.
16. Toplumsal statünü geliştir.
17. İstersen siyasete gir.
18. Kendi yaşam hikâyeni oluştur.

Oyuncular belirli bir kariyere zorlanmamalıdır.

Oyuncu hayatı boyunca meslek değiştirebilmeli, işçi olarak başladığı kariyerinde şirket sahibi olabilmeli veya özel sektörden kamu sektörüne geçebilmelidir.

## 6. KARAKTER OLUŞTURMA VE YAŞ SİSTEMİ

Her yeni karakter 16 yaşında hayata başlamalıdır.

Karakterin yaşı oyun içi bir özelliktir ve gerçek kullanıcının yaşından bağımsızdır.

Karakter oluşturma seçenekleri:

- Ad ve soyad
- Görünüm
- Ten rengi
- Saç modeli
- Saç rengi
- Yüz şekli
- Göz rengi
- Boy ve vücut seçenekleri
- Başlangıç kıyafeti
- Başlangıç şehri
- Karakter geçmişi

Başlangıç koşulları:

- Temel eğitim seviyesi
- Sınırlı miktarda başlangıç parası
- Geçici konaklama
- Temel kıyafetler
- Akıllı telefon
- Kimlik kartı
- Banka hesabı
- Başlangıç görevleri

Yaş ilerleme sistemi gerçek zamandan bağımsız, yapılandırılabilir bir oyun takvimi kullanmalıdır.

Örnek yaş aşamaları:

- 16–17: Eğitim, çıraklık ve başlangıç işleri.
- 18+: Yetişkin meslekleri, şirket kurma ve siyasi katılım.
- 25+: Bazı üst düzey yönetim görevlerine uygunluk.
- 40+: Deneyimli yönetici ve kıdemli uzmanlık.
- 60+: Emeklilik seçenekleri.

Karakterin yaşlanması oyuncunun yıllarca geliştirdiği hesabı kaybetmesine neden olmamalıdır.

Emeklilik, yeni nesil karakter veya kariyer devamlılığı gibi mekanikler sonraki aşamalarda değerlendirilebilir.

16–17 yaşındaki karakterler için uygun meslek ve etkileşim sınırları oluştur.

## 7. KARAKTER İHTİYAÇLARI

Karakter aşağıdaki ihtiyaçlara sahip olmalıdır:

- Açlık
- Susuzluk
- Enerji
- Sağlık
- Hijyen
- Mutluluk
- Sosyalleşme
- Stres
- Motivasyon

Bu değerler oyun içerisindeki faaliyetlere göre değişmelidir.

Örnekler:

- Çalışmak enerji tüketir.
- Yemek yemek açlığı azaltır.
- Duş almak hijyeni artırır.
- Uyku enerji kazandırır.
- Spor yapmak sağlığı geliştirir.
- Sosyal etkinlikler mutluluğu artırır.
- Yoğun çalışma stresi yükseltir.

Oyuncu çevrim dışıyken ihtiyaçları kontrolsüz şekilde tükenmemelidir.

Sistem oyuncuları sürekli oyuna girmeye zorlayan cezalandırıcı bir yapıya dönüşmemelidir.

## 8. KARAKTER BECERİLERİ

Her karakter geliştirilebilir becerilere sahip olmalıdır.

Temel beceriler:

- Fiziksel güç
- Dayanıklılık
- Zekâ
- İletişim
- Liderlik
- Yönetim
- Finans
- Ticaret
- Teknik bilgi
- El becerisi
- Bilgisayar kullanımı
- Araç kullanımı
- İnşaat bilgisi
- Hukuk bilgisi
- Siyasi bilgi
- Askerî bilgi
- Sağlık bilgisi
- Yaratıcılık
- Problem çözme
- İkna kabiliyeti

Beceriler eğitim, çalışma, görev tamamlama ve deneyim kazanma yoluyla gelişmelidir.

Beceri seviyesi, mesleki yeterlilik, iş performansı ve terfi olasılığı üzerinde etkili olmalıdır.

Tek bir beceri bütün mesleklerde avantaj sağlamamalıdır.

## 9. EĞİTİM SİSTEMİ

Oyunda eğitim kurumları bulunmalıdır.

- Lise
- Meslek lisesi
- Üniversite
- Mesleki eğitim merkezi
- Sürücü kursu
- Polis akademisi
- Askerî akademi
- Yönetim akademisi
- Dil kursu
- Teknik eğitim merkezi
- İş güvenliği eğitim merkezi

Eğitimler oyuncuya yeni meslekler ve yetkinlikler açmalıdır.

Eğitim tamamlandığında sertifika veya diploma verilmelidir.

Bazı meslekler için diploma, bazı meslekler için deneyim, bazıları için ise özel lisans gerekmelidir.

Eğitim süreleri gerçek hayattaki yılları birebir temsil etmemeli, oyun temposuna göre ölçeklenmelidir.

## 10. MESLEK SİSTEMİ

Meslekler dört ana sınıfa ayrılmalıdır:

- İşçi sınıfı
- Mavi yaka
- Beyaz yaka
- Kamu görevlileri

Bunlara ek olarak girişimci, serbest meslek sahibi ve işveren statüleri bulunmalıdır.

Meslekler veri tabanlı bir yapı ile tanımlanmalıdır.

Her meslek aşağıdaki özelliklere sahip olmalıdır:

- Meslek ID
- Meslek adı
- Meslek kategorisi
- Minimum yaş
- Eğitim gereksinimi
- Beceri gereksinimleri
- Sertifika gereksinimleri
- Başlangıç maaşı
- Minimum ve maksimum maaş
- Çalışma saatleri
- Görev türleri
- Üniforma
- Kullanılabilecek ekipmanlar
- Çalışma alanı
- Kariyer basamakları
- Terfi koşulları
- Emeklilik koşulları
- Mesleki yetkiler

### Başlangıç ve hizmet sektörü meslekleri

- Market çalışanı
- Kasiyer
- Garson
- Komi
- Barista
- Temizlik görevlisi
- Kurye
- Depo çalışanı
- Otopark görevlisi
- Resepsiyonist
- Güvenlik görevlisi
- Bahçıvan
- Satış danışmanı
- Otel çalışanı

### Teknik ve mavi yaka meslekleri

- Elektrikçi
- Su tesisatçısı
- Marangoz
- Boyacı
- Kaynakçı
- Oto tamircisi
- Lastikçi
- Makine operatörü
- Fabrika işçisi
- Üretim teknisyeni
- Klima teknisyeni
- Mobilya ustası
- Berber
- Kuaför
- Aşçı
- Fırıncı
- Terzi

### İnşaat meslekleri

- İnşaat işçisi
- Kalıp ustası
- Demir ustası
- Duvar ustası
- Kepçe operatörü
- Vinç operatörü
- Beton mikseri operatörü
- Kamyon şoförü
- İş makinesi teknisyeni
- Şantiye şefi
- İnşaat mühendisi
- Mimar
- Müteahhit
- İş güvenliği uzmanı

### Beyaz yaka meslekleri

- Muhasebeci
- Yazılım geliştiricisi
- Grafik tasarımcı
- İnsan kaynakları uzmanı
- Finans uzmanı
- Bankacı
- Avukat
- Mühendis
- Öğretmen
- Doktor
- Hemşire
- Eczacı
- Pazarlama uzmanı
- Satış yöneticisi
- Proje yöneticisi
- İşletme yöneticisi
- Genel müdür
- CEO

### Ulaşım ve lojistik meslekleri

- Taksi şoförü
- Otobüs şoförü
- Kamyon şoförü
- Kargo görevlisi
- Lojistik uzmanı
- Tren makinisti
- Pilot
- Liman çalışanı
- Gemi kaptanı

### Tarım ve üretim meslekleri

- Çiftçi
- Hayvancılık işletmecisi
- Balıkçı
- Gıda üreticisi
- Maden işçisi
- Tarım mühendisi
- Fabrika yöneticisi

### Kamu meslekleri

- Memur
- Belediye çalışanı
- Zabıta
- Polis
- Asker
- İtfaiyeci
- Hâkim
- Savcı
- Vergi memuru
- Kamu yöneticisi
- Kaymakam
- Vali
- Belediye başkanı
- Milletvekili
- Bakan
- Devlet başkanı

Yeni meslek eklemek için mevcut oyun motorunu değiştirmek gerekmemelidir.

## 11. ÇALIŞMA VE VARDİYA SİSTEMİ

Bir oyuncu işe girdiğinde iş sözleşmesine sahip olmalıdır.

İş sözleşmesi aşağıdaki bilgileri içermelidir:

- İşveren
- Çalışan
- Meslek
- Pozisyon
- Maaş
- Çalışma süresi
- Vardiya
- Prim sistemi
- İşe giriş tarihi
- İzin hakları
- Sözleşme durumu

Standart çalışma süresi 8 oyun saati olmalıdır.

Ancak 8 oyun saati, 8 gerçek saat boyunca ekrana bakmayı gerektirmemelidir.

Başlangıç konfigürasyonu olarak:

- 1 oyun günü = 2 gerçek saat
- 8 oyun saati = 40 gerçek dakika

Bu oran yönetim panelinden değiştirilebilmelidir.

Vardiyalar aktif görevler ve pasif çalışma dönemleri içerebilir.

Oyuncu iş yerine giderek vardiya başlatmalıdır.

Mesleğe özel mini görevler oluşturulmalıdır.

Örnekler:

Berber:

- Müşteri karşılama
- Saç modeli seçme
- Saç kesme mini oyunu
- Hizmet bedeli alma

Market çalışanı:

- Raf düzenleme
- Ürün stoklama
- Kasa işlemleri
- Depo kontrolü

Kurye:

- Teslimat alma
- Haritada adres bulma
- Teslimat yapma

İnşaat işçisi:

- Malzeme taşıma
- Duvar örme
- İnşaat görevlerine katılma

Yazılım geliştiricisi:

- Mantık bulmacaları
- Hata çözme görevleri
- Proje tamamlama

Polis:

- Devriye
- NPC olaylarına müdahale
- Olay raporu oluşturma
- Trafik düzenleme

Maaşlar tamamlanan çalışma süresine ve sözleşmeye göre hesaplanmalıdır.

AFK davranışları, bot kullanımı ve sahte görev tamamlama sunucu tarafında kontrol edilmelidir.

## 12. KARİYER VE TERFİ SİSTEMİ

Her meslek kendi kariyer ağacına sahip olmalıdır.

Örnek berber kariyeri:

Çırak → Kalfa → Berber → Usta Berber → Salon Yöneticisi → Salon Sahibi → Zincir İşletme Sahibi

Örnek şirket kariyeri:

Stajyer → Junior Çalışan → Uzman → Kıdemli Uzman → Takım Lideri → Müdür → Direktör → Genel Müdür → CEO

Terfi kriterleri:

- Mesleki deneyim
- Beceri seviyesi
- Tamamlanan görevler
- Eğitim seviyesi
- Çalışma performansı
- İşveren değerlendirmesi
- Pozisyon uygunluğu

Terfiler otomatik veya işveren onaylı olabilir.

Kariyer ağacı görsel olarak oyuncuya gösterilmelidir.

## 13. ŞİRKET KURMA SİSTEMİ

Oyuncular gerekli sermayeye, yaşa ve lisanslara ulaştığında şirket kurabilmelidir.

Şirket türleri:

- Şahıs işletmesi
- Limited şirket
- Anonim şirket
- Holding
- İnşaat şirketi
- Teknoloji şirketi
- Lojistik şirketi
- Perakende şirketi
- Üretim şirketi
- Hizmet şirketi
- Restoran zinciri
- Otel işletmesi
- Emlak şirketi
- Tarım işletmesi

Şirket kurarken:

- Şirket adı belirlenir.
- Logo seçilir.
- Sektör belirlenir.
- Başlangıç sermayesi yatırılır.
- Vergi kaydı oluşturulur.
- İş yeri seçilir.
- Gerekli lisanslar alınır.
- Şirket banka hesabı oluşturulur.

Şirket sahipleri:

- İş ilanı yayınlayabilir.
- Oyuncuları işe alabilir.
- Çalışanların maaşlarını belirleyebilir.
- Pozisyon oluşturabilir.
- Terfi verebilir.
- Departman oluşturabilir.
- Ürün fiyatlarını belirleyebilir.
- Şube açabilir.
- Araç satın alabilir.
- Mülk satın alabilir.
- Reklam verebilir.
- Üretim yapabilir.
- Diğer şirketlerle anlaşabilir.
- İhalelere katılabilir.
- Şirketini satabilir.

Şirketin finansal kayıtları kişisel banka hesabından ayrı tutulmalıdır.

Şirket sahibi çalışanlarına ödeme yapabilecek finansal yeterliliğe sahip olmalıdır.

Maaş ödemeleri için rezerv veya güvence sistemi oluştur.

Şirket iflas ederse çalışanların kazanılmış ücretleri mümkün olduğunca korunmalıdır.

## 14. İŞ İLANI VE İNSAN KAYNAKLARI

Oyun içi telefon ve iş bulma merkezleri üzerinden iş ilanları görüntülenebilmelidir.

İş ilanlarında:

- Şirket adı
- Pozisyon
- Maaş
- Çalışma saatleri
- İş yeri konumu
- Eğitim gereksinimi
- Beceri gereksinimi
- Açık kontenjan
- Yan haklar

bulunmalıdır.

Oyuncular başvuru yapabilmeli, şirketler adayları inceleyebilmelidir.

Şirket yöneticileri aşağıdaki departmanları oluşturabilmelidir:

- İnsan kaynakları
- Finans
- Üretim
- Pazarlama
- Satış
- Lojistik
- Operasyon
- Bilgi teknolojileri

Rol tabanlı şirket yetkilendirme sistemi oluştur.

Her yönetici yalnızca kendi yetki alanında işlem yapabilmelidir.

## 15. OYUN EKONOMİSİ

Oyunun ekonomisi büyük ölçüde oyuncular tarafından yönetilmelidir.

Ancak düşük oyuncu sayısında ekonominin çalışmaya devam edebilmesi için NPC destekli hibrit ekonomi oluşturulmalıdır.

Temel ekonomi unsurları:

- Maaşlar
- Üretim
- Tüketim
- Ticaret
- Vergiler
- Kiralar
- Mülk satışları
- Banka işlemleri
- Şirket gelirleri
- Kamu harcamaları
- İnşaat maliyetleri
- Hizmet ücretleri
- Ulaşım giderleri

İki ayrı para birimi kullan:

1. Normal oyun parası.
2. Gerçek parayla satın alınabilen premium para birimi.

Normal para birimi çalışma, ticaret, şirket geliri ve görevlerle kazanılmalıdır.

Premium para birimi satın alma işlemleri doğrulanarak hesaba aktarılmalıdır.

Oyunun ekonomisi çift taraflı muhasebe mantığına uygun bir transaction ledger üzerinden yönetilmelidir.

Her para hareketi kayıt altına alınmalıdır.

Para transferleri atomik ve idempotent olmalıdır.

İstemci tarafından gönderilen bakiye bilgilerine güvenme.

Para çoğaltma, sahte maaş, tekrar gönderilen istekler, negatif bakiye ve manipülasyonlara karşı koruma oluştur.

Ekonomi yönetim panelinde:

- Toplam para arzı
- Günlük üretilen para
- Günlük harcanan para
- Ortalama maaş
- Ortalama mülk fiyatı
- Enflasyon göstergeleri
- Şirket gelirleri
- Vergi gelirleri
- Oyuncu servet dağılımı

görüntülenebilmelidir.

Ekonomide para girişleri kadar para çıkışları da bulunmalıdır.

## 16. BANKACILIK VE FİNANS

Oyuncuların banka hesabı bulunmalıdır.

Bankacılık işlemleri:

- Para yatırma
- Para çekme
- Para transferi
- Maaş hesabı
- Şirket hesabı
- Vadeli mevduat
- Kredi
- Kredi taksiti
- Konut kredisi
- Araç kredisi
- Ticari kredi

Kredi sistemi oyuncunun gelirine ve ödeme geçmişine göre çalışmalıdır.

Oyuncuların gerçek para borcu oluşturmasına izin verme.

Oyun içi para ve mülkler gerçek paraya çevrilememelidir.

Gerçek para çekme, nakit ödüllü bahis veya kumar sistemi oluşturma.

## 17. GAYRİMENKUL VE MÜLK SİSTEMİ

Oyuncular aşağıdaki mülkleri satın alabilmelidir:

- Daire
- Müstakil ev
- Villa
- Rezidans
- Ofis
- Dükkân
- Market
- Restoran
- Depo
- Fabrika
- Arsa
- Otel
- İş merkezi
- Tarım arazisi

Her mülk aşağıdaki verilere sahip olmalıdır:

- Mülk ID
- Konum
- Mülk sahibi
- Bina türü
- Kat sayısı
- Alan
- Değer
- Kira bedeli
- Bakım gideri
- Vergi
- Geliştirme seviyesi
- Kullanım amacı
- İç mekân konfigürasyonu

Oyuncular:

- Mülk satın alabilir.
- Mülk satabilir.
- Kiraya verebilir.
- Kiralayabilir.
- İç mekânı düzenleyebilir.
- Mobilya satın alabilir.
- Binasını geliştirebilir.
- Uygun izinlerle kullanım amacını değiştirebilir.

Mülk sahipliği sunucu tarafından doğrulanmalıdır.

Aynı mülkün eş zamanlı olarak iki farklı oyuncuya satılması engellenmelidir.

## 18. İNŞAAT VE MÜTEAHHİTLİK SİSTEMİ

Oyuncular arsa satın alarak veya inşaat sözleşmesi yaparak yeni bina inşa edebilmelidir.

İnşaat aşamaları:

1. Arsa seçimi
2. Proje hazırlama
3. İnşaat izni
4. Malzeme satın alma
5. Hafriyat
6. Temel atma
7. Taşıyıcı sistem
8. Duvarlar
9. Elektrik tesisatı
10. Su tesisatı
11. Çatı
12. İç mekân
13. Dış cephe
14. Denetim
15. Teslim

İnşaat malzemeleri:

- Çimento
- Beton
- Demir
- Çelik
- Tuğla
- Ahşap
- Cam
- Elektrik kablosu
- Boru
- Boya
- Seramik
- Yalıtım malzemesi

İş makineleri:

- Kepçe
- Ekskavatör
- Vinç
- Forklift
- Beton mikseri
- Kamyon
- Buldozer

İnşaat projelerinde gerçek oyuncular çalışabilmelidir.

Müteahhit oyuncu:

- İşçi çalıştırabilir.
- Operatör kiralayabilir.
- Malzeme sipariş edebilir.
- İş makineleri satın alabilir.
- İnşaat takvimi oluşturabilir.
- Daireleri satabilir.
- Kamu ihalelerine katılabilir.

İnşaatın her aşaması oyun dünyasında görsel olarak değişmelidir.

Temel atılan bir arsa ile tamamlanmış bir bina aynı model olarak görünmemelidir.

Binalar modüler 3D parçalar kullanılarak oluşturulmalıdır.

## 19. ÜRETİM VE TEDARİK ZİNCİRİ

Şirketler yalnızca sanal bir gelir tablosundan para kazanmamalıdır.

Gerçek üretim ve tüketim zincirleri oluştur.

Örnek gıda zinciri:

Çiftçi → Tarım ürünü → Gıda fabrikası → Lojistik şirketi → Market → Oyuncu

Örnek inşaat zinciri:

Maden → Ham madde → Fabrika → İnşaat malzemesi → Nakliye → Şantiye → Bina

Örnek mobilya zinciri:

Ormancılık → Ahşap → Mobilya üreticisi → Mobilya mağazası → Oyuncu evi

Her ürün için:

- Üretim reçetesi
- Ham madde
- Üretim süresi
- İş gücü
- Depolama kapasitesi
- Taşıma maliyeti
- Satış fiyatı
- Kalite seviyesi

tanımlanmalıdır.

Oyuncu sayısı düşük olduğunda NPC üreticiler temel ihtiyaçların karşılanmasını sağlamalıdır.

Oyuncu ekonomisi büyüdükçe NPC üretiminin oranı kontrollü biçimde azaltılabilmelidir.

## 20. DEVLET VE YÖNETİM SİSTEMİ

Oyun dünyasında tamamen kurgusal bir ülke bulunmalıdır.

Gerçek siyasi partiler, gerçek devlet başkanları ve gerçek siyasi propagandalar kullanılmamalıdır.

Yönetim yapısı:

- Ülke
- Eyalet veya il
- İlçe
- Belediye
- Mahalle

Devlet kurumları:

- Cumhurbaşkanlığı veya devlet başkanlığı
- Parlamento
- Bakanlıklar
- Valilikler
- Kaymakamlıklar
- Belediyeler
- Emniyet teşkilatı
- Askerî teşkilat
- Adalet kurumları
- Vergi dairesi
- Kamu bankası

Devlet yönetimi gerçek oyuncular tarafından yürütülebilmelidir.

Ancak kritik sistemler hiçbir zaman tamamen tek bir oyuncunun kontrolüne bırakılmamalıdır.

Her yönetim yetkisi sunucu tarafından belirlenen sınırlar içerisinde çalışmalıdır.

## 21. SİYASİ PARTİ SİSTEMİ

Oyuncular gerekli koşulları sağladığında siyasi parti kurabilmelidir.

Parti kurma gereksinimleri:

- Minimum yaş
- Minimum üyelik süresi
- Minimum kurucu üye sayısı
- Parti kuruluş bedeli
- Siyasi yeterlilik

Parti özellikleri:

- Parti adı
- Logo
- Renk
- Parti başkanı
- Yönetim kurulu
- Üyeler
- Parti programı
- Seçim vaatleri
- Parti bütçesi
- Adaylar

Partiler:

- Üye kabul edebilir.
- Aday belirleyebilir.
- Seçim kampanyası düzenleyebilir.
- Parti içi seçim yapabilir.
- Toplantı düzenleyebilir.
- Kurgusal siyasi program hazırlayabilir.
- Mecliste temsil edilebilir.

Gerçek dünya siyasi manipülasyonu veya nefret söylemine izin verilmemelidir.

## 22. SEÇİM SİSTEMİ

Oyunda düzenli seçimler yapılmalıdır.

Seçim türleri:

- Belediye başkanlığı
- Belediye meclisi
- Milletvekilliği
- Devlet başkanlığı
- Parti başkanlığı

Örnek seçim döngüsü:

- Belediye seçimleri: 30 gerçek günde bir.
- Parlamento seçimleri: 60 gerçek günde bir.
- Devlet başkanlığı seçimleri: 90 gerçek günde bir.

Bu süreler konfigürasyondan değiştirilebilir olmalıdır.

Seçim aşamaları:

1. Seçim ilanı
2. Aday başvuruları
3. Aday uygunluk kontrolü
4. Kampanya dönemi
5. Oy kullanma
6. Oy sayımı
7. Sonuç açıklama
8. Göreve başlama
9. Görev süresi
10. Görev devri

Her uygun oyuncu seçim başına yalnızca bir oy kullanabilmelidir.

Oy gizliliği korunmalıdır.

Çoklu hesap, bot ve sahte oy manipülasyonlarına karşı önlem alınmalıdır.

Premium para birimi doğrudan oy, seçim sonucu veya siyasi makam satın almak için kullanılamamalıdır.

## 23. KAMU YÖNETİCİLERİ VE YETKİLERİ

Belediye başkanı:

- Belediye bütçesini yönetir.
- Kamu projeleri önerir.
- İnşaat ihaleleri açar.
- Belediye personeli alır.
- Belediye hizmetlerini düzenler.
- Belirlenen sınırlar içinde yerel vergi oranlarını önerir.

Kaymakam:

- İlçe kamu hizmetlerini koordine eder.
- İlçe kurumlarını denetler.
- İdari görevleri yürütür.

Vali:

- İl genelindeki kamu kurumlarını koordine eder.
- Kamu projelerini denetler.
- İl bütçesini yönetir.

Milletvekili:

- Yasa teklifleri sunar.
- Parlamento oylamalarına katılır.
- Bütçe görüşmelerine katılır.

Bakan:

- İlgili bakanlığın bütçesini yönetir.
- Kamu politikalarını uygular.
- Kurumsal görevleri düzenler.

Devlet başkanı:

- Bakan atama süreçlerini yönetir.
- Devlet bütçesi önerir.
- Parlamento ile çalışır.
- Kamu yatırımlarını yönlendirir.
- Belirlenen yetki sınırları içinde kararlar alır.

Kaymakam ve vali gibi makamlar atama yoluyla; belediye başkanı, milletvekili ve devlet başkanı gibi makamlar seçim yoluyla belirlenebilir.

Bu ayrım kurgusal ülkenin anayasa konfigürasyonunda tanımlanmalıdır.

## 24. YASA, VERGİ VE KAMU BÜTÇESİ

Oyuncu yöneticiler belirli sınırlar içinde oyun ekonomisine etki edebilmelidir.

Vergi türleri:

- Gelir vergisi
- Kurumlar vergisi
- Mülk vergisi
- Satış vergisi
- Araç vergisi
- İşletme ruhsat bedeli

Devlet gelirleri kamu hazinesine aktarılmalıdır.

Kamu harcamaları:

- Kamu çalışanı maaşları
- Yol yapımı
- Park yapımı
- Hastane
- Okul
- Polis merkezi
- Askerî tesis
- Belediye hizmetleri
- Kamu ihaleleri

Vergi oranları oyun dengesini bozmayacak alt ve üst sınırlar içerisinde değiştirilebilmelidir.

Kamu yöneticileri devlet hazinesini kişisel hesaplarına aktaramamalıdır.

Önemli kararlar kayıt altına alınmalı ve gerektiğinde çoklu onay gerektirmelidir.

## 25. POLİS TEŞKİLATI

Polis mesleği ayrı bir kariyer ağacına sahip olmalıdır.

Örnek rütbeler:

- Polis öğrencisi
- Polis memuru
- Kıdemli polis
- Komiser yardımcısı
- Komiser
- Başkomiser
- Emniyet amiri
- Emniyet müdürü

Polis görevleri:

- Devriye
- Trafik kontrolü
- NPC olayları
- Kamu güvenliği görevleri
- Olay raporları
- Kayıp eşya işlemleri
- Kurallara uygun oyuncu etkileşimleri

Yetkiler rütbeye göre belirlenmelidir.

Polis oyuncular diğer oyunculara keyfî ceza verememelidir.

Ceza, gözaltı ve benzeri mekanikler sunucu kurallarına bağlı olmalıdır.

Oyuncular itiraz edebilmelidir.

## 26. ASKERÎ KARİYER SİSTEMİ

Askerî meslekler ayrı bir eğitim, görev ve rütbe sistemine sahip olmalıdır.

Örnek subay kariyeri:

- Askerî öğrenci
- Teğmen
- Üsteğmen
- Yüzbaşı
- Binbaşı
- Yarbay
- Albay
- Emekli subay

Astsubay ve erbaş kariyerleri ayrı ilerleme ağaçlarına sahip olmalıdır.

Askerî görevler:

- Eğitim
- Fiziksel yeterlilik
- Tesis güvenliği
- Lojistik
- Personel yönetimi
- Organizasyon
- Afet yardımı
- NPC tabanlı görevler

Üst rütbeler alt rütbelere sistem tarafından tanımlanmış görevler atayabilmelidir.

Albay rütbesine ulaşan oyuncular gerekli hizmet süresinden sonra emekli olabilmelidir.

Emeklilik maaşı ve sivil kariyere geçiş seçenekleri bulunmalıdır.

İlk sürümde savaş veya gerçekçi çatışma mekanikleri geliştirme. Mesleki hiyerarşi ve organizasyon sistemine odaklan.

## 27. ŞEHİR VE AÇIK DÜNYA TASARIMI

Oyun başlangıçta tek bir kurgusal şehirde geçmelidir.

Şehir zamanla yeni ilçeler ve bölgelerle genişletilebilmelidir.

Başlangıç şehri bölgeleri:

- Şehir merkezi
- Konut bölgesi
- Ticaret bölgesi
- Sanayi bölgesi
- Kamu kurumları bölgesi
- Eğitim bölgesi
- Tarım bölgesi
- İnşaat bölgesi
- Park ve sosyal alanlar
- Ulaşım merkezi

Başlangıç binaları:

- Belediye binası
- Polis merkezi
- Hastane
- Banka
- Market
- Berber
- Restoran
- Kafe
- İş bulma merkezi
- Okul
- Üniversite
- Fabrika
- İnşaat alanı
- Apartman
- Emlak ofisi
- Otobüs durağı
- Araç galerisi
- Şirket ofisleri
- Park
- Kamu yönetim binası

Harita modüler olmalıdır.

Dünya chunk sistemine ayrılmalıdır.

Oyuncuya yakın bölgeler yüklenmeli, uzak bölgeler bellekten çıkarılabilmelidir.

Bütün dünya tek bir devasa 3D sahne olarak yüklenmemelidir.

## 28. GÖRSEL TASARIM VE SANAT YÖNETİMİ

Oyun modern, kaliteli, stilize 3D izometrik bir görünüme sahip olmalıdır.

Görsel hedef:

- Sanalika benzeri sosyal dünya.
- The Sims benzeri yaşam hissi.
- Modern şehir kurma oyunlarına benzeyen çevre kalitesi.
- Mobil cihazlarda yüksek performans.
- Çocuksu olmayan, geniş yaş kitlesine uygun tasarım.

Görsel özellikler:

- Yumuşak gölgeler
- Ambient occlusion
- Dengeli renk paleti
- Gerçekçi olmayan fakat inandırıcı oranlar
- Detaylı bina cepheleri
- Modüler çatılar
- Cam yüzeyler
- Sokak aydınlatmaları
- Yol çizgileri
- Kaldırımlar
- Ağaçlar
- Parklar
- Trafik levhaları
- Çevresel animasyonlar
- Gece ve gündüz döngüsü

İlk sürümde karakterleri yalnızca kapsül, silindir veya küplerden oluşturma.

Binalar yalnızca farklı renklerde kutulardan ibaret olmamalıdır.

Geliştirme amaçlı placeholder varlıklar kullanılabilir ancak kullanıcıya sunulan demo kaliteli bir görsel bütünlüğe sahip olmalıdır.

Özgün veya ticari kullanıma uygun lisanslı varlıklar kullan.

Tüm üçüncü taraf varlıkların kaynaklarını ve lisanslarını ASSET_LICENSES.md dosyasına kaydet.

## 29. 3D VARLIK ÜRETİM SİSTEMİ

Aşağıdaki varlık kategorileri oluşturulmalıdır:

Karakterler:

- Temel insan modeli
- Saç modelleri
- Yüz varyasyonları
- Günlük kıyafetler
- İş kıyafetleri
- Takım elbiseler
- Polis üniformaları
- Askerî üniformalar
- İnşaat kıyafetleri
- Mesleki aksesuarlar

Animasyonlar:

- Idle
- Yürüme
- Koşma
- Oturma
- Telefon kullanma
- Selam verme
- Konuşma
- Çalışma
- Eşya taşıma
- Araç kullanma

Binalar:

- Modüler duvarlar
- Kapılar
- Pencereler
- Çatılar
- Balkonlar
- Kat modülleri
- Mağaza cepheleri
- Ofis modülleri
- Kamu binası modülleri

Çevre:

- Yol
- Kaldırım
- Ağaç
- Çöp kutusu
- Bank
- Sokak lambası
- Trafik ışığı
- Durak
- Park ekipmanları

Araçlar:

- Otomobil
- Taksi
- Otobüs
- Kamyon
- Polis aracı
- Ambulans
- İtfaiye aracı
- İnşaat araçları

Mümkün olduğunda GLB formatı kullan.

Texture atlas, instancing, LOD ve model sıkıştırma tekniklerinden yararlan.

Görsel üretim aracı erişilebilir durumdaysa konsept tasarımları oluşturmak için kullan.

Ancak 2D konsept görsellerini çalışır 3D oyun varlığı olarak değerlendirme.

Gerçek oyun varlıkları uygun model, materyal, animasyon ve çarpışma verilerine sahip olmalıdır.

## 30. KAMERA VE KARAKTER KONTROLÜ

İzometrik veya izometrik hissi veren orthographic kamera kullan.

Kamera özellikleri:

- Karakteri takip etme
- Yakınlaştırma
- Uzaklaştırma
- Yumuşak kamera hareketi
- Gerektiğinde kamera döndürme
- İç mekâna geçiş
- Bina arkasında kalan karakteri görünür yapma

Masaüstü kontrolleri:

- WASD
- Yön tuşları
- Mouse ile tıklayarak hareket
- Etkileşim tuşu
- Mouse wheel ile zoom

Mobil kontrolleri:

- Sanal D-pad
- Dokunarak hareket
- Etkileşim butonu
- Koşma butonu
- Pinch-to-zoom
- Kamera hareketleri

Oyuncu bir konuma dokunduğunda pathfinding sistemi uygun yolu hesaplamalıdır.

A* veya uygun navmesh yaklaşımı kullan.

Karakter:

- Duvarlardan geçmemeli.
- Binaların içerisinden yürümemeli.
- Engellere çarpmamalı.
- Ulaşılabilir alanlara hareket etmeli.
- Merdiven ve kapı geçişlerini desteklemeli.

## 31. BİNA İÇ MEKÂNLARI

Oyuncular uygun binalara fiziksel olarak girebilmelidir.

İç mekânlar ayrı sahne veya multiplayer room olarak yüklenebilir.

İç mekân türleri:

- Ev
- Ofis
- Market
- Restoran
- Berber
- Banka
- Belediye
- Polis merkezi
- Hastane
- Fabrika
- Okul

İç mekânlarda etkileşimli nesneler bulunmalıdır.

Örnekler:

- Sandalyeye oturma
- Bilgisayar kullanma
- Yatakta uyuma
- Kasada çalışma
- Buzdolabı kullanma
- Ürün satın alma
- Kapı açma
- İş istasyonunda görev yapma

İç mekânların tamamı başlangıçta aynı tasarıma sahip olmamalıdır.

Mülk sahibi mobilyaları ve dekorasyonu değiştirebilmelidir.

## 32. ULAŞIM VE ARAÇ SİSTEMİ

Oyuncular:

- Yürüyebilir.
- Toplu taşıma kullanabilir.
- Taksi çağırabilir.
- Araç kiralayabilir.
- Araç satın alabilir.
- Bisiklet kullanabilir.

Araçların:

- Satın alma fiyatı
- Yakıt veya enerji tüketimi
- Bakım gideri
- Hız
- Kapasite
- Sahiplik bilgisi

bulunmalıdır.

Araçlar oyuncuya yalnızca kozmetik değil, ulaşım avantajı da sağlamalıdır.

İlk aşamada araç sistemi basitleştirilmiş olabilir.

Daha sonra trafik, park, sürücü belgesi ve ticari taşımacılık eklenebilir.

## 33. SOSYAL YAŞAM

Oyuncular birbirleriyle etkileşim kurabilmelidir.

Sosyal özellikler:

- Arkadaş ekleme
- Özel mesaj
- Genel sohbet
- Yakınlık tabanlı sohbet
- Şirket sohbeti
- Parti sohbeti
- Meslek grubu sohbeti
- Grup oluşturma
- Etkinlik düzenleme
- Oyuncu profili
- Takip etme
- Engelleme
- Raporlama

Sosyal alanlar:

- Kafeler
- Restoranlar
- Parklar
- Spor salonları
- Sinemalar
- Etkinlik merkezleri
- Toplantı salonları

Oyuncuların sosyal ilişkileri oyun içerisindeki yaşam deneyimini zenginleştirmelidir.

Çocuk güvenliği, yaşa uygun iletişim, kişisel veri paylaşımının önlenmesi ve taciz karşıtı moderasyon mekanizmaları oluştur.

## 34. OYUN İÇİ AKILLI TELEFON

Oyun arayüzünün önemli bölümü karakterin akıllı telefonu üzerinden yönetilmelidir.

Telefon uygulamaları:

- Banka
- İş ilanları
- Mesajlar
- Arkadaşlar
- Harita
- Emlak
- Şirket yönetimi
- Belediye
- Seçimler
- Haberler
- Eğitim
- Alışveriş
- Taksi
- Envanter
- Takvim
- Bildirimler
- Premium mağaza

Telefon masaüstünde açılır panel, mobilde tam ekran veya uygun bir bottom sheet olarak tasarlanmalıdır.

Telefon sistemi oyunun diğer UI bileşenlerini gereksiz şekilde kalabalıklaştırmamalıdır.

## 35. KULLANICI ARAYÜZÜ

Ana oyun ekranında:

- Sol üstte karakter profili
- Sağ üstte mini harita
- Para bakiyesi
- Premium para bakiyesi
- Oyun saati
- İhtiyaç göstergeleri
- Aktif görev
- Bildirimler
- Telefon butonu
- Envanter butonu
- Etkileşim butonu
- Mobil D-pad

bulunmalıdır.

Gereksiz paneller sürekli ekranda açık kalmamalıdır.

Oyun dünyası ekranın büyük bölümünü kaplamalıdır.

Oluşturulacak ekranlar:

- Giriş
- Kayıt
- Karakter oluşturma
- Karakter seçme
- Dünya yükleme
- Ana oyun ekranı
- Profil
- Beceri ağacı
- Meslek seçimi
- Kariyer ağacı
- İş ilanları
- İş başvurusu
- İş sözleşmesi
- Vardiya ekranı
- Eğitim
- Envanter
- Banka
- Şirket kurma
- Şirket yönetimi
- Çalışan yönetimi
- Finans raporları
- Emlak
- İnşaat yönetimi
- Araç galerisi
- Siyasi partiler
- Seçimler
- Parlamento
- Kamu yönetimi
- Arkadaşlar
- Mesajlaşma
- Premium mağaza
- Ayarlar
- Yardım merkezi

Arayüz Türkçe hazırlanmalı, ancak i18n altyapısı ile İngilizce ve diğer diller sonradan eklenebilmelidir.

Mobil ve masaüstü ekranları yalnızca birbirinin küçültülmüş versiyonu olmamalıdır.

## 36. PAY-TO-WIN VE GELİR MODELİ

Oyun free-to-play temelli, ücretli ilerleme avantajları sunan bir ekonomik modele sahip olacaktır.

Ücretsiz oyuncular:

- Meslek sahibi olabilir.
- Çalışabilir.
- Maaş kazanabilir.
- Ev kiralayabilir.
- Mülk satın alabilir.
- Eğitim alabilir.
- Terfi edebilir.
- Şirket kurabilir.
- Siyasete katılabilir.
- Sosyal özellikleri kullanabilir.

Ücretli oyuncular belirli alanlarda daha hızlı ilerleyebilir.

Premium özellikler:

- Eğitim süresi hızlandırma
- Sınırlı deneyim bonusu
- Sınırlı beceri gelişim bonusu
- İnşaat süresi hızlandırma
- Üretim süresi hızlandırma
- Ek şirket yönetim araçları
- Gelişmiş finans raporları
- Ek karakter slotu
- Premium kıyafetler
- Özel araç modelleri
- Özel mobilyalar
- Özel bina tasarımları
- İş ilanı öne çıkarma
- Şirket reklamları
- Ek depo kapasitesi
- Ek dekorasyon seçenekleri
- Premium üyelik

Premium avantajlar konfigürasyon tabanlı olmalıdır.

Örneğin:

- Deneyim bonusu: maksimum yüzde 25.
- Eğitim süresi azaltma: maksimum yüzde 30.
- İnşaat hızlandırma: maksimum yüzde 25.
- Üretim hızlandırma: maksimum yüzde 20.

Bu oranlar başlangıç önerisidir ve ekonomi testlerine göre değiştirilebilir.

Premium özellikler aşağıdakileri doğrudan satın almaya izin vermemelidir:

- Seçim oyu
- Devlet başkanlığı
- Kamu yetkisi
- Polis rütbesi
- Askerî rütbe
- Diğer oyuncular üzerinde cezalandırma yetkisi

Oyunun ekonomik dengesini bozacak sınırsız para üretimi oluşturma.

Premium oyuncuların avantajı bulunmalı fakat ücretsiz oyuncular ekonomide anlamlı bir role sahip olmaya devam etmelidir.

iOS ve Android uygulamalarında dijital ürün satın alımları için ilgili mağaza ödeme kurallarına uygun entegrasyon tasarla.

Ödeme doğrulaması sunucu tarafında yapılmalıdır.

İlk geliştirme aşamasında gerçek ödeme alma. Test mağazası ve mock purchase provider kullan.

## 37. NPC SİSTEMİ VE DÜŞÜK OYUNCU SAYISI

Bu oyun ilk yayınlandığında binlerce oyuncuya sahip olmayacaktır.

Oyun tek bir gerçek oyuncuyla bile temel mekaniklerini sürdürebilmelidir.

NPC türleri:

- İşveren
- Çalışan
- Müşteri
- Vatandaş
- Market sahibi
- Kamu çalışanı
- Polis
- Taksi şoförü
- Üretici
- İnşaat işçisi
- Emlakçı

NPC'ler:

- İş ilanı oluşturabilir.
- Hizmet satın alabilir.
- Ürün tüketebilir.
- Şirketlerde çalışabilir.
- Temel ekonomik döngüyü sürdürebilir.
- Şehir içerisinde hareket edebilir.
- Görev oluşturabilir.

Gerçek oyuncular arttıkça NPC'lerin üstlendiği ekonomik roller kontrollü biçimde gerçek oyunculara devredilebilmelidir.

NPC'ler gerçek oyuncuymuş gibi yanıltıcı şekilde sunulmamalıdır.

NPC kimliği açıkça belirtilmelidir.

## 38. MULTIPLAYER MİMARİSİ

Sunucu otoriter multiplayer mimarisi kullan.

İstemci yalnızca oyuncu girdilerini ve işlem taleplerini göndermelidir.

Sunucu aşağıdakileri doğrulamalıdır:

- Karakter konumu
- Hareket hızı
- Çarpışmalar
- Envanter
- Para
- Meslek
- Görevler
- Mülk sahipliği
- Şirket yetkileri
- Kamu yetkileri
- Oy kullanma
- Satın alma işlemleri

Colyseus room yapısını değerlendir.

Önerilen room türleri:

- CityChunkRoom
- InteriorRoom
- SocialRoom
- WorkplaceRoom
- ConstructionRoom
- GovernmentRoom

Oyuncular yalnızca yakın çevrelerindeki gerekli multiplayer verilerini almalıdır.

Interest management kullan.

Client prediction ve server reconciliation tekniklerini gerektiğinde uygula.

Bağlantı koptuğunda:

- Otomatik yeniden bağlanma
- Oturum kurtarma
- Karakter durumunu koruma
- Tekrarlanan işlem engelleme

mekanizmaları çalışmalıdır.

Aynı şehirde binlerce oyuncunun bulunması hedeflenebilir ancak gerçek kapasite yük testleriyle doğrulanmadan performans garantisi verilmemelidir.

## 39. VERİTABANI TASARIMI

Aşağıdaki temel tabloları veya uygun ilişkisel karşılıklarını oluştur:

- users
- characters
- character_needs
- character_skills
- character_education
- character_certificates
- inventories
- inventory_items
- item_definitions
- wallets
- ledger_accounts
- ledger_entries
- transactions
- bank_accounts
- loans
- professions
- profession_ranks
- profession_requirements
- companies
- company_departments
- company_roles
- company_employees
- job_listings
- job_applications
- employment_contracts
- work_shifts
- payroll_records
- properties
- property_ownership
- rental_contracts
- buildings
- building_interiors
- land_plots
- construction_projects
- construction_stages
- construction_workers
- production_recipes
- production_orders
- warehouses
- products
- market_listings
- trade_orders
- vehicles
- vehicle_ownership
- cities
- districts
- world_chunks
- world_objects
- government_institutions
- government_roles
- government_budgets
- political_parties
- party_members
- elections
- election_candidates
- election_votes
- election_results
- laws
- parliamentary_proposals
- parliamentary_votes
- tax_rules
- tax_records
- friends
- messages
- notifications
- quests
- achievements
- premium_products
- purchase_receipts
- subscriptions
- reports
- moderation_actions
- audit_logs

İlişkileri, foreign key yapılarını, unique constraint'leri ve gerekli index'leri oluştur.

Migration sistemi kullan.

Development için seed data hazırla.

Production verilerini seed işlemleriyle silme veya değiştirme.

## 40. YÖNETİM PANELİ

Oyun için ayrı bir web tabanlı admin paneli oluştur.

Yönetim panelinde:

- Oyuncu yönetimi
- Karakter yönetimi
- Meslek yönetimi
- Maaş yönetimi
- Beceri yönetimi
- Şirket yönetimi
- Mülk yönetimi
- Bina yönetimi
- Harita düzenleme
- NPC yönetimi
- Ekonomi yönetimi
- Premium ürün yönetimi
- Seçim yönetimi
- Kamu kurumları yönetimi
- Vergi yönetimi
- Görev yönetimi
- Etkinlik yönetimi
- Rapor ve şikâyet yönetimi
- Sunucu durumu
- Oyuncu analitiği
- Audit log

bulunmalıdır.

Yetkiler:

- Super Admin
- Game Master
- Moderator
- Economy Manager
- Content Manager
- Support Agent

Her yönetim işlemi kayıt altına alınmalıdır.

## 41. HARİTA VE İÇERİK EDİTÖRÜ

Tek geliştiricinin yeni içerikleri kolayca ekleyebilmesi için dahili bir world editor oluştur.

Editör özellikleri:

- Grid tabanlı yerleşim
- Bina yerleştirme
- Yol oluşturma
- Arsa tanımlama
- Bina döndürme
- NPC spawn noktası
- Oyuncu spawn noktası
- Etkileşim noktası
- Kapı bağlantıları
- İç mekân bağlantıları
- Meslek alanları
- İnşaat alanları
- Navmesh alanları
- Harita önizleme
- JSON import/export
- Harita versiyonlama

Yeni bir bina eklemek için oyun kaynak kodunun yeniden düzenlenmesi gerekmemelidir.

## 42. GÜVENLİK VE HİLE ÖNLEME

Aşağıdaki risklere karşı koruma oluştur:

- Speed hack
- Teleport hack
- Para çoğaltma
- Envanter çoğaltma
- Sahte maaş
- Sahte görev tamamlama
- Bot hesaplar
- Çoklu hesap manipülasyonu
- Seçim manipülasyonu
- API kötüye kullanımı
- Yetki yükseltme
- SQL injection
- XSS
- Oturum hırsızlığı
- WebSocket spam
- Sahte ödeme bildirimi

Rate limiting, schema validation, güvenli kimlik doğrulama, transaction locking ve rol tabanlı erişim kontrolü kullan.

Admin işlemleri dahil kritik tüm hareketler audit log sistemine yazılmalıdır.

Gizli anahtarları istemciye veya Git repository içerisine ekleme.

.env.example oluştur.

## 43. MOBİL PERFORMANS

Oyun orta segment mobil cihazlarda çalışabilecek şekilde optimize edilmelidir.

Hedefler:

- Desteklenen cihazlarda akıcı 30 FPS.
- Güçlü cihazlarda 60 FPS seçeneği.
- Düşük, orta ve yüksek grafik ayarları.
- Dinamik render resolution.
- Texture sıkıştırma.
- Frustum culling.
- Instanced rendering.
- LOD.
- Lazy loading.
- Asset caching.
- Object pooling.
- Sınırlı dinamik ışık.
- Optimize edilmiş gölgeler.

Performans ölçümü yapmadan bu hedeflere ulaşıldığını iddia etme.

Capacitor uygulamasında:

- Safe area
- Dokunmatik kontroller
- Uygulama yaşam döngüsü
- Arka plana geçiş
- Bağlantı kurtarma
- Push notification altyapısı
- Native satın alma entegrasyonu

desteklenmelidir.

## 44. SES TASARIMI

Oyun için modüler ses sistemi oluştur.

- Şehir ambiyansı
- Kuş sesleri
- Trafik sesleri
- Yağmur
- Ayak sesleri
- Kapı sesleri
- İnşaat sesleri
- Market sesleri
- Telefon bildirimleri
- Arayüz sesleri
- Görev tamamlama sesi
- Ortam müziği

Ses kategorileri ayrı ayrı ayarlanabilmelidir.

Telifli müzik veya ses dosyalarını izinsiz kullanma.

## 45. OYUNCU TUTUNDURMA

Oyuncuların oyuna geri dönmesi için anlamlı hedefler oluştur.

- Günlük görevler
- Haftalık meslek hedefleri
- Kariyer başarımları
- Şirket hedefleri
- İnşaat projeleri
- Şehir etkinlikleri
- Seçim dönemleri
- Sosyal etkinlikler
- Koleksiyonlar
- Mesleki sertifikalar
- Başarı rozetleri
- Uzun vadeli mülk hedefleri

Oyuncunun oyuna girmediği için kazandığı varlıkları kaybetmesine dayalı cezalandırıcı sistemler oluşturma.

Sahte kıtlık, yanıltıcı satın alma ekranları veya kumar benzeri ödül kutuları kullanma.

## 46. GELİŞTİRME AŞAMALARI

Bütün oyunu tek seferde geliştirmeye çalışma.

Her aşama çalışır, test edilebilir ve bir sonraki aşamaya temel oluşturacak durumda olmalıdır.

### Faz 0 — Mimari ve hazırlık

- Repository analizi
- Teknoloji doğrulama
- Monorepo
- Geliştirme ortamı
- Veritabanı
- Dokümantasyon
- Asset stratejisi
- Teknik prototip

### Faz 1 — Oynanabilir dünya

- 3D izometrik şehir
- Karakter modeli
- Karakter animasyonları
- Kamera
- WASD
- Dokunmatik kontrol
- Pathfinding
- Çarpışma
- Temel binalar
- Bina iç mekânı
- Ana oyun arayüzü
- NPC hareketleri

### Faz 2 — Karakter ve ekonomi

- Kayıt ve giriş
- Karakter oluşturma
- Karakter kaydetme
- İhtiyaç sistemi
- Envanter
- Para sistemi
- Banka
- Market
- Görev sistemi

### Faz 3 — Meslekler

İlk olarak aşağıdaki meslekleri uçtan uca tamamla:

- Market çalışanı
- Kurye
- Berber
- İnşaat işçisi
- Ofis çalışanı

Her meslek gerçek görev, vardiya, maaş ve deneyim sistemine sahip olmalıdır.

### Faz 4 — Multiplayer

- Oyuncuların birbirini görmesi
- Konum senkronizasyonu
- Sohbet
- Arkadaşlık
- Room sistemi
- Yeniden bağlanma
- Sunucu doğrulaması

Multiplayer protokolü ve sunucu otoritesi Faz 0'dan itibaren tasarlanmalıdır. Bu fazda gerçek çok oyunculu deneyim tamamlanacaktır.

### Faz 5 — Şirketler

- Şirket kurma
- İş ilanları
- Başvurular
- Çalışan yönetimi
- Maaş ödemeleri
- Şirket finansı
- Departmanlar

### Faz 6 — Gayrimenkul

- Mülk satın alma
- Kiralama
- Ev içi düzenleme
- İş yeri sahipliği
- Arsa sistemi

### Faz 7 — İnşaat ve üretim

- İnşaat projeleri
- İş makineleri
- Malzeme sistemi
- Üretim zinciri
- Depolar
- Ticaret

### Faz 8 — Kamu meslekleri

- Belediye çalışanları
- Polis
- Asker
- Kamu kariyerleri
- Rütbeler
- Yetki sistemi

### Faz 9 — Siyaset ve devlet

- Partiler
- Seçimler
- Belediye yönetimi
- Parlamento
- Devlet başkanlığı
- Vergiler
- Kamu bütçesi

### Faz 10 — Premium sistem

- Premium mağaza
- Abonelik
- Satın alma doğrulama
- Premium avantajlar
- Ekonomi dengeleme

### Faz 11 — Mobil yayın

- Capacitor
- iOS
- Android
- Performans optimizasyonu
- Mağaza uyumluluğu
- Beta test
- Güvenlik testleri
- Yayın hazırlığı

## 47. CODEX ÇALIŞMA YÖNTEMİ

Bu proje uzun vadeli geliştirilecektir.

Her yeni oturumda projenin tamamını baştan analiz ederek gereksiz token tüketme.

Aşağıdaki kalıcı dokümantasyon dosyalarını oluştur:

- AGENTS.md
- README.md
- ARCHITECTURE.md
- GAME_DESIGN_DOCUMENT.md
- ECONOMY_DESIGN.md
- DATABASE_SCHEMA.md
- ASSET_LICENSES.md
- ROADMAP.md
- TASKS.md
- PROGRESS.md
- DECISIONS.md
- TESTING.md
- DEPLOYMENT.md
- CHANGELOG.md

AGENTS.md içerisinde:

- Kod standartları
- Mimari kurallar
- Güvenlik kuralları
- Dosya düzeni
- Test zorunlulukları
- Asset kullanım kuralları
- Geliştirme öncelikleri

bulunmalıdır.

Her çalışma sonunda PROGRESS.md güncellenmelidir.

Tamamlanan görevler, kalan görevler, teknik borçlar ve bir sonraki adım açıkça yazılmalıdır.

Bir özellik tamamlanmadan gereksiz yere başka bir özelliğe geçme.

Çalışan sistemi yeniden yazma.

Mevcut özellikleri bozmadan genişlet.

## 48. SKILL, MCP VE AÇIK KAYNAK KULLANIMI

Çalışma ortamında mevcut olan skill ve MCP araçlarını incele.

Uygun olduklarında aşağıdaki kategorilerden yararlan:

- Game development
- Three.js
- TypeScript
- UI/UX design
- Browser testing
- Playwright
- Image generation
- Asset generation
- GitHub
- Database design
- Security auditing
- Performance optimization
- Capacitor
- Documentation

Mevcut olmayan bir skill'i varmış gibi kullanma.

Aşağıdaki açık kaynak projeleri teknik referans olarak değerlendir:

- Three.js: https://github.com/mrdoob/three.js
- Colyseus: https://github.com/colyseus/colyseus
- Rapier: https://github.com/dimforge/rapier.js
- Capacitor: https://github.com/ionic-team/capacitor
- React Three Fiber: https://github.com/pmndrs/react-three-fiber
- Zustand: https://github.com/pmndrs/zustand
- Fastify: https://github.com/fastify/fastify
- Playwright: https://github.com/microsoft/playwright
- Recast Navigation JS: https://github.com/isaac-mason/recast-navigation-js

Varlık kaynakları:

- https://kenney.nl/assets
- https://quaternius.com/
- https://polyhaven.com/
- https://opengameart.org/
- https://ambientcg.com/

Her kaynağın güncel lisansını ve ticari kullanım koşullarını kontrol et.

Gereksiz repository klonlama yapma.

Büyük projeleri tamamen kopyalamak yerine gerekli, lisans açısından uygun bileşenleri değerlendir.

## 49. TEST VE KABUL KRİTERLERİ

Her tamamlanan sistem için:

- Unit test
- Integration test
- Gerekli E2E test
- Mobil ekran testi
- Masaüstü ekran testi
- Güvenlik kontrolü
- Performans kontrolü

uygula.

Özellikle şu senaryoları test et:

- Oyuncu kayıt olur.
- Karakter oluşturur.
- Şehirde hareket eder.
- Binaya girer.
- İşe başvurur.
- Vardiya tamamlar.
- Maaş alır.
- Marketten ürün satın alır.
- Envanteri güncellenir.
- Oyundan çıkar ve tekrar girer.
- Karakter durumu korunur.
- İki oyuncu aynı dünyada birbirini görür.
- Şirket sahibi iş ilanı oluşturur.
- Diğer oyuncu işe alınır.
- Maaş ödemesi doğru gerçekleşir.
- Aynı mülk iki oyuncuya satılamaz.
- Aynı seçimde iki kez oy kullanılamaz.
- Yetkisiz oyuncu kamu bütçesini değiştiremez.
- Sahte ödeme bildirimi premium para oluşturamaz.

Çalıştırılmayan testleri başarılı olarak raporlama.

## 50. İLK OTURUMDA YAPILACAKLAR

Şimdi geliştirmeye başla.

İlk olarak mevcut çalışma klasörünü ve varsa repository içeriğini incele.

Ardından:

1. Teknik mimariyi belirle.
2. Gerekli dokümantasyon dosyalarını oluştur.
3. Monorepo yapısını kur.
4. Geliştirme ortamını çalıştır.
5. Temel oyun motorunu oluştur.
6. İzometrik kamerayı kur.
7. Kaliteli bir başlangıç şehir bölgesi oluştur.
8. Animasyonlu karakter ekle.
9. WASD kontrolünü ekle.
10. Dokunarak hareket sistemini ekle.
11. Mobil D-pad oluştur.
12. Çarpışma ve pathfinding sistemini ekle.
13. En az bir binaya giriş ve çıkış mekanizması oluştur.
14. Temel oyun HUD tasarımını tamamla.
15. Masaüstü ve mobil ekranlarda test et.
16. Ekran görüntülerini inceleyerek görsel hataları düzelt.
17. Yapılan işleri dokümante et.

Başlangıç dünyasında en az şu alanlar bulunmalıdır:

- Küçük bir şehir meydanı
- Bir park
- Bir apartman
- Bir market
- Bir berber
- Bir banka
- Bir belediye binası
- Bir ofis
- Bir inşaat alanı
- Yollar ve kaldırımlar
- Hareket eden NPC'ler

İlk hedef yüzlerce tamamlanmamış özellik oluşturmak değildir.

İlk hedef, oyuncunun tarayıcıda açıp gerçekten oynayabileceği, görsel açıdan kaliteli, karakterini kontrol edebildiği, yaşayan bir şehir prototipi oluşturmaktır.

Yalnızca açıklama veya plan sunarak durma. Dosyaları oluştur, kodu yaz, çalıştır, test et ve hataları düzelt.

Geri döndürülemez işlemler, ücretli servisler, gerçek ödeme entegrasyonları veya production dağıtımları için önceden onay iste.

Her geliştirme oturumunun sonunda:

- Tamamlanan özellikleri
- Değiştirilen dosyaları
- Çalıştırılan testleri
- Bilinen hataları
- Performans sonuçlarını
- Bir sonraki geliştirme adımını

raporla.

Kaliteyi geliştirme hızının önünde tut. Bu proje kısa süreli bir demo değil, uzun vadede yayınlanacak kapsamlı bir multiplayer yaşam simülasyonudur.