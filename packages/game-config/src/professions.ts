import type {Gate} from './education.ts';
import {documentNames} from './education.ts';
import type {SkillId,SkillWeights} from './index.ts';
import type {Mini} from './shifts.ts';
import type {Prop} from './gestures.ts';

/** Professions are data only: the server engine and the client know none of them by name. A new one is a new `add` line here. */
export const professionClasses={worker:'İşçi sınıfı',blue:'Mavi yaka',white:'Beyaz yaka',public:'Kamu görevlileri'} as const;
export type ProfessionClass=keyof typeof professionClasses;
export const professionGroups={
  service:'Başlangıç ve hizmet meslekleri',technical:'Teknik ve mavi yaka meslekleri',construction:'İnşaat meslekleri',office:'Beyaz yaka meslekleri',
  transport:'Ulaşım ve lojistik meslekleri',production:'Tarım ve üretim meslekleri',public:'Kamu meslekleri',
} as const;
export type ProfessionGroup=keyof typeof professionGroups;
/** How a character makes a living. The server derives these; several can hold at once. */
export const workStatuses={unemployed:'Çalışmıyor',employee:'Çalışan',founder:'Girişimci',selfEmployed:'Serbest meslek sahibi',employer:'İşveren',retired:'Emekli'} as const;
export type WorkStatus=keyof typeof workStatuses;

export const workHours={
  day:{name:'08:00–18:00',from:8,to:18},early:{name:'05:00–15:00',from:5,to:15},shop:{name:'07:00–23:00',from:7,to:23},always:{name:'Gece ve gündüz',from:0,to:24},
} as const;
export type WorkHours=keyof typeof workHours;

/** Headwear and gear that come with a uniform. */
export type UniformRole='worker'|'office'|'police'|'nurse'|'pilot'|'captain'|'soldier'|'fire'|'chef'|'farmer'|'guard'|'cap';
/** What a uniform looks like on the character. */
export const uniforms:Record<string,{name:string;top:number;bottom:number;shoes:number;role?:UniformRole}>={
  apron:{name:'Servis önlüğü',top:0x2b8a67,bottom:0x2f363b,shoes:0x22262a},
  chef:{name:'Beyaz mutfak kıyafeti',top:0xf3f1ea,bottom:0x3b4046,shoes:0x22262a,role:'chef'},
  cleaner:{name:'Temizlik tulumu',top:0x3a86a8,bottom:0x2c6480,shoes:0x30363a,role:'cap'},
  courier:{name:'Kurye montu',top:0xd9833f,bottom:0x2f363b,shoes:0x22262a,role:'cap'},
  hotel:{name:'Otel üniforması',top:0x7a2f3d,bottom:0x2b2326,shoes:0x1c1a1a,role:'office'},
  guard:{name:'Güvenlik üniforması',top:0x3b4652,bottom:0x262d34,shoes:0x17191b,role:'guard'},
  garden:{name:'Bahçe kıyafeti',top:0x5f8f4a,bottom:0x5a4a38,shoes:0x3d3228,role:'farmer'},
  overall:{name:'İş tulumu',top:0x35597f,bottom:0x2c4868,shoes:0x3a2f26,role:'cap'},
  helmet:{name:'Baret ve yelek',top:0xe07f2d,bottom:0x46525a,shoes:0x8a5a34,role:'worker'},
  suit:{name:'Takım elbise',top:0x2f4a66,bottom:0x22303c,shoes:0x2a211b,role:'office'},
  robe:{name:'Cübbe',top:0x2a2430,bottom:0x221d27,shoes:0x17151a,role:'office'},
  casual:{name:'Ofis kıyafeti',top:0x6a7fa0,bottom:0x3b4453,shoes:0x2d2a28},
  medical:{name:'Sağlık kıyafeti',top:0xf1f4f3,bottom:0x7fb0b8,shoes:0xe9eeee,role:'nurse'},
  driver:{name:'Sürücü kıyafeti',top:0x4a6076,bottom:0x2c333b,shoes:0x25211e,role:'cap'},
  pilot:{name:'Uçuş üniforması',top:0x22324c,bottom:0x1b2538,shoes:0x17171a,role:'pilot'},
  sea:{name:'Denizci kıyafeti',top:0x27517a,bottom:0xe6e4da,shoes:0x2a2f33,role:'captain'},
  farm:{name:'Çiftçi kıyafeti',top:0x9a6a3c,bottom:0x3f5a77,shoes:0x4a3a2a,role:'farmer'},
  police:{name:'Polis üniforması',top:0x2b477d,bottom:0x1f2f52,shoes:0x1b1b1d,role:'police'},
  army:{name:'Asker üniforması',top:0x5b6a42,bottom:0x4b5838,shoes:0x2d2a20,role:'soldier'},
  fire:{name:'İtfaiye kıyafeti',top:0x8f2f27,bottom:0x3a2f2c,shoes:0x211d1b,role:'fire'},
};
/** Tools a profession may use; `prop` is what the character is seen holding. */
export const equipment:Record<string,{name:string;prop?:Prop}>={
  register:{name:'Yazar kasa',prop:'scanner'},box:{name:'Koli',prop:'box'},tray:{name:'Tepsi',prop:'tray'},cup:{name:'Kahve makinesi',prop:'cup'},broom:{name:'Süpürge',prop:'broom'},
  bike:{name:'Motosiklet'},forklift:{name:'Forklift'},paper:{name:'Dosya',prop:'paper'},phone:{name:'Telefon',prop:'phone'},radio:{name:'Telsiz',prop:'radio'},keys:{name:'Anahtarlık',prop:'keys'},
  shovel:{name:'Kürek',prop:'shovel'},wrench:{name:'İngiliz anahtarı',prop:'wrench'},hammer:{name:'Çekiç',prop:'hammer'},brush:{name:'Boya fırçası',prop:'brush'},torch:{name:'Kaynak makinesi',prop:'torch'},
  pan:{name:'Tava',prop:'pan'},bread:{name:'Ekmek küreği',prop:'bread'},scissors:{name:'Makas',prop:'scissors'},comb:{name:'Tarak',prop:'comb'},clipper:{name:'Saç makinesi',prop:'clipper'},
  machine:{name:'Üretim makinesi'},computer:{name:'Bilgisayar',prop:'laptop'},plan:{name:'Proje çizimi',prop:'blueprint'},excavator:{name:'Kepçe'},crane:{name:'Vinç'},mixer:{name:'Beton mikseri'},truck:{name:'Kamyon'},
  stethoscope:{name:'Stetoskop',prop:'stethoscope'},medicine:{name:'İlaç kutusu',prop:'medicine'},book:{name:'Kitap',prop:'book'},gavel:{name:'Tokmak',prop:'gavel'},safe:{name:'Kasa dairesi',prop:'cashbag'},
  taxi:{name:'Taksi'},bus:{name:'Otobüs'},train:{name:'Lokomotif'},plane:{name:'Uçak'},ship:{name:'Gemi'},tractor:{name:'Traktör'},net:{name:'Balık ağı',prop:'net'},bucket:{name:'Kova',prop:'bucket'},
  patrol:{name:'Devriye aracı'},hose:{name:'Yangın hortumu',prop:'hose'},
};
/** Powers that come with a post. Later systems ask for them; the server answers with `hasAuthority`. */
export const authorities:Record<string,string>={
  serve:'Müşteriye hizmet verme',cash:'Kasa açma ve para alma',stock:'Depoya giriş',clean:'Hizmet alanlarına giriş',guard:'Giriş kontrolü yapma',front:'Konuk kaydı açma',
  repair:'Onarım yapma ve teslim etme',electric:'Elektrik tesisatına müdahale',build:'Yapı imalatı',machine:'İş makinesi kullanma',site:'Şantiyeyi yönetme',sign:'Proje imzalama',safety:'İşi durdurma',
  accounts:'Mali kayıt tutma',code:'Yazılım yayınlama',design:'Tasarım onaylama',hire:'İşe alım önerme',credit:'Kredi dosyası hazırlama',defend:'Müvekkil temsil etme',teach:'Not verme',diagnose:'Tanı koyma',
  care:'Tedavi uygulama',dispense:'İlaç verme',manage:'Ekip yönetme',direct:'Şirket adına karar verme',drive:'Yolcu taşıma',haul:'Ağır yük taşıma',cargo:'Gönderi teslim etme',rail:'Tren kullanma',
  fly:'Uçak kullanma',sail:'Gemi kullanma',farm:'Ürün yetiştirme ve satma',animals:'Hayvan bakımı',fish:'Avlanma',food:'Gıda üretimi',mine:'Maden sahasına giriş',record:'Resmî kayıt açma',
  inspect:'Denetim yapma',review:'Rapor onaylama',assign:'Görev atama',fine:'Ceza yazma',arrest:'Gözaltı yapma',defence:'Askerî bölgeye giriş',rescue:'Yangına müdahale',judge:'Karar verme',prosecute:'Soruşturma açma',tax:'Vergi incelemesi',
  district:'İlçe yönetimi',province:'İl yönetimi',city:'Belediye yönetimi',law:'Kanun önerme ve oylama',ministry:'Bakanlık yönetimi',state:'Devlet yönetimi',
};

/** A spot written as `place.spot` lies in another workplace. */
export type DutyStep={spot:string;label:string;mini?:Mini};
export type DutyType={name:string;steps:DutyStep[]};
export type CareerStep={name:string;minXp:number;tasks:number;competence:number;performance:number;rating:number;shifts:number;
  /** Titles come by themselves, from the employer, or with a business of one's own. */
  mode:'auto'|'employer'|'owner';documents:string[][];business?:{sector:string;chain:boolean}};
export type Profession={
  id:string;name:string;class:ProfessionClass;groups:ProfessionGroup[];minAge:number;
  education:string[][];certificates:string[][];skills:SkillWeights;
  /** Experience (XP) in other professions, all of it required. */
  experience:Record<string,number>;
  /** Pay for a full game day (minor units). A day holds `professionRules.dutiesPerDay` duties. */
  salary:{start:number;min:number;max:number};
  hours:WorkHours;duties:DutyType[];uniform:string;equipment:string[];workplace:string;
  career:CareerStep[];retirement:{age:number;tasks:number;dailyMinor:number};
  authorities:string[];
  /** The lowest title (career index) that may use a power; powers not listed come with the post. */
  authorityRanks:Record<string,number>;weights:SkillWeights;effort:number;selfEmployed:boolean;
  /** Open posts are applied for; the others are filled by an election (§21) or an appointment (§20). */
  entry:'open'|'election'|'appointment';
  /** Separate ladders inside one profession (§26); the one a person walks is kept with their progress. */
  tracks?:Partial<Record<TrackId,Track>>;
};
export type TrackId='officer'|'nco'|'enlisted';
/** A ladder inside a profession: its own titles, powers and pay, opened by the documents in `needs` (any one group). */
export type Track={id:TrackId;name:string;career:CareerStep[];authorityRanks:Record<string,number>;payFactor:number;needs:string[][]};
export const professionRules={
  dutiesPerDay:8,xpPerDuty:12,stepSeconds:3,reach:1.3,
  career:[
    {minXp:0,tasks:0,competence:0,performance:0,rating:0,shifts:0},{minXp:60,tasks:5,competence:1.8,performance:40,rating:2,shifts:1},
    {minXp:160,tasks:13,competence:2.6,performance:50,rating:3,shifts:2},{minXp:320,tasks:26,competence:3.4,performance:60,rating:3,shifts:3},
    {minXp:520,tasks:42,competence:3.8,performance:70,rating:4,shifts:5},{minXp:780,tasks:62,competence:4.2,performance:75,rating:4,shifts:7},
    {minXp:1100,tasks:88,competence:4.6,performance:80,rating:4,shifts:9},
    {minXp:1480,tasks:120,competence:4.8,performance:85,rating:4,shifts:12}],
  /** The first four titles share the pay range of the post; every title above adds this much. */
  payRanks:3,payAbove:.15,
  /** Tired minds earn less, but never below the minimum of the post. */
  lowMotivation:30,lowFactor:.9,payPerLevel:.02,
};
export const professions:Record<string,Profession>={};

const list=(text:string)=>text?text.split(','):[];
const groupsOf=(text:string)=>text?text.split('+').map(group=>group.split('/')):[];
const weigh=(text:string):SkillWeights=>Object.fromEntries(list(text).map(part=>{const [,skill,value]=part.match(/^([a-z]+)([\d.]+)$/)!;return [skill,Number(value)];}));
const duty=(text:string):DutyType=>{
  const [name,steps]=text.split(': ');
  return {name,steps:steps.split(' > ').map(step=>{const [spot,text]=step.split('='), [label,mini]=text.split('~');return mini?{spot,label,mini:mini as Mini}:{spot,label};})};
};
type Short={a?:number;edu?:string;cert?:string;skill?:string;after?:Record<string,number>;pay:[number,number];h?:WorkHours;u:string;eq:string;at:string;career:string;old?:[number,number];
  can:string;w:string;effort?:number;self?:boolean;entry?:Profession['entry'];also?:ProfessionGroup};
/** Titles above the first four. A plain one is a post the employer gives, `+` is a business of one's own, `++` a chain of them. */
const higher:Record<string,string>={
  market:'Mağaza müdürü|+Market sahibi|++Market zinciri sahibi',
  cashier:'Mağaza müdür yardımcısı|Mağaza müdürü',
  waiter:'Restoran müdürü|+Restoran sahibi|++Restoran zinciri sahibi',
  busser:'Salon şefi|Restoran müdür yardımcısı',
  barista:'Kafe müdürü|+Kafe sahibi|++Kafe zinciri sahibi',
  cleaner:'Bölge temizlik amiri|+Temizlik şirketi sahibi|++Temizlik grubu sahibi',
  courier:'Dağıtım müdürü|+Kurye şirketi sahibi|++Kurye ağı sahibi',
  warehouse:'Depo müdürü|Lojistik merkezi müdürü',
  parking:'Otopark müdürü|+Otopark işletmecisi|++Otopark zinciri sahibi',
  receptionist:'Otel müdür yardımcısı|Otel müdürü',
  security:'Güvenlik müdürü|+Güvenlik şirketi sahibi',
  gardener:'Park ve bahçeler müdürü|+Peyzaj şirketi sahibi',
  sales:'Mağaza müdürü|Bölge müdürü',
  hotel:'Otel müdür yardımcısı|Otel müdürü',
  operator:'Üretim şefi|Üretim müdürü',
  factory:'Üretim şefi|Üretim müdürü',
  technician:'Bakım müdürü|Teknik direktör',
  welder:'Kaynak atölyesi yöneticisi|+Kaynak atölyesi sahibi',
  furniture:'Üretim yöneticisi|+Mobilya atölyesi sahibi|++Mobilya markası sahibi',
  barber:'Salon Yöneticisi|+Salon Sahibi|++Zincir İşletme Sahibi',
  hairdresser:'Salon yöneticisi|+Kuaför salonu sahibi|++Kuaför zinciri sahibi',
  cook:'Mutfak müdürü|+Restoran sahibi|++Restoran zinciri sahibi',
  baker:'Fırın yöneticisi|+Fırın sahibi|++Fırın zinciri sahibi',
  tailor:'Atölye yöneticisi|+Terzi dükkânı sahibi|++Giyim markası sahibi',
  construction:'Saha sorumlusu|+Taşeron firma sahibi',
  formwork:'Kalıp ekipleri sorumlusu|+Kalıp firması sahibi',
  rebar:'Demir ekipleri sorumlusu|+Demir firması sahibi',
  mason:'Duvar ekipleri sorumlusu|+Duvar firması sahibi',
  excavator:'Hafriyat sorumlusu|+Hafriyat firması sahibi',
  crane:'Vinç sorumlusu|+Vinç firması sahibi',
  mixer:'Beton sevkiyat sorumlusu|Beton santrali müdürü',
  truck:'Nakliye müdürü|+Nakliye firması sahibi|++Nakliye filosu sahibi',
  machinist:'Servis müdürü|+Makine servisi sahibi',
  sitechief:'Bölge şantiye müdürü|İnşaat direktörü',
  engineer_civil:'Proje müdürü|Teknik direktör',
  architect:'Tasarım direktörü|+Mimarlık bürosu sahibi',
  contractor:'Proje geliştirme yöneticisi|+İnşaat şirketi sahibi|++Yapı grubu sahibi',
  safety:'İş güvenliği müdürü|+İş güvenliği firması sahibi',
  accountant:'Mali işler müdürü|+Muhasebe bürosu sahibi',
  developer:'Yazılım müdürü|Teknoloji direktörü|+Yazılım şirketi sahibi',
  designer:'Kreatif direktör|+Tasarım ajansı sahibi',
  hr:'İK direktörü|İnsan kaynakları genel müdür yardımcısı',
  finance:'Finans direktörü|Mali işler genel müdür yardımcısı',
  banker:'Bölge müdürü|Bankacılık direktörü',
  lawyer:'Kıdemli ortak|+Hukuk bürosu sahibi',
  engineer:'Mühendislik müdürü|Teknik direktör',
  teacher:'Müdür yardımcısı|Okul müdürü',
  doctor:'Klinik direktörü|Hastane genel direktörü',
  nurse:'Hemşirelik hizmetleri müdürü|Bakım hizmetleri direktörü',
  pharmacist:'Eczane yöneticisi|+Eczane sahibi',
  marketing:'Pazarlama direktörü|Pazarlama genel müdür yardımcısı',
  salesmanager:'Satış genel müdür yardımcısı|Ticaret direktörü',
  projectmanager:'Portföy direktörü|Operasyon direktörü',
  businessmanager:'İşletme genel müdür yardımcısı|Genel müdür adayı',
  generalmanager:'Yönetim kurulu üyesi|Yönetim kurulu başkan yardımcısı',
  ceo:'Yönetim kurulu üyesi|Yönetim kurulu başkanı',
  taxi:'Durak yöneticisi|+Taksi işletmesi sahibi|++Taksi filosu sahibi',
  busdriver:'Hareket müdürü|Ulaşım müdürü',
  cargo:'Bölge müdürü|+Kargo şirketi sahibi',
  logistics:'Tedarik zinciri direktörü|+Lojistik şirketi sahibi',
  traindriver:'Depo müdürü|Demiryolu işletme müdürü',
  pilot:'Filo şefi|Uçuş direktörü',
  port:'Liman şefi|Liman müdürü',
  captain:'Filo kaptanı|Filo müdürü',
  farmer:'Çiftlik yöneticisi|+Tarım işletmesi sahibi|++Tarım grubu sahibi',
  livestock:'Çiftlik yöneticisi|+Hayvancılık şirketi sahibi',
  fisher:'Filo yöneticisi|+Balıkçılık şirketi sahibi',
  foodmaker:'Üretim müdürü|+Gıda şirketi sahibi|++Gıda markası sahibi',
  miner:'Ocak şefi|Maden işletme müdürü',
  agronomist:'Tarım danışma müdürü|Tarım direktörü',
  factorymanager:'Üretim grup direktörü|Sanayi genel müdürü',
  clerk:'Şube müdürü|Daire müdürü',
  municipal:'Müdür yardımcısı|Birim müdürü',
  zabita:'Zabıta şube müdürü|Zabıta müdürü',
  police:'Başkomiser|Emniyet amiri|Emniyet müdürü',
  soldier:'Binbaşı|Yarbay|Albay',
  firefighter:'İtfaiye şube müdürü|İtfaiye müdürü',
  judge:'Yüksek mahkeme üyesi|Yüksek mahkeme daire başkanı',
  prosecutor:'Bölge başsavcı vekili|Bölge başsavcısı',
  taxofficer:'Vergi grup müdürü|Vergi dairesi başkanı',
  publicmanager:'Genel müdür|Müsteşar',
  electrician:'Ekip yöneticisi|+Elektrik işletmesi sahibi|++Elektrik zinciri sahibi',
  plumber:'Ekip yöneticisi|+Tesisat işletmesi sahibi|++Tesisat zinciri sahibi',
  carpenter:'Ekip yöneticisi|+Marangoz işletmesi sahibi|++Marangoz zinciri sahibi',
  painter:'Ekip yöneticisi|+Boya işletmesi sahibi|++Boya zinciri sahibi',
  mechanic:'Ekip yöneticisi|+Oto servis işletmesi sahibi|++Oto servis zinciri sahibi',
  tyre:'Ekip yöneticisi|+Lastik servisi işletmesi sahibi|++Lastik servisi zinciri sahibi',
  hvac:'Ekip yöneticisi|+Klima servisi işletmesi sahibi|++Klima servisi zinciri sahibi',
};
const sectorAt:Record<string,string>={market:'retail',gallery:'retail',site:'construction',depot:'logistics',garage:'logistics',port:'logistics'};
const stepsOf=(id:string,s:Short):CareerStep[]=>ladder(id,s,[...s.career.split('|'),...(higher[id]??'').split('|').filter(Boolean)]);
const ladder=(id:string,s:Short,titles:string[]):CareerStep[]=>titles.map((title,i)=>{
  const marks=title.match(/^\+*/)![0].length;
  return {name:title.slice(marks),...professionRules.career[i],mode:marks?'owner':i>3||i===3&&!s.self?'employer':'auto',
    documents:i>3&&!marks&&cls!=='public'?[['management','uni_business']]:[],
    ...(marks?{business:{sector:id==='developer'||id==='designer'?'technology':sectorAt[s.at]??'services',chain:marks>1}}:{})};
});
let group:ProfessionGroup='service', cls:ProfessionClass='worker';
function add(id:string,name:string,s:Short,...duties:string[]) {
  const start=s.pay[0]*100, [age,tasks]=s.old??[60,24];
  professions[id]={id,name,class:cls,groups:s.also?[group,s.also]:[group],minAge:s.a??18,education:groupsOf(s.edu??''),certificates:groupsOf(s.cert??''),skills:weigh(s.skill??''),experience:s.after??{},
    salary:{start,min:Math.round(start*.85/100)*100,max:s.pay[1]*100},hours:s.h??'day',duties:duties.map(duty),uniform:s.u,equipment:list(s.eq),workplace:s.at,
    career:stepsOf(id,s),retirement:{age,tasks,dailyMinor:Math.round(start*.12/100)*100},
    authorities:list(s.can).map(id=>id.split('@')[0]),authorityRanks:Object.fromEntries(list(s.can).filter(id=>id.includes('@')).map(id=>{const [a,r]=id.split('@');return [a,Number(r)];})),weights:Object.fromEntries(Object.entries(weigh(s.w)).map(([skill,share])=>[skill,share/10])),effort:s.effort??1,selfEmployed:s.self??false,entry:s.entry??'open'};
}

// ————— Service
add('market','Market çalışanı',{a:16,pay:[160,260],h:'shop',u:'apron',eq:'box,paper',at:'market',career:'Market çırağı|Reyon görevlisi|Kıdemli reyon görevlisi|Reyon sorumlusu',can:'serve,stock',w:'trade5,communication3,stamina2'},
  'Reyon düzeni: shelf=Rafı kontrol et > shelf=Ürünleri diz~sort > checkout=Listeyi bırak','Ürün stoklama: fridge=Dolabı kontrol et > shelf=Eksik ürünü yerleştir~stock > fridge=Dolabı kapat','Kasa işlemleri: checkout=Kasayı aç > checkout=Para üstünü ver~cash > checkout=Fişi ver','Depo kontrolü: fridge=Depoya bak > fridge=Kolileri say~count > checkout=Sayımı yaz');
add('cashier','Kasiyer',{a:16,skill:'finance1',pay:[165,270],h:'shop',u:'apron',eq:'register,paper',at:'market',career:'Kasiyer adayı|Kasiyer|Kıdemli kasiyer|Kasa sorumlusu',can:'cash,serve',w:'finance5,communication3,trade2'},
  'Kasa hizmeti: checkout=Kasayı aç > checkout=Ürünleri okut > checkout=Ödemeyi al','Kasa kapanışı: checkout=Parayı say > checkout=Fişleri topla > shelf=Bırakılan ürünü yerine koy');
add('waiter','Garson',{a:16,cert:'service',pay:[170,290],h:'shop',u:'apron',eq:'tray,paper',at:'restaurant',career:'Garson adayı|Garson|Kıdemli garson|Şef garson',can:'serve',w:'communication5,stamina3,persuasion2'},
  'Masa servisi: table=Siparişi al > register=Siparişi gir > table=Yemeği götür','Hesap: table2=Masayı topla > register=Hesabı çıkar > table2=Hesabı götür');
add('busser','Komi',{a:16,pay:[150,230],h:'shop',u:'apron',eq:'tray,broom',at:'restaurant',career:'Komi çırağı|Komi|Kıdemli komi|Servis yardımcısı',can:'serve,clean',w:'stamina5,communication3,handcraft2'},
  'Masa hazırlığı: table=Masayı sil > sink=Tabakları getir > table2=Masayı kur','Bulaşık taşıma: table2=Tabakları topla > sink=Bulaşığı bırak > floor=Yeri süpür');
add('barista','Barista',{a:16,cert:'service',pay:[170,290],h:'shop',u:'apron',eq:'cup,tray',at:'cafe',career:'Barista adayı|Barista|Kıdemli barista|Kahve ustası',can:'serve,cash',w:'handcraft4,communication4,creativity2'},
  'Kahve siparişi: register=Siparişi al > coffee=Kahveyi hazırla > table=Kahveyi götür','Tezgâh bakımı: coffee=Makineyi temizle > pastry=Vitrini doldur > register=Kasayı kontrol et');
add('cleaner','Temizlik görevlisi',{a:16,pay:[150,230],h:'always',u:'cleaner',eq:'broom,bucket',at:'street',career:'Temizlik görevlisi adayı|Temizlik görevlisi|Kıdemli temizlik görevlisi|Temizlik sorumlusu',can:'clean',w:'stamina6,handcraft4',effort:1.3},
  'Meydan temizliği: square=Meydanı süpür > market=Kaldırımı süpür > park=Çöpleri topla','Park temizliği: park=Yaprakları süpür > garden=Çöp kutusunu boşalt > square=Yeri yıka');
add('courier','Kurye',{cert:'driving_b',pay:[200,330],h:'shop',u:'courier',eq:'bike,box,phone',at:'depot',career:'Kurye adayı|Kurye|Kıdemli kurye|Kurye şefi',can:'cargo',w:'driving6,stamina4',effort:1.2},
  'Park teslimatı: parcels=Teslimatı al~count > desk=Adresi haritada bul~map > street.park=Paketi teslim et','Meydan teslimatı: parcels=Teslimatı al~count > desk=Adresi haritada bul~map > street.square=Paketi teslim et','Market teslimatı: parcels=Teslimatı al~count > desk=Adresi haritada bul~map > street.market=Paketi teslim et');
add('warehouse','Depo çalışanı',{pay:[175,290],h:'always',u:'overall',eq:'box,forklift',at:'depot',career:'Depo yardımcısı|Depo çalışanı|Kıdemli depo çalışanı|Depo sorumlusu',can:'stock',w:'strength4,stamina3,management3',effort:1.4},
  'Mal kabul: van=Koliyi indir > shelf=Rafa yerleştir > desk=Kaydı gir','Sipariş toplama: desk=Listeyi al > shelf=Ürünü bul > parcels=Paketi hazırla');
add('parking','Otopark görevlisi',{a:16,pay:[150,230],h:'always',u:'guard',eq:'radio,keys',at:'street',career:'Otopark yardımcısı|Otopark görevlisi|Kıdemli otopark görevlisi|Otopark sorumlusu',can:'guard,cash',w:'communication5,problem3,driving2'},
  'Araç karşılama: parking=Aracı yönlendir > booth=Fiş kes > parking=Yer göster','Çıkış kontrolü: booth=Ücreti al > parking=Aracı çıkar > booth=Kaydı kapat');
add('receptionist','Resepsiyonist',{cert:'english',pay:[200,340],h:'always',u:'hotel',eq:'computer,phone,keys',at:'hotel',career:'Stajyer resepsiyonist|Resepsiyonist|Kıdemli resepsiyonist|Ön büro şefi',can:'front,cash',w:'communication5,computer3,persuasion2'},
  'Konuk girişi: reception=Konuğu karşıla > computer=Kaydı aç > keys=Anahtarı ver','Rezervasyon: phone=Telefonu yanıtla > computer=Odayı ayır > reception=Notu bırak');
add('security','Güvenlik görevlisi',{skill:'strength2',pay:[190,320],h:'always',u:'guard',eq:'radio,keys',at:'bank',career:'Güvenlik adayı|Güvenlik görevlisi|Kıdemli güvenlik görevlisi|Güvenlik amiri',can:'guard',w:'strength4,stamina3,communication3'},
  'Giriş kontrolü: entrance=Kapıyı kontrol et > cameras=Kameraları izle > safe=Kasa kapısını kontrol et','Gece turu: safe=Kilitleri dene > entrance=Girişe bak > cameras=Raporu yaz');
add('gardener','Bahçıvan',{a:16,pay:[160,270],h:'day',u:'garden',eq:'shovel,bucket',at:'street',career:'Bahçıvan çırağı|Bahçıvan|Usta bahçıvan|Peyzaj sorumlusu',can:'farm',w:'handcraft4,stamina4,creativity2',effort:1.2},
  'Çiçek bakımı: garden=Toprağı kaz > garden=Fideyi dik > park=Çimi sula','Ağaç bakımı: park=Dalları topla > square=Saksıyı sula > garden=Gübreyi ser');
add('sales','Satış danışmanı',{a:16,pay:[180,340],h:'shop',u:'casual',eq:'paper,phone',at:'gallery',career:'Satış stajyeri|Satış danışmanı|Kıdemli satış danışmanı|Satış şefi',can:'serve',w:'persuasion5,trade3,communication2'},
  'Müşteri görüşmesi: showroom=Müşteriyi karşıla > showroom2=Aracı tanıt > desk=Teklifi yaz','Takip araması: desk=Müşteriyi ara > showroom=Etiketi yenile > desk=Notu kaydet');
add('hotel','Otel çalışanı',{a:16,pay:[165,270],h:'always',u:'hotel',eq:'broom,tray,keys',at:'hotel',career:'Otel yardımcısı|Kat görevlisi|Kıdemli kat görevlisi|Kat şefi',can:'front,clean',w:'stamina4,communication4,handcraft2'},
  'Oda hazırlığı: keys=Anahtarı al > room=Yatağı yap > room2=Havluları değiştir','Bagaj hizmeti: luggage=Bavulu al > room=Bavulu odaya bırak > reception=Bilgi ver');

// ————— Technical
group='technical';cls='blue';
const trade='vocational_school';
add('electrician','Elektrikçi',{edu:'',cert:`tech_electric/${trade}`,skill:'technical2',pay:[260,460],u:'overall',eq:'wrench,paper',at:'workshop',career:'Elektrikçi çırağı|Elektrikçi kalfası|Elektrikçi|Usta elektrikçi',can:'electric,repair',w:'technical5,problem3,handcraft2',self:true},
  'Pano bakımı: panel=Sigortayı kontrol et > panel=Kabloyu bağla > desk=Formu doldur','Cihaz onarımı: bench=Cihazı aç > bench=Parçayı değiştir > panel=Akımı ölç');
add('plumber','Su tesisatçısı',{cert:`tech_electric/${trade}`,pay:[250,440],u:'overall',eq:'wrench,bucket',at:'workshop',career:'Tesisatçı çırağı|Tesisatçı kalfası|Su tesisatçısı|Usta tesisatçı',can:'repair',w:'technical5,handcraft4,strength1',self:true},
  'Musluk onarımı: pipes=Vanayı kapat > pipes=Contayı değiştir > desk=Formu doldur','Boru döşeme: bench=Boruyu kes > pipes=Boruyu bağla > pipes=Sızıntıyı dene');
add('carpenter','Marangoz',{a:16,skill:'handcraft2',pay:[230,420],u:'overall',eq:'hammer,paper',at:'workshop',career:'Marangoz çırağı|Marangoz kalfası|Marangoz|Usta marangoz',can:'repair',w:'handcraft6,creativity2,building2',self:true},
  'Dolap yapımı: saw=Tahtayı kes > bench=Parçaları birleştir > bench=Yüzeyi zımparala','Kapı onarımı: bench=Menteşeyi sök > saw=Kenarı düzelt > bench=Kapıyı tak');
add('painter','Boyacı',{a:16,pay:[220,380],u:'overall',eq:'brush,bucket',at:'workshop',career:'Boyacı çırağı|Boyacı kalfası|Boyacı|Usta boyacı',can:'repair',w:'handcraft6,creativity2,stamina2',self:true},
  'Duvar boyama: paint=Duvarı zımparala > paint=Astarı sür > paint=Boyayı sür','Renk hazırlığı: bench=Boyayı karıştır > paint=Deneme yap > desk=Rengi kaydet');
add('welder','Kaynakçı',{cert:`tech_auto/${trade}+safety`,skill:'technical2',pay:[260,460],u:'overall',eq:'torch,hammer',at:'workshop',career:'Kaynakçı çırağı|Kaynakçı kalfası|Kaynakçı|Usta kaynakçı',can:'repair,build',w:'technical4,handcraft4,strength2',effort:1.2},
  'Demir kapı: saw=Profili kes > weld=Parçayı kaynat > weld=Dikişi temizle','Korkuluk onarımı: weld=Çatlağı bul > weld=Kaynağı çek > paint=Koruyucu sür');
add('mechanic','Oto tamircisi',{cert:`tech_auto/${trade}`,skill:'technical2',pay:[260,460],u:'overall',eq:'wrench,paper',at:'gallery',career:'Tamirci çırağı|Tamirci kalfası|Oto tamircisi|Usta tamirci',can:'repair',w:'technical5,problem3,handcraft2',self:true},
  'Motor bakımı: lift=Aracı kaldır > lift=Yağı değiştir > desk=Servis formunu yaz','Arıza tespiti: lift=Motoru dinle > parts=Parçayı bul > lift=Parçayı tak');
add('tyre','Lastikçi',{a:16,cert:`tech_auto/${trade}`,pay:[220,380],u:'overall',eq:'wrench,bucket',at:'gallery',career:'Lastikçi çırağı|Lastikçi kalfası|Lastikçi|Usta lastikçi',can:'repair',w:'handcraft5,strength3,technical2',self:true},
  'Lastik değişimi: lift=Tekeri sök > tyres=Lastiği değiştir > lift=Tekeri tak','Balans ayarı: tyres=Tekeri döndür > tyres=Ağırlığı tak > desk=Fişi yaz');
add('operator','Makine operatörü',{cert:'tech_auto+safety',skill:'technical2',pay:[260,440],h:'always',u:'overall',eq:'machine,paper',at:'factory',career:'Operatör yardımcısı|Makine operatörü|Kıdemli operatör|Hat sorumlusu',can:'machine',w:'technical5,problem3,stamina2'},
  'Makine ayarı: control=Ayarı gir > press=Makineyi çalıştır > conveyor=Ürünü kontrol et','Kalıp değişimi: press=Makineyi durdur > crates=Kalıbı getir > press=Kalıbı tak');
add('factory','Fabrika işçisi',{cert:'safety',pay:[200,330],h:'always',u:'overall',eq:'box,machine',at:'factory',career:'Fabrika işçisi adayı|Fabrika işçisi|Kıdemli fabrika işçisi|Vardiya sorumlusu',can:'stock',w:'stamina5,strength3,technical2',effort:1.4},
  'Paketleme: conveyor=Ürünü ayır > crates=Koliye koy > forklift=Koliyi taşı','Hammadde: forklift=Paleti getir > crates=Koliyi aç > conveyor=Banda koy');
add('technician','Üretim teknisyeni',{edu:trade,skill:'technical3',pay:[300,520],h:'always',u:'overall',eq:'wrench,computer',at:'factory',career:'Stajyer teknisyen|Üretim teknisyeni|Kıdemli teknisyen|Baş teknisyen',can:'repair,machine',w:'technical6,problem4'},
  'Hat bakımı: control=Verileri oku > press=Makineyi yağla > conveyor=Bandı ayarla','Arıza: panel=Panoyu kontrol et > press=Parçayı değiştir > control=Raporu gir');
add('hvac','Klima teknisyeni',{cert:'tech_electric',skill:'technical2',pay:[260,450],u:'overall',eq:'wrench,paper',at:'workshop',career:'Klima çırağı|Klima kalfası|Klima teknisyeni|Usta klima teknisyeni',can:'repair,electric',w:'technical6,handcraft4',self:true},
  'Klima montajı: hvac=Yeri işaretle > hvac=Cihazı as > panel=Hattı bağla','Klima bakımı: hvac=Filtreyi temizle > hvac=Gazı ölç > desk=Formu yaz');
add('furniture','Mobilya ustası',{skill:'handcraft3,creativity2',after:{carpenter:60},pay:[300,540],u:'overall',eq:'hammer,brush',at:'workshop',career:'Mobilya kalfası|Mobilya ustası|Kıdemli usta|Atölye şefi',can:'repair,design',w:'handcraft6,creativity4',self:true},
  'Koltuk yapımı: saw=İskeleti kes > bench=İskeleti kur > sewing=Kumaşı geçir','Vernik: bench=Yüzeyi hazırla > paint=Verniği sür > bench=Parlat');
add('barber','Berber',{a:16,pay:[200,380],h:'shop',u:'apron',eq:'comb,scissors,clipper',at:'barber',career:'Çırak|Kalfa|Berber|Usta Berber',can:'serve,cash',w:'handcraft5,creativity3,persuasion2',self:true},
  'Saç kesimi: waiting=Müşteriyi karşıla~greet > chair=Saç modelini seç~hair > chair=Saçı kes~cut > waiting=Hizmet bedelini al~cash','Salon düzeni: mirror=Aynayı sil > waiting=Randevuyu yaz~report > mirror=Aletleri temizle');
add('hairdresser','Kuaför',{a:16,skill:'creativity2',pay:[210,400],h:'shop',u:'apron',eq:'comb,scissors',at:'barber',career:'Kuaför çırağı|Kuaför kalfası|Kuaför|Usta kuaför',can:'serve,cash',w:'creativity5,handcraft3,communication2',self:true},
  'Saç şekillendirme: chair2=Modeli seç > chair2=Saçı tara > chair2=Fön çek','Saç boyama: mirror=Boyayı hazırla > chair2=Boyayı sür > chair2=Saçı yıka');
add('cook','Aşçı',{cert:'service',skill:'handcraft2',pay:[240,460],h:'shop',u:'chef',eq:'pan,paper',at:'restaurant',career:'Aşçı çırağı|Aşçı yardımcısı|Aşçı|Aşçıbaşı',can:'food,serve',w:'handcraft5,creativity3,stamina2'},
  'Ana yemek: prep=Malzemeyi doğra > stove=Yemeği pişir > register=Tabağı çıkar','Çorba: sink=Sebzeyi yıka > prep=Sebzeyi doğra > stove=Çorbayı karıştır');
add('baker','Fırıncı',{cert:'service',pay:[220,400],h:'early',u:'chef',eq:'bread,box',at:'bakery',career:'Fırıncı çırağı|Fırıncı kalfası|Fırıncı|Usta fırıncı',can:'food',w:'handcraft6,stamina4',self:true},
  'Ekmek yapımı: dough=Hamuru yoğur > oven=Ekmeği ver > shelf=Ekmeği diz','Simit yapımı: dough=Halkaları yap > oven=Simidi pişir > counter=Tezgâha koy');
add('tailor','Terzi',{a:16,skill:'handcraft2',pay:[210,400],u:'casual',eq:'scissors,paper',at:'workshop',career:'Terzi çırağı|Terzi kalfası|Terzi|Usta terzi',can:'design,serve',w:'handcraft6,creativity4',self:true},
  'Ceket dikimi: desk=Ölçüyü yaz > bench=Kumaşı kes > sewing=Dikişi geç','Tadilat: sewing=Paçayı işaretle > sewing=Dikişi geç > desk=Teslim fişini yaz');

// ————— Construction
group='construction';
add('construction','İnşaat işçisi',{cert:'safety',pay:[210,340],u:'helmet',eq:'shovel,box',at:'site',career:'Şantiye işçisi|İnşaat işçisi|Kıdemli işçi|Ekip başı',can:'build',w:'strength5,stamina3,building2',effort:1.6,old:[58,24]},
  'Malzeme taşıma: materials=Malzemeyi al~count > mixer=Harca dök > wall=Harcı taşı','Duvar örme: materials=Tuğlayı al > wall=Duvarı ör~wall > wall=Duvarı kontrol et','Ekip işi: plans=Görevi sırala~project > formwork=Kalıbı tut > rebar=Demiri bağla~path');
add('formwork','Kalıp ustası',{cert:'tech_building+safety',skill:'building2',pay:[270,480],u:'helmet',eq:'hammer,plan',at:'site',career:'Kalıpçı çırağı|Kalıpçı kalfası|Kalıp ustası|Baş kalıpçı',can:'build',w:'building5,handcraft3,strength2',effort:1.4,old:[58,24]},
  'Kolon kalıbı: plans=Ölçüyü oku > formwork=Kalıbı kur > formwork=Kalıbı çak','Kalıp sökme: formwork=Çivileri sök > materials=Tahtayı istifle > plans=Kaydı gir');
add('rebar','Demir ustası',{cert:'tech_building+safety',skill:'building2',pay:[270,480],u:'helmet',eq:'hammer,wrench',at:'site',career:'Demirci çırağı|Demirci kalfası|Demir ustası|Baş demirci',can:'build',w:'building4,strength4,handcraft2',effort:1.5,old:[58,24]},
  'Donatı: plans=Donatı planını oku > rebar=Demiri bük > rebar=Demiri bağla','Etriye: materials=Demiri getir > rebar=Etriye yap > formwork=Etriyeyi yerleştir');
add('mason','Duvar ustası',{cert:'tech_building+safety',skill:'building2',pay:[270,470],u:'helmet',eq:'hammer,bucket',at:'site',career:'Duvarcı çırağı|Duvarcı kalfası|Duvar ustası|Baş duvarcı',can:'build',w:'building5,handcraft4,stamina1',effort:1.4,old:[58,24]},
  'Tuğla duvar: mixer=Harcı hazırla > wall=Tuğlayı diz > wall=Teraziye bak','Sıva: mixer=Sıvayı karıştır > wall=Sıvayı sür > wall=Yüzeyi düzelt');
add('excavator','Kepçe operatörü',{a:21,cert:'driving_c+safety',skill:'driving2',pay:[320,560],u:'helmet',eq:'excavator,radio',at:'site',career:'Kepçe operatörü adayı|Kepçe operatörü|Kıdemli operatör|Baş operatör',can:'machine',w:'driving6,building2,technical2'},
  'Temel kazısı: excavator=Makineyi çalıştır > excavator=Toprağı kaz > truck=Kamyonu doldur','Makine kontrolü: excavator=Yağı kontrol et > excavator=Kepçeyi dene > plans=Formu doldur');
add('crane','Vinç operatörü',{a:21,cert:'driving_c+safety',skill:'driving2',pay:[330,580],u:'helmet',eq:'crane,radio',at:'site',career:'Vinç operatörü adayı|Vinç operatörü|Kıdemli operatör|Baş operatör',can:'machine',w:'driving5,technical3,problem2'},
  'Yük kaldırma: rebar=Yükü bağla > crane=Yükü kaldır > crane=Yükü indir','Günlük kontrol: crane=Halatı kontrol et > crane=Freni dene > plans=Formu doldur');
add('mixer','Beton mikseri operatörü',{a:21,cert:'driving_c+safety',pay:[310,540],u:'helmet',eq:'mixer,radio',at:'site',career:'Mikser operatörü adayı|Mikser operatörü|Kıdemli operatör|Baş operatör',can:'machine,haul',w:'driving6,building4'},
  'Beton dökümü: mixer=Betonu karıştır > formwork=Betonu dök > mixer=Kazanı yıka','Harç hazırlığı: materials=Çimentoyu getir > mixer=Suyu ayarla > mixer=Harcı karıştır');
add('truck','Kamyon şoförü',{a:21,cert:'driving_c',pay:[300,540],h:'always',u:'driver',eq:'truck,paper',at:'depot',career:'Kamyon şoförü adayı|Kamyon şoförü|Kıdemli şoför|Filo sorumlusu',can:'haul',w:'driving6,stamina4',also:'transport'},
  'Yük alma: desk=İrsaliyeyi al > truck=Yükü bağla > truck=Yola çık','Yük teslimi: truck=Rampaya yanaş > parcels=Yükü indir > desk=İrsaliyeyi imzala');
add('machinist','İş makinesi teknisyeni',{cert:'tech_auto+safety',skill:'technical3',pay:[320,560],u:'helmet',eq:'wrench,paper',at:'site',career:'Teknisyen çırağı|Teknisyen kalfası|İş makinesi teknisyeni|Baş teknisyen',can:'repair,machine',w:'technical6,problem4'},
  'Kepçe bakımı: excavator=Motoru kontrol et > excavator=Filtreyi değiştir > plans=Formu yaz','Vinç onarımı: crane=Arızayı bul > materials=Parçayı getir > crane=Parçayı tak');
cls='white';
add('sitechief','Şantiye şefi',{a:23,edu:'uni_engineering/uni_architecture',cert:'safety',skill:'building3,leadership2',after:{engineer_civil:60},pay:[480,860],u:'helmet',eq:'plan,radio',at:'site',career:'Saha sorumlusu|Şantiye şefi|Kıdemli şantiye şefi|Proje şantiye müdürü',can:'site,manage',w:'management4,building4,leadership2'},
  'Sabah planı: plans=İş programını aç > materials=Malzemeyi say > wall=İşi kontrol et','Saha denetimi: formwork=Kalıbı kontrol et > rebar=Donatıyı kontrol et > plans=Raporu yaz');
add('engineer_civil','İnşaat mühendisi',{a:22,edu:'uni_engineering',skill:'building2,technical2',pay:[440,820],u:'helmet',eq:'plan,computer',at:'site',career:'Stajyer mühendis|İnşaat mühendisi|Kıdemli mühendis|Baş mühendis',can:'sign,build',w:'building5,technical3,problem2'},
  'Statik kontrol: plans=Hesabı aç > rebar=Donatıyı ölç > plans=Onay ver','Beton deneyi: mixer=Numune al > formwork=Dökümü izle > plans=Sonucu yaz');
add('architect','Mimar',{a:22,edu:'uni_architecture',skill:'creativity3',pay:[430,820],u:'casual',eq:'plan,computer',at:'plaza',career:'Stajyer mimar|Mimar|Kıdemli mimar|Baş mimar',can:'sign,design',w:'creativity5,building4,computer1',self:true},
  'Proje çizimi: drawing=Eskizi çiz > computer=Planı çiz > meeting=Projeyi anlat','Maket: drawing=Ölçüyü çıkar > drawing=Maketi kes > meeting=Maketi sun');
add('contractor','Müteahhit',{a:25,cert:'management+safety',skill:'management3,building2',after:{construction:60},pay:[520,980],u:'suit',eq:'plan,phone',at:'site',career:'Yüklenici adayı|Müteahhit|Kıdemli müteahhit|Baş yüklenici',can:'site,hire',w:'management4,building3,finance3',self:true},
  'Teklif hazırlığı: plans=Keşfi çıkar > materials=Malzemeyi fiyatla > plans=Teklifi yaz','Saha ziyareti: wall=İşi gez > formwork=Ekiple konuş > plans=Ödemeyi onayla');
add('safety','İş güvenliği uzmanı',{a:21,cert:'safety_expert',pay:[420,740],u:'helmet',eq:'paper,radio',at:'site',career:'Yardımcı uzman|İş güvenliği uzmanı|Kıdemli uzman|Baş uzman',can:'safety,inspect',w:'law4,building3,communication3'},
  'Risk turu: wall=İskeleyi kontrol et > crane=Vinci kontrol et > plans=Riski yaz','Eğitim: plans=Konuyu hazırla > materials=Ekibe anlat > plans=İmzaları al');

// ————— Office
group='office';
add('accountant','Muhasebeci',{a:21,edu:'uni_business',skill:'finance2',pay:[360,660],u:'casual',eq:'computer,paper',at:'plaza',career:'Stajyer muhasebeci|Muhasebeci|Kıdemli muhasebeci|Mali müşavir',can:'accounts',w:'finance6,computer3,law1',self:true},
  'Fatura kaydı: archive=Faturaları al > computer=Kaydı gir > archive=Dosyayı kaldır','Ay sonu: computer=Hesabı kapat > meeting=Sonucu anlat > archive=Raporu kaldır');
add('developer','Yazılım geliştiricisi',{edu:'uni_computer',skill:'computer3,problem2',pay:[440,900],u:'casual',eq:'computer,phone',at:'plaza',career:'Junior geliştirici|Geliştirici|Kıdemli geliştirici|Teknik lider',can:'code',w:'computer6,problem3,intelligence1'},
  'Mantık bulmacası: meeting=İhtiyacı dinle > computer=Bulmacayı çöz~logic > server=Sonucu kaydet','Hata çözme: computer=Hatayı incele > computer=Hatalı satırı bul~bug > server=Yayına al','Proje tamamlama: meeting=İhtiyacı dinle > computer=Projeyi sırala~project > server=Parçaları bağla~path');
add('designer','Grafik tasarımcı',{a:16,skill:'creativity3,computer2',pay:[320,620],u:'casual',eq:'computer,paper',at:'plaza',career:'Stajyer tasarımcı|Grafik tasarımcı|Kıdemli tasarımcı|Sanat yönetmeni',can:'design',w:'creativity6,computer4',self:true},
  'Afiş tasarımı: drawing=Eskiz çiz > computer=Afişi hazırla > meeting=Sunumu yap','Logo: meeting=İsteği dinle > drawing=Seçenek çiz > computer=Dosyayı hazırla');
add('hr','İnsan kaynakları uzmanı',{a:21,edu:'uni_business/uni_public',skill:'communication2',pay:[360,660],u:'casual',eq:'computer,paper',at:'plaza',career:'İK stajyeri|İK uzmanı|Kıdemli İK uzmanı|İK müdürü',can:'hire',w:'communication5,persuasion3,management2'},
  'Aday görüşmesi: archive=Başvuruları seç > meeting=Adayla görüş > computer=Notu gir','Özlük işleri: computer=İzinleri kontrol et > archive=Dosyayı güncelle > meeting=Çalışanla konuş');
add('finance','Finans uzmanı',{a:21,edu:'uni_business',skill:'finance3',pay:[420,800],u:'suit',eq:'computer,paper',at:'bank',career:'Finans stajyeri|Finans uzmanı|Kıdemli finans uzmanı|Finans müdürü',can:'accounts,credit',w:'finance6,intelligence2,problem2'},
  'Bütçe: desk=Tabloyu aç > desk=Bütçeyi hesapla > meeting=Bütçeyi sun','Risk analizi: archive=Dosyayı al > desk=Riski hesapla > meeting=Sonucu anlat');
add('banker','Bankacı',{a:21,edu:'uni_business',skill:'finance2,communication2',pay:[380,700],u:'suit',eq:'computer,safe',at:'bank',career:'Gişe yetkilisi|Bankacı|Kıdemli bankacı|Şube müdürü',can:'cash,credit',w:'finance5,communication3,persuasion2'},
  'Gişe işlemi: teller=Müşteriyi karşıla > teller=İşlemi yap > safe=Parayı kaldır','Kredi dosyası: desk=Başvuruyu incele > archive=Belgeyi bul > desk=Dosyayı hazırla');
add('lawyer','Avukat',{a:22,edu:'uni_law',skill:'law3,persuasion2',pay:[460,900],u:'robe',eq:'paper,book',at:'court',career:'Stajyer avukat|Avukat|Kıdemli avukat|Baro avukatı',can:'defend',w:'law5,persuasion4,communication1',self:true},
  'Dava hazırlığı: archive=Dosyayı al > desk=Dilekçeyi yaz > lectern=Savunmayı yap','Danışma: desk=Müvekkili dinle > library=Kanuna bak > desk=Görüş yaz');
add('engineer','Mühendis',{a:22,edu:'uni_engineering',skill:'technical3',pay:[430,820],u:'casual',eq:'plan,computer',at:'factory',career:'Stajyer mühendis|Mühendis|Kıdemli mühendis|Baş mühendis',can:'sign,machine',w:'technical5,problem3,intelligence2'},
  'Verim çalışması: control=Veriyi al > conveyor=Bandı ölç > control=Öneriyi yaz','Yeni parça: control=Çizimi hazırla > press=Deneme bas > crates=Parçayı ölç');
add('teacher','Öğretmen',{a:22,edu:'uni_teaching',skill:'communication3',pay:[340,620],u:'casual',eq:'book,paper',at:'school',career:'Stajyer öğretmen|Öğretmen|Uzman öğretmen|Başöğretmen',can:'teach',w:'communication6,intelligence2,leadership2'},
  'Ders anlatma: lectern=Yoklama al > board=Konuyu anlat > pupils=Soruları yanıtla','Ödev kontrolü: pupils=Ödevleri topla > lectern=Ödevleri oku > board=Cevabı yaz');
add('doctor','Doktor',{a:24,edu:'uni_medicine',skill:'medicine4',pay:[600,1200],h:'always',u:'medical',eq:'stethoscope,paper',at:'hospital',career:'Asistan doktor|Doktor|Uzman doktor|Başhekim',can:'diagnose,care',w:'medicine7,intelligence2,communication1'},
  'Muayene: exam=Hastayı dinle > lab=Tahlile bak > exam=Reçete yaz','Vizite: ward=Hastayı kontrol et > ward2=Tedaviyi düzenle > desk=Notu gir');
add('nurse','Hemşire',{a:20,edu:'uni_medicine',skill:'medicine2',pay:[380,680],h:'always',u:'medical',eq:'stethoscope,medicine',at:'hospital',career:'Stajyer hemşire|Hemşire|Kıdemli hemşire|Başhemşire',can:'care',w:'medicine5,communication3,stamina2'},
  'Servis turu: ward=Ateşi ölç > pharmacy=İlacı al > ward=İlacı ver','Hasta kabul: desk=Kaydı aç > ward2=Yatağı hazırla > exam=Tansiyonu ölç');
add('pharmacist','Eczacı',{a:22,edu:'uni_medicine',skill:'medicine3',pay:[460,840],h:'shop',u:'medical',eq:'medicine,computer',at:'hospital',career:'Stajyer eczacı|Eczacı|Kıdemli eczacı|Baş eczacı',can:'dispense',w:'medicine6,communication2,trade2',self:true},
  'Reçete: desk=Reçeteyi oku > pharmacy=İlacı bul > desk=İlacı anlat','Stok: pharmacy=Rafı say > lab=Karışımı hazırla > pharmacy=Rafa koy');
add('marketing','Pazarlama uzmanı',{a:20,edu:'uni_business',skill:'creativity2,persuasion2',pay:[360,680],u:'casual',eq:'computer,phone',at:'plaza',career:'Pazarlama stajyeri|Pazarlama uzmanı|Kıdemli uzman|Pazarlama müdürü',can:'design,manage',w:'creativity4,persuasion4,trade2'},
  'Kampanya: meeting=Fikirleri topla > drawing=Metni yaz > computer=Kampanyayı kur','Araştırma: phone=Müşteriyi ara > computer=Yanıtları işle > meeting=Sonucu anlat');
add('salesmanager','Satış yöneticisi',{a:23,skill:'persuasion3,leadership2',after:{sales:60},pay:[420,820],u:'suit',eq:'phone,paper',at:'gallery',career:'Satış sorumlusu|Satış yöneticisi|Bölge satış yöneticisi|Satış direktörü',can:'manage,hire',w:'persuasion4,leadership3,trade3'},
  'Ekip hedefi: desk=Hedefi yaz > showroom=Ekibe anlat > desk=Satışı izle','Büyük müşteri: showroom2=Aracı tanıt > desk=Anlaşmayı hazırla > desk=Müşteriyi ara');
add('projectmanager','Proje yöneticisi',{a:24,edu:'uni_business/uni_engineering/uni_computer',cert:'management',skill:'management3',pay:[480,900],u:'suit',eq:'computer,phone',at:'plaza',career:'Proje asistanı|Proje yöneticisi|Kıdemli proje yöneticisi|Program direktörü',can:'manage',w:'management5,leadership3,communication2'},
  'Haftalık plan: computer=Planı güncelle > meeting=Toplantı yap > phone=Müşteriyi ara','Kaynak: computer=Bütçeyi kontrol et > archive=Sözleşmeyi bul > meeting=Görev dağıt');
add('businessmanager','İşletme yöneticisi',{a:24,edu:'uni_business',cert:'management',skill:'management3,finance2',pay:[520,940],u:'suit',eq:'computer,phone',at:'plaza',career:'Yönetici adayı|İşletme yöneticisi|Kıdemli yönetici|İşletme direktörü',can:'manage,hire',w:'management4,finance3,leadership3'},
  'Günlük yönetim: computer=Satışı incele > meeting=Ekibi topla > phone=Tedarikçiyi ara','Karar: archive=Raporu al > computer=Kararı yaz > meeting=Kararı anlat');
add('generalmanager','Genel müdür',{a:30,edu:'uni_business',cert:'management',skill:'management4,leadership3',after:{businessmanager:160},pay:[800,1500],u:'suit',eq:'computer,phone',at:'plaza',career:'Genel müdür vekili|Genel müdür|Kıdemli genel müdür|Grup genel müdürü',can:'direct,manage,hire',w:'management4,leadership4,finance2'},
  'Yönetim kurulu: archive=Raporu al > meeting=Toplantıyı yönet > computer=Kararı imzala','Strateji: computer=Hedefi yaz > drawing=Yol haritası çiz > meeting=Müdürlere anlat');
add('ceo','CEO',{a:35,edu:'uni_business/uni_engineering/uni_computer',cert:'management',skill:'management4,leadership4',after:{generalmanager:160},pay:[1100,2200],u:'suit',eq:'computer,phone',at:'plaza',career:'CEO adayı|CEO|Deneyimli CEO|Grup CEO’su',can:'direct,manage,hire',w:'leadership5,management4,finance1'},
  'Yatırım görüşmesi: phone=Yatırımcıyı ara > meeting=Sunumu yap > computer=Anlaşmayı imzala','Vizyon: drawing=Hedefi çiz > meeting=Yönetime anlat > computer=Mesaj yayınla');

// ————— Transport
group='transport';cls='blue';
add('taxi','Taksi şoförü',{cert:'driving_b',pay:[220,400],h:'always',u:'driver',eq:'taxi,phone',at:'garage',career:'Taksi şoförü adayı|Taksi şoförü|Kıdemli şoför|Durak sorumlusu',can:'drive,cash',w:'driving5,communication3,stamina2',self:true},
  'Yolcu taşıma: desk=Çağrıyı al > taxi=Yolcuyu al > taxi=Ücreti al','Araç bakımı: wash=Aracı yıka > taxi=Yağı kontrol et > desk=Kaydı yaz');
add('busdriver','Otobüs şoförü',{a:21,cert:'driving_c',skill:'driving2',pay:[300,520],h:'always',u:'driver',eq:'bus,radio',at:'garage',career:'Otobüs şoförü adayı|Otobüs şoförü|Kıdemli şoför|Hat amiri',can:'drive',w:'driving6,stamina2,communication2'},
  'Sefer: desk=Sefer kâğıdını al > bus=Kapıları dene > bus=Sefere çık','Dönüş: bus=Otobüsü park et > wash=Otobüsü yıka > desk=Seferi kapat');
add('cargo','Kargo görevlisi',{pay:[190,320],h:'shop',u:'courier',eq:'box,computer',at:'depot',career:'Kargo yardımcısı|Kargo görevlisi|Kıdemli kargo görevlisi|Şube sorumlusu',can:'cargo,serve',w:'stamina4,communication3,computer3',effort:1.2},
  'Gönderi kabul: desk=Müşteriyi karşıla > parcels=Paketi tart > shelf=Rafa koy','Dağıtım hazırlığı: shelf=Paketleri ayır > parcels=Etiketi yapıştır > van=Araca yükle');
cls='white';
add('logistics','Lojistik uzmanı',{a:21,edu:'uni_business/uni_engineering',skill:'management2',pay:[380,700],u:'casual',eq:'computer,phone',at:'depot',career:'Lojistik stajyeri|Lojistik uzmanı|Kıdemli uzman|Lojistik müdürü',can:'stock,manage',w:'management4,problem4,computer2'},
  'Rota planı: desk=Rotayı çiz > truck=Aracı seç > desk=Planı gönder','Stok planı: shelf=Stoku say > desk=Siparişi ver > parcels=Sevkiyatı onayla');
cls='blue';
add('traindriver','Tren makinisti',{a:21,cert:'rail_licence',skill:'technical2',pay:[420,720],h:'always',u:'driver',eq:'train,radio',at:'rail',career:'Yardımcı makinist|Makinist|Kıdemli makinist|Baş makinist',can:'rail',w:'technical4,driving4,problem2'},
  'Sefer: desk=Sefer emrini al > train=Freni dene > train=Treni kaldır','Hat kontrolü: signal=Sinyali kontrol et > track=Rayı kontrol et > desk=Raporu yaz');
cls='white';
add('pilot','Pilot',{a:23,edu:'uni_engineering',cert:'pilot_licence+english',skill:'technical3',pay:[700,1400],h:'always',u:'pilot',eq:'plane,radio',at:'airport',career:'Yardımcı pilot|Pilot|Kaptan pilot|Öğretmen pilot',can:'fly',w:'technical4,problem3,driving3'},
  'Uçuş: desk=Uçuş planını al > plane=Kontrolleri yap > plane=Uçuşu yap','Uçuş öncesi: tower=Havayı sor > plane=Kanadı kontrol et > desk=Formu imzala');
cls='blue';
add('port','Liman çalışanı',{cert:'safety',pay:[220,380],h:'always',u:'helmet',eq:'box,crane',at:'port',career:'Liman yardımcısı|Liman çalışanı|Kıdemli liman çalışanı|Rıhtım şefi',can:'stock',w:'strength5,stamina3,technical2',effort:1.5},
  'Yük boşaltma: ship=Halatı bağla > crane=Yükü indir > containers=Yükü istifle','Yükleme: containers=Koliyi al > crane=Yükü bağla > ship=Yükü yerleştir');
cls='white';
add('captain','Gemi kaptanı',{a:25,edu:'uni_engineering',cert:'captain_licence+english',skill:'leadership2',pay:[680,1300],h:'always',u:'sea',eq:'ship,radio',at:'port',career:'Üçüncü kaptan|İkinci kaptan|Gemi kaptanı|Uzakyol kaptanı',can:'sail,manage',w:'leadership4,technical3,problem3'},
  'Sefer: desk=Rotayı çiz > ship=Mürettebatı topla > ship=Demir al','Varış: ship=Gemiyi yanaştır > containers=Yükü kontrol et > desk=Jurnali yaz');

// ————— Farming and production
group='production';cls='blue';
add('farmer','Çiftçi',{a:16,pay:[200,380],h:'early',u:'farm',eq:'tractor,shovel',at:'farm',career:'Çiftçi çırağı|Çiftçi|Deneyimli çiftçi|Çiftlik sahibi',can:'farm',w:'stamina4,strength3,technical3',effort:1.3,self:true},
  'Ekim: field=Toprağı sür > seedlings=Fideyi al > field=Fideyi dik','Hasat: field=Ürünü topla > crates=Kasaya koy > tractor=Kasayı yükle');
add('livestock','Hayvancılık işletmecisi',{a:21,skill:'management2',after:{farmer:60},pay:[280,520],h:'early',u:'farm',eq:'bucket,tractor',at:'farm',career:'Bakıcı|Hayvancılık işletmecisi|Deneyimli işletmeci|Büyük işletmeci',can:'animals,farm',w:'management4,stamina3,medicine3',effort:1.2,self:true},
  'Besleme: crates=Yemi al > animals=Hayvanları besle > animals=Suyu doldur','Sağım: animals=İneği sağ > crates=Sütü doldur > tractor=Sütü yükle');
add('fisher','Balıkçı',{a:16,pay:[200,380],h:'early',u:'sea',eq:'net,bucket',at:'port',career:'Balıkçı çırağı|Balıkçı|Usta balıkçı|Tekne reisi',can:'fish',w:'stamina4,strength3,handcraft3',effort:1.3,self:true},
  'Av: boat=Ağı hazırla > boat=Ağı çek > containers=Balığı kasala','Ağ onarımı: boat=Ağı ser > boat=Ağı dik > desk=Avı kaydet');
add('foodmaker','Gıda üreticisi',{cert:'service',skill:'handcraft2',pay:[230,420],h:'early',u:'chef',eq:'pan,box',at:'bakery',career:'Üretim yardımcısı|Gıda üreticisi|Usta üretici|Üretim sorumlusu',can:'food',w:'handcraft5,trade3,management2',self:true},
  'Reçel yapımı: counter=Meyveyi ayıkla > stove=Reçeli kaynat > shelf=Kavanozu diz','Makarna: dough=Hamuru aç > dough=Hamuru kes > shelf=Paketi diz');
add('miner','Maden işçisi',{a:21,cert:'safety',skill:'strength3,stamina2',pay:[320,560],h:'always',u:'helmet',eq:'shovel,hammer',at:'mine',career:'Maden işçisi adayı|Maden işçisi|Kıdemli madenci|Vardiya çavuşu',can:'mine',w:'strength6,stamina4',effort:1.8,old:[50,20]},
  'Kazı: lamp=Lambanı kontrol et > seam=Damarı kaz > cart=Vagonu doldur','Tahkimat: timber=Direği getir > seam=Direği çak > lamp=Gazı ölç');
cls='white';
add('agronomist','Tarım mühendisi',{a:22,edu:'uni_engineering',skill:'technical2',pay:[400,740],u:'farm',eq:'computer,bucket',at:'farm',career:'Stajyer mühendis|Tarım mühendisi|Kıdemli mühendis|Baş mühendis',can:'farm,inspect',w:'technical5,intelligence3,communication2'},
  'Toprak analizi: field=Numune al > lab=Numuneyi incele > desk=Öneriyi yaz','Sera denetimi: seedlings=Yaprağı incele > lab=Suyu ölç > desk=Raporu yaz');
add('factorymanager','Fabrika yöneticisi',{a:28,edu:'uni_engineering/uni_business',cert:'management',skill:'management3,leadership3',after:{engineer:60},pay:[620,1150],u:'suit',eq:'computer,radio',at:'factory',career:'Üretim şefi|Fabrika yöneticisi|Kıdemli yönetici|Fabrika direktörü',can:'manage,hire',w:'management5,leadership3,technical2'},
  'Üretim planı: control=Planı gir > conveyor=Hattı gez > control=Raporu oku','Kalite: crates=Ürünü incele > press=Ayarı kontrol et > control=Kararı yaz');

// ————— Public
group='public';cls='public';
const school='high_school/vocational_school';
add('clerk','Memur',{edu:school,skill:'computer2',pay:[280,460],u:'suit',eq:'computer,paper',at:'hall',career:'Aday memur|Memur|Kıdemli memur|Şef',can:'record',w:'computer4,communication3,law3'},
  'Dilekçe kaydı: counter=Dilekçeyi al > desk=Kaydı aç > archive=Dosyaya koy','Belge verme: counter=Vatandaşı dinle > archive=Belgeyi bul > counter=Belgeyi ver');
add('municipal','Belediye çalışanı',{edu:school,pay:[250,420],u:'cleaner',eq:'broom,radio',at:'hall',career:'Belediye işçisi|Belediye çalışanı|Kıdemli çalışan|Birim sorumlusu',can:'record,clean',w:'stamina4,communication3,technical3'},
  'Arıza ihbarı: counter=İhbarı al > desk=Ekibi ara > tools=Aracı hazırla','Park işi: tools=Malzemeyi al > planter=Fideyi hazırla > desk=İşi kapat');
add('zabita','Zabıta',{edu:school,skill:'law2',pay:[300,500],u:'guard',eq:'radio,paper',at:'street',career:'Aday zabıta|Zabıta memuru|Kıdemli zabıta|Zabıta amiri',can:'inspect,fine',w:'law4,communication4,stamina2'},
  'Esnaf denetimi: market=Tezgâhı kontrol et > square=Esnafla konuş > market=Tutanak yaz','Düzen turu: park=Parkı gez > booth=Otoparkı kontrol et > square=Raporu yaz');
add('police','Polis',{a:20,cert:'police',skill:'law2,strength2',pay:[360,640],h:'always',u:'police',eq:'radio,patrol',at:'station',career:'Polis öğrencisi|Polis memuru|Kıdemli polis|Komiser yardımcısı|Komiser',can:'inspect@1,fine@1,arrest@2,review@3,assign@4',w:'law4,strength3,communication3',effort:1.2,old:[55,22]},
  'Devriye: radio=Devriye yerini bul~map > street.square=Meydanı gez > street.park=Parkı gez','Olaya müdahale: radio=Anonsu dinle > street.market=Olaya müdahale et~incident > desk=Kaydı aç','Olay raporu: desk=Şikâyeti dinle > archive=Kaydı aç > desk=Raporu yaz~report','Trafik düzenleme: radio=Görevi al > street.square=Trafiği yönet~traffic > desk=Sonucu yaz');
add('soldier','Asker',{a:20,skill:'strength2',pay:[350,640],h:'always',u:'army',eq:'radio,paper',at:'barracks',career:'Askerî öğrenci|Teğmen|Üsteğmen|Yüzbaşı',can:'defence@1,assign@3,review@3',w:'military5,strength3,leadership2',effort:1.4,old:[50,20]},
  'Nöbet: gate=Nöbeti devral > radio=Telsizi dene > gate=Nöbeti devret','Eğitim: flag=İçtimaya katıl > course=Parkuru geç > map=Haritayı oku');
{
  // One profession, three ladders (§26): the academy licence opens the officer ladder, a high-school diploma the NCO one, nothing the enlisted one.
  const soldier=professions.soldier, short={pay:[350,640]} as Short, ranks=(spec:string)=>Object.fromEntries(list(spec).map(item=>{const [a,r]=item.split('@');return [a,Number(r)];}));
  soldier.tracks={
    officer:{id:'officer',name:'Subay',career:soldier.career,authorityRanks:soldier.authorityRanks,payFactor:1,needs:[['military']]},
    nco:{id:'nco',name:'Astsubay',career:ladder('soldier',short,['Astsubay adayı','Astsubay çavuş','Üstçavuş','Başçavuş','Kıdemli başçavuş']),authorityRanks:ranks('defence@1,review@3'),payFactor:.8,needs:[['high_school','vocational_school']]},
    enlisted:{id:'enlisted',name:'Erbaş',career:ladder('soldier',short,['Er','Onbaşı','Çavuş','Uzman çavuş']),authorityRanks:ranks('defence@1'),payFactor:.65,needs:[]},
  };
}
add('firefighter','İtfaiyeci',{a:20,edu:school,cert:'safety',skill:'strength2,stamina2',pay:[340,600],h:'always',u:'fire',eq:'hose,radio',at:'fire',career:'Aday itfaiyeci|İtfaiyeci|İtfaiye çavuşu|İtfaiye amiri',can:'rescue',w:'strength4,stamina4,problem2',effort:1.5,old:[55,22]},
  'Müdahale: radio=İhbarı al > engine=Araca bin > hose=Yangını söndür','Hazırlık: engine=Suyu kontrol et > hose=Hortumu kur > ladder=Merdiveni dene');
add('judge','Hâkim',{a:28,edu:'uni_law',skill:'law4',after:{lawyer:60},pay:[600,1050],u:'robe',eq:'gavel,book',at:'court',career:'Hâkim adayı|Hâkim|Kıdemli hâkim|Mahkeme başkanı',can:'judge',w:'law6,intelligence3,communication1'},
  'Duruşma: bench=Duruşmayı aç > bench=Tarafları dinle > bench=Kararı oku','Dosya inceleme: archive=Dosyayı al > library=Kanuna bak > desk=Gerekçeyi yaz');
add('prosecutor','Savcı',{a:26,edu:'uni_law',skill:'law4',after:{lawyer:60},pay:[580,1020],u:'robe',eq:'paper,book',at:'court',career:'Savcı adayı|Savcı|Kıdemli savcı|Başsavcı',can:'prosecute',w:'law5,problem3,persuasion2'},
  'Soruşturma: desk=Şikâyeti oku > archive=Delili incele > desk=İddianameyi yaz','Duruşma: lectern=İddiayı oku > lectern=Tanığa sor > desk=Görüşü yaz');
add('taxofficer','Vergi memuru',{a:21,edu:'uni_business/uni_public',skill:'finance2',pay:[340,580],u:'suit',eq:'computer,paper',at:'government',career:'Aday vergi memuru|Vergi memuru|Vergi denetmeni|Vergi müdürü',can:'tax,inspect',w:'finance5,law3,computer2'},
  'Beyanname: counter=Beyannameyi al > desk=Hesabı kontrol et > archive=Dosyaya koy','Denetim: archive=Defteri al > desk=Gideri incele > counter=Sonucu bildir');
add('publicmanager','Kamu yöneticisi',{a:26,edu:'uni_public/uni_law',skill:'management2,politics2',after:{clerk:60},pay:[520,900],u:'suit',eq:'computer,phone',at:'government',career:'Müdür yardımcısı|Kamu yöneticisi|Daire başkanı|Genel sekreter',can:'record,manage',w:'management4,politics3,law3'},
  'Kurum planı: desk=Bütçeyi aç > meeting=Birimleri topla > desk=Kararı imzala','Hizmet takibi: counter=Şikâyeti oku > archive=Kaydı bul > meeting=Çözümü anlat');
const high={u:'suit',eq:'paper,phone',at:'government'} as const;
add('subgovernor','Kaymakam',{...high,a:28,edu:'uni_public/uni_law',skill:'politics3,management3',after:{publicmanager:60},pay:[640,1100],career:'Kaymakam adayı|Kaymakam|Kıdemli kaymakam|Başkaymakam',can:'district,manage',w:'politics4,management3,law3',entry:'appointment'},
  'İlçe toplantısı: desk=Gündemi yaz > meeting=Toplantıyı yönet > podium=Kararı açıkla','Halk günü: counter=Vatandaşı dinle > desk=Talimat yaz > podium=Bilgi ver');
add('governor','Vali',{...high,a:35,edu:'uni_public/uni_law',skill:'politics4,leadership3',after:{subgovernor:160},pay:[820,1400],career:'Vali vekili|Vali|Kıdemli vali|Büyükşehir valisi',can:'province,district,manage',w:'politics4,leadership4,law2',entry:'appointment'},
  'İl kurulu: desk=Raporları oku > meeting=Kurulu yönet > podium=Kararı açıkla','Afet planı: archive=Planı al > meeting=Ekipleri topla > podium=Halka duyur');
add('mayor','Belediye başkanı',{...high,a:25,skill:'politics2,communication2',pay:[700,1200],at:'hall',career:'Belediye başkanı|İkinci dönem başkan|Üçüncü dönem başkan|Onursal başkan',can:'city,manage',w:'politics4,leadership3,communication3',entry:'election'},
  'Meclis: desk=Gündemi yaz > meeting=Meclisi yönet > counter=Kararı duyur','Halk buluşması: counter=Vatandaşı dinle > planter=Parkı incele > desk=Talimat yaz');
add('deputy','Milletvekili',{...high,a:25,skill:'politics3,persuasion2',pay:[760,1300],career:'Milletvekili|Komisyon üyesi|Komisyon başkanı|Grup başkanvekili',can:'law',w:'politics5,persuasion3,law2',entry:'election'},
  'Kanun önerisi: archive=Dosyayı al > desk=Öneriyi yaz > podium=Öneriyi anlat','Komisyon: meeting=Komisyona katıl > desk=Görüşü yaz > counter=Seçmeni dinle');
add('minister','Bakan',{...high,a:30,skill:'politics4,management3',after:{deputy:60},pay:[950,1600],career:'Bakan|Deneyimli bakan|Kıdemli bakan|Başbakan yardımcısı',can:'ministry,manage',w:'politics4,management4,leadership2',entry:'appointment'},
  'Bakanlık: desk=Dosyaları oku > meeting=Müdürleri topla > podium=Açıklama yap','Bütçe: archive=Bütçeyi al > desk=Ödeneği yaz > meeting=Bütçeyi savun');
add('president','Devlet başkanı',{...high,a:40,skill:'politics4,leadership4',pay:[1200,2000],career:'Devlet başkanı|İkinci dönem başkan|Kıdemli devlet başkanı|Onursal başkan',can:'state,ministry,law',w:'politics4,leadership4,communication2',entry:'election'},
  'Devlet kurulu: desk=Dosyayı oku > meeting=Kurulu yönet > podium=Halka seslen','Kabul: counter=Konuğu karşıla > meeting=Görüşme yap > desk=Belgeyi imzala');

/** What a post needs, and what a character still lacks. Used by the server to decide and by the client to explain. */
export function lacking(p:Profession,me:{age:number;documents:readonly string[];level:(skill:SkillId)=>number;xp:Readonly<Record<string,number>>},skillName:(skill:SkillId)=>string) {
  return [
    ...(me.age<p.minAge?[`${p.minAge} yaş`]:[]),
    ...[...p.education,...p.certificates].filter(group=>!group.some(id=>me.documents.includes(id))).map(group=>group.map(id=>documentNames[id]).join(' veya ')),
    ...(Object.entries(p.skills) as [SkillId,number][]).filter(([skill,level])=>me.level(skill)<level).map(([skill,level])=>`${skillName(skill)} ${level}`),
    ...Object.entries(p.experience).filter(([id,xp])=>(me.xp[id]??0)<xp).map(([id,xp])=>`${professions[id].name} deneyimi ${xp} XP`),
  ];
}
/** Pay for a game day: it grows with the title and, a little, with skill, inside the limits of the post. */
export function dayPay(p:Profession,rank:number,competence:number,motivation:number) {
  const {start,min}=p.salary, top=professionRules.payRanks, max=Math.round(p.salary.max*(1+professionRules.payAbove*Math.max(0,rank-top)));
  const grown=(start+(p.salary.max-start)*Math.min(1,rank/top))*(1+professionRules.payAbove*Math.max(0,rank-top))*(1+Math.floor(competence-1)*professionRules.payPerLevel);
  return Math.round(Math.min(max,Math.max(min,grown*(motivation<professionRules.lowMotivation?professionRules.lowFactor:1))));
}
const gate=(p:Profession):Gate=>({name:p.name,by:p.education.length?'diploma':p.certificates.some(group=>group.some(id=>/licence|driving|police|military|safety_expert/.test(id)))?'licence':'certificate',anyOf:[...p.education,...p.certificates]});
const gated=Object.values(professions).filter(p=>p.education.length||p.certificates.length);
export const professionGates=[...gated.filter(p=>p.entry==='open').map(gate),
  // A ladder opened by a document counts as a door too: the academy licence opens the officer ladder (§26).
  ...Object.values(professions).flatMap(p=>Object.values(p.tracks??{}).filter(t=>t.needs.length).map(t=>({name:`${p.name} · ${t.name} hattı`,by:t.needs.flat().some(id=>/licence|military/.test(id))?'licence' as const:'diploma' as const,anyOf:t.needs})))];
/** Posts that open with elections and appointments (§20–21). */
export const futureGates=gated.filter(p=>p.entry!=='open').map(gate);

const trackOrder:TrackId[]=['officer','nco','enlisted'];
/** The ladders this character's documents open, best first. Professions without tracks have none. */
export function tracksOpen(p:Profession,documents:readonly string[]):TrackId[] {
  return trackOrder.filter(id=>{const t=p.tracks?.[id];return t&&(!t.needs.length||t.needs.some(group=>group.some(doc=>documents.includes(doc))));});
}
/** The profession as one ladder sees it: its titles, powers and pay. Without a track (or tracks) it is the profession itself. */
export function onTrack(p:Profession,track:string|null|undefined):Profession {
  const t=track?p.tracks?.[track as TrackId]:undefined;
  if(!t) return p;
  const f=(n:number)=>Math.round(n*t.payFactor/100)*100;
  return {...p,career:t.career,authorityRanks:t.authorityRanks,authorities:p.authorities.filter(id=>id in t.authorityRanks),salary:{start:f(p.salary.start),min:f(p.salary.min),max:f(p.salary.max)}};
}
