import {t,t as tt} from './i18n';
import {lazy,Suspense,useEffect,useRef,useState,type FormEvent} from 'react';
import {ageMilestones,brand,characterChoices,documentNames,outfits,rules,starterProfile,topColor} from '@life/game-config';
import type {AccountSession} from '@life/shared';
import {hairs,irises,skins} from './art/look';
import {Icon,type IconName} from './icons';

const CharacterPreview=lazy(()=>import('./character-preview'));
type ChoiceKey=keyof typeof characterChoices;
const tabs:{id:string;label:string;icon:IconName;keys:readonly ChoiceKey[]}[]=[
  {id:'face',label:'Yüz',icon:'face',keys:['faceModel','face','skin','eyes','appearance','glasses']},
  {id:'hair',label:'Saç',icon:'hair',keys:['hair','hairColor','beard']},
  {id:'body',label:'Vücut',icon:'body',keys:['height','build']},
  {id:'outfit',label:'Kıyafet',icon:'shirt',keys:['hat','bag','accessory']},
  {id:'story',label:'Hikâye',icon:'story',keys:['background']},
];
const defaultLook:Record<string,string>=Object.fromEntries(Object.entries(characterChoices).map(([key,choice])=>[key,choice.options[0]]));

const messages:Record<string,string>={
  AGE_GROUP:'Arkadaşlık ve özel mesaj yalnızca aynı yaş grubu arasında olur.',FRIEND_LIMIT:'Arkadaşlık sınırına ulaştın.',NOT_FRIENDS:'Özel mesaj yalnızca arkadaşlar arasında yazılır.',MUTED:'Hakkındaki şikâyetler nedeniyle bir süre mesaj gönderemezsin.',PHRASES_ONLY:'18 yaşından küçük karakterler yalnızca hazır mesaj gönderebilir.',PERSONAL_DATA:'Kişisel bilgi içeren mesaj gönderilemez.',TOO_FAST:'Biraz bekleyip tekrar gönder.',NOT_SENT:'Mesaj gönderilemedi.',
  GROUP_LIMIT:'En çok üç grup kurabilirsin.',GROUP_NAME:'Grup adı 3–30 karakter olmalı ve kişisel bilgi içermemeli.',NO_SUCH_GROUP:'Bu grup bulunamadı.',GROUP_FULL:'Grup dolu.',
  EVENT_LIMIT:'Aynı anda tek etkinlik düzenleyebilirsin.',EVENT_PLACE:'Bu yerde ya da saatte etkinlik kurulamaz.',EVENT_TITLE:'Başlık 3–40 karakter olmalı ve kişisel bilgi içermemeli.',NO_SUCH_EVENT:'Bu etkinlik artık yok.',EVENT_EARLY:'Etkinlik henüz başlamadı.',WRONG_PLACE_EVENT:'Etkinlik yerine gitmelisin.',
  NO_SUCH_PLAYER:'Bu oyuncu bulunamadı.',REPORT_LIMIT:'Bugünlük şikâyet sınırına ulaştın.',ALREADY_REPORTED:'Bu oyuncuyu zaten şikâyet ettin; yönetici bakacak.',REPORT_CLOSED:'Bu şikâyet zaten sonuçlanmış.',
  SHIFT_ACTIVE:'Zaten açık bir vardiyan var.',
  SHIFT_DAY_DONE:'Bugünün ücreti zaten bordroya işlendi.',
  SWITCHED_OFF:'Bu seçenek yönetim tarafından şu an kapalı.',
  ACCOUNT_SUSPENDED:'Bu hesap askıya alınmış.',
  SHIFT_CHANGED:'Vardiya adımı değişti. Paneli kontrol et.',
  SHIFT_EARLY:'Kayıt henüz hazır değil.',
  SHIFT_WRONG_FOLDER:'Bu kayıt için başka bir klasör seç.',
  COMPANY_STOCK_FULL:'Yeni üretim için depoda yeterli yer yok.',
  COMPANY_STOCK_EMPTY:'Satılacak paket yok.',
  COMPANY_DEMAND_FILLED:'Mahallenin bugünkü talebi karşılandı.',
  PRODUCTION_FUNDS_LOW:'Ücret rezervi ayrıldıktan sonra üretim için yeterli para kalmıyor.',
  COMPANY_BALANCE_LIMIT:'Şirket hesabı bakiye sınırına ulaştı.',
  COMPANY_FORBIDDEN:'Bu işlem senin departmanının yetkisinde değil.',
  LISTING_EDUCATION:'Bu ilan, sende olmayan bir eğitim belgesi istiyor.',
  LISTING_SKILL:'Bu ilanın istediği beceri seviyesine henüz ulaşmadın.',
  INVALID_COMPANY_ROLE:'Genel departmana yalnızca çalışan rolü atanabilir.',
  INVALID_INPUT:'Alanları kontrol edip tekrar dene.',
  INVALID_CREDENTIALS:'E-posta veya parola yanlış.',
  EMAIL_IN_USE:'Bu e-posta zaten kayıtlı. Giriş yapabilirsin.',
  INVALID_NAME:'Karakterin adını ve soyadını harflerle yaz.',
  TRY_LATER:'Çok fazla deneme yapıldı. Bir dakika sonra tekrar dene.',
  SERVICE_ERROR:'Hesap servisine ulaşılamadı. Tekrar dene.',
  SIGN_IN:'Oturumun sona erdi. Yeniden giriş yap.',
  CHARACTER_REQUIRED:'Önce karakterini oluştur.',
  INSUFFICIENT_FUNDS:'Bunun için yeterli oyun paran yok.',
  ITEM_MISSING:'Bu ürün çantanda bulunmuyor.',
  NEEDS_FULL:'Bunun etkilediği ihtiyaçlar zaten dolu.',
  ACTION_CONFLICT:'İşlem kimliği başka bir işlemde kullanıldı.',
  CONSTRUCTION_ACTIVE:'Önce açık şantiye işini tamamla.',
  CONSTRUCTION_MISSING:'Bu şantiye işi artık açık değil.',
  CONSTRUCTION_MATERIAL:'Bu adımda başka bir malzeme gerekiyor.',
  CONSTRUCTION_CARRYING:'Önce taşıdığın malzemeyi bırak.',
  CONSTRUCTION_PICK_FIRST:'Önce depodan malzemeyi al.',
  CONSTRUCTION_EARLY:'Malzemeyi bırakmak için taşıma süresini tamamla.',
  OFFICE_ACTIVE:'Önce açık ofis vardiyanı tamamla.',
  OFFICE_MISSING:'Bu ofis vardiyası artık açık değil.',
  OFFICE_RANK_REQUIRED:'Arşiv görevi için Ofis çalışanı rütbesine ulaş.',
  OFFICE_DOCUMENT:'Sıradaki belge farklı. Görev durumu yenilendi.',
  OFFICE_FOLDER:'Bu belge için başka bir klasör seç.',
  OFFICE_INCOMPLETE:'Ücreti almak için tüm belgeleri sınıflandır.',
  OFFICE_EARLY:'Vardiya süresi henüz dolmadı.',
  BARBER_ACTIVE:'Önce açık saç kesimini tamamla.',
  BARBER_MISSING:'Bu müşteri talebi artık açık değil.',
  BARBER_WRONG_STYLE:'Seçtiğin model müşterinin isteğiyle eşleşmiyor.',
  BARBER_STYLE_SET:'Bu talep için model zaten seçildi.',
  BARBER_STYLE_REQUIRED:'İşleme başlamadan önce müşterinin istediği modeli seç.',
  BARBER_WRONG_TOOL:'Bu aşama için başka bir alet seç.',
  BARBER_STEPS_DONE:'Kesim aşamaları zaten tamamlandı.',
  BARBER_STEPS_REQUIRED:'Ücreti almak için kesimin tüm aşamalarını tamamla.',
  BARBER_EARLY:'Kesim süresi henüz dolmadı.',
  DELIVERY_ACTIVE:'Önce elindeki paketi teslim et.',
  DELIVERY_MISSING:'Bu sipariş artık açık değil.',
  DELIVERY_ADDRESS:'Paket farklı bir adrese ait.',
  DELIVERY_EARLY:'Paket henüz teslim edilemez.',
  WORK_ACTIVE:'Zaten devam eden bir raf düzenleme işin var.',
  DETAINED:'Gözaltındasın; süre dolana kadar çalışamazsın.',
  WORK_MISSING:'Önce raf düzenleme işini başlat.',
  WORK_EARLY:'Raf düzenleme süresi henüz dolmadı.',
  WORK_RANK_REQUIRED:'Fiyat kontrolü için önce raf düzenleme görevleriyle deneyim kazan.',
  WORK_TASK_MISMATCH:'Bu işlem açık vardiyadaki göreve ait değil.',
  WRONG_PRICE:'Etiket katalog fiyatıyla eşleşmiyor. Başka bir etiket seç.',
  WRONG_SHELF:'Bu ürün başka bir rafa ait. Rafı tekrar seç.',
  STOCK_CHANGED:'Sıradaki ürün değişti. Görev durumu güncellendi.',
  STOCK_INCOMPLETE:'Ücret almak için önce tüm ürünleri kontrol et.',
  LICENCE_REQUIRED:'Kuryelik için sürücü belgesi gerekiyor. İş Bulma Merkezi’ndeki sürücü kursundan alabilirsin.',
  SAFETY_REQUIRED:'Şantiye için iş güvenliği sertifikası gerekiyor. İş Bulma Merkezi’ndeki kurstan alabilirsin.',
  DOCUMENT_REQUIRED:'Bu unvan için gereken belgen yok. Eğitim panelinden bakabilirsin.',
  STAFF_DOCUMENT:'Direktör olmak için işletme diploması veya yöneticilik sertifikası gerekiyor.',
  COURSE_DONE:'Bu eğitimin belgesi zaten sende.',COURSE_NEEDS:'Bu eğitim için önce gereken belge veya deneyimi tamamla.',COURSE_MISSING:'Önce bu eğitime kaydol.',
  LESSON_ACTIVE:'Önce süren dersi bitir.',LESSON_MISSING:'Bu ders artık sürmüyor.',LESSON_EARLY:'Ders henüz bitmedi.',LESSON_DAY_FULL:'Bu eğitimin bugünkü dersleri bitti. Yarın devam et.',
  LESSONS_LEFT:'Sınavdan önce kalan dersleri tamamla.',LESSONS_DONE:'Dersler tamam. Sınava girebilirsin.',EXAM_ACTIVE:'Önce açık sınavını bitir.',EXAM_MISSING:'Bu sınav artık açık değil.',
  SKILL_REQUIRED:'Bu görev için gereken beceri seviyen henüz yeterli değil.',
  STAFF_SKILL:'Bu kişinin becerileri bu görev için yeterli değil. Operasyon sorumlusu: Yönetim 2, İK sorumlusu: İletişim 2, direktör: Liderlik 3 ve Yönetim 3.',
  STUDY_ACTIVE:'Önce süren beceri çalışmasını bitir.',STUDY_LIMIT:'Bu beceriyi kendi kendine daha ileri götüremezsin.',
  STUDY_TIRED:'Çalışmak için daha fazla enerji gerekiyor.',STUDY_MISSING:'Bu çalışma artık sürmüyor.',STUDY_EARLY:'Çalışma henüz bitmedi.',
  PROMOTION_AUTO:'Bu unvan koşullar tamamlanınca kendiliğinden verilir.',PROMOTION_PENDING:'Terfi isteğin zaten değerlendiriliyor.',PROMOTION_MISSING:'Bu terfi isteği artık yok.',PROMOTION_TOMORROW:'İsteğin reddedildi. Bir sonraki oyun gününde yeniden isteyebilirsin.',
  REVIEW_DONE:'Bu çalışanı bugün zaten değerlendirdin.',REVIEW_NO_WORK:'Değerlendirme için çalışanın en az bir vardiya tamamlaması gerekir.',
  PROMOTION_TOP:'Bu meslekte en yüksek unvandasın.',PROMOTION_WAIT:'Yeniden başvurmak için birkaç iş daha tamamla.',PROMOTION_UNQUALIFIED:'Terfi için deneyimin veya yeterliliğin henüz yetmiyor.',
  NEEDS_LOW:'Bu işe başlamak için daha fazla tokluk, su veya enerji gerekiyor.',
  HOOD_LOCKED:'Bu işin yapıldığı mahalle sana henüz kapalı. Haritada ne gerektiğini gör.',JOB_EXISTS:'Önce şimdiki işinden ayrıl.',JOB_NEEDS:'Bu mesleğin koşulları henüz tamam değil.',TRACK_LOCKED:'Bu kariyer hattı için gereken belge sende yok.',TRACK_LOWER:'Yalnız daha üst bir hatta geçebilirsin.',JOB_MISSING:'Önce bir işe girmelisin.',
  ELECTION_REQUIRED:'Bu göreve yalnızca seçimle gelinir.',APPOINTMENT_REQUIRED:'Bu göreve yalnızca atamayla gelinir.',
  DUTY_ACTIVE:'Önce süren meslek görevini bitir veya bırak.',DUTY_MISSING:'Bu görev artık sürmüyor.',DUTY_ORDER:'Görevin adımlarını sırayla yap.',DUTY_EARLY:'Bu adım henüz bitmedi.',
  SHIFT_OPEN:'Önce vardiyanı bitir.',SHIFT_DONE:'Bugünkü vardiyanı yaptın veya izin kullandın. Yarın yeniden gel.',SHIFT_CLOSED:'Önce vardiyaya başla.',SHIFT_UNKNOWN:'Bu meslekte böyle bir vardiya yok.',
  LEAVE_NOT_READY:'İzin hakkın şu an kullanılamaz.',DUTY_PAUSE:'Kısa bir mola ver. Sıradaki görev birazdan gelir.',MINI_MISSING:'Önce görevi aç.',
  DUTY_DAY_FULL:'Bu vardiyanın görevlerini bitirdin.',OFF_HOURS:'Şu an çalışma saati değil. Saatleri meslek sayfasında görebilirsin.',
  WRONG_PLACE:'Bu işlem için görevin geçtiği yerde olmalısın.',
  TOO_YOUNG:'Karakterinin yaşı bunun için yetmiyor.',
  COMPANY_FUNDS_LOW:'Ücret rezervi ayrıldıktan sonra şirket hesabında bunun için yeterli para kalmıyor.',
  OFFICE_NONE:'Bir devlet makamın yok.',POWER_UNKNOWN:'Bilinmeyen yetki.',POWER_NOT_HELD:'Makamının bu yetkisi yok.',POWER_BOUNDS:'Değer bu yetkinin sınırları dışında.',
  DECISION_OPEN:'Bu konuda onay bekleyen bir öneri zaten var.',DECISION_UNKNOWN:'Karar bulunamadı.',DECISION_CLOSED:'Bu karar artık oylanamaz.',VOTE_NOT_ALLOWED:'Makamının bu kararda oyu yok.',VOTE_CAST:'Bu karara oyunu zaten verdin.',
  PUBLIC_PERMISSION:'Bu kamu işlemi için mevcut makamın veya görevin yetkili değil.',
  PUBLIC_DUTY_LIMIT:'Bakanlık açık kurumsal görev sınırına ulaştı.',
  PUBLIC_TARGET:'Bu kamu işlemi için geçerli bir hedef seç.',
  PUBLIC_RECORD_CLOSED:'Kamu kaydı artık bu işleme açık değil.',
  PUBLIC_BUDGET_LIMIT:'Tutar mevcut taahhütleri veya üst bütçe sınırını karşılamıyor.',
  MUNICIPAL_VACANCY_EXISTS:'Bu belediye kadrosunda açık ilan veya çalışan var.',
  MUNICIPAL_VACANCY_CLOSED:'Belediye kadrosu bu işleme açık değil.',
  MUNICIPAL_APPLICANT_UNAVAILABLE:'Aday başvurmamış veya başka bir belediye görevinde çalışıyor.',
  MUNICIPAL_SHIFT_LOCATION:'Vardiya için işin bağlı olduğu ilçenin açık alanına git.',
  MUNICIPAL_SHIFT_ACTIVE:'Devam eden vardiya sırasında kadro kapatılamaz.',
  MUNICIPAL_SHIFT_PAID:'Bu oyun gününün belediye vardiyası tamamlandı.',
  MUNICIPAL_TENDER_NEEDS_ALLOCATION:'İhale yayımlamak için onaylı ödenek gerekiyor.',
  MUNICIPAL_NEW_SITE_UNAVAILABLE:'Bu mahallede proje için uygun boş alan yok.',
  PUBLIC_FACILITY_SITE:'Seçilen mahallede bu türde bir kamu tesisi yok.',
  MUNICIPAL_WORK_SITE:'İşlem için proje mahallesindeki çalışma noktasına git.',
  MUNICIPAL_WORK_PERMISSION:'Yalnızca yüklenici şirketin sahibi ve çalışanları saha işi yapabilir.',
  MUNICIPAL_WORK_COMPLETE:'Tüm saha adımları tamamlandı.',
  MUNICIPAL_WORK_INCOMPLETE:'Teslim kabulü için tüm saha adımları tamamlanmalı.',
  MUNICIPAL_ACCEPT_PERMISSION:'Teslimi, yüklenicide çalışmamış yetkili kaymakam kabul edebilir.',
  MUNICIPAL_TENDER_EXISTS:'Bu ödenek için ihale zaten yayımlandı.',
  MUNICIPAL_BUDGET_PERMISSION:'Bu ödenek işlemi için yetkin yok.',
  MUNICIPAL_BUDGET_LIMIT:'İstenen tutar belediyenin kullanılabilir ödeneğini aşıyor.',
  MUNICIPAL_PROJECT_NOT_REVIEWED:'Ödenek için projenin ön incelemesi tamamlanmalı.',
  MUNICIPAL_ALLOCATION_EXISTS:'Bu proje için bekleyen veya onaylanmış bir teklif var.',
  MUNICIPAL_ALLOCATION_CLOSED:'Bu ödenek teklifi artık karara açık değil.',
  PROJECT_WRONG_DISTRICT:'Yalnızca yönettiğin belediyenin mahalleleri için öneri sunabilirsin.',
  PROJECT_ALREADY_SUBMITTED:'Bu mahalle ve proje türü için açık bir öneri var.',
  PROJECT_REVIEW_CLOSED:'Bu öneri artık incelemeye açık değil.',
  PROJECT_REVIEW_PERMISSION:'Yalnızca ilgili ilçenin kaymakamı bu öneriyi inceleyebilir.',
  OFFICE_UNKNOWN:'Bilinmeyen makam.',CHARACTER_UNKNOWN:'Bu adda bir karakter yok.',OFFICE_HELD:'Bu karakterin zaten bir makamı var.',OFFICE_ELECTED_TERM:'Bu belediyede seçim dönemi yürürlükte.',
  INPUT_MISSING:'Bunun için depoda yeterli girdi yok.',GOOD_NOT_MADE_HERE:'Şirketin sektörü ya da tesisleri bu malı üretemez.',LABOR_SHORT:'Bu üretim için yeterli çalışan yok.',
  RUN_OPEN:'Bu mal için süren bir üretim var.',STORE_FULL:'Depoda bu kadar yer yok.',GOOD_NOT_USED:'Şirket bu malı kullanmıyor ya da satmıyor.',
  GOOD_UNKNOWN:'Bilinmeyen mal.',
  COMPANY_CANNOT_PAY:'Şirket hesabında bu vardiyanın ücreti yok. Şirket sahibi para yatırınca çalışabilirsin.',
  COMPANY_SECTOR:'Bu şirket türü başka bir sektörde çalışır.',COMPANY_SITE:'Bu iş yeri sektörüne uygun değil.',COMPANY_DOCUMENT:'Bu şirket için gereken belge sende yok.',CAPITAL_LOW:'Sermaye bu şirket türü için yetmiyor.',COMPANY_TOP_FORM:'Bu şirketin türü değiştirilemez.',
  HOLDING_HAS_COMPANIES:'Önce holdinge bağlı şirketleri sat veya kapat.',WAGE_SHIFT_OPEN:'Çalışanın açık vardiyası varken ücreti düşürülemez.',
  POSITION_LIMIT:'Pozisyon sınırına ulaştın.',POSITION_EXISTS:'Bu pozisyon zaten var.',POSITION_MISSING:'Bu pozisyon artık yok.',UNIT_LIMIT:'Departman sınırına ulaştın.',UNIT_EXISTS:'Bu departman zaten var.',UNIT_MISSING:'Bu departman artık yok.',
  PRICE_RANGE:'Fiyat izin verilen sınırların dışında.',BRANCH_LIMIT:'Bu şirket türü daha fazla şube açamaz.',BRANCH_EXISTS:'Şirketin burada zaten bir yeri var.',MAIN_SITE:'Merkez kapatılamaz.',PROPERTY_OWNED:'Bu mülk zaten şirketin.',PROPERTY_MISSING:'Bu mülk şirketin değil.',
  VEHICLE_DRIVER:'Sende veya bir çalışanında bu araç için ehliyet olmalı.',VEHICLE_LIMIT:'Araç sınırına ulaştın.',VEHICLE_MISSING:'Bu araç artık şirkette değil.',ADVERT_RUNNING:'Önce süren reklamın bitmesini bekle.',
  DEAL_PARTNER:'Bu şirketle anlaşma yapılamaz.',DEAL_LIMIT:'Bekleyen teklif sınırına ulaştın.',DEAL_MISSING:'Bu teklif artık geçerli değil.',DEAL_STOCK:'Satıcının yeterli malı yok.',DEAL_ROOM:'Alıcının deposunda yer yok.',DEAL_FUNDS:'Alıcının hesabında yeterli para yok.',
  TENDER_CLOSED:'Bu ihale artık açık değil.',TENDER_MAX:'Teklif tavan fiyatı aşıyor.',TENDER_BID_DONE:'Bu ihaleye zaten teklif verdin.',TENDER_STOCK:'Teslim için yeterli mal yok.',
  ASKING_HIGH:'Bu fiyat şirketin değerine göre çok yüksek.',SALE_MISSING:'Bu şirket artık bu fiyata satılık değil.',
  COMPANY_EXISTS:'Zaten bir şirketin var.',
  NAME_TAKEN:'Bu şirket adı kullanılıyor.',
  EMPLOYED:'Önce işinden ayrılmalısın.',
  COMPANY_REQUIRED:'Bu işlem için bir şirketin olmalı.',
  RESERVE_REQUIRED:'Bu tutar ücret rezervi olarak şirkette kalmalı.',
  RESERVE_LOW:'Şirket hesabında bu kişi için yeterli ücret rezervi yok. Önce şirkete para yatır.',
  LISTING_LIMIT:'Açık ilan sınırına ulaştın. Birini kapat.',
  LISTING_MISSING:'Bu ilan artık açık değil.',
  LISTING_FULL:'Bu ilanın kontenjanı doldu.',
  OWN_COMPANY:'Kendi şirketinin ilanına başvuramazsın.',
  APPLICATION_LIMIT:'Bekleyen başvuru sınırına ulaştın.',
  ALREADY_APPLIED:'Bu ilana zaten başvurdun.',
  APPLICATION_MISSING:'Bu başvuru artık bekleyen durumda değil.',
  ALREADY_EMPLOYED:'Aday başka bir yerde çalışıyor.',
  APPLICANT_IS_OWNER:'Aday kendi şirketini yönetiyor.',
  STAFF_LIMIT:'Çalışan sınırına ulaştın.',
  STAFF_MISSING:'Bu çalışan artık şirkette değil.',
  NOT_EMPLOYED:'Şu an bir işte çalışmıyorsun.',
  INVALID_TITLE:'Pozisyon adını harf ve rakamlarla yaz.',
  ACTIVITY_ACTIVE:'Önce süren faaliyeti bitir.',
  ACTIVITY_MISSING:'Bu faaliyet artık açık değil.',
  ACTIVITY_EARLY:'Faaliyet henüz bitmedi.',
  HEALTH_LOW:'Sağlığın düşük. Önce spor yap veya uyu.',
  HYGIENE_LOW:'Hijyenin düşük. Önce duş al.',
  STRESS_HIGH:'Stresin çok yüksek. Önce dinlen veya uyu.',
  CLOTHES_MISSING:'Bu kıyafet gardırobunda yok.',
  QUEST_OPEN:'Bu görev henüz tamamlanmadı.',
  APPRENTICESHIP_TAKEN:'Zaten bir çıraklık seçtin.',
  APPRENTICESHIP_MISSING:'Önce bir çıraklık seç.',
  APPRENTICESHIP_OPEN:'Belge için kalan görevleri tamamla.',
  TOO_OLD:'Çıraklığa 18 yaşından önce başlanır.',
  RETIRED:'Emeklisin. Çalışmak için profilinden çalışmaya dön.',
  RETIRE_BUSY:'Emekli olmadan önce açık işini tamamla ve şirketten ayrıl.',
  NOT_RETIRED:'Emekli maaşı için önce emekli olmalısın.',
  STAFF_TOO_YOUNG:'Sorumlu en az 18, direktör en az 25 yaşında olmalı.',
  WALLET_LIMIT:'Cüzdan sınırına ulaştın.',
  BANK_ACCOUNT_UNKNOWN:'Bu hesap numarası bulunamadı.',
  BANK_SELF:'Kendi hesabına transfer yapamazsın.',
  BANK_DAILY_LIMIT:'Bugünkü transfer sınırına ulaştın.',
  BANK_RECIPIENT_LIMIT:'Alıcının hesabı bakiye sınırında.',
  DEPOSIT_TOO_SMALL:'Vadeli hesap için tutar çok düşük.',
  DEPOSIT_LIMIT:'Aynı anda en fazla 3 vadeli hesabın olabilir.',
  LOAN_CLOSED:'Bu kredi türü henüz açılmadı.',VEHICLE_AWAY:'Doldurmak için aracı bir otoparka getir.',SERVICE_EARLY:'Bu aracın bakımı henüz gelmedi.',TANK_FULL:'Depo zaten dolu.',LOAN_VIA_GALLERY:'Taşıt kredisi araç alırken galeriden kullanılır.',VEHICLE_FINANCED:'Kredisi bitmeyen araç satılamaz.',
  LOAN_TERM:'Bu vade bu kredi için sunulmuyor.',
  LOAN_TOO_SMALL:'Kredi tutarı çok düşük.',
  LOAN_OPEN:'Bu türde açık bir kredin zaten var.',
  LOAN_SCORE:'Kredi notun yeni kredi için yeterli değil.',
  PREMIUM_REQUIRED:'Bu, Premium mağazadan yıldızla alınır.',STARS_SHORT:'Yıldızın yetmiyor.',REQUEST_IN_PROGRESS:'İşlemin hâlâ sürüyor; biraz sonra yeniden dene.',REQUEST_ID_REUSED:'İstek tekrarlandı; yeniden dene.',NPC_LIMIT:'En fazla bu kadar NPC çalışan alabilirsin.',REQUEST_MISSING:'Bu istek artık geçerli değil.',REQUEST_ITEMS:'İstenen ürün çantanda yok; marketten alıp dön.',REQUEST_PLACE:'Önce istenen mahalleye git.',PREMIUM_NOT_RESALABLE:'Yıldızla alınan araç oyun parasına satılmaz.',STORE_CLOSED:'Mağaza şu an kapalı.',RECEIPT_REFUSED:'Satın alma doğrulanamadı.',
  LOAN_LIMIT:'Tutar kredi limitini aşıyor. Limit gelirine ve gecikmiş taksitlerine bağlı.',
  LOAN_MISSING:'Kredi bulunamadı.',
  COMPANY_MISSING:'Ticari kredi için açık bir şirketin olmalı.',
  LOAN_VIA_PROPERTY:'Konut kredisi mülk satın alırken Tapu ekranından kullanılır.',
  PROPERTY_UNKNOWN:'Bu mülk kayıtlı değil.',
  PROPERTY_OWN:'Bu mülk zaten senin.',
  PROPERTY_NOT_FOR_SALE:'Bu mülk satışta değil.',
  PROPERTY_NOT_OWNER:'Bu mülk senin değil.',
  FRIDGE_MISSING:'Önce bir mutfak dolabı al.',FRIDGE_FULL:'Buzdolabı dolu.',
  PROPERTY_NOT_HOME:'Yalnız daire, ev ve villaya davetli çağrılabilir.',
  GUEST_LIVES_HERE:'Bu kişi zaten bu evde oturuyor.',GUEST_LIMIT:'Davetli sınırına ulaştın.',HOME_CLOSED:'Bu eve girme iznin yok.',
  PROPERTY_MORTGAGED:'Konut kredisi kapanmadan mülk satılamaz.',
  PROPERTY_ARREARS:'Önce ödenmemiş bakım ve vergiyi kapat.',
  PROPERTY_RENTED:'Mülkte kiracı varken bu işlem yapılamaz.',
  PROPERTY_BUILDING:'İnşaat sürüyor.',
  PROPERTY_NOT_FOR_RENT:'Bu mülk kiralık değil.',
  PROPERTY_DEVELOP:'Bu mülk geliştirilemez.',
  PROPERTY_MAX_LEVEL:'Bina en yüksek geliştirme seviyesinde.',
  PROPERTY_USE:'Bu kullanım amacı bu mülk için uygun değil.',
  RENT_TOO_HIGH:'Kira, taban kiranın üç katını geçemez.',
  LEASE_MISSING:'Açık kira sözleşmesi yok.',
  TENANCY_OPEN:'Aynı anda yalnız bir mülk kiralayabilirsin.',
  BUILD_NOT_LAND:'Yalnız arsaya inşaat yapılır.',
  BUILD_TYPE:'Bu yapı türü inşa edilemez.',
  BUILD_VIA_CONTRACTOR:'Arsaya bina, inşaat şirketiyle sözleşme yapılarak yapılır.',
  PROPERTY_RESERVED:'Bu arsa belediye ihalesinde; şimdilik satılmıyor.',
  CONTRACTOR_REQUIRED:'Bu iş için inşaat sektöründe bir şirket gerekir.',
  PROJECT_MISSING:'İnşaat projesi bulunamadı.',
  PROJECT_FORBIDDEN:'Bu inşaatta bu işi yapma yetkin yok.',
  PROJECT_STARTED:'Sözleşme artık değiştirilemez; inşaat başladı ya da kapandı.',
  PROJECT_NOT_ACTIVE:'İnşaat sürmüyor.',
  PROJECT_OPEN:'Bu arsada zaten açık bir inşaat sözleşmesi var.',
  CLIENT_FUNDS_LOW:'Arsa sahibinin banka hesabında sözleşme bedeli yok.',
  MACHINE_UNKNOWN:'Böyle bir iş makinesi yok.',
  MACHINE_NOT_NEEDED:'Bu aşamada bu makine kullanılmıyor.',
  MACHINE_READY:'Bu aşama için makine zaten hazır.',
  MACHINE_MISSING:'Bu aşama için gereken iş makinesi yok; satın al ya da operatörlü kirala.',
  MATERIAL_UNKNOWN:'Böyle bir malzeme yok.',
  MATERIALS_MISSING:'Şantiyede yeterli malzeme yok.',
  PLAN_PAST:'Geçmiş aşamaların takvimi değiştirilemez.',
  SITE_WORK_MISSING:'Bu aşamanın şantiye işi bitmedi.',
  NO_SITE_WORK:'Şu an yapılacak bir şantiye işi yok.',
  STAGE_WORK_DONE:'Bu aşamanın işi bitti; yönetici sonraki aşamaya geçirmeli.',
  WORK_NOT_READY:'İş birimi henüz bitmedi.',
  STAGE_MOVED:'Aşama değişti; iş birimi sayılmadı.',
  WORK_OPEN:'Zaten süren bir şantiye işin var.',
  FURNITURE_SLOT:'Bu mobilya bu mülkün odalarına uymuyor.',
  MORTGAGE_DOWN:'Peşinat fiyatın en az %20’si olmalı.',
};

export class AccountError extends Error {
  constructor(readonly code:string) {
    super(messages[code] ?? messages.SERVICE_ERROR);
  }
}

export async function request<T>(path:string,options:RequestInit={}) {
  let response:Response;
  try {
    response=await fetch('/api/'+path,{...options,cache:'no-store'});
  } catch {
    throw new AccountError('SERVICE_ERROR');
  }
  if(!response.ok) {
    const payload=await response.json().catch(()=>({}));
    throw new AccountError(payload.code ?? 'SERVICE_ERROR');
  }
  if(response.status===204) return undefined as T;
  return response.json() as Promise<T>;
}

export function loadAccount(signal?:AbortSignal) {
  return request<AccountSession>('session',{signal}).catch(error=>{
    if(error instanceof AccountError && error.code==='SIGN_IN') return null;
    throw error;
  });
}

/** §38: writes whose answer never came; asking the same again within a minute reuses the id, so it is done once. */
const unanswered=new Map<string,{id:string;at:number}>();
export async function submitAccount<T>(path:string,body?:object) {
  // Position reports repeat by nature and carry their own sequence number.
  const once=!path.startsWith('presence/');
  const key=path+JSON.stringify(body?{...body,requestId:undefined}:null);
  const past=unanswered.get(key);
  const id=past&&Date.now()-past.at<60_000?past.id:crypto.randomUUID();
  const headers:Record<string,string>={'X-Life-Request':'1',...body?{'Content-Type':'application/json'}:{},...once?{'X-Request-Id':id}:{}};
  try {
    const result=await request<T>(path,{method:'POST',headers,body:body ? JSON.stringify(body) : undefined});
    unanswered.delete(key);
    return result;
  } catch(error) {
    if(once&&error instanceof AccountError&&(error.code==='SERVICE_ERROR'||error.code==='REQUEST_IN_PROGRESS')) unanswered.set(key,{id,at:Date.now()});
    else unanswered.delete(key);
    throw error;
  }
}

type DialogProps = {
  session:AccountSession|null;
  onSession:(value:AccountSession|null)=>void;
  onDismiss:()=>void;
};

export function AccountDialog({session,onSession,onDismiss}:DialogProps) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [mode,setMode]=useState<'login'|'register'>('login');
  const [outfit,setOutfit]=useState<string>(outfits[0].id);
  const [look,setLook]=useState(defaultLook);
  const [tab,setTab]=useState('face');
  function shuffle() {
    const pick=<T,>(list:readonly T[])=>list[Math.floor(Math.random()*list.length)];
    const next=Object.fromEntries(Object.entries(characterChoices).map(([key,choice])=>[key,pick<string>(choice.options)]));
    if(next.faceModel==='Kadın') next.beard='Yok';
    setLook(current=>({...next,background:current.background}));
    setOutfit(pick(outfits).id);
  }
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  // §35: after signing in, the one character is shown before the way back into the game.
  const [welcome,setWelcome]=useState(false);
  useEffect(()=>{dialog.current?.showModal();},[]);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(working) return;
    setWorking(true);
    setError('');
    const data=new FormData(event.currentTarget);
    const path=session?'character':mode;
    const body=session
      ? {name:String(data.get('name')),outfit,customization:look}
      : {email:String(data.get('email')).trim(),password:String(data.get('password'))};
    try {
      const next=await submitAccount<AccountSession>(path,body);
      onSession(next);
      if(next.character) {if(!session&&mode==='login') setWelcome(true);else onDismiss();}
    } catch(error) {
      if(error instanceof AccountError && error.code==='CHARACTER_EXISTS') {
        const current=await loadAccount().catch(()=>null);
        if(current?.character) {onSession(current);onDismiss();return;}
      }
      if(error instanceof AccountError && error.code==='SIGN_IN') onSession(null);
      setError(error instanceof AccountError ? error.message : messages.SERVICE_ERROR);
    } finally {
      setWorking(false);
    }
  }

  async function logout() {
    setWorking(true);
    setError('');
    try {
      await submitAccount<void>('logout');
      onSession(null);
      onDismiss();
    } catch(error) {
      setError(error instanceof AccountError ? error.message : messages.SERVICE_ERROR);
    } finally {
      setWorking(false);
    }
  }

  const title=welcome?t('auth.welcome'):session?.character?t('app.account'):session?t('auth.create'):mode==='login'?t('auth.enter'):t('auth.register');
  const choose=(key:string,value:string)=>setLook(current=>({...current,[key]:value}));
  const options=(keys:readonly ChoiceKey[])=>keys.map(key=><Choice key={key} id={key} value={look[key]} onChange={value=>choose(key,value)}/>);
  return <dialog ref={dialog} className={session?'account-dialog character-dialog':'account-dialog'} aria-labelledby="account-title"
    onCancel={event=>{event.preventDefault();if(!working)onDismiss();}}>
    <div className="dialog-head">
      <i className="dialog-icon"><Icon name="account"/></i>
      <h2 id="account-title">{title}</h2>
      <button type="button" onClick={onDismiss} disabled={working} aria-label={tt('s9e6ecd5')}><Icon name="close"/></button>
    </div>
    {welcome&&session?.character ? <div className="company-form">
      <p className="character-name"><strong>{session.character.name}</strong> · {session.character.age} yaş</p>
      <button className="account-primary" type="button" autoFocus onClick={onDismiss}>{t('auth.continue')}</button>
      <button className="account-secondary" type="button" disabled={working} onClick={logout}>{t('auth.signOut')}</button>
    </div> : session?.character ? <div className="character-editor">
      <Suspense fallback={<p role="status" className="character-preview">3B model yükleniyor…</p>}>
        <CharacterPreview look={session.character.customization??{}} shirt={topColor(session.character.outfit)}/>
      </Suspense>
      <div className="character-side"><div className="character-fields">
      <p className="account-description">{session.email}</p>
      <p className="character-name"><strong>{session.character.name}</strong> · {session.character.age} yaş</p>
      <p>{[...ageMilestones].reverse().find(stage=>session.character!.age>=stage.min)?.label}</p>
      <ul className="fact-list">
        <li>Geçmiş · {session.character.customization?.background??'Mahalle sakini'}</li>
        <li>{documentNames.basic}</li>
        <li>{starterProfile.lodging}</li>
        {starterProfile.items.map(item=><li key={item}>{item}</li>)}
        <li>{tt('se00e79a')}</li>
      </ul>
      <PanelLink/>
      </div><div className="character-actions">
      <button className="account-secondary" type="button" disabled={working} onClick={logout}>{t('auth.signOut')}</button>
      </div>{error&&<p className="account-error" role="alert">{error}</p>}</div>
    </div> : session ? <form key="character" className="character-editor" onSubmit={submit}>
      <Suspense fallback={<p role="status" className="character-preview">3B model yükleniyor…</p>}>
        <CharacterPreview look={look} shirt={topColor(outfit)} focus={tab==='face'||tab==='hair'?'face':'body'} onRandom={shuffle}/>
      </Suspense>
      <div className="character-side">
        <div className="character-intro">
          <label>Ad ve soyad<input name="name" autoComplete="off" required minLength={3} maxLength={40} placeholder={tt('s03cd577')}/></label>
          <p className="account-description">{brand.district} · {rules.startAge} yaş</p>
        </div>
        <div className="character-tabs" role="tablist" aria-label={tt('s2e3fbc1')}>
          {tabs.map(item=><button key={item.id} type="button" role="tab" aria-selected={tab===item.id} onClick={()=>setTab(item.id)}><Icon name={item.icon}/><span>{item.label}</span></button>)}
        </div>
        <div className="character-fields" role="tabpanel" aria-label={tabs.find(item=>item.id===tab)!.label}>
          {tab==='outfit'&&<fieldset className="choice"><legend>{tt('s2798fda')}</legend>
            <div className="choice-grid outfits">{outfits.map(option=><label key={option.id} className="choice-card">
              <input type="radio" name="outfit" value={option.id} checked={outfit===option.id} onChange={()=>setOutfit(option.id)}/>
              <span className="outfit-art" style={{color:'#'+option.color.toString(16)}}><Icon name="shirt"/></span><span>{option.label}</span>
            </label>)}</div></fieldset>}
          {options(tabs.find(item=>item.id===tab)!.keys)}
        </div>
        {error&&<p className="account-error" role="alert">{error}</p>}
        <div className="character-actions">
          <button className="account-secondary" type="button" disabled={working} onClick={logout}>{t('auth.signOut')}</button>
          <button className="account-primary" type="submit" disabled={working}>{working?'İşleniyor…':'Mahalleye katıl'}</button>
        </div>
      </div>
    </form> : <form key={mode} onSubmit={submit}>
      <p className="account-description">{t('auth.about')}</p>
      <label>{t('auth.email')}<input name="email" type="email" autoComplete="username" required maxLength={254}/></label>
      <label>{t('auth.password')}<input name="password" type="password" required maxLength={128}
        minLength={mode==='register'?8:1} autoComplete={mode==='register'?'new-password':'current-password'}/></label>
      {mode==='register'&&<small>{t('auth.passwordHint')}</small>}
      <button className="account-primary" type="submit" disabled={working}>{working?t('auth.working'):mode==='login'?t('auth.signIn'):t('auth.signUp')}</button>
      <button className="account-secondary" type="button" disabled={working}
        onClick={()=>{setMode(mode==='login'?'register':'login');setError('');}}>
        {mode==='login'?t('auth.newAccount'):t('auth.haveAccount')}
      </button>
      {error&&<p className="account-error" role="alert">{error}</p>}
    </form>}
  </dialog>;
}

function Choice({id,value,onChange}:{id:ChoiceKey;value:string;onChange:(value:string)=>void}) {
  const swatch=id==='skin'?skins:id==='hairColor'?hairs:id==='eyes'?irises:undefined;
  return <fieldset className="choice"><legend>{characterChoices[id].label}</legend>
    <div className={swatch?'choice-grid swatches':'choice-grid'}>{characterChoices[id].options.map(option=>
      <label key={option} className={swatch?'choice-swatch':'choice-chip'} title={option}>
        <input type="radio" name={id} value={option} checked={value===option} onChange={()=>onChange(option)}/>
        {swatch&&<i style={{background:'#'+swatch[option].toString(16).padStart(6,'0')}}/>}<span>{option}</span>
      </label>)}</div>
  </fieldset>;
}

/** §40: only a manager sees the door to the panel. */
function PanelLink() {
  const [shown,setShown]=useState(false);
  useEffect(()=>{request('panel/me').then(()=>setShown(true)).catch(()=>undefined);},[]);
  return shown?<a className="account-secondary" href={`${import.meta.env.BASE_URL}admin.html`}>{tt('s5d22ead')}</a>:null;
}
