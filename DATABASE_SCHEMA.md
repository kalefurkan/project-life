# Veritabanı

`world_zones` tablosunun birincil anahtarı `id` alanıdır. `parent_id` aynı tabloya bağlanır. `revision` pozitif olmalıdır. SQL migration ve geliştirme seed komutları DEPLOYMENT.md dosyasındadır.

`002_accounts.sql` kullanıcı, karakter, oturum ve hesap denetim kayıtlarını ekler.

- `users` küçük harfe çevrilmiş benzersiz e-posta ve tuzlanmış parola özeti tutar.
- `sessions` kullanıcıya bağlı tek yönlü belirteç özeti ve son kullanma zamanı tutar.
- `characters` kullanıcı başına bir benzersiz karakter, adı, yaşı ve kıyafet kimliği tutar.
- `account_audit` kayıt, giriş, çıkış ve karakter oluşturma olaylarını kullanıcı kimliğiyle kaydeder.

`003_life.sql` karakter durumunu ve muhasebe defterini ekler. `life_state` bakiye, tokluk, su, enerji ve durum sürümünü tutar. `inventory_items` karakter ve ürün başına pozitif adet tutar. `ledger_accounts` karakter cüzdanlarını, hazineyi ve marketi içerir. Her `ledger_transfers` satırı eşit tutarlı iki zıt kaydı `ledger_entries` görünümüne yansıtır. `life_actions` başarılı değişiklikleri karakter ve istek kimliğiyle tekilleştirir. Karakter durumuna bağlı nesneler ve defter bağlantıları foreign key ile korunur. Vardiya ve bordro tabloları Faz 3 kapsamındadır.

`004_bank_work.sql` ilk banka hesabı için bakiyeyi ve bekleyen market işi için sunucu zamanını ekler. Defterde her karakterin banka hesabı `bank:<karakter kimliği>` ile tanımlanır. Bir banka veya iş hareketi, karakterin yaşam satırı kilitliyken defter, bakiye ve işlem kaydını birlikte değiştirir.

`005_market_shifts.sql` market vardiyasının ürün sırasını, yerleştirme ilerlemesini, başlangıç ve bitiş zamanını, kazanılan XP’yi ve ücret aktarımını saklar. Karakter başına tek açık vardiya indeksle korunur. Önceki zamanlayıcıdan kalan açık iş, tamamlanmamış raf vardiyasına taşınır. Eski ücret aktarımları defterde korunur.

`006_market_career.sql` vardiyaya görev türünü ve fiyat kontrolü için vardiya başındaki referans fiyatlarını ekler. Açık ve tamamlanmış önceki vardiyalar raf görevi olarak korunur. Rütbe saklanan toplam market XP’sinden hesaplanır.

`007_courier.sql` karaktere bağlı sipariş, atanmış adres, erken teslimat sınırı, teslim zamanı, XP ve muhasebe aktarımı kaydı ekler. Kısmi benzersiz indeks karakter başına tek açık sipariş uygular. Kurye XP’si cüzdan ve ihtiyaç değişimiyle aynı veritabanı işlemi içinde güncellenir.

`008_barber.sql` müşteri talebi, seçilen model, kayıtlı alet sırası, biten adım, sunucu süresi, ücret aktarımı ve berber XP’sini ekler. Karakter başına tek açık kesim vardır.

`009_construction.sql` malzeme sırasını, yerleştirilen adetleri, eldeki yükü, taşıma süresini, bitişi, XP’yi ve ücret aktarımını kaydeder. Karakter başına tek açık şantiye işi vardır.

`011_presence.sql` `character_positions` tablosunu ekler: karakter başına bölge, x, z, son kabul edilen sıra numarası, hız bütçesi ve son hareket zamanı. İstemci bu satırı yazamaz; yalnızca konum uç noktaları doğrulanmış hareketle günceller.

`012_companies.sql` şirket tablolarını ekler: `companies` (sahip, ad, tür, sektör, kendi defter hesabı `company:<id>` ve önbellekli bakiye), `job_listings`, `job_applications`, `company_staff` (karakter başına tek açık iş sözleşmesi), `payroll_records` (oyun günü başına bir satır, `unpaid` satırlar alacaktır) ve `company_actions` (istek tekrar koruması). Şirket adı büyük/küçük harf ve Türkçe i/ı farkı gözetilmeden tekildir. Defter neden listesine `company_capital`, `company_funding`, `company_withdrawal` ve `payroll` eklendi.

`018_character_foundations.sql`: `game_calendar`, `character_education`, `character_certificates`, `character_wardrobe`, `character_visits`, `character_quests`, `apprenticeships`, `pension_payments`; `characters.born_year` ve `retired_at`. Yaş `character_age()` ile hesaplanır.

`019_needs.sql`: `life_state` içine sağlık, hijyen, mutluluk, sosyallik, stres, motivasyon ve çalışma serisi; `need_activities` süren ve biten faaliyetler.

## 020_skills

`character_skills` (beceri XP’si), `skill_source_days` (iş dışı kazançların oyun günü sınırı), `study_sessions` (süren ve biten çalışmalar), `character_careers` (unvan, iş sayısı, son terfi başvurusu). Eski meslek XP’si becerilere, ulaşılmış market ve ofis unvanları kariyer kaydına aktarılır.

## 021_education

`course_enrolments` (kayıt, ödeme, ders sayısı, sınav sonucu), `course_lessons` (dersler ve oyun günü sınırı), `course_exams` (sınav kâğıdı; doğru cevaplar yalnızca sunucuda). Diplomalar `character_education`, sertifika ve lisanslar `character_certificates` içindedir. Deftere `tuition` nedeni, konumlara dört derslik eklendi. Kurye, şantiye ve direktörlükte çalışmış olanlara ilgili belge geçişte verildi.

## 022_professions

`profession_progress` (meslek başına XP, görev ve unvan), `profession_employments` (karakter başına tek açık iş), `profession_duties` (adımlı görev, oyun günü, ödeme transferi; karakter başına tek açık görev). Deftere `profession_work` nedeni, konumlara `w_` ile başlayan iş yerleri eklendi.

## 023_shifts

`profession_employments` sözleşme alanları (maaş, vardiya, prim, izin); `work_shifts` (gün başına tek vardiya veya izin, işlenen süre, ödeme); `profession_duties` vardiyaya bağlanır ve mini görevi saklar; `work_flags`, `mini_times` (denetim), `users.is_admin`, `admin_audit`. Deftere `paid_leave` nedeni eklendi.

## 024_careers

`profession_promotions` (terfi isteği, yöntem, işveren cevabı, gerekçe); `company_staff.rank`, `companies.auto_promotions`, `company_shifts.mistakes`, `staff_reviews` (günde tek not), `company_promotions` (istek, karar, yeni ücret). Mevcut çalışanların unvanı deneyimlerine göre taşınır.

## 025_business

`companies`: logo, kayıt numarası, ürün fiyatı, satış fiyatı, yönetilen şirket ve kapanış nedeni. Yeni tablolar: `company_licences`, `company_sites`, `company_vehicles`, `company_adverts`, `company_units`, `company_positions`, `company_deals`, `tenders`, `tender_bids`. `wage_guarantee` ve `tender_bonds` hesapları güvence fonunu ve ihale teminatlarını tutar.

## 026_vehicles

Defter neden listesine `vehicle_rental` eklendi. Araçların sokaktaki yeri yalnız oda belleğindedir.

## 027_neighbourhoods

`character_positions.zone` artık 30 mahalleyi kabul eder; `origin` iç mekâna hangi mahalleden girildiğini saklar. Yeri değişen odalardaki ve eski Ihlamur meydanındaki karakterler Çınar'a taşınır. Defter neden listesine `transit_fare` eklendi.

## 028_hood_locks

`characters.home_hood` doğum mahallesini saklar. `character_hoods` açılan mahalleleri ve nedenini (home, visited, growth, work) tutar; açılan mahalle bir daha kapanmaz. `courier_deliveries.hood` ve `construction_jobs.hood` işin hangi mahallede yapıldığını yazar.

## 029_hr_departments

`company_staff.department` ve `company_units.area` sekiz departmanı (hr, finance, production, marketing, sales, logistics, operations, it) ve `general`'ı kabul eder. `job_listings` ilanın koşullarını saklar: `hours` (morning, evening, night, part), `site` (şirketin iş yeri), `education` (istenen belge), `skill` ve `skill_level` (birlikte boş ya da dolu) ve en çok beş `benefits`.

## 030_economy

Defter nedenlerine `vat`, `income_tax`, `premium_purchase` eklendi. `premium_issuer` sistem hesabı premium paranın kaynağıdır; oyuncunun premium bakiyesi `premium:<karakter>` hesabındadır ve oyun parasıyla karışmaz. `premium_purchases` doğrulanmış satın almaları tutar; `(provider, receipt)` tekildir, aynı makbuz bir kez yazılır.

## 031_banking

Defter nedenlerine `bank_transfer`, `salary_account`, `term_deposit`, `term_deposit_return`, `deposit_interest`, `loan_disbursement`, `loan_repayment` eklendi. `life_state.salary_to_bank` açıkken ücretler cüzdandan bankaya aktarılır. `bank_term_deposits` vadeli hesapları tutar; ana para `term:<karakter>` hesabında bekler, vade dolunca faiziyle hazineden döner. `bank_loans` krediyi, günlük taksiti, ödeneni, gecikeni, zamanında ve geciken taksit sayısını tutar; karakter başına her türden bir açık kredi olabilir (`bank_loans_one_open`), ticari kredi bir şirkete bağlıdır.

## 032_property

Defter nedenlerine `property_purchase`, `property_sale`, `property_rent`, `property_upkeep`, `property_tax`, `property_development`, `property_build`, `property_permit`, `furniture_purchase` eklendi. Mülk stoku config'dedir (`propertyStock`, kimlik `<mahalle>:<tür>:<n>`); `properties` satırı mülk ilk alındığında yazılır ve satır kilidiyle (`FOR UPDATE`) el değiştirir. Sütunlar: sahip, geliştirme seviyesi (0–3), kullanım amacı, satış ve kira ilanı, kiracı ve son ödenen kira günü, bakım/vergi işlenen gün ve borcu, sürmekte olan inşaat. `properties_one_tenancy` bir oyuncuya bir kira sözleşmesi verir. `property_furniture` her oda yuvasına bir mobilya tutar. `bank_loans.property_id` konut kredisini mülke bağlar.

## 033_contracting
- `ledger_transfers.reason` yeni değerler: `construction_contract`, `construction_payment`, `construction_fee`, `construction_material`, `machine_purchase`, `machine_hire`, `construction_wage`. Yeni sistem hesabı `construction_escrow` (sözleşme bedeli teslime kadar burada).
- 034: `character_positions` bölge kontrolleri gelişim alanlarını (`g_`) kabul eder; mahalle içindeki sahipsiz eski arsa satırları silinir.
- `properties.reserved` (belediye ihalesindeki arsa satılmaz), `properties.parent_id` (bir bloğun daireleri).
- `tenders.kind` (`goods`|`build`), `tenders.property_id`, `tenders.build_type`; günlük tek ihale kuralı (gün, tür) çiftine taşındı.
- `company_machines` (şirketin iş makineleri), `construction_projects` (arsa, şirket, müşteri ya da ihale, yapı türü, boyut, bedel, durum, aşama 1–15, ilerleme, takvim; arsa başına tek açık proje), `construction_stock` (projenin malzemesi), `construction_hires` (aşama başına operatörlü makine), `construction_work` (oyuncunun süren iş birimi; kişi başına bir tane).

## 035_supply
- `company_goods` (şirket, mal, kalite 1–3 → adet), `company_good_prices` (şirketin mal başına satış fiyatı; satır yoksa satışta değil), `production_runs` (süren parti: girdiler alınmış, çıktı `ready_at`'te stoğa geçer), `supply_shipments` (her satış: satıcı şirket ya da NPC, alıcı şirket ya da karakter, taşıyıcı, çıkış/varış mahallesi, mal ve taşıma bedeli, amaç `input|shelf|furniture|site`), `supply_settings` (tek satır; `npc_share` boşsa otomatik).
- `ledger_transfers.reason` yeni değerler: `supply_purchase`, `supply_carry`.

## 036_government
- `government_offices` (makam → karakter; karakter başına tek makam `UNIQUE`; atayan yönetici). Satırı olmayan makamı NPC vekil tutar.
- `government_decisions` (yetki, değer, öneren makam ve karakter, durum `open|passed|rejected|expired`, bitiş zamanı; yetki başına tek açık öneri), `government_votes` (karar × onaylayan makam, onay/ret).

## Siyasi partiler (037)

`parties` kuruluş durumu, kimlik, program ve vaatleri tutar. `party_members` karakter başına tek üyeliği ve parti başına tek başkanı kısıtlar. `party_applications`, `party_nominees` ve `party_events` başvuru, adaylık ve etkinlik kayıtlarını saklar. Aday üyelikten ayrıldığında adaylık kaldırılır.

`party_ballots`, `party_electors` ve `party_votes` başkanlık oylamasını, açılışta sabitlenen seçmen listesini ve kişi başına tek oyu tutar. Zaman koşulları oyun takvimini kullanır. Yetkili işlem geçmişi `party_audit` tablosunda saklanır. Oy tercihi bu geçmişe kopyalanmaz. Parti kasası mevcut defterde `party:<uuid>` hesabıdır. Harç, bağış ve kampanya gideri çift taraflı hareket olarak kaydedilir.

`038_fictional_party_names.sql` eski katalog adlarını parti kimliğini koruyarak taşır ve yalnızca kurgusal Ardıçova adları için `parties_fictional_name_check` kısıtını ekler. Katalog değişikliklerini uygulama listesiyle birlikte migration üzerinden yap.

## Belediye seçim takvimi (039)

`municipal_election_calendar` dört belediyenin ortak ilk oy verme tarihini ve gerçek gün cinsinden döngüsünü saklar. Sunucu ilan ve oy verme tarihlerini bu kayıttan hesaplar.

`municipal_candidacies` (040), adayın kendi başvurusunu seçimin planlanan başlangıcı, makam, karakter ve parti üzerinden kaydeder. Her karakter bir dönemde bir kez başvurabilir. Her parti bir belediye için tek onaylı aday kaydedebilir.

`municipal_campaign_events` (041), kampanya etkinliği duyurularını aday ve seçim dönemiyle ilişkilendirir. Aday aynı dönem ve konuda bir kez duyuru yapabilir.

`municipal_vote_receipts` (042) seçim dönemi başına hesap katılımını, `municipal_vote_totals` ise aday başına toplam oyu saklar. Bir oy aynı işlem içinde her iki tabloya yansır. Seçmenin tercihine ait kayıt tutulmaz.

`municipal_election_results` (043) kapanmış seçimlerin belediye başına sonuçlarını ve adayların toplu oylarını saklar. Sunucu katılım ve toplam oy eşitliğini doğrular. Sonuçların yazılması ve makam devri tek veritabanı işlemi içinde gerçekleşir.

`municipal_council_nominations` ve `municipal_council_candidacies` (044) parti içi öneriyi ve adayın belediye meclisine döneme bağlı onaylı başvurusunu ayrı saklar.

045 numaralı migration meclis seçiminin katılım kayıtlarını ve aday toplamlarını başkanlık seçiminden ayrı tutar. `municipal_council_results` dönem bazında aday oylarını, seçilen üyeleri ve son sandalye eşiğindeki eşitliği kaydeder.

`parliament_election_calendar` (046) milletvekilliğinin başlangıç zamanını ve 60 gerçek günlük varsayılan döngüsünü belediye seçimlerinden bağımsız saklar.

`parliament_candidacies` (047) parti gösterimini, adayın dönem ve sandalye bazında onayladığı milletvekilliği başvurusuna bağlar.

`parliament_campaign_events` (048), milletvekilliği adayına ve seçim dönemine bağlı program konularındaki etkinlik duyurularını ayrı tutar.


## §22 ulusal seçimler ve parti oyları

049, devlet başkanlığı takvimini ve iki ulusal seçimin aday, oy katılımı, toplam ve sonuç tablolarını ekler. 050, parti başkanlığı oylarını katılım ve aday toplamına ayırır. Önceden saklanmış oy tercihleri bu toplamlar hesaplandıktan sonra kaldırılır. 051 meclis kampanya duyurularına, 052 seçilmiş makamların başlangıç zamanına ve aktif belediye meclisi üyeliğine, 053 düzenli parti seçim tarihine karşılık gelir.

`municipal_project_proposals` (054) belediyeye, mahalleye ve proje türüne bağlı öneriyi, öneren kişiyi ve kaymakamın inceleme kaydını saklar. Mahalle ve tür başına yalnızca bir açık öneri bulunabilir.

`municipal_budgets` ve `municipal_allocations` (055) belediye tavanı ile projeye ayrılan ödeneği ve mali onayın denetim kaydını tutar. Eşzamanlı onaylar belediye satırı kilidiyle sıralanır. Ödenek, muhasebe transferi değildir.

`tenders.municipal_allocation_id` (056), `municipal` türündeki ihaleyi tek bir onaylı proje ödeneğine bağlar. İhale tavanı yayımlanırken ödenekten alınır. Günlük tek ihale kuralı mal ve inşaat ihalelerinde devam eder.

`municipal_tender_work` (057) saha adımlarının sunucu başlama ve tamamlanma kayıtlarını tutar. Her adım bir kez tamamlanabilir. İhalede kabul eden kaymakam, zaman ve şirket ödeme transferinin kimliği saklanır.

`public_budget_limits` (058) ülke, il ve bakanlık tavanlarını tutar. Belediye tavanı proje ödenekleriyle personel taahhütlerini birlikte kapsar. Açık veya aktif kadro için tüm vardiya ücretleri, kapanan kadro için gerçekleşen ücretler hesaba katılır.

`public_administration`, `public_administration_votes` ve `public_budget_comments` (058) teklif, makam görevi, oylama ve bütçe görüşü kayıtlarını saklar. Belediye kadroları `municipal_vacancies` ve `municipal_applications` tablolarında tutulur. Aktif kadro ve aday başına tekillik kuralları ile satır kilitleri, eşzamanlı işe alım ve ödeme yarışlarını önler.

`fiscal_rate_changes` (059), onaylı kamu kaydına referansla yürürlük başlangıcını tutar. Oranlar baz puanla saklanır. Mülkün vadesi geçmiş vergisi bakım borcundan ayrıdır. Şirketin kurumlar vergisi imleci ve tahsil edilemeyen vergi tutarı bakiye ile aynı işlemde güncellenir. Yeni vergi ve ruhsat transferlerinde alıcı hazine olmak zorundadır. Kamu ihale bedelleri kişisel cüzdan ve banka hesaplarına gönderilemez.

060 göçü yeni park ve bağlantı yolu proje türlerini açar. Harita planına göre her proje türünün mahallede en çok bir uygun alanı vardır. Aynı alanda eşzamanlı teklif sunulması sunucuda engellenir. Önceki kayıt harcı hareketleri saklanır, yeni hareketler yalnızca hazineye gider.
- 066 (§31): `character_positions` ev odalarını (`apartment`, `house`, `villa`) kabul eder; yeni `place` sütunu karakterin hangi mülkün evinde olduğunu tutar (boş: başka yerde). `property_guests` sahip veya kiracının davet ettiği kişileri tutar; sahip ya da kiracı değişince tetikleyici (`property_guests_reset`) listeyi boşaltır.
- 067 (§31): `property_furniture` parçanın konumunu (`x`, `z`, çeyrek tur `rot`; boşsa oyun yer bulur), `properties` seçilen duvar rengi ve zemini (`wall_finish`, `floor_finish`) tutar. Evlerde her mobilya türünden bir tane olur (anahtar eşyanın kendisi); iş yerlerinde alan başına bir tane kalır.
- 068 (§31): `need_activities.kind` artık `sit` kabul eder (Otur: 6 sn, stres −8, enerji +2).
- 069 (§31): `property_fridge` evin buzdolabındaki yiyeceği tutar (ürün başına en çok 20). Mutfak dolabı olan evde sahip veya kiracı çantadan koyar, eve girebilen herkes yer.
- 070 (§32): `owned_vehicles` kişisel araçlar (plaka `PL nnnn`, satılınca `sold_at`); `bank_loans.vehicle_id` taşıt kredisini araca bağlar; defter nedenleri `vehicle_purchase`, `vehicle_resale`.

## §39 liste karşılıkları

| İstenen | Karşılığı |
| --- | --- |
| users, characters, character_skills/education/certificates, inventory_items, ledger_accounts, ledger_entries, job_listings, job_applications, work_shifts, payroll_records, companies, properties, construction_projects, parties, party_members, friendships | Aynı ya da aynıya yakın adlı tablolar |
| character_needs, wallets, bank_accounts | `life_state` sütunları ve `ledger_accounts` |
| transactions | `ledger_transfers` |
| loans | `bank_loans`; vadeli hesap `bank_term_deposits` |
| item_definitions, products, professions, ranks, requirements, company_departments/roles, production_recipes, tax_rules, cities, districts, construction_stages | Kodda katalog (`packages/game-config`, `world-system`); değişiklik sürümle yapılır |
| company_employees, employment_contracts | `company_staff`, `profession_employments` |
| property_ownership, rental_contracts, land_plots, buildings, building_interiors | `properties` (sahip, kiracı, kira), `property_furniture`, `property_fridge`, `property_guests` |
| construction_workers, production_orders, warehouses, market_listings, trade_orders | `construction_hires`, `production_runs`, `company_goods`, `company_good_prices`, `supply_shipments`, `company_deals` |
| vehicles, vehicle_ownership | `owned_vehicles`, `company_vehicles` |
| world_chunks, world_objects | `world_zones`; nesneler kodda |
| government_institutions/roles/budgets, elections ve adaylar/oylar/sonuçlar, laws, parliamentary_* | `government_*`, `municipal_*`, `parliament_*`, `presidency_*`, `party_*`, `public_administration*`, `fiscal_rate_changes` |
| tax_records | `ledger_transfers` (vergi nedenleri) ve `companies.corporate_tax_*` |
| messages | `private_messages`; oda sohbeti saklanmaz, yalnız rapor için |
| notifications, achievements | `notifications`, `character_achievements` (083) |
| quests | `character_quests`, `npc_requests` |
| premium_products, purchase_receipts, subscriptions | Ürün kataloğu kodda; `premium_purchases`, `membership_purchases`, `premium_members`, `premium_items` |
| reports, moderation_actions, audit_logs | `abuse_reports`, `character_mutes`, `admin_audit`, `account_audit`, `party_audit` |

Migration kaydı `schema_migrations` tablosundadır. 082 ile her foreign key'in o sütunla başlayan bir index'i vardır (`tests/database.test.ts` denetler).

## §40 yönetim

`users.admin_role`, `suspended_at`, `suspended_reason`, `erased_at`; `admin_audit.actor` (hesap silinse de kalır); `game_settings(key, value)`.


## §41 harita editörü

`map_drafts(zone, layer)`: mahalle başına tek taslak. `map_versions(zone, version, layer, published_by, published_at)`: yayınlanan katmanlar; en yüksek sürüm geçerlidir.

## §42 güvenlik

`account_origins(user_id, ip_hash, created_at)`: hesabın açıldığı ağın anahtarlı özeti, 30 gün sonra silinir. `server_secrets`: özet anahtarı; API'den sunulmaz.

## §43

`push_tokens(token, user_id, platform, created_at)`: cihaz jetonları, hesap başına en çok 5.
