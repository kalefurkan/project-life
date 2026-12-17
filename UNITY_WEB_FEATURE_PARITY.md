# UNITY_WEB_FEATURE_PARITY — Unity ↔ tarayıcı sürümü eşitlik planı (17 Aralık 2026)

Kaynak: tarayıcı sürümünde (localhost:5173) açılan test hesabıyla bütün telefon uygulamaları, paneller ve dünya düğmeleri tek tek açılıp incelendi; sunucu API'leri koddan çıkarıldı. Kullanıcı kararı: gerçek iPhone testinden **önce** Unity, tarayıcı seviyesine gelecek.


## V2.1 ana prompt ile karşılaştırma (kullanıcının 17 Aralık'ta yapıştırdığı tam metin)
- **Bölüm 3.1:** Unity, oyunun *bütün temel özelliklerini* içermeli; oyuncu bir işlem için tarayıcıya geçmek zorunda kalmamalı. Yani tarayıcıdaki her ekranın Unity karşılığı hedef. Bu plan bunu uygular. (Bölüm 3.2'deki "web'de kullanılacak alanlar" listesi de Unity'de bulunmalı; web silinmez.)
- **Bölüm 26:** zorunlu doküman adı `UNITY_WEB_FEATURE_PARITY.md` → bu dosya o. Eksik zorunlu dokümanlar (`ARCHITECTURE_V2_1.md`, `MULTIPLAYER_COMPATIBILITY.md`, `WORLD_MIGRATION_PLAN.md`, `BUILDING_EVOLUTION_SYSTEM.md`, `UNITY_EDITOR_AUTOMATION.md`, `MOBILE_PERFORMANCE_REPORT.md`, `UNITY_THREEJS_COMPARISON.md`, `MIGRATION_RISKS.md`, `DEVELOPMENT_PROGRESS.md`, `DECISION_LOG.md`) henüz yok; Faz 7 öncesi yazılacak.
- **Bölüm 23 faz sırası:** Faz 6 (dikey oynanış) şunları da istiyor ve **hâlâ eksik**: pasif çalışma, multiplayer ortak görev, Unity'de bina yükseltmesinin canlı görünmesi (aşamalar var, web→Unity canlı yükseltme senaryosu denenmedi), PvP test arenası. Bölüm 21'in iki çapraz senaryosu (web→Unity bakiye/ödül, web'de yükseltme→Unity'de bina) tam olarak koşulmadı. Faz 7 (Unity↔Three.js karşılaştırması, gerçek cihaz ölçümü, güvenlik/ekonomi testleri, kullanıcıya rapor + onay) yapılmadı. Faz 8–9'a (30 mahalle, V2 geliştirmeleri) bu kapılardan sonra geçilir.
- **Bölüm 19/28:** "Mobil optimizasyonu sona bırakma" ve gerçek cihaz ölçümü. Kullanıcı kararı: iPhone testi eşitlikten sonra. Bu karar geçerli; ama prompt Faz 7'de cihaz ölçümünü şart koşuyor, bu yüzden iPhone/Steam ölçümü Faz 7 kapısının parçası olarak kalıyor. Bu arada kalite profilleri, LOD ve bölgesel yükleme gibi altyapı işleri eşitlik ekranlarını yazarken de gözetilecek.
- **Steam (yeni bilgi):** hedef platformlar zaten Windows/macOS içeriyor, yani prompta aykırı değil. Etkisi: (1) arayüz fare/klavye/oyun kolu ve büyük ekranla da kullanılabilir olmalı (şimdi yalnız dokunma + klavye var); (2) ödeme: Steam'de satın alma Steam'in kendi sistemiyle, iOS/Android'de mağaza sistemiyle; sunucu doğrulaması ortak (Bölüm 24), kimse çift işlenmez; (3) Steamworks hesabı/ücreti ve lisans kabulü kullanıcıdan gelir, izinsiz yapılmaz; (4) başarımlar Steam başarımlarına bağlanabilir. Şimdilik bu kararlar hiçbir adımı değiştirmiyor; arayüzü masaüstüne uygun yazmak yeterli.

## V2.1'den sapmama kuralları (bu planın bağlayıcı çerçevesi)
- Sunucu otoriter; Unity yalnız gösterir ve istek yollar. Ekonomi/kural C#'ta yazılmaz.
- Yeni sunucu cevapları `packages/shared` → `generate-unity-messages` ile üretilen C# sınıflarına bağlanır (elle yazılan sınıf yalnız geçici; her adımda sözleşmeye taşı).
- Backend yeniden yazılmaz, DB sıfırlanmaz; Three.js istemcisine yeni büyük özellik eklenmez, silinmez.
- Her ekran: gerçek sunucuyla Play Mode testi + ekran görüntüsü; "denenmedi" kalemleri açıkça yazılır. Mobil performans yalnız gerçek cihazda ölçülünce raporlanır (iPhone aşaması sonra).
- Her adım `V2_PROGRESS.md`'ye yazılır, commit + push.

## Tarayıcıda gördüklerimiz (özet)
Ana ekran: ihtiyaç çubukları (Tokluk/Su/Enerji; "Tüm ihtiyaçlar" 9 değer), bakiye (banka kısayolu), ★ premium bakiye, "Sana açık olanlar" (Görev 6 · Eğitim 7 · İş 12), dünyada konuşan düğmeler (Markete gir, İş bulma merkezi · ilanlar, Metroya bin · ₺3, Taşhan Otoparkı · 8).

Telefon (27 uygulama): Banka, İş ilanları, Mesajlar, Arkadaşlar, Sözleşmeler, Harita, Emlak, Şirket yönetimi, Belediye, Seçimler, Haberler, Eğitim, Alışveriş, Taksi, Envanter, Takvim, Bildirimler, Premium mağaza, İstekler, Profil, Beceriler, İnşaat, Ayarlar, Yardım merkezi, Hesabım (+ Görevler).

## Eşitlik tablosu
| Alan | Tarayıcı | Unity şimdi | Fark |
|---|---|---|---|
| Hareket, kamera, harita, mahalle geçişi | var | var | küçük (tüm şehir haritası, taksi) |
| Market, banka (yatır/çek) | var | var | bankada transfer, vadeli mevduat, kredi, kredi notu, maaş hesabı yok |
| Günlük görevler (raf, berber, ofis, kurye, şantiye) | var | var | — |
| **Kalıcı meslekler (Unity: ilk sürüm 17 Ara)**: ~110 meslek, başvuru (İş Bulma Merkezi), günlük maaş, kıdem/rütbe ağacı, çıraklık (16–17), emeklilik, yaş/eğitim/sertifika kapıları | var | **yok** | büyük |
| Eğitim (kurs, sınav, belge) | var (+ lise, meslek lisesi, dil kursu) | var (kurs/sınav/belge) | lise/meslek lisesi/dil akışı denenmedi |
| Beceriler (18 beceri, XP, yeterlilik) | var | **yok** | orta |
| İhtiyaçlar (9 değer) + faaliyetler (uyu, duş, spor, bank, sohbet) | var | yalnız çubuklar | faaliyetler yok |
| İstekler (NPC günlük görev) | var | **yok** | küçük |
| Görevler/hedefler, başarımlar (21), bildirimler | var | hedefler var | başarımlar, bildirim kutusu yok |
| Profil (yaş hakları, kıyafet, kimlik/eşya), Hesabım | var | yok | orta |
| Envanter, giyim (kıyafet giy/çıkar) | var | envanter var | giyim yok |
| Mesajlar: kanal/yakınlık/arkadaş/grup/etkinlik | var | genel sohbet | arkadaşlar, gruplar, etkinlikler, hazır mesajlar yok |
| Arkadaşlar, Sözleşmeler (emanetli) | var | **yok** | büyük |
| Emlak (tapu, satın al, kirala), ev düzenleme, geliştirme | var | görünüm var | satın alma/kira/ev içi mobilya yok |
| Şirket kur/yönet, iş ilanı, tedarik, finans, hazine | var | **yok** | büyük |
| İnşaat/müteahhitlik (sözleşme, ihale) | var | şantiye işçiliği | sahibi tarafı yok |
| Belediye, devlet, partiler, seçimler, haberler, takvim | var | **yok** | büyük |
| Polis, askerlik | var | **yok** | büyük |
| Araç: kiralama/sürüş | var | var | garaj paneli (satın alma, yakıt, servis) yok |
| Premium mağaza (★ ile kıyafet/araç/eşya) | var, mağaza kapalı | **yok** | sonra |
| Ayarlar: ses/grafik/dil | var | ses var | grafik kalitesi/FPS, dil yok |
| Yardım merkezi | var | yok | küçük |
| Kayıt/giriş, karakter oluşturma | var | test oturumu | gerçek giriş ekranı yok |

## Sıra (oyuncunun ilk saatinden başlayarak)
1. **Kalıcı meslekler** (en büyük fark; geçim yolu): İş Bulma Merkezi ilan listesi → meslek detayı (şartlar, maaş, kıdem ağacı) → başvuru → çalışma/vardiya durumu → terfi/emeklilik göstergesi. Çıraklık (16–17).
2. **İhtiyaç faaliyetleri + istekler + başarımlar/bildirimler**: uyu/duş/spor/bank/sohbet; günlük NPC istekleri.
3. **Beceriler ve Profil** (yaş hakları, giyim, kimlik).
4. **Telefon kabuğu**: 27 uygulamalık telefon ekranı; Unity'nin yan menüsü buna dönüşür, bitmemiş uygulama "yakında" değil, gerçekten bağlı olanlar görünür.
5. **Banka tamamlama** (transfer, vadeli, kredi) ve **Emlak** (tapu, satın alma, kira) + ev düzenleme.
6. **Sosyal**: arkadaşlar, mesaj kanalları, gruplar, etkinlikler, sözleşmeler (emanet).
7. **Şirket ve ekonomi**: şirket kur/yönet, iş ilanı, tedarik, finans, hazine; inşaat sahibi tarafı.
8. **Devlet**: belediye, seçimler, partiler, haberler/takvim; polis ve askerlik.
9. **Garaj paneli, ayarlar (grafik/dil), yardım, giriş/karakter oluşturma, premium mağaza.**
10. **Faz 6 açıklarını kapat:** pasif çalışma, multiplayer ortak görev, canlı bina yükseltme senaryosu, PvP test arenası, Bölüm 21'in iki çapraz senaryosu.
11. **Faz 7 kapısı:** zorunlu dokümanlar, Unity↔Three.js karşılaştırması, gerçek cihaz ölçümü (iPhone, sonra Steam/Windows), güvenlik ve ekonomi testleri, kullanıcıya Türkçe rapor ve onay. Ancak sonra Faz 8 (30 mahalle) ve Faz 9.

Her adımda önce o alanın sunucu API'si ve sözleşmesi okunur; Unity yalnız bağlanır.

## Faz 6 açıkları: sunucu incelemesi (17 Aralık 2026, koddan doğrulandı)
| Açık | Sunucuda şimdi | Anlamı |
|---|---|---|
| PvP test arenası | **Hiç yok** (yalnız mahalle adı "Arena"; PvP, savaş, silah, iyileşme süresi kodu yok) | Önce sunucu kuralları yazılmalı (sunucu otoriter; V2'nin PvP kararları: 18+, servet kaybı yok, yalnız iyileşme süresi/ödül kaybı). Sonra Unity arenası. |
| Multiplayer ortak görev | **Yapıldı (17 Ara, ilk sürüm):** günlük ortak görev; en az iki ayrı oyuncu payını bitirince ikisi de ödülü bir kez alır, tek başına bitmez (`coop.ts`, migration 097). Unity'de "Ortak" paneli | Ortak görev altyapısı (katılımcılar, ortak ilerleme, bölüşülen ödül, çift ödül engeli) sunucuda yazılmalı. |
| Pasif çalışma | **Sunucuda yapıldı (17 Ara):** açık vardiyada iş yerinde çevrimiçi durulan süre, vardiya ücretinin %25'i kadar pasif saat yazar (`passiveWork`, migration 096); çevrimdışı kazanç yok. Unity'de "İş" panelinde görünür | Kalıcı meslek sistemi (maaş/terfi) ile birlikte tasarlanır; çevrim dışı kazanç ekonomi dengesini etkiler. |
| Bina yükseltmesi, web→Unity canlı | Sunucuda `develop` (0→3, anında, sahip öder) var; V2.1'in 5 seviyeli, çok oyunculu yükseltme projesi **yok** | **Kısmen yapıldı:** büyüme bölgesindeki ev için `BrowserUpgradeChangesTheBuildingInUnity` (gerçek sunucu): tarayıcı oturumu evi 3 kez geliştirir, Unity binayı canlı değiştirir (basic→renewed→finished), 4. seviye reddedilir. Test, Unity'nin yükseltmeyi hiç çizmediği gerçek bir hatayı buldu ve düzeltildi. **Eski mahalleler (yapıldı):** dışa aktarıcı her mülk türünü haritadaki ilk uygun binaya bağlar (`propertyBuildingKinds`: daire→flats, dükkân→shop, fabrika→works…); `DevelopedShopInAnOldHoodGrowsInUnity` (gerçek sunucu): sahip olunan dükkân tarayıcı oturumundan geliştirilince Unity'de her seviye için yaklaşık %12 daha yüksek çizilir. Başlangıç mahallesi (`district`) özel haritalı olduğundan henüz bağlı değil. Ev dışı türler (büyüme bölgesi dahil) yükselerek gelişir; gerçek modüler katlar (Blender) henüz yok. **5 seviyeli çok oyunculu proje (yapıldı, ilk sürüm):** seviye 4–5 para katkılı proje; ayrıntı `BUILDING_EVOLUTION_SYSTEM.md`. Unity'de "Mülk" paneli. |
| Bölüm 21 çapraz senaryo 1 (web'de işlem → Unity'de gör, çift ödül yok) | Sunucu tek, bakiye ortak | **Yapıldı** (`BrowserAndUnitySeeOneCharacterAndOneReward`): aynı hesabın ikinci oturumu (tarayıcı yerine) markette alışveriş yapar; Unity yenilemeden yeni bakiyeyi ve hedef ilerlemesini görür; ödül Unity'de bir kez alınır, diğer oturumdan ikinci talep `GOAL_CLAIMED` ile reddedilir, bakiye ikinci kez artmaz. Sınır: gerçek tarayıcı değil, aynı API'yi kullanan ikinci istemci; işlem 'kazan' değil 'harca+hedef ödülü'. |
