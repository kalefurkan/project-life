/**
 * §20 state and government. A wholly fictional country: no real party, head of state or slogan appears here.
 * Levels: country → province → district → municipality → neighbourhood. Only Çınar province is played; the others
 * exist in the records. Every district has one municipality. Offices are held by players appointed by a manager
 * (elections come in §22); an office no player holds is kept by an NPC deputy that never decides anything.
 */
export type Level='country'|'province'|'district'|'municipality'|'neighbourhood';
export type Institution='presidency'|'parliament'|'ministry'|'governorship'|'district_governorship'|'municipality'|'police'|'military'|'justice'|'tax'|'public_bank'|'headman';

export const country={name:'Ardıçova Cumhuriyeti',capital:'Çınar',
  provinces:[{id:'cinar',name:'Çınar İli',played:true},{id:'kayalar',name:'Kayalar İli',played:false},{id:'ilgin',name:'Ilgın İli',played:false},{id:'akdere',name:'Akdere İli',played:false}]};
/** The played province's districts; each is also one municipality. Neighbourhoods by their city map row (growth areas go north). */
export const districts=[
  {id:'yayla',name:'Yayla İlçesi',municipality:'Yayla Belediyesi',rows:[-1,0]},
  {id:'tepeli',name:'Tepeli İlçesi',municipality:'Tepeli Belediyesi',rows:[1]},
  {id:'merkez',name:'Merkez İlçesi',municipality:'Çınar Merkez Belediyesi',rows:[2,3]},
  {id:'kiyi',name:'Kıyı İlçesi',municipality:'Kıyı Belediyesi',rows:[4]},
] as const;
export const municipalCouncilRules={seats:5} as const;
export type DistrictId=typeof districts[number]['id'];
export const districtOfRow=(row:number)=>districts.find(d=>(d.rows as readonly number[]).includes(row))!;

export const stateInstitutions:Record<Institution,{name:string;level:Level}>={
  presidency:{name:'Devlet Başkanlığı',level:'country'},parliament:{name:'Parlamento',level:'country'},ministry:{name:'Bakanlıklar',level:'country'},
  governorship:{name:'Çınar Valiliği',level:'province'},district_governorship:{name:'Kaymakamlıklar',level:'district'},municipality:{name:'Belediyeler',level:'municipality'},
  police:{name:'Emniyet Teşkilatı',level:'province'},military:{name:'Askerî Teşkilat',level:'country'},justice:{name:'Adalet Kurumları',level:'country'},
  tax:{name:'Vergi Dairesi',level:'province'},public_bank:{name:'Ardıçova Kamu Bankası',level:'country'},headman:{name:'Muhtarlıklar',level:'neighbourhood'},
};

export type Power='npc_share';
export type Office={id:string;title:string;institution:Institution;level:Level;area:string;
  /** What the holder may propose; the server keeps every value inside its bounds. */
  powers:Power[]};
/** Decisions the offices can take. Critical ones need more than one office: no single player runs a system alone. */
export const decisions:Record<Power,{name:string;about:string;min:number;max:number;approvers:string[];hours:number}>={
  npc_share:{name:'NPC üretici payı',about:'Alımların NPC üreticilerce karşılanan payı (%)',min:20,max:100,approvers:['president','minister_finance'],hours:24},
};

const office=(id:string,title:string,institution:Institution,level:Level,area:string,powers:Power[]=[]):Office=>({id,title,institution,level,area,powers});
/** Neighbourhood headmen are added by the server from the city map (one office per neighbourhood). */
export const offices:Office[]=[
  office('president','Devlet Başkanı','presidency','country','ardicova'),
  office('speaker','Meclis Başkanı','parliament','country','ardicova'),
  ...[1,2,3,4,5,6,7].map(n=>office(`deputy_${n}`,`Milletvekili ${n}`,'parliament','country','ardicova')),
  office('minister_interior','İçişleri Bakanı','ministry','country','ardicova'),
  office('minister_finance','Hazine ve Maliye Bakanı','ministry','country','ardicova'),
  office('minister_economy','Ekonomi Bakanı','ministry','country','ardicova',['npc_share']),
  office('minister_justice','Adalet Bakanı','ministry','country','ardicova'),
  office('minister_defence','Savunma Bakanı','ministry','country','ardicova'),
  office('minister_education','Eğitim Bakanı','ministry','country','ardicova'),
  office('governor','Çınar Valisi','governorship','province','cinar'),
  ...districts.map(d=>office(`kaymakam_${d.id}`,`${d.name.replace(' İlçesi','')} Kaymakamı`,'district_governorship','district',d.id)),
  ...districts.map(d=>office(`mayor_${d.id}`,`${d.municipality} Başkanı`,'municipality','municipality',d.id)),
  office('police_chief','Çınar Emniyet Müdürü','police','province','cinar'),
  office('commander','Garnizon Komutanı','military','country','ardicova'),
  office('chief_prosecutor','Başsavcı','justice','country','ardicova'),
  office('court_president','Mahkeme Başkanı','justice','country','ardicova'),
  office('tax_director','Vergi Dairesi Müdürü','tax','province','cinar'),
  office('bank_director','Kamu Bankası Genel Müdürü','public_bank','country','ardicova'),
];
export const governmentRules={
  /** §6 political age; one office per character; a manager appoints until §22 brings elections. */
  officesPerCharacter:1,
  /** NPC deputies: names shown on empty offices. */
  deputyNames:['Kemal Vekil','Sevgi Vekil','Orhan Vekil','Nalan Vekil','Rıza Vekil','Ayten Vekil','Cemil Vekil','Leyla Vekil'],
};
export const deputyOf=(officeId:string)=>governmentRules.deputyNames[[...officeId].reduce((a,c)=>a+c.charCodeAt(0),0)%governmentRules.deputyNames.length];

export const ardicovaConstitution={
  electedPrefixes:{mayor_:'municipal',deputy_:'parliament'},
  electedOffices:{president:'presidency'},
  appointedInstitutions:['governorship','district_governorship'],
} as const;

export function governmentElectionFor(officeId:string) {
  if(officeId==='president') return ardicovaConstitution.electedOffices.president;
  return Object.entries(ardicovaConstitution.electedPrefixes).find(([prefix])=>officeId.startsWith(prefix))?.[1];
}

export const municipalProjectKinds={
  park:'Mahalle parkı',
  street_maintenance:'Yol ve kaldırım bakımı',
  public_space:'Kamusal alan düzenlemesi',
  road:'Yol genişletme',
  new_road:'Yeni bağlantı yolu yapımı',
  new_park:'Yeni mahalle parkı yapımı',
  hospital:'Hastane iyileştirmesi',
  school:'Okul iyileştirmesi',
  police_station:'Polis merkezi iyileştirmesi',
  military_facility:'Askerî tesis iyileştirmesi',
} as const;

export const municipalWorkSteps={
  park:['Alanı hazırla','Yeşil alanı düzenle','Park donatılarını yerleştir'],
  street_maintenance:['Yüzeyi hazırla','Yol ve kaldırımı onar','Geçişi kontrol et'],
  public_space:['Alanı hazırla','Ortak kullanım alanını düzenle','Donatıları kontrol et'],
  new_road:['Bağlantı güzergâhını hazırla','Yeni yol yüzeyini döşe','Kavşak bağlantılarını kontrol et'],
  new_park:['Yeni park alanını hazırla','Patika ve yeşil alanı düzenle','Park donatılarını yerleştir'],
  road:['Güzergâhı hazırla','Yol yüzeyini tamamla','Bağlantıları kontrol et'],
  hospital:['Giriş alanını hazırla','Hasta kabul çevresini düzenle','Erişimi kontrol et'],
  school:['Okul çevresini hazırla','Öğrenci girişini düzenle','Güvenli geçişi kontrol et'],
  police_station:['Hizmet girişini hazırla','Başvuru alanını düzenle','Erişimi kontrol et'],
  military_facility:['Kamu hizmet alanını hazırla','Tesis çevresini düzenle','Teslim alanını kontrol et'],
} as const;
export const municipalWorkReach=4;

export const municipalJobs={
  parks:'Park ve bahçe görevlisi',
  roads:'Yol ve kaldırım bakım görevlisi',
  public_space:'Kamusal alan görevlisi',
} as const;
export const municipalWageMinor=7500;

export const publicActions={
  service:'Belediye hizmet emri',
  district_coordination:'İlçe hizmet koordinasyonu',
  district_inspection:'İlçe kurum denetimi',
  district_administration:'İlçe idari görevi',
  provincial_coordination:'İl kamu kurumları koordinasyonu',
  project_audit:'Kamu projesi denetimi',
  local_tax:'Yerel vergi önerisi',
  district_budget:'Belediye bütçe tavanı',
  provincial_budget:'İl bütçesi',
  ministry_budget:'Bakanlık bütçesi',
  ministry_policy:'Bakanlık politikası',
  ministry_duty:'Bakanlık kurumsal görevi',
  bill:'Yasa teklifi',
  tax_law:'Ulusal vergi yasası',
  national_budget:'Devlet bütçesi',
  cabinet:'Bakan ataması',
  investment:'Kamu yatırım ödeneği',
  presidential_direction:'Devlet başkanı kararı',
} as const;
export type PublicAction=keyof typeof publicActions;
export const cabinetOffices=offices.filter(item=>item.institution==='ministry');

export const ministryDutyTargets:Record<string,readonly string[]>={
  minister_interior:['governor','police_chief'],
  minister_finance:['governor','tax_director','bank_director'],
  minister_economy:['governor','bank_director'],
  minister_justice:['chief_prosecutor','court_president'],
  minister_defence:['commander'],
  minister_education:['governor'],
};
export const ministryDutyLimit={default:8,min:1,max:20} as const;
