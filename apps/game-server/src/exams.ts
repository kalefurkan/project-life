/** Lesson notes and exam questions. Only the notes a character has studied and unanswered papers ever leave the server. */
export type Item=[note:string,question:string,correct:string,wrong:string,other:string];
export const examBank:Record<string,[Item,Item,Item,Item]>={
  rail_licence:[
    ['Kırmızı sinyalde tren sinyalden önce durur.','Kırmızı sinyalde ne yapılır?','Sinyalden önce durulur','Yavaşça geçilir','Korna çalıp geçilir'],
    ['Trenin durma yolu uzundur, çünkü kütlesi büyüktür.','Trenin durma yolu neden uzundur?','Kütlesi büyük olduğu için','Rengi koyu olduğu için','Kapısı çok olduğu için'],
    ['Sefere çıkmadan önce fren denemesi yapılır.','Sefer öncesi mutlaka ne denenir?','Fren','Radyo','Koltuk'],
    ['Hemzemin geçitte kara yolu ile demir yolu aynı seviyede kesişir.','Hemzemin geçit nedir?','Kara yolu ile demir yolunun kesiştiği yer','Trenin bakım yeri','Bilet satış noktası']],
  pilot_licence:[
    ['Kanadın üstü ile altı arasındaki basınç farkı kaldırma kuvveti oluşturur.','Uçağı havada tutan kuvvet hangisidir?','Kaldırma kuvveti','Sürtünme kuvveti','Manyetik kuvvet'],
    ['Uçuştan önce kontrol listesi satır satır okunur.','Kontrol listesi nasıl uygulanır?','Satır satır','Yalnızca ezberden','İnişten sonra'],
    ['Kalkış ve iniş izni kuleden alınır.','Kalkış izni kimden alınır?','Kuleden','Yolculardan','Otoparktan'],
    ['Uçaklar genellikle rüzgâra karşı iner ve kalkar.','Kalkışta tercih edilen rüzgâr hangisidir?','Karşıdan gelen','Arkadan gelen','Hiç fark etmez']],
  captain_licence:[
    ['Geminin sağ tarafına sancak, sol tarafına iskele denir.','Geminin sağ tarafının adı nedir?','Sancak','İskele','Pupa'],
    ['Seyir bilgileri gemi jurnaline yazılır.','Seyir bilgileri nereye yazılır?','Gemi jurnaline','Can simidine','Halata'],
    ['Geminin deniz hızı knot ile ölçülür.','Deniz hızının birimi hangisidir?','Knot','Litre','Volt'],
    ['Denizde tehlike çağrısı “Mayday” sözüyle yapılır.','Tehlike çağrısı hangisidir?','Mayday','Tamam','Alo']],
  high_school:[
    ['Bir sayının yüzde onu, o sayının onda biridir.','₺ 250’nin yüzde onu kaçtır?','₺ 25','₺ 10','₺ 50'],
    ['Bitkiler ışık yardımıyla kendi besinini üretir. Buna fotosentez denir.','Bitkilerin ışıkla besin üretmesine ne denir?','Fotosentez','Buharlaşma','Erozyon'],
    ['Türkiye Cumhuriyeti 29 Ekim 1923’te ilan edildi.','Cumhuriyet hangi yıl ilan edildi?','1923','1919','1938'],
    ['Bir metnin ana fikri, yazarın vermek istediği asıl düşüncedir.','Ana fikir neyi anlatır?','Yazarın asıl düşüncesini','Metnin uzunluğunu','Kişilerin adlarını']],
  vocational_school:[
    ['Ölçü almadan kesim yapılmaz. Önce ölç, sonra işaretle, en son kes.','Doğru sıra hangisidir?','Ölç, işaretle, kes','Kes, ölç, işaretle','İşaretle, kes, ölç'],
    ['Bir santimetre on milimetredir.','3 cm kaç milimetredir?','30','3','300'],
    ['Teknik resim, bir parçanın şeklini ve ölçülerini gösterir.','Teknik resim neyi gösterir?','Şekli ve ölçüleri','Yalnızca rengi','Parçanın fiyatını'],
    ['Aleti işi bitince temizlemek ve yerine koymak ömrünü uzatır.','İş bitince alet ne yapılır?','Temizlenip yerine konur','Olduğu yerde bırakılır','Islak saklanır']],
  uni_business:[
    ['Kâr, gelirden gider çıkarılınca kalan tutardır.','Gelir ₺ 900, gider ₺ 650 ise kâr kaçtır?','₺ 250','₺ 1.550','₺ 650'],
    ['Talep artıp arz aynı kalırsa fiyat genellikle yükselir.','Arz aynıyken talep artarsa fiyat ne olur?','Genellikle yükselir','Hep sıfırlanır','Değişmesi yasaktır'],
    ['Bilanço, işletmenin varlıklarını ve borçlarını belli bir tarihte gösterir.','Bilanço neyi gösterir?','Varlık ve borçları','Çalışanların yaşını','Reklam metnini'],
    ['Acil durum parası, beklenmeyen giderler için ayrılan rezervdir.','Rezerv ne için ayrılır?','Beklenmeyen giderler','Günlük süsleme','Rakip firma']],
  uni_engineering:[
    ['Kuvvet, kütle ile ivmenin çarpımıdır.','Kuvvet nasıl bulunur?','Kütle × ivme','Kütle + hız','Yol ÷ kütle'],
    ['Üçgen çerçeveler yük altında şeklini dörtgenlerden iyi korur.','Yük altında hangi çerçeve şeklini daha iyi korur?','Üçgen','Kare','Dikdörtgen'],
    ['Güvenlik katsayısı, parçanın beklenen yükten fazlasını taşımasını sağlar.','Güvenlik katsayısı neden kullanılır?','Fazla yüke pay bırakmak için','Rengi seçmek için','Parçayı ağırlaştırmak için'],
    ['Enerji yok olmaz, bir türden başka türe dönüşür.','Enerji için hangisi doğrudur?','Tür değiştirir','Her işte yok olur','Yoktan oluşur']],
  uni_architecture:[
    ['1/100 ölçekte çizimdeki 1 cm, gerçekte 1 metredir.','1/100 ölçekte 4 cm gerçekte kaçtır?','4 metre','40 metre','4 santimetre'],
    ['Plan, yapının yukarıdan kesilmiş görünüşüdür.','Plan nasıl bir görünüştür?','Yukarıdan kesit','Yandan fotoğraf','Boya listesi'],
    ['Kuzey yarım kürede güney cephe gün içinde en çok güneşi alır.','Kuzey yarım kürede en çok güneşi hangi cephe alır?','Güney','Kuzey','Hiçbiri'],
    ['Kaçış yolu her zaman açık ve işaretli olmalıdır.','Kaçış yolu nasıl olmalıdır?','Açık ve işaretli','Kilitli','Depo olarak dolu']],
  uni_computer:[
    ['Algoritma, bir işi çözen sıralı adımlardır.','Algoritma nedir?','Sıralı çözüm adımları','Ekran türü','Kablo rengi'],
    ['Döngü, aynı adımları tekrar etmek için kullanılır.','Aynı adımı tekrarlamak için ne kullanılır?','Döngü','Yorum satırı','Dosya adı'],
    ['Parolalar düz yazıyla saklanmaz, karması (hash) saklanır.','Parola nasıl saklanmalıdır?','Karma değeriyle','Düz yazıyla','Dosya adında'],
    ['İkili sayı sisteminde yalnızca 0 ve 1 vardır.','İkili sistemde 10 sayısı onlukta kaçtır?','2','10','3']],
  uni_law:[
    ['Suçu kanıtlanana kadar herkes suçsuz sayılır.','Suçu kanıtlanmamış kişi nasıl sayılır?','Suçsuz','Suçlu','Tanık'],
    ['Sözleşme, tarafların karşılıklı anlaşmasıyla kurulur.','Sözleşme nasıl kurulur?','Karşılıklı anlaşmayla','Tek taraflı emirle','Kura ile'],
    ['Anayasa, diğer kanunların üstündedir.','Hangisi üstündür?','Anayasa','Yönetmelik','Duyuru'],
    ['Savunma hakkı kimsenin elinden alınamaz.','Savunma hakkı kime aittir?','Herkese','Yalnızca zenginlere','Yalnızca memurlara']],
  uni_medicine:[
    ['Kalp, kanı vücuda pompalar.','Kanı vücuda hangi organ pompalar?','Kalp','Mide','Akciğer'],
    ['Akciğerlerde kana oksijen geçer.','Oksijen kana nerede geçer?','Akciğerlerde','Böbreklerde','Midede'],
    ['El yıkamak bulaşıcı hastalıkların yayılmasını azaltır.','Bulaşmayı azaltan basit önlem hangisidir?','El yıkamak','Havlu paylaşmak','Pencereyi kapalı tutmak'],
    ['Antibiyotik bakterilere etki eder, virüslere etki etmez.','Antibiyotik neye etki eder?','Bakterilere','Virüslere','Kırık kemiğe']],
  uni_teaching:[
    ['Yeni konu, öğrencinin bildiği bir şeye bağlanınca kolay öğrenilir.','Yeni konu neye bağlanmalıdır?','Bilinen bir şeye','Rastgele sayılara','Sınav korkusuna'],
    ['İyi geri bildirim neyin, nasıl düzeltileceğini söyler.','İyi geri bildirim neyi söyler?','Neyin nasıl düzeltileceğini','Yalnızca notu','Kimin daha iyi olduğunu'],
    ['Soru sormak öğrenciyi düşünmeye yönlendirir.','Öğrenciyi düşünmeye ne yönlendirir?','Soru sormak','Hızlı okumak','Sessiz beklemek'],
    ['Her öğrencinin öğrenme hızı farklıdır.','Öğrenme hızı için hangisi doğrudur?','Kişiden kişiye değişir','Herkeste aynıdır','Boya bağlıdır']],
  uni_public:[
    ['Kuvvetler ayrılığı yasama, yürütme ve yargıyı ayırır.','Kuvvetler ayrılığında hangisi yoktur?','Reklam','Yargı','Yasama'],
    ['Bütçe, gelir ve giderin önceden planlanmasıdır.','Bütçe nedir?','Gelir ve gider planı','Personel listesi','Seçim sonucu'],
    ['Kamu hizmeti herkese eşit sunulur.','Kamu hizmeti nasıl sunulur?','Herkese eşit','Tanıdıklara önce','Yalnızca ücretle'],
    ['Belediye, yerel hizmetlerden sorumludur.','Yerel hizmetlerden kim sorumludur?','Belediye','Mahkeme','Üniversite']],
  master_barber:[
    ['Geçişli kesimde uzunluk aşağıdan yukarı doğru yavaşça artar.','Geçişli kesimde uzunluk nasıl değişir?','Yukarı doğru artar','Yukarı doğru azalır','Hep aynıdır'],
    ['Her müşteriden sonra tarak ve makas dezenfekte edilir.','Aletler ne zaman dezenfekte edilir?','Her müşteriden sonra','Haftada bir','Yalnızca kirliyse'],
    ['Kesimden önce müşteriye ne istediği sorulur.','Kesimden önce ne yapılır?','İsteği sorulur','Ücret artırılır','Işık kapatılır'],
    ['Makas saçın ucunu kesmek için, makine kısa bölgeler için uygundur.','Kısa bölgeler için hangisi uygundur?','Makine','Tarak','Fön']],
  service:[
    ['Çiğ et ile pişmiş yiyecek ayrı tahtada hazırlanır.','Çiğ et nerede hazırlanır?','Ayrı tahtada','Ekmekle aynı tahtada','Servis tabağında'],
    ['Soğuk yiyecekler 4 derece civarında saklanır.','Soğuk yiyecek yaklaşık kaç derecede saklanır?','4','20','40'],
    ['Servise başlamadan önce eller yıkanır.','Servisten önce ne yapılır?','Eller yıkanır','Müzik kapatılır','Masa taşınır'],
    ['Alerji sorusu her siparişte ciddiye alınır.','Müşteri alerjisini söylerse ne yapılır?','Mutfağa bildirilir','Görmezden gelinir','Fiyat artırılır']],
  driving_b:[
    ['Kırmızı ışıkta durulur.','Kırmızı ışıkta ne yapılır?','Durulur','Hızlanılır','Korna çalınıp geçilir'],
    ['Motosiklette kask her yolculukta takılır.','Kask ne zaman takılır?','Her yolculukta','Yalnızca yağmurda','Yalnızca gece'],
    ['Takip mesafesi, öndeki araç durunca güvenle durabilmek içindir.','Takip mesafesi ne işe yarar?','Güvenle durmaya','Yakıt almaya','Park etmeye'],
    ['Yaya geçidinde yayaya yol verilir.','Yaya geçidinde öncelik kimdedir?','Yayada','Otomobilde','Motosiklette']],
  driving_c:[
    ['Ağır aracın durma mesafesi otomobilden uzundur.','Ağır aracın durma mesafesi nasıldır?','Daha uzundur','Daha kısadır','Yoktur'],
    ['Yük yola çıkmadan önce bağlanır ve kontrol edilir.','Yük ne zaman kontrol edilir?','Yola çıkmadan önce','Varışta','Hiç'],
    ['Kör nokta, sürücünün aynalardan göremediği alandır.','Kör nokta nedir?','Aynada görünmeyen alan','Farların arası','Yükün üstü'],
    ['Uzun inişte düşük vites frenlerin ısınmasını azaltır.','Uzun inişte ne yapılır?','Düşük vites kullanılır','Motor kapatılır','Boş vitese alınır']],
  police:[
    ['Olay yerinde önce can güvenliği sağlanır.','Olay yerinde önce ne gelir?','Can güvenliği','Fotoğraf','Rapor'],
    ['Delile dokunmadan önce eldiven takılır ve yeri kaydedilir.','Delil için doğru olan hangisidir?','Yeri kaydedilir, eldivenle alınır','Cepte taşınır','Temizlenir'],
    ['Güç kullanımı gerekli ve ölçülü olmalıdır.','Güç kullanımı nasıl olmalıdır?','Gerekli ve ölçülü','Sınırsız','Rastgele'],
    ['Gözaltına alınan kişiye hakları söylenir.','Gözaltındaki kişiye ne söylenir?','Hakları','Tanık adresi','Hiçbir şey']],
  military:[
    ['Emir komuta, görevlerin düzenli ve sorumlu yürümesini sağlar.','Emir komuta ne sağlar?','Düzen ve sorumluluk','Rastgelelik','Hız sınırı'],
    ['Haritada kuzey genellikle yukarıdadır.','Haritada kuzey genellikle nerededir?','Yukarıda','Aşağıda','Sağda'],
    ['Nöbet yeri, devralacak kişi gelmeden bırakılmaz.','Nöbet ne zaman bırakılır?','Devir yapılınca','Canı sıkılınca','Hava kararınca'],
    ['Sivillerin korunması savaş hukukunun temel kuralıdır.','Savaş hukukunda siviller ne olur?','Korunur','Hedef alınır','Yok sayılır']],
  management:[
    ['Yetki devredilirken sorumluluk ve süre açıkça söylenir.','Görev devrederken ne söylenir?','Sorumluluk ve süre','Yalnızca isim','Hiçbir şey'],
    ['Ölçülebilir hedef, ilerlemeyi görmeyi sağlar.','Hangisi ölçülebilir hedeftir?','Ayda 30 satış','Daha iyi olmak','Çok çalışmak'],
    ['Çatışmada iki taraf da dinlenir.','Ekip içi çatışmada ne yapılır?','İki taraf dinlenir','Biri hemen kovulur','Beklenir'],
    ['Ücret ödemeleri için önceden para ayrılır.','Ücretler için ne yapılır?','Önceden para ayrılır','Borç yazılır','Ürün verilir']],
  english:[
    ['“Good morning” günaydın demektir.','“Good morning” ne demektir?','Günaydın','İyi geceler','Teşekkürler'],
    ['“How much is it?” fiyat sorar.','“How much is it?” ne sorar?','Fiyat','Saat','Yol'],
    ['Geçmiş zamanda “go” fiili “went” olur.','“go” fiilinin geçmiş hâli hangisidir?','went','goed','gone to'],
    ['“Receipt” fiş demektir.','“Receipt” ne demektir?','Fiş','Tarif','Bilet']],
  tech_electric:[
    ['Elektrik işine başlamadan önce sigorta kapatılır.','İşe başlamadan önce ne yapılır?','Sigorta kapatılır','Lamba yakılır','Kablo ıslatılır'],
    ['Akım birimi amper, gerilim birimi volttur.','Gerilimin birimi nedir?','Volt','Amper','Litre'],
    ['Toprak hattı, kaçak akımı güvenle iletir.','Toprak hattı ne yapar?','Kaçak akımı iletir','Suyu ısıtır','Işığı kısar'],
    ['Su tesisatında sızıntıdan önce ana vana kapatılır.','Su sızıntısında önce ne kapatılır?','Ana vana','Pencere','Termostat']],
  tech_auto:[
    ['Motor yağı, parçaların sürtünmesini azaltır.','Motor yağı ne yapar?','Sürtünmeyi azaltır','Yakıtı artırır','Işığı açar'],
    ['Kaldırılan araç sehpa ile desteklenir.','Kaldırılan aracın altına ne konur?','Sehpa','Karton','Hiçbir şey'],
    ['Lastik basıncı üreticinin yazdığı değerde olmalıdır.','Lastik basıncı neye göre ayarlanır?','Üretici değerine','Tahmine','Araç rengine'],
    ['Makine bakımından önce gücü kesilir.','Makine bakımından önce ne yapılır?','Gücü kesilir','Hızı artırılır','Kapağı boyanır']],
  tech_building:[
    ['Duvarın düzgünlüğü su terazisi ile ölçülür.','Düzgünlük ne ile ölçülür?','Su terazisi','Termometre','Pusula'],
    ['Beton, sertleşirken nemli tutulur.','Beton sertleşirken nasıl tutulur?','Nemli','Çok sıcak','Boyalı'],
    ['Demir donatı, betonun çekme dayanımını artırır.','Donatı ne sağlar?','Çekme dayanımı','Renk','Koku'],
    ['Tuğla sıraları derzleri üst üste gelmeyecek biçimde örülür.','Tuğla derzleri nasıl olmalıdır?','Şaşırtmalı','Üst üste','Boş']],
  safety:[
    ['Şantiyede baret her zaman takılır.','Şantiyede baret ne zaman takılır?','Her zaman','Yalnızca yağmurda','Mola saatinde'],
    ['Ağır yük dizler bükülerek kaldırılır.','Ağır yük nasıl kaldırılır?','Dizleri bükerek','Beli bükerek','Tek elle'],
    ['Acil çağrı numarası 112’dir.','Acil çağrı numarası kaçtır?','112','118','444'],
    ['Tehlike görülünce iş durdurulur ve bildirilir.','Tehlike görülünce ne yapılır?','İş durdurulur, bildirilir','Devam edilir','Saklanır']],
  safety_expert:[
    ['Risk, olasılık ile şiddetin çarpımıdır.','Risk nasıl hesaplanır?','Olasılık × şiddet','Süre + ücret','Boy ÷ kilo'],
    ['Önce tehlike kaynağında yok edilir. Koruyucu ekipman son önlemdir.','Son önlem hangisidir?','Koruyucu ekipman','Tehlikeyi yok etmek','Makineyi değiştirmek'],
    ['Kazalar kaydedilir ve nedeni araştırılır.','Kazadan sonra ne yapılır?','Kaydedilir, araştırılır','Unutulur','Gizlenir'],
    ['Yüksekte çalışırken emniyet kemeri bağlanır.','Yüksekte ne kullanılır?','Emniyet kemeri','Şemsiye','Kulaklık']],
};
