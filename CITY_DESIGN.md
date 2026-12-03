# Kent tasarımı

Oyun tek bir büyük kentte geçer. Kent 6 sütun × 5 satırlık bir plandır ve 30 mahalleden oluşur. Veriler `packages/world-system/src/hoods.ts` içindedir.

## Kurallar

- **Başlangıç:** Yeni karakter rastgele bir mahallenin metro durağında başlar. Seçimi sunucu yapar. `LIFE_START_HOOD` yalnız testler için başlangıcı sabitler.
- **Yürüyerek veya araçla:** Yan yana mahalleler arasındaki sınır kapısından ücretsiz geçilir. Araçla da geçilir.
- **Metro:** Durağa gidilir, ücret ₺3, her mahalleye gider. Araçla binilmez.
- **Taksi:** Her yerden çağrılır, ücret ₺10 + mahalle uzaklığı başına ₺4.
- **Denetim:** Ücreti ve konumu sunucu denetler. Para yetmezse oyuncu yerinden oynamaz.
- **İç mekânlar:** Her mahallede konaklama ve market kapısı vardır. Oyuncu girdiği mahalleye geri çıkar.
- **Çalışma:** Meslek odaları ilgili mahallededir. Oyuncu işe gitmek için o mahalleye yolculuk eder.

## Mahalleler

Plan sütun-satır olarak yazılır. Bina sayısı yol, park ve pist gibi düz alanları saymaz.

| Plan | Mahalle | Tür | Görünüm | Bina ve yapı | Meslek odaları |
|---|---|---|---|---|---|
| 1-1 | Karaçam | Orman | Çam ormanı, ahşap kulübeler ve patikalar | 20 | — |
| 2-1 | Kömürtepe | Maden | Maden ocağı, kuyu kulesi ve işçi evleri | 29 | w_mine |
| 3-1 | Baraj | Enerji | Baraj, türbinler ve rüzgâr tarlası | 17 | — |
| 4-1 | Göknar | Dağ | Dağ otelleri ve seyir terasları | 10 | — |
| 5-1 | Bağlar | Bağ | Üzüm bağları ve taş evler | 22 | — |
| 6-1 | Harmanlı | Tarım | Tarlalar, seralar ve ahırlar | 8 | w_farm |
| 1-2 | Bilgi Tepesi | Kampüs | Üniversite kampüsü, yurtlar ve kütüphane | 19 | — |
| 2-2 | Yeşilvadi | Banliyö | Bahçeli villalar ve göletler | 23 | — |
| 3-2 | Ihlamur | İstasyon | Eski tren istasyonu, tuğla evler ve pazar | 20 | w_rail |
| 4-2 | Demirköy | Sanayi | Fabrikalar, bacalar ve atölyeler | 22 | w_workshop, w_bakery |
| 5-2 | Ambarlı | Lojistik | Depolar, tır parkı ve kargo merkezi | 15 | w_depot, w_garage |
| 6-2 | Gökkapı | Havaalanı | Pist, terminal, kule ve hangarlar | 21 | w_airport |
| 1-3 | Devre | Teknopark | Cam ofisler, laboratuvarlar ve veri merkezi | 18 | — |
| 2-3 | Cumhuriyet | Kamu | Geniş meydan, kamu binaları ve anıt | 18 | — |
| 3-3 | Çınar | Merkez mahalle | Çarşı, park, okul ve belediye | 23 | — |
| 4-3 | Kuleler | Metropol | Gökdelenler, alışveriş merkezi ve ışıklı caddeler | 19 | — |
| 5-3 | Altınköprü | Metropol | Finans kuleleri ve iş merkezleri | 17 | — |
| 6-3 | Zafer | Spor | Stadyum, spor salonları ve koşu yolu | 13 | w_fire |
| 1-4 | Taşhan | Eski şehir | Taş evler, kapalı çarşı ve dar sokaklar | 31 | — |
| 2-4 | Şifa | Sağlık | Hastane kampüsü, helikopter pisti ve eczaneler | 19 | — |
| 3-4 | Yıldız | Metropol | Konut kuleleri ve asma bahçeler | 18 | — |
| 4-4 | Işıklar | Metropol | Tabelalar, sinemalar, oteller ve gece hayatı | 19 | — |
| 5-4 | Nöbettepe | Askerî | Kışla, tören alanı ve garnizon evleri | 17 | w_barracks |
| 6-4 | Perde | Kültür | Müze, tiyatro, lunapark ve dönme dolap | 20 | — |
| 1-5 | Martı | Balıkçı | Balıkçı barınağı, ağlar ve renkli evler | 28 | — |
| 2-5 | Kumsal | Plaj | Plaj, şemsiyeler ve yazlık evler | 29 | — |
| 3-5 | Yelken | Marina | Yatlar, iskeleler ve kordon | 29 | — |
| 4-5 | Demirliman | Liman | Konteyner limanı, vinçler ve yük gemileri | 37 | w_port |
| 5-5 | Pruva | Tersane | Kuru havuz, kızaklar ve gemi vinçleri | 19 | — |
| 6-5 | Fenerburnu | Burun | Deniz feneri, kayalıklar ve taş evler | 11 | — |

## Açık olanlar

- Çınar dışındaki binaların çoğunun içi yoktur. İçine girilebilenler kapı halkasıyla gösterilir.
- Uçak, gemi ve tren hareketlidir, fakat oyuncu bunlara binemez veya kullanamaz.
- Karaçam, Baraj, Göknar ve Bağlar gibi mahallelerin kendine özgü iş odası yoktur.

## Tek harita ve kilitler

- Mahalleler 104 × 88 metrelik bitişik parçalardır. Sınırı yürüyerek geçen karakter haritada aynı noktadan devam eder.
- Uzaklaştırınca bütün kent görünür. Her mahallenin sınırı çizilidir, kilitli olanların üstünde bulut vardır.
- Kilit kuralı her doğum yeri için aynıdır: `6 + 8 × uzaklık` gelişim puanı ve mahallenin türüne uyan dalda `2 + 2 × uzaklık` puan (en çok 16). Uzman (ilgili beceri 3. seviye ya da o mahallede çalışan) %25 daha az puanla girer ve dal şartı aranmaz.
- Gelişim puanı beş daldan gelir: deneyim, varlık, eğitim, kariyer, görevler. Her dalın üst sınırı vardır.
- Her mahallede Çınar'daki 21 oda, üç kurye adresi, şantiye, sokak işi, spor, dinlenme ve sohbet yeri bulunur.
