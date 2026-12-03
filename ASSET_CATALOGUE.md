# Varlık kataloğu

Bütün modeller bu depo için kodla üretilmiştir. Dış model veya doku yoktur. Ana prompttaki ihtiyaçlar ile mevcut durum aşağıdadır.

| Alan | Var olan | Kaynak | Eksik |
|---|---|---|---|
| Karakter | 2 yüz modeli, 8 saç, 4 sakal, 3 boy, 3 vücut, yaşa göre görünüm | `art/character.ts` | Çocuk modeli |
| Aksesuar | 4 şapka, 2 çanta, atkı, kulaklık, kolye, papyon, 2 gözlük | `art/character.ts` | Yaratıldıktan sonra değiştirme |
| Üniforma | Pilot, kaptan, asker, itfaiye, aşçı, çiftçi, güvenlik ve diğer meslek başlıkları | `art/character.ts` | — |
| Sürülen araç | Bisiklet, motosiklet, otomobil, elektrikli, arazi, kamyonet, spor, panelvan, kamyon | `art/vehicles.ts` | Hasar, yakıt, tamir |
| Trafik aracı | Mahalle türüne göre otobüs, minibüs, itfaiye, çöp kamyonu ve diğerleri | `art/city/machines.ts` | — |
| Hava | Yolcu uçağı, pervaneli uçak, helikopter, zeplin, bagaj ve yakıt aracı, pist, kule, terminal, hangar | `art/city/machines.ts`, `landmarks.ts` | Uçağa binme ve uçurma |
| Deniz | Yük gemisi, tanker, yat, balıkçı teknesi, konteyner, rıhtım vinci, iskele, fener, tersane kızağı | aynı | Tekneye binme ve kullanma |
| Demiryolu | Lokomotif, vagon, peron, istasyon, su kulesi, makas kulübesi | aynı | Trene binme |
| Tarım | Tarla, bağ, sera, ahır, ağıl, traktör, forklift | aynı | Traktör kullanma |
| Maden ve enerji | Kuyu kulesi, konveyör, vagon, baraj, santral, rüzgâr türbini, güneş paneli | aynı | — |
| Eğlence | Stadyum, dönme dolap, atlıkarınca, plaj, kapalı çarşı | aynı | Binme |
| Bina | 20'den çok tür: gökdelen, rezidans, apartman, sıra ev, villa, taş ev, kulübe, dükkân, AVM, ofis, laboratuvar, otel, depo, fabrika, silo, ahır, fakülte, kamu, klinik ve diğerleri | `art/city/houses.ts` | Çoğunun içi |
| Yol | Yol, kavşak, yaya geçidi, kaldırım, ışık, sınır tabelası, metro durağı, otopark | `art/city/hood.ts` | Köprü ve otoyol |
| Çevre | Ağaç türleri, göl, deniz, tarla, kaya, park, meydan, anıt, mahalle türüne göre küçük eşya | `art/city/hood.ts`, `landmarks.ts` | Mevsim ve hava olayları |

## Hareketli olanlar

Kalkan ve inen uçaklar, helikopter pervanesi, denizde gezen gemiler, sallanan tekneler, rıhtım ve tersane vinçleri, rüzgâr türbini, dönme dolap, atlıkarınca, tren, zeplin ve gece dönen fener ışığı.
