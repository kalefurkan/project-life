export const brand = {name:'Project Life', district:'Çınar Mahallesi', mark:'✳', accent:'#d7f4ad'};
export const rules = {startAge:16, startCash:250, walkSpeed:5, runSpeed:8, minutesPerDay:120};
export const tr = {objective:'Mahalleye alış', visit:'Mahalle marketini bul ve içeri gir.', done:'Market ziyaretini tamamladın.', interact:'Etkileşim', map:'Mahalle haritası'};

export const outfits = [
  {id:'amber', label:'Kehribar', color:0xe9a653},
  {id:'sage', label:'Adaçayı', color:0x779f8a},
  {id:'indigo', label:'Lacivert', color:0x68879e},
  {id:'rose', label:'Gül kurusu', color:0xa76b74},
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
export const marketRanks = [
  {name:'Market çırağı',minXp:0},
  {name:'Market görevlisi',minXp:marketTasks.price_check.minXp},
  {name:'Kıdemli market görevlisi',minXp:60},
];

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
export const officeRanks=[{name:'Ofis stajyeri',minXp:0},{name:'Ofis çalışanı',minXp:12},{name:'Kıdemli ofis çalışanı',minXp:48}] as const;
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
