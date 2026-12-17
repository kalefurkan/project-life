export const brand = {
  name:'Project Life',
  description:'Çınar Mahallesi’nde geçen çok oyunculu yaşam simülasyonu.',
  district:'Çınar Mahallesi',
  mark:'✳',
  palette:{
    accent:'#0f7a66', ink:'#ffffff', panel:'#fffdf8', muted:'#5d6a74',
    text:'#1b2733', background:'#a9c48f', theme:'#0f6b5a',
    header:'#fffdf8f2', focus:'#e8912b', field:'#f4f0e7',
  },
} as const;
export const rules = {startAge:16, startCash:250, walkSpeed:5, runSpeed:8, minutesPerDay:120};
export const tr = {objective:'Mahalleye alış', visit:'Mahalle marketini bul ve içeri gir.', done:'Market ziyaretini tamamladın.', interact:'Etkileşim', map:'Mahalle haritası'};

export const ageRequirements = {
  adultWork:18,
  companyOwnership:18,
  politicalParticipation:18,
  seniorManagement:25,
  seniorSpecialist:40,
  retirement:60,
} as const;

export const ageMilestones = [
  {min:16,label:'Eğitim ve çıraklık'},
  {min:ageRequirements.adultWork,label:'Yetişkin kariyerleri'},
  {min:ageRequirements.seniorManagement,label:'Üst düzey yönetim'},
  {min:ageRequirements.seniorSpecialist,label:'Kıdemli uzmanlık'},
  {min:ageRequirements.retirement,label:'Emeklilik dönemi'},
] as const;
export const starterProfile = {lodging:'Çınar Apartmanı · geçici konaklama', items:['Akıllı telefon','Kimlik kartı']} as const;

export const characterChoices = {
  faceModel: {label:'Yüz modeli', options:['Kadın','Erkek']},
  appearance: {label:'Görünüm', options:['Yumuşak','Belirgin']},
  skin: {label:'Ten rengi', options:['Açık','Buğday','Esmer','Koyu','Porselen','Bronz']},
  hair: {label:'Saç modeli', options:['Kısa','Dalgalı','Topuz','Tıraşlı','Uzun','Kâkül','Kıvırcık','At kuyruğu']},
  hairColor: {label:'Saç rengi', options:['Siyah','Kumral','Sarı','Bakır','Kahve','Kır']},
  face: {label:'Yüz şekli', options:['Oval','Yuvarlak','Köşeli']},
  eyes: {label:'Göz rengi', options:['Kahverengi','Yeşil','Mavi','Ela','Gri']},
  beard: {label:'Sakal', options:['Yok','Kirli sakal','Bıyık','Sakal']},
  glasses: {label:'Gözlük', options:['Yok','İnce','Güneş']},
  hat: {label:'Şapka', options:['Yok','Bere','Kasket','Hasır şapka','Fötr']},
  bag: {label:'Çanta', options:['Yok','Sırt çantası','Omuz çantası']},
  accessory: {label:'Aksesuar', options:['Yok','Atkı','Kulaklık','Kolye','Papyon']},
  height: {label:'Boy', options:['Orta','Kısa','Uzun']},
  build: {label:'Vücut', options:['Orta','İnce','Geniş']},
  background: {label:'Karakter geçmişi', options:['Mahalle sakini','Yeni taşınan','Çırak adayı']},
} as const;

export const outfits = [
  {id:'amber', label:'Kehribar', color:0xe9a653},
  {id:'sage', label:'Adaçayı', color:0x779f8a},
  {id:'indigo', label:'Lacivert', color:0x68879e},
  {id:'rose', label:'Gül kurusu', color:0xa76b74},
] as const;
/** Everything wearable. Tops recolour the 3D model; every character starts with one full set and a spare top. */
export const clothing = [
  ...outfits.map(item=>({...item,label:`${item.label} ceket`,slot:'top' as const})),
  {id:'royal_jacket',label:'Bordo gece ceketi',color:0x6d2236,slot:'top' as const},
  {id:'gold_jacket',label:'Altın sarısı ceket',color:0xd4a32c,slot:'top' as const},
  {id:'plain',label:'Sade ceket',color:0xc9c4b3,slot:'top' as const},
  {id:'denim',label:'Koyu pantolon',color:0x384755,slot:'bottom' as const},
  {id:'sneakers',label:'Günlük ayakkabı',color:0xd1c6ab,slot:'shoes' as const},
];
export const starterClothing = ['plain','denim','sneakers'];
export const topColor=(id:string|undefined)=>clothing.find(item=>item.slot==='top'&&item.id===id)?.color??outfits[0].color;
export const clothingSlots = {top:'Üst',bottom:'Alt',shoes:'Ayakkabı'} as const;

export * from './education.ts';
export * from './professions.ts';
export type Trade='market'|'barber'|'office'|'courier'|'construction';
/** Minimum age per job. Riding and site work are for adults; 16–17 year olds get the starter jobs. */
export const jobMinAge:Record<Trade,number> = {market:16,barber:16,office:16,
  courier:ageRequirements.adultWork,construction:ageRequirements.adultWork};
export const apprenticeshipRules = {
  maxAge:17,tasks:5,rewardMinor:3000,
  trades:{market:'Market çıraklığı',barber:'Berber çıraklığı',office:'Ofis çıraklığı'},
} as const;
export const pensionRules = {dailyMinor:1000};
export const starterQuests = [
  {id:'settle',title:'Odana yerleş',hint:'Haritadan geçici konaklamaya yürü ve içeri gir.',rewardMinor:500},
  {id:'explore',title:'Mahalleye alış',hint:'Mahalle marketini bul ve içeri gir.',rewardMinor:500},
  {id:'shop',title:'İlk alışveriş',hint:'Marketten bir ürün satın al.',rewardMinor:500},
  {id:'refresh',title:'Kendine bak',hint:'Çantandan bir ürün tüket.',rewardMinor:500},
  {id:'save',title:'İlk birikim',hint:'Üstteki bakiyeye dokun ve bankaya para yatır.',rewardMinor:500},
  {id:'work',title:'İlk iş günü',hint:'Market, berber veya ofiste bir görevi tamamla.',rewardMinor:1500},
] as const;

export const startNeeds = {fullness:72,hydration:68,energy:84};
export const marketProducts = [
  {sku:'water',name:'Su',priceMinor:800,effect:{fullness:0,hydration:24,energy:0}},
  {sku:'sandwich',name:'Sandviç',priceMinor:2200,effect:{fullness:28,hydration:0,energy:6}},
  {sku:'apple',name:'Elma',priceMinor:1200,effect:{fullness:14,hydration:6,energy:0}},
] as const;

export const bankRules = {maxTransferMinor:1_000_000};
export const marketTasks = {
  shelf_stock:{name:'Raf düzenleme',minXp:0,seconds:6,payMinor:1500,xp:10,cost:{fullness:6,hydration:8,energy:3}},
  price_check:{name:'Fiyat etiketi kontrolü',minXp:20,seconds:6,payMinor:2000,xp:15,cost:{fullness:5,hydration:6,energy:4}},
};

export const marketShelves = [
  {id:'drinks',name:'İçecek rafı',sku:'water'},
  {id:'produce',name:'Meyve rafı',sku:'apple'},
  {id:'ready-meals',name:'Hazır gıda rafı',sku:'sandwich'},
] as const;

export const courierRules = {seconds:5,rideSpeed:9.6,payMinor:2400,xp:12,cost:{fullness:4,hydration:7,energy:5}};

export const barberRules = {seconds:6,payMinor:2800,xp:14,cost:{fullness:3,hydration:5,energy:6}};
export const barberTools = [
  {id:'comb',name:'Tarak',instruction:'Saçı ayır ve şekillendir.'},
  {id:'scissors',name:'Makas',instruction:'Saç uçlarını eşit kes.'},
  {id:'clipper',name:'Saç makinesi',instruction:'Kısa bölgeleri ve çizgileri düzelt.'},
] as const;
export const barberStyles = [
  {id:'classic',name:'Klasik kesim',customer:'Mert',brief:'Üstler uzun kalsın, yanlar toparlansın.',steps:['comb','scissors','clipper']},
  {id:'fade',name:'Geçişli kesim',customer:'Aslı',brief:'Yanlarda kısa ve yumuşak bir geçiş istiyorum.',steps:['clipper','scissors','comb']},
  {id:'short',name:'Kısa kesim',customer:'Efe',brief:'Saçım her yerde kısa ve düzenli olsun.',steps:['scissors','clipper','comb']},
] as const;

export const constructionRules = {carrySeconds:2,carrySpeed:3.5,payMinor:3600,xp:18,cost:{fullness:5,hydration:8,energy:8}};
export const constructionMaterials = [
  {id:'timber',name:'Kereste'},
  {id:'bricks',name:'Tuğla'},
  {id:'cement',name:'Çimento'},
] as const;

export const officeTasks = {
  sort_mail:{name:'Gelen evrakları sınıflandır',description:'Üç belgeyi doğru klasöre yönlendir.',documents:['invoice','application','notice'],seconds:5,payMinor:2200,xp:12,cost:{fullness:3,hydration:4,energy:4},folders:{invoice:'finance',application:'human-resources',notice:'administration'}},
  file_records:{name:'Personel kayıtlarını arşivle',description:'Kayıtları doğru arşiv çekmecesine yerleştir.',documents:['attendance','leave','training'],seconds:6,payMinor:2800,xp:16,minXp:12,cost:{fullness:4,hydration:5,energy:5},folders:{attendance:'timekeeping',leave:'personnel',training:'personnel'}},
} as const;
export const officeDocuments = [
  {id:'invoice',name:'Fatura',folder:'finance',folderName:'Mali işler'},
  {id:'application',name:'İş başvurusu',folder:'human-resources',folderName:'İnsan kaynakları'},
  {id:'notice',name:'Duyuru',folder:'administration',folderName:'Yönetim'},
  {id:'attendance',name:'Devam çizelgesi',folder:'timekeeping',folderName:'Puantaj'},
  {id:'leave',name:'İzin formu',folder:'personnel',folderName:'Personel'},
  {id:'training',name:'Eğitim kaydı',folder:'personnel',folderName:'Personel'},
] as const;
export const officeRules={}

/** Server-side movement validation. The budget is a leaky bucket measured in world units. */
export const presenceRules={
  startSpeedSlack:1.2,   // accepted speed = fastest legal speed x this factor
  burstUnits:4,          // largest instant jump the bucket can ever allow
  portalReach:2,         // server-side door distance (client uses 1.5)
  actionSlack:.75,       // extra distance on top of a task's own reach
  maxMoveSeconds:10,
};

/** City room: how far other characters are shown and how long a dropped connection keeps its place. */
export const roomRules={
  interestEnter:14,        // street characters appear inside this distance...
  interestLeave:17,        // ...and disappear beyond this one (hysteresis stops flicker)
  reconnectSeconds:20,
};

/** Distance a character covers per 1/60 s step. Client prediction and the server simulation both use this. */
export const strideSpeed=(mode:{carrying:boolean;riding:boolean;sprint:boolean})=>
  mode.carrying?constructionRules.carrySpeed:mode.riding?courierRules.rideSpeed:mode.sprint?rules.runSpeed:rules.walkSpeed;

/** Input-driven movement in the city room. */
export const movementRules={
  tickSeconds:1/60,
  tickBurst:24,            // most steps a connection may use at once after idling
  tickSlack:1.15,          // steps per real second = 60 x this
  maxTicksPerMessage:12,
  strikeLimit:20,          // malformed messages before the room drops the connection
  persistSeconds:2,
  correctionDistance:.08,  // client snaps to the server beyond this error
};

/**
 * Game calendar. One game day lasts `rules.minutesPerDay` real minutes; a character grows one year older every
 * `gameDaysPerYear` game days, independently of the player's own age. Defaults (V2): 2 real hours per day, 168 days per
 * year, so a character year is 14 real days, turns 18 after 28 real days and 60 after 616. Ageing pauses once the player
 * has been away `pauseAfterDays` real days; the paused time is given back when they play again (migration 092).
 */
export const calendar={gameDaysPerYear:168,pauseAfterDays:14,activeSessionSeconds:300};   // defaults; the live values are the game_calendar row in the database
export const gameDayMs=rules.minutesPerDay*60_000;
export const gameDayIndex=(epochMs:number)=>Math.floor(epochMs/gameDayMs);

/** Companies: founding, hiring and payroll (all amounts in minor units, i.e. kuruş). */
export const companyRules={
  minAge:ageRequirements.companyOwnership,
  sectors:{retail:'Perakende',services:'Hizmet',construction:'İnşaat',logistics:'Lojistik',technology:'Teknoloji',production:'Üretim',restaurant:'Restoran',hotel:'Otelcilik',realestate:'Emlak',agriculture:'Tarım'},
  maxListings:5,
  maxSlotsPerListing:5,
  maxPendingApplications:5,
  listingMinAge:16,
  adultSectors:['construction','logistics','production'],   // sites and vehicles: no one under adultWork
  wage:{minMinor:500,maxMinor:10_000},   // per completed shift
  reserveDays:3,                          // the company must be able to pay this many days of wages before it hires
  maxTransferMinor:1_000_000,
  sweepSeconds:30,
};
export type SectorId=keyof typeof companyRules.sectors;

export const companyShiftRules={
  secondsPerStep:4,
  tasks:[
    {name:'Eksik ürün bildirimi',folder:'stock'},
    {name:'Müşteri geri bildirimi',folder:'service'},
    {name:'Gider makbuzu',folder:'finance'},
  ],
  folders:{stock:'Stok',service:'Müşteri hizmetleri',finance:'Muhasebe'},
} as const;

export const companyTradeRules={
  batchSize:3,
  unitPriceMinor:600,
  stockLimit:30,
  dailyDemand:9,
} as const;

export const companyDepartments={general:'Genel',hr:'İnsan Kaynakları',finance:'Finans',production:'Üretim',marketing:'Pazarlama',
  sales:'Satış',logistics:'Lojistik',operations:'Operasyon',it:'Bilgi Teknolojileri'} as const;
export type DepartmentId=Exclude<keyof typeof companyDepartments,'general'>;
/**
 * What each department may do in its company. A lead acts only within their own department, a director in all of
 * them; whatever is not listed (money in and out, the company's form, sale or closure, posts and dismissals) stays with the owner.
 */
export const departmentPowers:Record<DepartmentId,readonly string[]>={
  hr:['post_listing','close_listing','decide','add_position','remove_position','set_position','promote_staff'],
  finance:['set_wage','buy_property','sell_property'],
  production:['produce_goods'],
  marketing:['advertise'],
  sales:['sell_goods','set_price','offer_deal','decide_deal'],
  logistics:['buy_vehicle','sell_vehicle','deliver_tender'],
  operations:['produce_goods','sell_goods','open_branch','close_branch','bid_tender'],
  it:['add_unit','remove_unit','set_unit'],
};
export const powersOf=(department:string,role:string):string[]=>role==='director'?[...new Set(Object.values(departmentPowers).flat())]
  :role==='lead'&&department in departmentPowers?[...departmentPowers[department as DepartmentId]]:[];
/** What a job advert says besides title, pay and places. */
/**
 * Taxes (§15). VAT is taken from what a company sells to the city's shoppers, income tax from wages a company or a
 * public employer pays. Both go to the treasury; rates and the full tax law come with §24.
 */
export const taxRules={vat:.10,income:.05} as const;
export const taxOf=(amountMinor:number,rate:number)=>Math.floor(amountMinor*rate);
export const listingRules={
  hours:{morning:'08:00–16:00',evening:'16:00–24:00',night:'00:00–08:00',part:'10:00–14:00 (yarı zamanlı)'},
  benefits:{meal:'Yemek',transport:'Yol ücreti',health:'Özel sağlık',bonus:'Prim',leave:'Ek izin'},
  maxSkillLevel:6,
} as const;
export const companyRoles={member:'Çalışan',lead:'Sorumlu',director:'Direktör'} as const;

export * from './careers.ts';

export const cityChatRules={
  radius:12,
  cooldownMs:1500,
  generalMinAge:ageRequirements.adultWork,   // younger characters only talk to people who are near them
  historyLimit:40,
  textMax:200,                               // §33: free text, for characters of at least generalMinAge only
  phrases:['Merhaba!','Nasılsın?','Teşekkürler!','Yardıma ihtiyacım var.','Birlikte çalışalım mı?','Görüşürüz!'],
} as const;

/** §33: a free-text line as it is sent: no control or invisible characters, single spaces. */
export const tidyChat=(text:string)=>text.normalize('NFKC').replace(/\p{Cf}/gu,'').replace(/\p{Cc}/gu,' ').replace(/\s+/g,' ').trim();
const numberWords='sıfır|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz';
/** Personal data must not travel over the city chat. The first matching rule names the refusal. */
const chatBans:[RegExp,string][]=[
  [/[^\s@]+\s?(@|\(at\)|\[at\])\s?[^\s@]+\s?(\.|\snokta\s)\s?[a-z]{2,}/,'E-posta adresi paylaşılamaz.'],
  [/@\s?[\p{L}\p{N}_.]{2,}/u,'Sosyal medya kullanıcı adı paylaşılamaz.'],
  [/(?<![\p{L}\p{N}])(instagram|insta(?![\p{L}])|ig:|whatsapp|watsap|wp(?![\p{L}])|telegram|snapchat|discord|tiktok|facebook|twitter)/u,'Sosyal medya hesabı paylaşılamaz.'],
  [/https?:|www\.|[\p{L}\p{N}-]{2,}(\.|\s?\[nokta\]\s?|\snokta\s)(com|net|org|tr|io|me|gg|tv|ly|app|xyz|info|link)(?![\p{L}\p{N}])/u,'Bağlantı paylaşılamaz.'],
  // Eight digits or more, however they are spaced; round sums of money stay below that.
  [new RegExp(`(\\d[\\s().\\-_/*]*){8,}|((${numberWords})[\\s,.\\-]*){7,}`),'Telefon veya kimlik numarası paylaşılamaz.'],
];
export function chatProblem(text:string):string|undefined {
  if(!text) return 'Boş mesaj gönderilemez.';
  if(text.length>cityChatRules.textMax) return `Mesaj en çok ${cityChatRules.textMax} karakter olabilir.`;
  // Turkish lower-casing turns "I" into "ı", which would slip "INSTAGRAM" past the list; both spellings are checked.
  const spoken=text.toLocaleLowerCase('tr'), plain=spoken.replace(/ı(?=[a-z])|(?<=[a-z])ı/g,'i');
  return chatBans.find(([rule])=>rule.test(plain)||rule.test(spoken))?.[1];
}

/** The nine needs. Stress is the only one where a high value is bad. */
export const needs={fullness:'Tokluk',hydration:'Su',energy:'Enerji',health:'Sağlık',hygiene:'Hijyen',
  happiness:'Mutluluk',social:'Sosyallik',stress:'Stres',motivation:'Motivasyon'} as const;
export type NeedId=keyof typeof needs;
export const coreNeeds:NeedId[]=['fullness','hydration','energy'];
/** A need that deserves attention on the main screen. */
export const needWarning=(need:NeedId,value:number)=>need==='stress'?value>=70:value<30;

/** `main` is the need an activity is for: it is refused when that need is already satisfied. */
export const needActivities:Record<'sleep'|'shower'|'sport'|'social'|'rest'|'sit',
  {name:string;place:string;seconds:number;main:NeedId;effects:Partial<Record<NeedId,number>>}>={
  sleep:{name:'Uyu',place:'Konaklama · yatak',seconds:20,main:'energy',effects:{energy:60,health:6,stress:-25,motivation:8,happiness:4}},
  shower:{name:'Duş al',place:'Konaklama · duş',seconds:8,main:'hygiene',effects:{hygiene:60,stress:-5,happiness:3}},
  sport:{name:'Spor yap',place:'Park · spor alanı',seconds:12,main:'health',effects:{health:12,happiness:6,stress:-10,motivation:6,energy:-15,hydration:-10,hygiene:-12}},
  social:{name:'Sohbete katıl',place:'Meydan · buluşma noktası',seconds:10,main:'social',effects:{social:25,happiness:12,stress:-6,motivation:4,energy:-3}},
  rest:{name:'Bankta dinlen',place:'Park · bank',seconds:8,main:'stress',effects:{stress:-18,happiness:4,energy:4}},
  // §31: a short sit on a chair or a sofa; less than the park bench, but everywhere.
  sit:{name:'Otur',place:'Sandalye veya kanepe',seconds:6,main:'stress',effects:{stress:-8,energy:2}},
};
export const needRules={
  placeSlack:.75,
  work:{
    minHealth:15,minHygiene:10,maxStress:90,
    effects:{hygiene:-4,motivation:-1,social:-1} as Partial<Record<NeedId,number>>,
    stress:{base:3,perStreak:2,maxStreak:5},   // each piece of work within streakSeconds of the last one weighs more
    streakSeconds:300,
    calmFrom:80,                               // a happy character takes half the stress
    motivatedFrom:85,motivatedFactor:1.2,      // a motivated one learns faster
  },
  companyShift:{fullness:-4,hydration:-5,energy:-5} as Partial<Record<NeedId,number>>,
  time:{
    everySeconds:60,floor:20,
    perMinute:{fullness:1,hydration:1,energy:1,hygiene:1,social:1,happiness:1} as Partial<Record<NeedId,number>>,
    healthyFrom:50,weakBelow:25,calm:1,stressCeiling:80,motivationTarget:1,
  },
  chat:{social:3,cooldownSeconds:60},
  company:{radius:8,perPlayer:3,max:3},
};

/** The twenty skills. Everyone starts each of them at level 1. */
export const skills={
  strength:{name:'Fiziksel güç',group:'Beden'},stamina:{name:'Dayanıklılık',group:'Beden'},
  intelligence:{name:'Zekâ',group:'Zihin'},creativity:{name:'Yaratıcılık',group:'Zihin'},problem:{name:'Problem çözme',group:'Zihin'},
  communication:{name:'İletişim',group:'İnsan'},persuasion:{name:'İkna kabiliyeti',group:'İnsan'},
  leadership:{name:'Liderlik',group:'İnsan'},management:{name:'Yönetim',group:'İnsan'},
  finance:{name:'Finans',group:'İş'},trade:{name:'Ticaret',group:'İş'},
  technical:{name:'Teknik bilgi',group:'Uygulama'},handcraft:{name:'El becerisi',group:'Uygulama'},computer:{name:'Bilgisayar kullanımı',group:'Uygulama'},
  driving:{name:'Araç kullanımı',group:'Uygulama'},building:{name:'İnşaat bilgisi',group:'Uygulama'},
  law:{name:'Hukuk bilgisi',group:'Uzmanlık'},politics:{name:'Siyasi bilgi',group:'Uzmanlık'},
  military:{name:'Askerî bilgi',group:'Uzmanlık'},medicine:{name:'Sağlık bilgisi',group:'Uzmanlık'},
} as const;
export type SkillId=keyof typeof skills;
export const skillGroups=['Beden','Zihin','İnsan','İş','Uygulama','Uzmanlık'] as const;
export const maxSkillLevel=10;
/** Experience a level starts at: 0, 12, 36, 72, 120 … 540. */
export const skillLevelXp=(level:number)=>6*(level-1)*level;
export function skillLevel(xp:number) {
  let level=1;
  while(level<maxSkillLevel&&xp>=skillLevelXp(level+1)) level++;
  return level;
}

export type SkillWeights=Partial<Record<SkillId,number>>;
/** How much each skill counts in a job (shares of 1). No skill appears in every job, and none decides a job alone. */
export const tradeSkills:Record<Trade,SkillWeights>={
  market:{trade:.5,communication:.3,finance:.2},
  barber:{handcraft:.5,creativity:.3,persuasion:.2},
  office:{computer:.5,problem:.3,intelligence:.2},
  courier:{driving:.6,stamina:.4},
  construction:{building:.5,strength:.3,stamina:.2},
};
export const sectorSkills:Record<keyof typeof companyRules.sectors,SkillWeights>={
  retail:{trade:.5,persuasion:.3,finance:.2},
  services:{communication:.5,problem:.3,creativity:.2},
  construction:{building:.5,strength:.3,technical:.2},
  logistics:{driving:.5,management:.3,stamina:.2},
  technology:{technical:.5,computer:.3,intelligence:.2},
  production:{handcraft:.5,problem:.3,intelligence:.2},
  restaurant:{handcraft:.5,creativity:.3,stamina:.2},
  hotel:{communication:.5,management:.3,trade:.2},
  realestate:{persuasion:.5,law:.3,finance:.2},
  agriculture:{strength:.5,driving:.3,medicine:.2},
};
/** Weighted level of the skills one job uses: the professional competence, from 1 to 10. */
export const competence=(weights:SkillWeights,levelOf:(skill:SkillId)=>number)=>
  Math.round((Object.entries(weights) as [SkillId,number][]).reduce((sum,[skill,share])=>sum+share*levelOf(skill),0)*10)/10;
/** The main skill of a job gains `amount`, its helpers a share of it. */
export const skillGains=(weights:SkillWeights,amount:number):SkillWeights=>{
  const top=Math.max(...Object.values(weights));
  return Object.fromEntries(Object.entries(weights).map(([skill,share])=>[skill,Math.max(1,Math.round(amount*share/top))]));
};

export const skillRules={
  workXp:12,companyShiftXp:12,apprenticeshipXp:24,
  /** Extra pay and less time per whole level of competence above the first, plus extra pay per title. */
  payPerLevel:.03,payPerRank:.05,timePerLevel:.04,
  study:{seconds:15,energy:8,xp:8,maxLevel:3},     // deeper knowledge needs a school (§9) or real work
  /** Gains outside work. `perDay` is how many times one game day counts. */
  experience:{
    sport:{gains:{strength:5,stamina:5},perDay:4},
    social:{gains:{communication:4},perDay:4},
    chat:{gains:{communication:2,persuasion:1},perDay:4},
    deposit:{gains:{finance:4},perDay:1},
    found:{gains:{leadership:12,management:12},perDay:1},
    produce:{gains:{management:4,technical:2},perDay:3},
    sell:{gains:{trade:4,persuasion:2},perDay:3},
    decide:{gains:{leadership:5,communication:2},perDay:3},
    post_listing:{gains:{persuasion:4},perDay:2},
    assign:{gains:{leadership:4,management:2},perDay:2},
  } as Record<string,{gains:SkillWeights;perDay:number}>,
  quests:{settle:{problem:6},explore:{communication:6},shop:{trade:6},refresh:{medicine:6},save:{finance:6},work:{stamina:6}} as Record<string,SkillWeights>,
};
/** Skill needed for harder tasks, on top of the job's own experience. */
export const taskSkill={
  price_check:{skill:'trade',level:2},
  file_records:{skill:'computer',level:2},
} as const;
/** Company posts need the right people skills. */
export const roleSkills={
  operations_lead:{management:2},hr_lead:{communication:2},finance_lead:{finance:2},production_lead:{technical:2},
  marketing_lead:{creativity:2},sales_lead:{persuasion:2},logistics_lead:{driving:2},it_lead:{computer:2},director:{leadership:3,management:3},
} as Record<string,SkillWeights>;

/**
 * Job titles. Reaching a title needs the job's experience and enough competence; the review then succeeds with `base`
 * percent plus `perPoint` for every point of competence above the minimum. A refused review can be repeated after more work.
 */
export const promotionRules={perPoint:25,tasksBetween:3,
  titles:{
    market:[{name:'Market çırağı',minXp:0,competence:0,base:0},{name:'Market görevlisi',minXp:20,competence:1.5,base:100},{name:'Kıdemli market görevlisi',minXp:60,competence:2.5,base:50}],
    barber:[{name:'Berber çırağı',minXp:0,competence:0,base:0},{name:'Berber',minXp:28,competence:1.5,base:100},{name:'Usta berber',minXp:84,competence:2.5,base:50}],
    office:[{name:'Ofis stajyeri',minXp:0,competence:0,base:0},{name:'Ofis çalışanı',minXp:12,competence:1.5,base:100},{name:'Kıdemli ofis çalışanı',minXp:48,competence:2.5,base:50}],
    courier:[{name:'Kurye adayı',minXp:0,competence:0,base:0},{name:'Kurye',minXp:24,competence:1.5,base:100},{name:'Kıdemli kurye',minXp:72,competence:2.5,base:50}],
    construction:[{name:'Şantiye işçisi',minXp:0,competence:0,base:0},{name:'İnşaat ustası',minXp:36,competence:1.5,base:100},{name:'Ustabaşı',minXp:108,competence:2.5,base:50}],
  } as Record<Trade,{name:string;minXp:number;competence:number;base:number}[]>,
};
export const promotionChance=(title:{competence:number;base:number},points:number)=>
  points<title.competence?0:Math.min(100,Math.round(title.base+promotionRules.perPoint*(points-title.competence)));

export * from './gestures.ts';
export const stepSeconds={eat:4,drink:3,buy:1.5,stock:2,price:1.5,greet:1.5,cut:2.5,document:2,pick:1.5,place:2,parcel:1.5,deliver:2,bank:2,companyStart:1.5,company:2,produce:3,sell:2,sign:1.5,found:5,paper:2.5};
export * from './shifts.ts';
export * from './business.ts';
export * from './vehicles.ts';
export * from './construction.ts';
export * from './supply.ts';
export * from './npc.ts';
export * from './achievements.ts';
export * from './goals.ts';

/**
 * §16 banking. Every amount is game money: nothing here converts to real money, and a loan can never leave a real debt.
 * Interest is simple and fixed when the loan or deposit opens; it flows to and from the treasury.
 * `days` are game days; a loan takes one instalment a day.
 */
export const financeRules={
  transferDailyMinor:2_000_000,
  deposit:{minMinor:10_000,maxOpen:3,terms:{short:{name:'3 günlük vadeli',days:3,rate:.01},long:{name:'7 günlük vadeli',days:7,rate:.03}}},
  score:{start:600,min:300,max:900,onTime:10,missed:-40,needed:500},
  /** Income counted for a loan limit: what came in during this many past game days. */
  incomeDays:7,
  loans:{
    personal:{name:'İhtiyaç kredisi',rate:.08,days:[3,5,10],minMinor:10_000,incomeFactor:2,open:true,closedNote:''},
    vehicle:{name:'Taşıt kredisi',rate:.06,days:[5,10,20],minMinor:50_000,incomeFactor:4,open:true,closedNote:''},
    mortgage:{name:'Konut kredisi',rate:.05,days:[10,20,30],minMinor:50_000,incomeFactor:8,open:true,closedNote:''},
    commercial:{name:'Ticari kredi',rate:.10,days:[5,10,14],minMinor:20_000,incomeFactor:2,open:true,closedNote:''},
  },
} as const;
export type LoanKind=keyof typeof financeRules.loans;
export type DepositTerm=keyof typeof financeRules.deposit.terms;
export const loanTotal=(principal:number,kind:LoanKind)=>principal+Math.floor(principal*financeRules.loans[kind].rate);
export const instalmentOf=(principal:number,kind:LoanKind,days:number)=>Math.ceil(loanTotal(principal,kind)/days);
export const creditScore=(onTime:number,missed:number)=>{
  const s=financeRules.score;
  return Math.max(s.min,Math.min(s.max,s.start+onTime*s.onTime+missed*s.missed));
};
/** A player's bank account number, read from the character id. */
export const playerAccountNo=(character:string)=>'PL'+character.replace(/-/g,'').slice(0,16).toUpperCase().replace(/(.{4})/g,' $1');

/**
 * §17 real estate. Every neighbourhood has the same stock: one of each building and two plots of land, so no
 * neighbourhood is worth more than another. Amounts are game money; `rentMinor`, `upkeepMinor` are per game day.
 */
type PropertyRule={name:string;floors:number;area:number;valueMinor:number;rentMinor:number;upkeepMinor:number;
  uses:string[];interior:'home'|'work'|'none';build?:{costMinor:number;days:number}};
export const propertyTypes:Record<string,PropertyRule>={
  apartment:{name:'Daire',floors:1,area:90,valueMinor:120_000,rentMinor:900,upkeepMinor:150,uses:['home','office'],interior:'home',build:{costMinor:90_000,days:2}},
  house:{name:'Müstakil ev',floors:2,area:140,valueMinor:200_000,rentMinor:1_400,upkeepMinor:250,uses:['home','office'],interior:'home',build:{costMinor:150_000,days:3}},
  villa:{name:'Villa',floors:3,area:260,valueMinor:420_000,rentMinor:2_800,upkeepMinor:500,uses:['home','hotel'],interior:'home',build:{costMinor:320_000,days:4}},
  residence:{name:'Rezidans',floors:12,area:180,valueMinor:350_000,rentMinor:2_300,upkeepMinor:420,uses:['home','office'],interior:'home',build:{costMinor:270_000,days:4}},
  office:{name:'Ofis',floors:4,area:200,valueMinor:260_000,rentMinor:1_900,upkeepMinor:320,uses:['office','shop'],interior:'work',build:{costMinor:200_000,days:3}},
  shop:{name:'Dükkân',floors:1,area:70,valueMinor:140_000,rentMinor:1_100,upkeepMinor:180,uses:['shop','restaurant','office'],interior:'work',build:{costMinor:100_000,days:2}},
  market:{name:'Market',floors:1,area:300,valueMinor:280_000,rentMinor:2_000,upkeepMinor:380,uses:['shop','storage'],interior:'work',build:{costMinor:210_000,days:3}},
  restaurant:{name:'Restoran',floors:2,area:220,valueMinor:300_000,rentMinor:2_100,upkeepMinor:400,uses:['restaurant','shop'],interior:'work',build:{costMinor:230_000,days:3}},
  depot:{name:'Depo',floors:1,area:600,valueMinor:220_000,rentMinor:1_500,upkeepMinor:260,uses:['storage','production'],interior:'work',build:{costMinor:160_000,days:2}},
  factory:{name:'Fabrika',floors:2,area:1_500,valueMinor:600_000,rentMinor:4_000,upkeepMinor:800,uses:['production','storage'],interior:'work',build:{costMinor:480_000,days:5}},
  land:{name:'Arsa',floors:0,area:800,valueMinor:80_000,rentMinor:300,upkeepMinor:40,uses:['empty','farm'],interior:'none'},
  hotel:{name:'Otel',floors:8,area:2_000,valueMinor:900_000,rentMinor:6_000,upkeepMinor:1_200,uses:['hotel'],interior:'work',build:{costMinor:720_000,days:6}},
  business_center:{name:'İş merkezi',floors:15,area:3_000,valueMinor:1_100_000,rentMinor:7_500,upkeepMinor:1_500,uses:['office','shop'],interior:'work',build:{costMinor:880_000,days:6}},
  farmland:{name:'Tarım arazisi',floors:0,area:5_000,valueMinor:150_000,rentMinor:900,upkeepMinor:80,uses:['farm'],interior:'none'},
};
export type PropertyType=keyof typeof propertyTypes;
export const propertyUses:Record<string,string>={home:'Konut',office:'Ofis',shop:'Mağaza',restaurant:'Restoran',storage:'Depolama',production:'Üretim',hotel:'Konaklama',farm:'Tarım',empty:'Boş arsa'};
export const propertyRules={
  /** §31: how many guests one home may have at a time. */
  guestLimit:12,
  /** §31: how many of one product a home's fridge holds. */
  fridgeLimit:20,
  /** §31: how many copies of one piece a home may hold, and the share of the price paid back when one is taken out. */
  pieceCopies:3,pieceRefund:.5,
  /** Tax on the value, per game day. */
  taxRate:.001, cityBuyBack:.8, maxDevelopment:3, maxLevel:5, projectCost:.5, developCost:.25, developGain:.2, maxRentFactor:3,
  useChangeFeeMinor:5_000, mortgageDown:.2,
  /** Plots in each growth area outside the city (§18); neighbourhoods have no land. */
  landPerGrowthArea:15,
};
/** Furniture goes into fixed slots of a room plan; nothing is placed freely yet. */
export const interiorSlots:Record<'home'|'work',{id:string;name:string}[]>={
  home:[{id:'living',name:'Salon'},{id:'bedroom',name:'Yatak odası'},{id:'kitchen',name:'Mutfak'},{id:'bath',name:'Banyo'}],
  work:[{id:'front',name:'Karşılama'},{id:'desk',name:'Çalışma alanı'},{id:'store',name:'Depo köşesi'},{id:'rest',name:'Dinlenme alanı'}],
};
export const furniture:Record<string,{name:string;slot:string;priceMinor:number;premium?:boolean}>={
  royal_sofa:{name:'Kadife kanepe (premium)',slot:'living',priceMinor:0,premium:true},royal_bed:{name:'Kadife yatak (premium)',slot:'bedroom',priceMinor:0,premium:true},
  sofa:{name:'Kanepe takımı',slot:'living',priceMinor:6_000},tv_unit:{name:'TV ünitesi',slot:'living',priceMinor:4_000},
  bed:{name:'Çift kişilik yatak',slot:'bedroom',priceMinor:7_000},wardrobe:{name:'Gardırop',slot:'bedroom',priceMinor:5_000},
  kitchen_set:{name:'Mutfak dolabı',slot:'kitchen',priceMinor:8_000},dining:{name:'Yemek masası',slot:'kitchen',priceMinor:4_500},
  shower:{name:'Duş kabini',slot:'bath',priceMinor:3_500},vanity:{name:'Lavabo dolabı',slot:'bath',priceMinor:2_500},
  counter:{name:'Karşılama bankosu',slot:'front',priceMinor:5_000},showcase:{name:'Vitrin',slot:'front',priceMinor:6_000},
  desks:{name:'Çalışma masaları',slot:'desk',priceMinor:7_000},machines:{name:'Makine tezgâhı',slot:'desk',priceMinor:12_000},
  shelves:{name:'Depo rafları',slot:'store',priceMinor:4_000},cold_room:{name:'Soğuk oda',slot:'store',priceMinor:9_000},
  lounge:{name:'Dinlenme koltukları',slot:'rest',priceMinor:3_500},kitchenette:{name:'Çay ocağı',slot:'rest',priceMinor:3_000},
};
/** The fixed stock of one neighbourhood: one of every building and some land. Ids are `<hood>:<type>:<n>`. */
/** Neighbourhoods hold one of each building; land is sold only in the growth areas (`g_` zones) outside the city. */
export const propertyStock=(hood:string)=>hood.startsWith('g_')
  ?Array.from({length:propertyRules.landPerGrowthArea},(_,index)=>({id:`${hood}:land:${index+1}`,hood,type:'land',lot:`Arsa ${index+1}`}))
  :Object.keys(propertyTypes).filter(type=>type!=='land').map(type=>({id:`${hood}:${type}:1`,hood,type,lot:`Ada ${Object.keys(propertyTypes).indexOf(type)+1}, parsel 1`}));
/** Which kind of building in the world stands for a property type of an old neighbourhood (the first one of those kinds, in map order). Growth-area plots carry their own ids instead. */
export const propertyBuildingKinds:Record<string,string[]>={apartment:['flats'],house:['cottage','row','twin'],villa:['villa'],residence:['tower'],office:['office'],shop:['shop'],
  market:['mall'],depot:['warehouse'],factory:['works'],hotel:['hotel'],business_center:['spire'],farmland:['field','vineyard']};
export const propertyValue=(type:string,level:number)=>Math.round(propertyTypes[type].valueMinor*(1+propertyRules.developGain*level));
export * from './government.ts';

export * from './parties.ts';

export * from './fiscal.ts';
export * from './police.ts';
export * from './military.ts';

/** §33: reporting and silencing. */
/** §33: friends and private messages. */
export const friendRules={pendingMax:20,friendsMax:200,historyLimit:50,keepDays:30,messageCooldownMs:1500} as const;
/** §33: groups players set up for their friends. */
export const groupRules={ownedMax:3,membersMax:20,nameMax:30} as const;
/** §33: events at the café, restaurant and parks. Times are real minutes. */
export const eventRules={openMax:1,delays:[0,5,15,30,60] as number[],lengthMinutes:30,radius:8,titleMax:40,social:12,happiness:5,
  titles:['Tanışma buluşması','Kahve sohbeti','Akşam yemeği','Park yürüyüşü','Doğum günü kutlaması']};
export const moderationRules={
  reasons:{harassment:'Taciz',insult:'Hakaret',personal_data:'Kişisel bilgi isteme veya paylaşma',spam:'Sürekli tekrar',other:'Diğer'},
  reportsPerDay:10,
  // This many different people reporting somebody they heard, within the window, silences them until a manager looks.
  autoMute:{reporters:3,windowHours:24,hours:24},
  muteHours:[1,24,168],
} as const;
export type ReportReason=keyof typeof moderationRules.reasons;
export * from './premium.ts';
export * from './panel.ts';
export * from './tunables.ts';
export * from './contracts.ts';
