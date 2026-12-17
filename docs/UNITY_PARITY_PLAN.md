# Unity ↔ tarayıcı sürümü eşitlik planı (17 Aralık 2026)

Kaynak: tarayıcı sürümünde (localhost:5173) açılan test hesabıyla bütün telefon uygulamaları, paneller ve dünya düğmeleri tek tek açılıp incelendi; sunucu API'leri koddan çıkarıldı. Kullanıcı kararı: gerçek iPhone testinden **önce** Unity, tarayıcı seviyesine gelecek.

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
| **Kalıcı meslekler**: ~110 meslek, başvuru (İş Bulma Merkezi), günlük maaş, kıdem/rütbe ağacı, çıraklık (16–17), emeklilik, yaş/eğitim/sertifika kapıları | var | **yok** | büyük |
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
10. Sonra: gerçek iPhone derlemesi ve ölçümü.

Her adımda önce o alanın sunucu API'si ve sözleşmesi okunur; Unity yalnız bağlanır.
