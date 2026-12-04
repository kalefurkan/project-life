# Görevler

Tam oyun kapsamı [MASTER_SCOPE.md](MASTER_SCOPE.md) üzerinden izlenir. Bu liste aktif geliştirme dilimlerini gösterir.

- [x] Merkezi marka kimliği ve tarayıcı meta verisi (§1)
- [x] On referans oyunun özgün tasarım kararlarıyla eşleştirilmesi (§2)
- [x] Mahalle, park, yedi bina, market iç mekânı ve NPC rotaları
- [x] Klavye, dokunma, D-pad, kamera, fizik, A* ve kapı geçişi
- [x] HUD, mini harita ve ilk görev
- [x] Sunucu oturumları, karakter oluşturma ve kalıcı profil kaydı
- [x] İlk üç ihtiyaç, tüketilebilir envanter, cüzdan ve çift taraflı muhasebe defteri
- [x] Market kataloğu, atomik alışveriş ve ürün tüketimi
- [x] Banka para yatırma ve çekme, zamanlı ilk market işi ve ihtiyaca etkisi
- [x] Sunucu otoriteli konum doğrulama (hız bütçesi, duvar, kapı, görev konumu); girdiden sunucu simülasyonu Faz 4'te
- [x] Kalan ihtiyaçlar ve kalıcı görev ilerlemesi
- [x] Market çalışanı için etkileşimli raf görevi, vardiya ve mesleki deneyim
- [x] Market kariyer rütbeleri ve açılabilir fiyat etiketi görevi
- [x] Kurye sipariş alma, motosiklet, adres rotası ve teslimat
- [ ] Kurye için sunucuda araç simülasyonu (konum ve hız sınırı tamam)
- [x] Berber iç mekânı, NPC talebi, üç aşamalı kesim ve hizmet ödülü
- [x] İnşaat işçisi için ilk malzeme taşıma ve yerleştirme görevi
- [x] Ofis çalışanı için ilk görev ve vardiya döngüsü
- [ ] Gerçek cihazlarda FPS, GPU ve bellek ölçümleri
- [x] Kurulabilir PWA manifesti, iOS/Android ikonları, çevrimdışı uygulama kabuğu ve yerel misafir dünyası (§3)
- [x] Çoklu mahalle yükleme ve çevrim içi oda protokolü (30 mahalle)
- [x] Tek bağlı kent haritası, mahalle kilitleri, kent görünümü ve haritadan yürüme
- [x] Açık görev, eğitim ve iş listesi
- [ ] Araçla sınır geçişini ekranda doğrulama
- [ ] Uçak, gemi ve tren için oyuncu kullanımı
- [ ] Karakter yaratıldıktan sonra aksesuar değiştirme
- [ ] Restoran çalışanı için ilk görev ve vardiya döngüsü
- [ ] Reddedilen konum raporları için denetim kaydı ve ihlal sınırı
- [ ] Koltuk, masa ve raf yakınlığı denetimi
- [x] Colyseus şehir odası, bilet girişi ve iki oyuncunun birbirini görmesi
- [x] Şehir odasında hazır mesajla genel ve yakınlık sohbeti (§33, §38)
- [ ] Serbest metin için güvenli iletişim, moderasyon ve raporlama (§33)
- [ ] Arkadaşlık ve engelleme (§33, §38)
- [x] Yeniden bağlanmada oturum kurtarma (`allowReconnection`) ve bağlantı koparken karakter durumu
- [x] Görüş alanı filtreleme (StateView)
- [ ] Bölgeye göre ayrı odalar (`CityChunkRoom`, `InteriorRoom`) ve 300 kişilik oda sınırı sonrası davranış
- [x] Girdi tabanlı sunucu hareketi, istemci tahmini ve uzlaştırma
- [x] Çok oyunculu yük testi ve gecikme ölçümü (yerel, 300 bota kadar); gerçek ağ ve çok makine ölçümü açık
- [ ] Çok sayıda hareketli oyuncuda sunucu CPU'su: Rapier adımı başına `world.step()` maliyetini azalt ve 300 kişilik yoğun odada ölç
- [ ] Rapier simülasyonunun sunucuda çok süreçli dağıtımı (konum defteri ve bilet deposu Redis'te)
- [x] Şirket kurma, iş ilanı, başvuru, işe alma ve bordro (ilk dilim)
- [x] Şirket içi vardiya/görev ve ücretin çalışma süresine bağlanması
- [x] Şirket geliri: ilk ürünün üretimi ve mahalleye satışı
- [x] Operasyon ve İnsan Kaynakları departmanları, sorumlu atama ve işlem yetkileri
- [x] §14: sekiz departman, departman yetki haritası, yöneticinin sınırlı şirket görünümü
- [x] §14: ilanda çalışma saati, iş yeri, eğitim/beceri şartı ve yan haklar; başvuruda şart denetimi; aday incelemesi
- [x] §14: her mahallede iş bulma panosu
- [ ] §14 → §34: iş ilanları telefon uygulamasında (telefon arayüzü yok)
- [ ] §14 → §15: yan hakların ücrete ve ihtiyaçlara etkisi (şimdilik yalnız ilanda yazılı)
- [x] §15: KDV ve gelir vergisi, premium para defteri ve makbuz tekilliği, ekonomi yönetim paneli
- [ ] §15 → §36: premium satın alma ekranı ve mağaza doğrulaması
- [ ] §15 → §17/§24: kira, mülk satışı, kamu harcamaları ekonomide
- [x] §16: oyuncular arası transfer, maaş hesabı, vadeli mevduat, ihtiyaç ve ticari kredi, günlük taksit, kredi notu ve gelire dayalı limit, gecikmede maaştan kesinti
- [ ] §16 → §17: konut kredisini mülk alımına bağla
- [ ] §16 → bireysel araç satışı: taşıt kredisini araç alımına bağla
- [x] Şirket vardiyalarına bağlı kariyer XP’si ve otomatik kıdem terfisi
- [ ] Şirket şubeleri, şirketi kapatma ve satma
- [x] 16–17 yaş için mevcut yetişkin işleri ve şirket kurma sınırları

## İçerik sırası

- [x] §6 Karakter oluşturma, 3B görünüm, başlangıç koşulları ve mevcut içerik için yaş kuralları
- [x] §6 Canlı 3B yüz ve tam boy önizlemesi, kayıt sonrası görünüm kontrolü
- [x] §7 Karakter ihtiyaçları
- [ ] §8 Beceriler

- [x] §6 denetim açıkları: takvim, başlangıç görevleri, gardırop, eğitim kaydı, çıraklık, yaş eşikleri, 16–17 etkileşim sınırı
- [ ] Şirket gününü ortak oyun takvimine bağla (§11)
- [x] Görsel dalda Çınar, Ihlamur ve avatarın ilk sanat düzenlemesi
- [x] Görsel yenileme: mahalle, iç mekânlar, karakter, oluşturma ekranı, arayüz (§28)
- [x] §7 faaliyet animasyonları
- [ ] Yeni dış binaların iç mekânları (ilgili içerik başlıklarıyla)
- [x] Eğitim kurumları, dersler, sınavlar, belgeler ve iş şartları (§9)
- [x] Yirmi beceri, kendi kendine çalışma, mesleki yeterlilik ve terfi başvurusu (§8)
- [x] Etkileşimlerin dünyaya taşınması, animasyon ve süre çubukları

- [x] Meslek sistemi: veri, iş yerleri, başvuru, görev, terfi, emeklilik (§10)
- [ ] Seçim ve atamayla gelinen görevlere giriş (§20–21)
- [x] İş sözleşmesi, vardiya ve mesleğe özel mini görevler (§11)
- [x] Kariyer ağaçları, terfi ölçütleri, otomatik ve onaylı terfi (§12)
- [x] Şirket türleri, kuruluş, yönetim, ihale, devir ve iflas (§13)
- [ ] Zincir işletme için gerçek şubeler; oyuncunun meslek işvereni olması
- [x] Yola taşan binalar, çalışan vinç ve sunucu otoriteli sürülebilir araçlar (yakıt, hasar ve kişisel araç §32)
