# V2 ilerleme kaydı (ana referans: `Project_Life_Master_Development_Prompt.md`)

**Yeni oturum başlarken sırayla oku:** 1) bu dosya, 2) `Project_Life_Master_Development_Prompt.md` bölüm 0–21 (Ek A özgün 50 başlıktır, `MASTER_SCOPE.md` onu izler), 3) `DECISION_TRACEABILITY.md`, 4) `GAP_ANALYSIS.md`, 5) `BALANCE_TABLE.md`.

**Çalışma kuralları (V2 + kullanıcı):** mevcut sistemi yeniden yazma; küçük, geri alınabilir adımlar; her adım test + commit + push; sunucu otoritesi; Türkçe, teknik terimsiz soru (oyuncunun yaşayacağı deneyim üzerinden); onaylı 48 kararı tekrar sorma; gerçek kullanıcı verisini silme/reset yok; üretim yayını, ücretli hizmet ve gizli anahtar paylaşımı yalnızca ayrı onayla; tam Playwright yalnızca kullanıcı isterse; `.local/` ve `.claude/launch.json` commit edilmez; asset lisansı `ASSET_LICENSES.md`.

## V2.1 (Unity + Blender hibrit) — 15 Aralık 2026
Bağlayıcı özet: `UNITY_MIGRATION_PLAN.md`; denetim: `CURRENT_SYSTEM_AUDIT.md`, `FEATURE_PRESERVATION_MATRIX.md`; sıradaki: `NEXT_TASKS.md`. Çalışma dalı: `unity-migration` (main'de V2 oyun işleri sürebilir). Unity Editor ve Git LFS kurulu değil; kullanıcıdan kurulum bekleniyor.

## Faz 0 (denetim) — tamamlandı 15 Aralık 2026
PROJECT_AUDIT.md, DECISION_TRACEABILITY.md (48 karar), GAP_ANALYSIS.md, FEATURE_COMPLETION_MATRIX.md, BALANCE_TABLE.md yazıldı. Taban çizgisi: Vitest 233/234 (1 bilinen dalgalanma).

## Görev listesi
Durum: ☐ bekliyor, ◐ sürüyor, ☑ bitti.

| ID | Görev | Karar | Durum |
|---|---|---|---|
| F1-01 | Yaşlanma: 14 gerçek gün = 1 yıl; 14 gün çevrim dışında duraklama | 17, 29, 41 | ☑ |
| F1-03 | Ekonomi: canlı sunucu yükü 1-250 ajan (ölçüm) + günlük model 1-5000 (tahmin); ECONOMY_AUDIT.md | 31, 45 | ☑ (sınırlı) |
| F1-03b | Canlı kazanç/harcama ölçümü — F1-08'de yapıldı (market vardiyası ₺15, stres tavanı) | 31, 45 | ☑ |
| F1-04 | Ulusal makam: 30 gün (30 gün ve 2 dönem sınırı uygulandı, migration 093) | 27, 28 | ☑ |
| F1-05 | Genel oyuncu sözleşmesi + emanet durum makinesi | 33 | ☑ |
| F1-05b | Sözleşme ekranı (telefonda "Sözleşmeler") + Playwright | 33 | ☑ |
| F1-05c | İtirazda yönetici/sistem kararı (şimdilik taraflar anlaşmazsa para donuk) | 33 | ☐ |
| F1-07 | Dünya hiyerarşisi veri katmanı (Ülke>Şehir>Mahalle) + ülke bayrağı | 1, 19 | ☐ |
| F1-08 | İlk 30 dakika ölçümü (docs/FIRST_SESSION.md ile) | — | ☑ (otomatik koşu; gerçek oyuncu yok) |
| F1-08b | Stres tavanı: 9 vardiya sonrası 10+ dk bekleme, "dinlen" eylemi var mı? oyuncuya anlatım | — | ☐ |
| F1-09 | Güvenlik denetimi (SECURITY_AUDIT.md) | — | ☐ |
| F2-01 | İlk gelişimli bina ailesi: Blender .blend + GLB, seviye siluetleri, işlev | 4, 12 | ☐ |
| F2-02 | Sezon altyapısı (90 gün, enjekte saat, puan sıfırlama, kalıcı korunma) | 6, 15 | ☐ |
| F2-03 | Temel Legacy | 25 | ☐ |
| F2-04 | Life Plus, sezon bileti, tavanlı hızlandırma (sahte ödeme etiketli) | 38, 46 | ☐ |
| F2-05 | Oyuncu medya şirketi, paylaşım akışı | 37, 47 | ☐ |
| F2-06 | Çok oyunculu görev | 39 | ☐ |
| F2-07 | Yönetim kapasiteli çoklu şirket | 44 | ☐ |
| Faz 3–8 | Yeraltı/PvP, medeniyet, nesil, ülkeler, savaş, dünya liderliği | bkz. V2 bölüm 18 | ☐ |

## Oturum günlüğü
- **15 Aralık 2026 (oturum 1):** Ana prompt okundu, Faz 0 belgeleri yazıldı. F1-01 bitti: migration 092 (168 oyun günü/yıl, çevrim dışı duraklama), oyun sunucusu 5 dakikayı geçen oturumu "oynadı" sayıyor (`touchActivity`), testler: Vitest 235/235, friends/moderation/professions (masaüstü) geçti. Geliştirici veritabanına (`project_life`) uygulandı, mevcut yaşlar değişmedi. Bilinen: devlet başkanlığı seçim takvimi bugün 90 gerçek gün (karar 30 gün) → F1-04. F1-04 bitti: devlet başkanlığı döngüsü 30 gün, üst üste en fazla 2 dönem (`CANDIDACY_TERM_LIMIT`, tests/elections.spec.ts). F1-05 sunucu tarafı bitti: migration 094, `contracts.ts` (teklif→kabul(emanet)→teslim→onay; ret, iptal, itiraz, iade, süre aşımı iadesi, 72 saat sessizlikte otomatik ödeme), tests/contracts.test.ts, Vitest 236/236. Oyuncu henüz ekrandan kullanamaz. F1-05b bitti: telefonda "Sözleşmeler" uygulaması (`contracts-panel.tsx`), tests/contracts.spec.ts geçti (iki oyuncu: teklif→kabul→emanet→teslim→onay→ödeme). F1-03 bitti (sınırlı): tests/economy-load.test.ts (1-250 ajan, defter tutuyor), tools/economy-sim/model.ts, ECONOMY_AUDIT.md. Bulgu: modele göre 1-2 saat oynayan kiracı günlük eksiye gidiyor, doğrulanmadı. F1-08 bitti: tests/first-session.test.ts; vardiya ₺15, 8 vardiya sonra su biter, ~9 art arda vardiyada stres 100 (STRESS_HIGH, yemekle düşmez). Sıradaki: F1-07 dünya hiyerarşisi.

## V2.1 Unity prototipi — bağlantı kanıtı (15 Aralık 2026)
- `apps/unity-client`: Unity 6.3 LTS (6000.3.30f1), URP 3D şablonu, Colyseus C# SDK 0.18.11 (UPM, git).
- PlayMode testi `ServerConnectionTests` GEÇTİ (unity test, headless): kayıt → karakter → cüzdan (`/api/life`, 250 ₺) → oda bileti → mevcut `city` Colyseus odasına katılım → ayrılma. Sunucuda hiçbir değişiklik gerekmedi.
- Eklendi: elle yazılmış C# durum şeması (`Assets/Scripts/Net/CityState.cs`, sunucudaki `Player/Vehicle/CityState` ile birebir). Test `TwoClientsSeeEachOtherAndMovement` GEÇTİ: iki Unity istemcisi, B istemcisi A'yı görüyor (bölge `district`, başlangıç -4,1), A `input` gönderiyor (sunucu sınırı: mesaj başına en çok 12 adım), sunucu konumu -4,1 → -4,2 yapıyor ve B bunu görüyor. Hareket sunucu kontrolünde.
- Bulgu: şema elle tutuluyor; sunucu şeması değişirse sessizce bozulur → sözleşme üretimi (schema-codegen) Faz 1 işi.
- Eklendi (ilk görsel dilim): `Coordinates.cs` (tek koordinat dönüşümü: unity.x = -sunucu.x, z aynı, yön −θ; glTF içe aktarıcısının X aynalamasıyla tutarlı; birim testli) ve `CityView.cs` (sunucudaki oyuncuları kapsül gövde + isim etiketiyle çizer, sunucu konumunu izler). Testler GEÇTİ: dönüşüm gidiş-dönüş, iki karakter sahnede, gövde sunucu konumunda (≤5 cm). Başsız editörde bile ekran görüntüsü alınabildi (grafik aygıtı var). Gövdeler bilerek geçici kapsül; gerçek karakter Blender fabrikasından gelecek. Görüntü karanlık/çirkin: sahnede ışık yok, test sahnesi.
- Eklendi (oynanabilir dilim): `LocalLogin` (yalnız yerel sunucuya, tek kullanımlık test hesabı), `WalkController` (WASD/ok → 60 Hz adımlar, mesaj başına ≤12), `FollowCamera`, `PlayableBootstrap`; sahne `Assets/Scenes/PlayableCity.unity`. Test `PlayableSceneWalksAndFollows` GEÇTİ: W basılı 2,5 sn → karakter sunucuda +6,17 m ilerledi (başsız, simüle girdi), kamera takip etti, ekran görüntüsü alındı. Gerçek klavye ile elle denenmedi (Unity arayüzü açılmadı).
- Henüz YOK: dokunmatik hareket, tahmin/uzlaştırma (prediction), araçlar, iç mekân geçişi, mobil ölçüm.
- Test çalıştırma: yerel test sunucusu (4311/4312) açıkken `unity test apps/unity-client --mode PlayMode`.

## V2.1 sözleşme üretimi (15 Aralık 2026)
- Elle yazılan `CityState.cs` silindi; Unity oda durumu sınıfları `tools/contracts/generate-unity-schema.sh` ile `rooms.ts`'ten üretiliyor (`Net/Generated/`). `tests/unity-contract.test.ts` bayat dosyayı yakalar (elle bozarak doğrulandı). Beş Unity PlayMode testi üretilen sınıflarla GEÇTİ.
- Kapsam dışı kaldı ve `SHARED_API_CONTRACTS.md`'de açıkça yazıldı: mesaj/HTTP sözleşmeleri ve API sürümü.

## V2.1 mesaj/HTTP sözleşmeleri (15 Aralık 2026)
- `packages/shared/src/contracts.ts` (JSON Schema): register/login/character gövdeleri, bilet cevabı, `input`, `vehicle`, `ack` + `apiVersion`. Sunucu kayıt/giriş şemasını buradan kullanıyor; Unity `Messages.cs` buradan üretiliyor, `WalkController` üretilen `InputMessage` ile çalışıyor (beş Unity testi GEÇTİ).
- Sürüm kapısı: `GET /api/version`, `X-Life-Api` başlığı, eski istemciye 426 `CLIENT_TOO_OLD`; başlıksız web istemcisi etkilenmiyor (`accounts` Playwright özelliği GEÇTİ, `accounts`+`api-contracts`+`unity-contract` Vitest GEÇTİ, tsc temiz).
- Bulgu: `parseInput` ek alanları yok sayıyor; sözleşme buna uyduruldu. Tam Vitest takımı bu adımda koşulmadı.

## V2.1 hareket tahmini ve uzlaştırma (15 Aralık 2026)
- `WalkController`: yerel tahmin (yürüme 5 m/s, koşu 8 m/s, `rules`'tan elle kopya; TODO config'ten üret) + sunucu `ack` ile uzlaştırma (sunucunun konumundan başla, onaylanmamış girdileri yeniden oynat). `CityView` kendi karakterini tahminden çiziyor, diğerlerini sunucu durumundan.
- Ölçüm (başsız editör, 300 ms simüle gidiş-dönüş, yalnızca bizim mesajlarımız geciktirildi; sunucu durum yamaları gecikmesiz — gerçek ağın yaklaşık hali): tahminsiz ilk 0,25 sn'de hareket 0,00 m; tahminli 0,78 m. Durunca tahmin–sunucu farkı 0,00 m; duvarsız yolda düzeltme 0,00 m. Duvar/çarpışma düzeltmesi ve gerçek ağ jitter'ı ölçülmedi (tahmin duvarları bilmiyor, sunucu düzeltir).
- Bulgu: sunucu bağlantı başına saniyede 45 mesaj kabul ediyor (`maxMessagesPerSecond`). Her karede 1 adım gönderen ilk sürüm bunu aşıp adımların yarısını kaybettirdi (karakter yarı hızda yürüdü). Artık en az 2 adımlık gruplarla (~30 mesaj/sn) gönderiliyor; yürüme testi 2,5 sn'de 12 m (beklenen 12,5).
- Altı Unity PlayMode testi GEÇTİ. `PlayableBootstrap` kapanırken odadan çıkıyor.

## V2.1 dünya dışa aktarıcı (15 Aralık 2026)
- `tools/world-exporter/export-world.mjs`: 40 mahalle, 1389 öğe → `Assets/StreamingAssets/World/` (manifest + mahalle başına JSON, 20 m'lik parçalar, kararlı kimlikler). `tests/world-export.test.ts` (bayatlık, tüm bina/mahalle korunumu, parça yerleşimi) GEÇTİ.
- `WorldImporter` (Unity): yalnız yakın parçaları kurar; `PlayableBootstrap` bunu tahmin edilen konuma göre çağırır. Yedi Unity PlayMode testi GEÇTİ. Ekran görüntüsü alındı: yollar, binalar (kutu), göl, park, ağaçlar doğru yerde; karakter parkta.
- Eksik: bölge değişimi, Parcel/Country, `face`, Addressables, gerçek cihaz ölçümü. Ayrıntı `WORLD_MIGRATION_PLAN.md`.

## V2.1 bölge geçişi (15 Aralık 2026)
- Sözleşmeye `portalMessage`/`portalWay`/`travelMessage` eklendi (C# üreticisi iç içe sınıfları destekliyor); `parsePortal` ile uyum testi GEÇTİ (6/6 `api-contracts`).
- Unity: `Travel`, bölge izleme, `WorldImporter.Clear/HasHood`. Sekiz Unity testi GEÇTİ (kapıdan giriş/çıkış, kilitli mahalle reddi). Mahalleden mahalleye geçiş yeni karakter için kilitli olduğundan uçtan uca denenmedi.

## V2.1 iç mekânlar (15 Aralık 2026)
- Dışa aktarıcı 35 oda yazıyor (`rooms/`), `tests/world-export.test.ts` 4/4 GEÇTİ. Unity `LoadRoom`; sekiz Unity testi GEÇTİ (markete girince oda çiziliyor, çıkınca mahalle dönüyor). Gövde ve mobilya kutu, doku/ışık/mobilya türü yok.

## V2.1 araçlar (15 Aralık 2026)
- Unity: araç çizimi, `vehicle` mesajı, sürüş girdisi (gaz/direksiyon); `config.json` ile hız/ölçü tek kaynak. On Unity PlayMode testi GEÇTİ (bisiklet kirala-sür-döndür-fren-in), `world-export`+`api-contracts`+`unity-contract` Vitest GEÇTİ, tsc temiz. Sürüşte tahmin yok; sahip olunan/yolcu/ehliyetli araç denenmedi.

## V2.1 oyun içi arayüz (15 Aralık 2026)
- Unity HUD: cüzdan, dokuz ihtiyaç, şehir sohbeti. Unity testleri 11/11 GEÇTİ (önceki "17/17" yanlıştı: test grupları da sayılmıştı), Vitest 11 GEÇTİ, tsc temiz. Gerçek cihaz/dokunmatik denenmedi.

## V2.1 envanter ve görevler (16 Aralık 2026)
- Unity HUD'a envanter (kullan) ve günlük/haftalık görevler (ödül al). 12/12 Unity testi, 11 Vitest GEÇTİ, tsc temiz. Unity'de satın alma ekranı yok.

## V2.1 market satın alma (16 Aralık 2026)
- Unity'de al-kullan-görev ödülü döngüsü tamam. 12/12 Unity, 11 Vitest GEÇTİ, tsc temiz.

## V2.1 banka (16 Aralık 2026)
- Unity HUD banka paneli (B): yatır/çek. `BankPanelDepositsAndWithdraws` GEÇTİ (yalnız bu test koşuldu). Blender işi kullanıcı söyleyene kadar bekliyor.
- Hazır sohbet mesajı düğmeleri eklendi (18 yaş altı yalnız bunlarla konuşabilir).
- Tam paket (13 test) tek sunucuda kayıt sınırına (pencere başına 12) takılıyor: 12 GEÇTİ, kalan 1 test ayrı koşuda GEÇTİ. Sunucu sınırı değiştirilmedi; testler gruplar halinde koşulmalı.
- Raf dizme vardiyası (market paneli): başla, koli diz, bitir, ücret. `ShelvingShiftPaysTheCharacter` GEÇTİ (yalnız bu test koşuldu; ret metinleri sonradan eklendi, derleme/test yeniden koşulmadı). Fiyat kontrolü, kurye, berber, ofis, inşaat Unity'de yok.

## 16 Aralık 2026 — Unity editörü ve market görsel kuralları
- PlayableCity editörde açıldı. Yerel 4312 bağlantısı, ₺250,00 başlangıç, W ile yürüyüş, hazır Merhaba mesajı ve G ile görevler ekranda doğrulandı. İlk derlemede C# hatası görülmedi. Banka, envanter, market, vardiya ve bisiklet elle doğrulanmayı bekliyor.
- ASSET_ART_BIBLE.md ve BLENDER_ASSET_FACTORY.md yazıldı. Kullanıcı yalnız tek market örneğini istedi. Görsel onay bekleniyor.

## 16 Aralık 2026 — Çınar Market tek bina, görsel onay bekliyor
- Özgün cb_market_v21 taslağı, düzenlenebilir Blender kaynağı, GLB, tek FBX içinde üç ayrıntı düzeyi (2732 / 1868 / 1340 üçgen). Yalnız district:building:market kutusu değişti. Web oyunundaki mevcut bina korundu.
- generate, yalnız market için optimize, validate, registry tamamlandı. Üç web profilinde hata ve uyarı yok. Asset Lab web 1/1, 2732 üçgen. Unity PlayMode MarketFacesStreet ve ShelvingShiftPaysTheCharacter geçti. Üç raf ret metni derlendi, her ret ayrı tetiklenmedi.
- Mac kilitliyken aynı projenin yerel kopyasında WorldImporter ve ayrı inceleme kamerası ile Unity görüntüleri alındı. Oyuncu takip kamerası, gerçek telefon, elle alışveriş ve bisiklet henüz doğrulanmadı. Diğer binalar geçici kutular. Kullanıcı görünüşü onaylamadan üretimi genişletme. Sırada E ve araç düğmeleri var.

- Görüntüler [yakın](docs/assets/market/near.png), [uzak](docs/assets/market/far.png), [web](docs/assets/market/lab.png). Belediye kutusu soldaki tezgâhı kısmen kapatıyor.

## 16 Aralık 2026 — Görsel tarz kabulü ve set önceliği
Kullanıcı Çınar Market'in görsel tarzını onayladı. Yeni sıra tüm seti Unity dışında hazırlamak, kullanıcıya göstermek, set için açık onay almak ve sonra Unity’ye aktarmak. Mevcut tek market örneği korunur. Tarz onayı tek başına set onayı sayılmaz.

## 16 Aralık 2026 — Daha önce başlatılan etkileşimler
- Kapı, dışarı çıkma, garaj ve araca binme/inme için E ve ekran düğmesi. Yakınlık ve fiyatlar dünya verisinden gelir. Özel konut seçimi kapsam dışında. Dünya aktarımı artık var olan Unity kimlik dosyalarını korur.
- Yerel Unity proje kopyası, gerçek test sunucusu. DoorAndGateChangeThePlaceAndTheWorldFollows düğmeyle geçti. Sanal klavye denemesinde odak nedeniyle ilk giriş başarısız oldu. Testin klavye yönlendirmesi düzeltildi ve E ile giriş, düğmeyle çıkış geçti. RentBicycleDriveSteerAndGetOff düğmelerden kiralama, sürüş, inme ve tekrar binme geçti. BankPanelDepositsAndWithdraws ve InventoryAndGoalsShowConsumeAndClaim geçti. Fiziksel klavye ve ücretli araç kiralama denenmedi.
- tsc temiz. Test veritabanıyla api-contracts, unity-contract ve world-export 13/13 geçti. Yeni öncelik yalnızca Unity dışı set hazırlığı.

## 16 Aralık 2026 — Unity dışında bina taslakları
DESIGN_PROGRESS.md ve docs/design/index.html eklendi. Onaylı market referansı ve 58 bina taslağı görüntülendi. 59 dosya doğrulandı. Tüm set henüz hazır değil. Sırada iç mekân ve ekipman var.

## 16 Aralık — Mobilya ve iş ekipmanı
Sete 62 iç mekân/ürün ve 76 iş ekipmanı taslağı eklendi. Blender kaynakları ve önizlemeler Unity dışında. 138 GLB doğrulaması ve 197 kayıtlı katalog testi geçti. Set onayı bekleniyor.

## 16 Aralık — Dört oda yerleşimi
Market, berber, ofis ve derslik görselleri docs/design/index.html sayfasına eklendi. Dört oda kesiti doğrulandı. Görseller yalnız tasarım incelemesi için. Sonraki adım bisiklet ve araçlar.

### 16 Aralık 2026 • Çevrimdışı araç seti
25 araç için Blender kaynakları ve GLB dosyaları assets/review/vehicles altında. Önizlemeler docs/design/index.html içinde. 10 sürülebilir aracın ölçüleri oyun verisiyle eşleşiyor. Set onayı beklenirken Unity projesine ekleme yapılmadı.

### 16 Aralık 2026 • Karakter görünümleri
İlk sekiz görünümle katalog 230 modele ulaştı. assets/review/characters içindeki .blend dosyalarında iskelet ve klipler var. Aynı dizindeki GLB dosyaları yalnızca katalog pozu içeriyor. Set onayı henüz alınmadı, Unity değişmedi.

### 16 Aralık 2026 • Meslek kıyafetleri
20 üniforma görünümüyle çevrimdışı katalog 250 modele ulaştı. assets/review/uniforms altında düzenlenebilir Blender kaynakları ve sabit pozlu GLB önizlemeleri var. Hareket testleri bekliyor. Unity değişmedi.

### 16 Aralık 2026 • Altı hareket önizlemesi
docs/design/motion altında altı kısa klip, ASSET_CATALOG.md içinde kaynak ve hareket adları var. Yeme ve içme hareketleri ile önlük ve cübbenin hareket sırasında kesişme denetimi bekliyor. Unity değişmedi.

### 16 Aralık 2026 • Yeme ve içme
assets/review/motion içinde PL_eat ve PL_drink hareketlerini içeren iki Blender dosyası var. Sekiz hareket önizlemesi katalogda. Kol ve parmaklar hareket ediyor, yüz sabit. Unity değişmedi.

### 16 Aralık 2026 • Çevre varlıkları
Çevrimdışı katalog 273 modele ulaştı. Doğa ve geçişler assets/review altında, yeniden üretim dosyası tools/design-review/environment.py.

### 16 Aralık 2026 • Yol modülleri
Beş yol ve levha örneği assets/review/roads altında. Çevrimdışı katalog 278 modele ulaştı.

Üç ev cephesi çalışması assets/review/evolution altında. Modelle ilgili kararlar DESIGN_PROGRESS.md içinde, oyun içinde aşama geçişi henüz sınanmadı.

Arayüz incelemesi docs/design/ui/index.html içinde. Dokunmatik ve geniş ekran yerleşimleri WebP olarak aynı dizinde.

Üç mahalle kompozisyonu assets/review/neighborhoods altında. Katalog doğrulaması geçti.

Gündüz, gün batımı ve gece önizlemeleri ile ses yerleşimi notu docs/design/atmosphere altında. Katalog ve sahne görselleri üretildi.

### 16 Aralık 2026 • Set incelemesi
Tasarım seti kullanıcıya onay için gösterildi. docs/design/index.html içinde 284 model ve sahne çalışması, dört oda düzeni, sekiz animasyon, masaüstü ve telefon arayüzü ve üç ışık karşılaştırması yer alıyor. 284 katalog girdisinin her biri için Blender kaynağı, GLB ve görsel dosyası doğrulandı. Çınar Market kaynağı assets/source/buildings altında.

Sonraki adım, setin tamamı için kullanıcı onayını aldıktan sonra Unity aktarımı. İlk aşamada market, sokak ve bisikleti mevcut oynanabilir sahnede birlikte doğrula. Sabit pozlu karakter GLB dosyaları yerine iskeletli Blender kaynaklarını kullan. Tasarım ve kataloğun doğrulandığı son sürüm 741b243.

### 16 Aralık 2026 • Set onayı
Kullanıcı setin tamamını onayladı ve Unity entegrasyonuna başlama yetkisi verdi. Entegrasyon seti 741b243 üzerindeki kataloğu esas alıyor. İlk aktarım 10 sürülebilir araç modelini kapsıyor.

10 sürülebilir araç modeli Unity Resources/Vehicles altına aktarıldı. CityView modelin rengine, zemin hizasına ve ağdan gelen yöne göre aracı çiziyor. Unity Play Mode testleri market cephesi, on aracın ölçüleri ve yerel sunucuda bisiklet kiralama, sürme, bırakma ve yeniden binme akışını doğruladı. Tekerlekler ayrı geometriler olarak içe aktarıldı, dönüş animasyonu henüz bağlanmadı.

Kullanıcının son talimatı uyarınca Claude Code devri tüm varlıkların Unity uygulaması ve doğrulaması tamamlandıktan sonra yapılacak. Tamamlama noktasında repoda Claude Code için devir promptu hazırlanacak.

### 16 Aralık 2026 • Bina ve iç mekân Unity aktarımı
196 FBX ve ölçü kaydı WorldArt altında. WorldImporter bilinen bina türlerini ve iç mekân yerleşimlerini görsel modellerle çiziyor. Eşleşmeyen nesnelerde önceki görseller bulunuyor. Her katalog parçası için bire bir oynanış eşlemesi tamamlanmış sayılmaz.

Yerel sunucuya bağlanan Play Mode oturumunda Çınar cephesini ve market içini görsel olarak inceledim. Kamera doğrulama kareleri docs/design/unity-review altında. Market cephesi, mahalle parçalarının yüklenmesi ve market kapısından giriş/çıkış testleri geçti. Bisiklet testi önceki araç paketinde geçti, bu paket sonrasındaki tekrarlar mesafe veya direksiyon beklentisinde başarısız oldu. Neden henüz izole edilmedi.

Kullanıcı kalan asset aktarımını Claude Code'a ayırdı. Devir promptu CLAUDE_CODE_HANDOFF.md içinde.

### 17 Aralık 2026 • Dünya, yollar ve trafik Unity'de (Claude)
Dünya verisi artık her nesnenin katalog modelini kendisi söylüyor (`art`). Yol, kaldırım, yaya geçidi, ağaç, çalı, lamba, bank, çöp kutusu, yangın musluğu, park etmiş araç, üst geçit, tünel ve köprüler oyun verisinden yerleşiyor. İç mekânlarda eşya yönü ve adedi de veriden geliyor. Çarpışma alanları değişmedi. Eşleşme listesi ve eksikler: `docs/design/UNITY_MAPPING.md` (üretim: `node tools/design-review/mapping.mjs`).

Trafik kuralları `packages/world-system/src/traffic.ts` içine taşındı; web istemcisi ve Unity aynı kuralı kullanıyor. Unity kopyası web'in kaydedilmiş izinden en çok 1 cm sapıyor (4 mahalle, 3 an). Tekerlekler gidilen yola göre dönüyor, ışıklar çalışıyor.

Bisiklet testinin nedeni: bir önceki denemenin bıraktığı bisiklet sunucuda 5 dakika duruyor ve yolu kapatıyor. Sürüş kodunda hata yok. Test artık bu durumda nedeni yazıp "sonuçsuz" bitiyor; temiz sunucuda geçiyor.

Doğrulama: 17 Unity Play Mode testi (13'ü yerel sunucuyla), 17 vitest, tsc. Görüntülere editörde bakıldı. Gerçek cihazda ölçüm yapılmadı.
Açık: evlerin yapım aşamaları (`ev_home_*`) bağlı değil, çünkü Unity sözleşmelerinde arsa durumu yok. İstasyon, vinç, dönme dolap gibi simge yapıların onaylı modeli yok, kutu kaldılar.

### 17 Aralık 2026 • Karakterler, kıyafetler, sürücü ve onaylı arayüz (Claude)
Kapsül gövdelerin yerine iskeletli onaylı karakterler geldi (`Resources/Characters`, üretim: `uniforms.py -- --other`, sonra `unity-characters.py`). Ten, saç rengi, ceket ve meslek kıyafeti sunucudaki karakter verisinden okunuyor. 20 üniformanın her biri iki bedende de var; katalogda tek beden vardı, ikinci beden aynı üreticiyle yapıldı. Erkek asker ve kadın çiftçi için pakette birebir parça yok, en yakın kesim aynı renklerle kullanıldı. Sekiz hareket (bekleme, yürüme, koşma, oturma, çalışma, selam, yeme, içme) iki bedende de oynuyor. Elma ve çay bardağı eli izliyor.

Sokaklarda web'deki kurallarla yürüyen kişiler var; rotaları dışa aktarıcı hazırlıyor. Bisiklet, motosiklet ve üstü açık otomobilde sürücü görünüyor, kapalı araçların camı koyu. Sınırdan yürüyerek ya da araçla komşu mahalleye geçiliyor. Kameranın önüne giren bina çizilmiyor, gölgesi kalıyor.

Onaylı arayüz gerçek sunucu verisine bağlandı. Geniş ekran, dik telefon ve yan telefon ölçülerinde taşma testi var. Onaylı sayfadaki "Susuzluk" etiketi oyunda "Su": dolu çubuk iyi anlama geldiği için "Susuzluk" ters okunuyordu.

Açık: saç modeli, sakal, gözlük, şapka, çanta, boy ve vücut seçimleri Unity'de henüz görünmüyor (onaylı sette parçaları yok). Dokunarak yürüme yok. İç mekânda sokaktan giren kişiler çizilmiyor.

### 17 Aralık 2026 • Işık ve ses (Claude): onaylı setin Unity aktarımı tamam
Gündüz, gün batımı ve gece onaylı görsellerin renkleriyle oyun saatine bağlandı (`DayLight.cs`). Saat web'deki kuralla yürüyor: ziyaret 09.00'da başlar, oyun günü 120 gerçek dakikadır. Saat sunucudan gelmiyor, web'de de öyle. Geceleri sokak lambasının camı parlıyor; oyuncuya en yakın 8 lamba (mobilde 4) yeri aydınlatıyor. Oda içi hep aydınlık.

Ses yerleşimi `sound.md` listesiyle aynı (`CitySound.cs`): kafe uğultusu kapıya yaklaştıkça artar, adım sesi kapıda betondan ahşaba döner, testere yalnızca atölyede biri tezgâhta çalışırken duyulur. Kayıtlar web'dekilerin kopyası, yeni kayıt yok.

Bulunan hata: işlem, süren bir veri çekmeyle çakışınca yenileme isteği kayboluyordu ve cüzdan 15 saniyeye kadar eski kalabiliyordu. `LifeClient` artık sıradaki isteği bekletiyor.

Denenen: 29 Play Mode testinin tümü geçti (gruplar hâlinde, yerel sunucuyla), sözleşme ve dünya testleri 17/17, tsc temiz. Görüntüler: `docs/design/unity-review/`.

Denenmeyen: gerçek telefon, oyunun derlenmiş sürümü, seslerin kulakla dinlenmesi (testler ses düzeyini ölçüyor).

Unity'de açık kalanlar:
- Onaylı modeli olmayan yapılar kutu olarak duruyor (durak/istasyon, liman vinci, dönme dolap, yel değirmeni vb.; liste `docs/design/UNITY_MAPPING.md`).
- Bina gelişim aşamaları bağlı değil: Unity sözleşmesinde parsel durumu yok.
- Dokunarak yürüme, ayarlar (ses kısma dahil), harita ve emeği geçenler ekranı yok. Ses kayıtlarının lisansı (CC BY) yayından önce bu atfı gerektiriyor.
- Saç modeli, sakal, gözlük, şapka, çanta, boy ve vücut seçimleri görünmüyor.
- Kurye, berber, ofis, inşaat ve fiyat kontrolü işleri Unity'de oynanmıyor.

### 17 Aralık 2026 • Dokunarak yürüme (Claude)
Sol alt yarıda başparmak çubuğu (`TouchStick.cs`): parmak nereye değerse çubuk orada başlar, yürüme ve sürme klavyeyle aynı yoldan gider. Testle doğrulandı (fare olayıyla); gerçek dokunmatik ekranda ve iPhone'da denenmedi.

### 17 Aralık 2026 • Ayarlar, harita, emeği geçenler (Claude)
Menüye "Harita" ve "Ayarlar" eklendi (`HudSettings.cs`). Ses %10 adımlarla kısılıp açılır, sessiz düğmesi var, değer `PlayerPrefs`'te saklanır. Emeği geçenler listesi Oculus ses paketinin CC BY 4.0 atfını ve diğer kaynakları içerir. Harita mahalle dosyasındaki bina ve yollardan çizilir, kırmızı nokta karakterin yeridir. Telefonda menü 4 satıra çıktığı için panel aşağı kaydırıldı. Test: `SettingsMapAndCredits` ve genişletilen `HudFitsDesktopAndPhone` (3/3 geçti). Denenmedi: gerçek telefon, sesin kulakla duyulması, komşu mahallelerin haritası (yalnız açık mahalle çizilir).

### 17 Aralık 2026 • Kutu yapıların modelleri (Claude)
`tools/design-review/landmarks.py` (Blender) 15 türü çizer: istasyon, şezlong, yat, çeşme, yel değirmeni, rıhtım vinci, dönme dolap, atlıkarınca, su kulesi, fener, konteyner portalı, anıt, sinyal kulübesi, güneş paneli, tren durağı. `unity-world.py` yeni `landmarks` grubunu `cb_k_<tür>.fbx` olarak dışa aktarır; dünya verisi zaten bu adı istediği için veri değişmedi. Yeni test `LandmarksAreModelsNotBoxes` (2/2). Sınır: modeller arazi ayak izine ölçeklenir, bu yüzden yel değirmeninin kanatları ve vinç dar ayak izlerinde sıkışık görünür. Yeni şekiller onaylı tasarım setinden değil, aynı renk ve boyutla bu oturumda çizildi; beğenilmezse Codex tasarımı değiştirebilir. Hâlâ kutu: uçak, helikopter, gemi, hangar, kontrol kulesi, stadyum, ambar vb. 20 tür.

### 17 Aralık 2026 • Arsa durumu ve şantiye aşamaları (Claude)
Dünya dosyasındaki arsa öğeleri artık sunucudaki kimliği (`g_x:land:<n>`) taşır (`plot` alanı). Unity'de `PlotView` büyüme bölgelerindeyken herkese açık `GET /api/construction/plots?hood=` cevabını 6 saniyede bir okur ve çizer: boş arsa düz kalır; proje sürerken aşamaya göre malzeme, kazıcı, mikser, demir, kalıp, vinç ve duvar görünür; çatıdan sonra yapının kabuğu yükselir; teslimde türüne uygun bitmiş bina (ev, daire, ofis, dükkân, depo, fabrika, otel...) durur. Sunucu sözleşmesi değişmedi. Test `PlotsShowTheirBuildStage` (sahte sunucu cevabıyla) geçti; `HudFits` ve bisiklet sınır testi de geçti. Denenmedi: gerçek bir projeyle canlı sunucuda aşama ilerlemesi; evin `development` düzeyine göre `ev_home_*` modelleri (bu veri yalnız giriş yapmış oyuncunun `/api/property` cevabında).

### 17 Aralık 2026 • Karakter seçenekleri (Claude)
`tools/design-review/accessories.py` (Blender) her beden için 21 parça çizer: 6 saç stili (topuz, at kuyruğu, kâkül, kıvırcık, uzun, dalgalı), 3 sakal/bıyık, 2 gözlük, 4 şapka, 2 çanta, 4 aksesuar; `acc_m.fbx` ve `acc_f.fbx` olarak `Resources/Characters` altında. Şekiller web istemcisindekilerin uyarlamasıdır, ölçüler bedenlerden ölçüldü. `Wardrobe.cs` parçaları baş veya göğüs kemiğine takar (animasyonla birlikte hareket eder), saç ve bıyık rengi seçilen saç rengiyle boyanır, kirli sakal ten ile saç arası; Tıraşlı seçeneği saçı kısa kesim rengine çeker; boy (0.94/1.06) ve vücut (0.92/1.12) ölçeği uygulanır. Sakal yalnız erkeklerde, üniformada şapkayı iş belirler, şapka varken topuz/at kuyruğu/kâkül/kıvırcık gizlenir. Test `ChosenLookShowsOnTheBody` (21 seçenek, boy/vücut, hareket) geçti. Denenmedi: gerçek oyuncu görünümüyle canlı sunucuda; yürüme/oturma animasyonlarında parçaların her pozda durması (yalnız ayakta ve konum değişimi bakıldı); yüz şekli, görünüm ve göz rengi bedene yansımıyor.

### 17 Aralık 2026 • Beş küçük meslek Unity'de (Claude)
Sözleşme (`contracts.ts`) artık kurye, berber, inşaat ve ofis durumunu ve market vardiyasının fiyat listesini de taşıyor (Unity sınıfları yeniden üretildi; üretici iç içe sınıfları doğru sırayla yazıyor). Dünya dışa aktarımı her mahalle için kurye teslim noktalarını ve şantiye depo/yerleştirme noktalarını, `config.json` iş kurallarını (berber kesimleri/aletleri, ofis belgeleri/klasörleri, malzemeler) yazar. `HudTrades.cs`: "Vardiya" paneli bulunduğun yere göre teklif sunar (market: raf, fiyat kontrolü, kurye; berber; ofis; sokakta şantiye) ve açık işin sıradaki adımını gösterir; kurye adresine ve şantiye deposuna/yerleştirme noktasına ışık direği çıkar. Her istek sunucuya gider, sıra/süre/ücret sunucuda. Hata kodları Türkçe açıklanır (yaş, yorgunluk, yanlış klasör, yanlış alet vb.).
Denendi (Play Mode, gerçek sunucu): berber (müşteri, kesim seçimi, 3 alet, ücret), ofis (3 belge, klasör, ücret), market raf düzenleme ×2 sonrası fiyat kontrolü (ücret), 18 yaş altı karakterin şantiye işinde açıklayıcı not. Denenmedi: kurye ve inşaat tam akışı (test karakterleri 18 yaş altı), kuryede başka mahalleye taşıma, gerçek telefonda dokunma.

### 17 Aralık 2026 • Kalan 20 kutu yapı modellendi (Claude)
`tools/design-review/landmarks.py` 20 türü daha çiziyor: uçak, pervaneli uçak, helikopter, bagaj arabası, kontrol kulesi, hangar, tanker, yük gemisi (konteynerli), tersane gövdesi (iskeleli), saç levha yığını, maden kulesi, konveyör, cüruf yığını, baraj duvarı, santral, trafo merkezi, kurutma ağları, hayvan ağılı, uzun peron, stadyum (kademeli tribün, çatı halkası, ışık direkleri). Hepsi 2500 üçgen sınırı altında; Unity ayak izine oranla ölçeklenir. Test: `HarbourAirportMineAndDamAreModelsNotBoxes` (5 sıra ekran görüntüsü). Denenmedi: gerçek mahallede yerinde görünüm (yalnız sıralı önizleme), gerçek telefonda performans.

### 17 Aralık 2026 • Ev gelişim modelleri (Claude)
Halka açık `GET /api/construction/plots` cevabına biten yapının `development` seviyesi (0-3) eklendi (`PlotStage.development`). Unity'de `PlotView.BuiltArt` müstakil evi seviyeye göre çizer: 0 `ev_home_basic`, 1-2 `ev_home_renewed`, 3 `ev_home_finished`; diğer türler eski modelinde kalır. Testler: `HousesShowHowFarTheyAreDeveloped`, `PlotsShowTheirBuildStage`, sunucuda contracting testi. Sınır: yalnız büyüme bölgelerindeki arsalarda; eski mahallelerdeki mülkler soyut stok olduğu için dünya binasına bağlı değil. Canlı sunucuda bir evi geliştirip Unity'de değişimi izlemedim.

### 17 Aralık 2026 • Kurye ve şantiye işleri yetişkin karakterle denendi (Claude)
Testler `BuildingSiteJobPaysAnAdult` ve `CourierDeliveryPaysAnAdult` (yalnız `PL_ADULT=1` ile koşar; koşucu özel test veritabanında karakteri 30 yaşına getirip `driving_b` ve `safety` belgelerini verir, çünkü gerçek oyunda bunlar eğitimle alınır). Kurye: markette iş al, dışarı çık, yeşil ışığa yürü, teslim et, ücret alındı. Şantiye: sunucu işi yalnız depoda başlatıyor; bu yüzden panel açıkken ve iş yokken depoda mavi ışık yanar, iş açılınca depo ve yerleştirme noktası sırayla gösterilir; 3 malzeme taşındı, ücret alındı. Denenmedi: başka mahalleye kurye adresi, gerçek telefonda dokunma, belgelerin oyun içi eğitimle alınması (Unity'de eğitim ekranı yok).

### 17 Aralık 2026 • Göz rengi ve yüz şekli (Claude)
`Wardrobe.Eye` göz rengini (kahverengi, yeşil, mavi, ela, gri) erkek bedende `Eye`, kadın bedende göz malzemesi olan `Brown` yuvasına boyar. `Wardrobe.FaceScale` yüz şeklini kafa kemiğinin ölçeğiyle verir: oval olduğu gibi, yuvarlak daha geniş ve alçak, köşeli geniş ve uzun; animasyon her karede kemikleri yazdığı için ölçek `LateUpdate`'te geri konur. Test `EyesAndFaceShapeShow` (renk, ölçek, ekran görüntüsü). Çocuk/genç ölçeği yapılmadı: oyuncular en az 16 yaşında ve yaş Unity'ye gönderilmiyor; "görünüm (yumuşak/belirgin)" seçeneği yansımıyor. Yüz şekli yalnız kafa ölçeğiyle yaklaşık; gerçek yüz modeli farkı yok.

### 17 Aralık 2026 • Eğitim paneli (Claude)
Menüye "Eğitim" eklendi (`HudEducation.cs`). Okul, üniversite, polis akademisi ve iş merkezi odalarında o binanın kursları listelenir (dünya dışa aktarımı `config.json`'a `education.courses` yazar): kayıt (ücret), ders başlat/bitir/vazgeç, sınav (soru soru, 3 şık, son cevapta otomatik gönderim), sınav sonucu ve alınan belgeler. Sunucu kampüsü, yaşı, ücreti, ders süresini, günlük hakkı ve cevapları kendisi denetler; Türkçe hata notları eklendi. Sunucu `EducationState`'e `progress` listesi ekledi (Unity JSON okuyucusu sözlük okumuyor). Test `SafetyCourseGivesTheCertificate`: İş Bulma Merkezi'nde iş güvenliği kursuna kayıt, 2 ders, sınav (doğru şıklar test veritabanından okundu), sertifika alındı. Denenmedi: diğer kurslar (lise, üniversite, ehliyet; aynı akış), gerçek telefonda dokunma, birden çok kurs aynı anda.

### 17 Aralık 2026 • Belgelerim listesi (Claude)
Eğitim panelinin üstünde "Belgelerim": sahip olunan belgelerin Türkçe adları (temel eğitim, sertifikalar, ehliyetler); kurs binasında olmasan da görünür. Adlar `config.json` `education.documents` içinde (sunucudaki `documentNames`). Test `SafetyCourseGivesTheCertificate` sertifikanın listede çıktığını da denetler.

### 17 Aralık 2026 • Tarayıcı eşitlik envanteri (Claude)
Kullanıcı kararıyla öncelik değişti: iPhone testi, Unity tarayıcı seviyesine gelince. Tarayıcıda test hesabı açılıp telefonun 27 uygulaması, meslek kataloğu (~110 meslek), ihtiyaçlar, beceriler, emlak, şirket, devlet, seçim, premium, ayarlar incelendi. Sonuç ve sıra `UNITY_WEB_FEATURE_PARITY.md`'de. Kod değişmedi. Not: test hesabı yerel geliştirme veritabanında açıldı (iki kayıt kullanıldı).
Güncelleme (aynı gün): kullanıcı V2.1 ana prompt metnini tam yapıştırdı; plan onunla karşılaştırıldı, `UNITY_WEB_FEATURE_PARITY.md` adıyla köke taşındı. Faz 6 açıkları (pasif çalışma, ortak görev, canlı yükseltme, PvP arenası) ve Faz 7 kapısı plana eklendi; Steam notu eklendi.

### 17 Aralık 2026 • Çapraz senaryo 1 (Claude)
`BrowserAndUnitySeeOneCharacterAndOneReward` geçti: aynı hesabın ikinci oturumu alışveriş yapar, Unity kendiliğinden yeni bakiyeyi ve hedef ilerlemesini görür, ödül bir kez ödenir, ikinci oturumdan tekrar talep `GOAL_CLAIMED`. `LocalLogin.SecondSession` yalnız yerel sunucuda çalışır. Gerçek tarayıcıyla denenmedi.

### 17 Aralık 2026 • Çapraz senaryo 2, kısmen (Claude)
`BrowserUpgradeChangesTheBuildingInUnity` (PL_HOUSE=1, test veritabanında büyüme bölgesi arsasına ev verilir): tarayıcı oturumu evi geliştirir, Unity canlı çizer. Bulunan hata: `PlotView` imzası `development` içermiyordu, yükseltilen bina yeniden çizilmiyordu → düzeltildi. Yeni: `PlayableBootstrap.Detached` (yalnız test). Açık: eski mahalle mülkleri ↔ dünya binası, 5 seviyeli çok oyunculu proje, ev dışı türler.

### 17 Aralık 2026 • Eski mahalle mülkleri dünya binasına bağlandı (Claude)
`propertyBuildingKinds` (game-config), dışa aktarıcı `property` kimliğini ilk uygun binaya yazar, Unity `OldHoodProperties` sahip/gelişim bilgisini okuyup binayı yükseltir. Test `DevelopedShopInAnOldHoodGrowsInUnity` geçti (PL_HOUSE=1). Büyüme bölgesindeki ev dışı türler de seviyeyle yükselir. Açık: `district` bağlı değil, modüler gerçek katlar, 5 seviyeli çok oyunculu proje.

### 17 Aralık 2026 • Çok oyunculu bina yükseltme projesi (Claude)
Migration 095, `start_upgrade`/`fund_upgrade`, `BUILDING_EVOLUTION_SYSTEM.md`, Unity 'Mülk' paneli, iki hesaplı test geçti; sunucu testleri (property, contracting, api, unity-contract, world-export) 24/24. Açık: modüler gerçek katlar, emek/malzeme katkısı, kapasite etkileri.

### 17 Aralık 2026 • Pasif çalışma + Unity 'İş' paneli (Claude)
Sunucu: `passiveWork` (her dakika, çevrimiçi + iş yerinde + açık vardiya → %25 oranında pasif saat; üst sınır vardiya 8 saat; çevrimdışı sayılmaz), migration 096, sunucu testi. Unity: `HudJob.cs` 'İş' paneli (belgesiz açık meslekler listesi, başvuru, vardiya aç/kapat, ayrıl, pasif saat göstergesi); test `PermanentProfessionIsAppliedForAndWorkedFromThePanel` geçti.
**Açık:** görev (minigame) akışı, terfi/kıdem ağacı, belgeli meslekler listesi, çıraklık/emeklilik ekranı Unity'de yok; pasif saatin Unity'de canlı artışı testte ölçülmedi (dakikalık sunucu adımı; yalnız sunucu testi var).

### 17 Aralık 2026 • Ortak görev (Claude)
Sunucu `coop.ts` (günlük görev, pay başı 4 birim, 10 sn bekleme, en az 2 oyuncu, ödül ₺10 kişi başı bir kez, ledger `coop_reward`, migration 097) + `tests/coop.test.ts`. Unity 'Ortak' paneli (`HudCoop.cs`); iki hesaplı canlı test `CoopTaskNeedsTwoPlayersAndPaysEachOnce` geçti. **Açık:** görev yeri/animasyonu yok (panel düğmesi), görev türü tek (depo boşaltma), arkadaş davet/eşleştirme yok (herkes herkesle).

### 17 Aralık 2026 • PvP test arenası (Claude)
Sunucu `arena.ts` + migration 098 + `tests/arena.test.ts`: 18+, gönüllü (aç/kabul/vazgeç/teslim), vuruş hasarını sunucu atar ve 2 sn bekleme uygular, istemci hasar gönderemez (şema reddeder), para kaybı yok, ödül hazineden bir kez, kaybeden 180 sn dinlenir (iş ve yeni maç kapalı), bekleyen/boşta maçlar kendiliğinden kapanır. Unity 'Arena' paneli (`HudArena.cs`); iki yetişkin hesaplı canlı test geçti; arena/ortak panelleri açıkken istemci daha sık yoklar. **Açık:** gerçek 3B arena odası/animasyon yok (V2.1'in 'ayrı oda' maddesi şimdilik ayrı maç kaydıyla karşılanıyor), takım maçı/silah yok.

### 17 Aralık 2026 • Eksik zorunlu dokümanlar (Claude)
Yazıldı: ARCHITECTURE_V2_1, MULTIPLAYER_COMPATIBILITY, UNITY_EDITOR_AUTOMATION, MOBILE_PERFORMANCE_REPORT (ölçüm yok, açıkça yazıldı), UNITY_THREEJS_COMPARISON (performans bölümü boş), MIGRATION_RISKS, DEVELOPMENT_PROGRESS, DECISION_LOG. UNITY_MIGRATION_PLAN durum satırı güncellendi.

### 18 Aralık 2026 • Meslek görev akışı Unity'de (Claude)
"İş" panelinde görev al/bırak, adım adım yürüme, mini oyunlar (seçmeli, sıralama, kare, para üstü), sıradaki unvan şartları, terfi başvurusu/geri çekme, belgelerin açtığı mesleklerin listelenmesi. Sunucu görev adımının adını ve yerini `duty` içinde gönderiyor, `applicable` listesi eklendi. Canlı test `DutyOfAProfessionIsDoneStepByStepFromThePanel` geçti. Düzeltilen iki gecikme: görev adımı ve yeni açılan panel verisi 15 sn'ye kadar geç geliyordu. Canlı testlerde ses kapalı.
**Denenmedi:** terfi başvurusu düğmesi, belgeli meslek listesi, mini oyun türlerinin tamamı (testte yalnız rastgele gelen tür oynandı).
