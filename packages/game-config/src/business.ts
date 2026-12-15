import type {SectorId} from './index.ts';
import {documentNames} from './education.ts';

/** Every company form. A form without a sector works in any sector; the others belong to one and sell a little more in it. */
export type CompanyForm={name:string;capitalMinor:number;sector?:SectorId;staff:number;branches:number;demand:number;documents?:string[];subsidiaries?:number};
const trade=(name:string,sector:SectorId,capitalMinor:number,branches=2):CompanyForm=>({name,sector,capitalMinor,staff:15,branches,demand:3});
export const companyForms={
  sole:{name:'Şahıs işletmesi',capitalMinor:40_000,staff:10,branches:1,demand:0},
  limited:{name:'Limited şirket',capitalMinor:150_000,staff:20,branches:3,demand:0},
  joint:{name:'Anonim şirket',capitalMinor:400_000,staff:30,branches:4,demand:0},
  holding:{name:'Holding',capitalMinor:1_000_000,staff:40,branches:4,demand:0,documents:['uni_business','management'],subsidiaries:4},
  construction:trade('İnşaat şirketi','construction',200_000),
  technology:trade('Teknoloji şirketi','technology',120_000),
  logistics:trade('Lojistik şirketi','logistics',160_000),
  retail:trade('Perakende şirketi','retail',100_000),
  production:trade('Üretim şirketi','production',180_000),
  services:trade('Hizmet şirketi','services',100_000),
  restaurant:trade('Restoran zinciri','restaurant',160_000,5),
  hotel:trade('Otel işletmesi','hotel',200_000),
  realestate:trade('Emlak şirketi','realestate',140_000),
  agriculture:trade('Tarım işletmesi','agriculture',120_000),
} satisfies Record<string,CompanyForm>;
export type CompanyFormId=keyof typeof companyForms;
export const formOf=(id:string)=>companyForms[id as CompanyFormId] as CompanyForm;
/** A growing company changes its form; its sector stays. */
export const nextForm:Partial<Record<CompanyFormId,CompanyFormId>>={sole:'limited',limited:'joint',joint:'holding'};

/** The licence of each sector: its fee and the document the founder must hold (one is enough). */
export const sectorLicences:Record<SectorId,{name:string;feeMinor:number;documents?:string[]}>={
  retail:{name:'İşyeri açma ruhsatı',feeMinor:3000},
  services:{name:'Hizmet faaliyet ruhsatı',feeMinor:3000},
  construction:{name:'Müteahhitlik yetki belgesi',feeMinor:8000,documents:['safety','tech_building','uni_engineering','uni_architecture']},
  logistics:{name:'Taşımacılık yetki belgesi',feeMinor:6000,documents:['driving_b','driving_c']},
  technology:{name:'Bilişim faaliyet belgesi',feeMinor:4000,documents:['high_school','vocational_school','uni_computer']},
  production:{name:'Sanayi sicil belgesi',feeMinor:6000,documents:['safety','tech_electric','tech_auto']},
  restaurant:{name:'Gıda işletme belgesi',feeMinor:5000,documents:['service']},
  hotel:{name:'Turizm işletme belgesi',feeMinor:6000,documents:['service','management']},
  realestate:{name:'Taşınmaz ticareti yetki belgesi',feeMinor:5000,documents:['high_school','vocational_school','uni_business','uni_law']},
  agriculture:{name:'Çiftçi kayıt belgesi',feeMinor:3000},
};
export const licenceMissing=(need:string[]|undefined,documents:readonly string[])=>
  need&&!need.some(id=>documents.includes(id))?need.map(id=>documentNames[id]).join(' veya '):'';

/** Premises. Those without sectors suit everyone. The fee opens the place; buying it makes it an asset of the company. */
/** §17: the kind of premises in the land registry that a bought company site becomes. */
export const siteProperty:Record<string,string>={plaza:'office',workshop:'depot',depot:'depot',bakery:'shop',cafe:'shop',restaurant:'restaurant',hotel:'hotel',site:'depot',mine:'factory',port:'depot'};
export const companySites:Record<string,{name:string;sectors?:SectorId[];feeMinor:number;propertyMinor:number}>={
  plaza:{name:'Çınar Plaza',feeMinor:5000,propertyMinor:90_000},
  workshop:{name:'Sanayi atölyesi',feeMinor:4000,propertyMinor:70_000},
  depot:{name:'Kargo ve depo',feeMinor:4000,propertyMinor:70_000},
  bakery:{name:'Fırın',sectors:['retail','restaurant'],feeMinor:4500,propertyMinor:65_000},
  cafe:{name:'Kafe',sectors:['restaurant','retail','services'],feeMinor:4500,propertyMinor:65_000},
  restaurant:{name:'Restoran',sectors:['restaurant'],feeMinor:6000,propertyMinor:95_000},
  hotel:{name:'Çınar Oteli',sectors:['hotel','services'],feeMinor:8000,propertyMinor:140_000},
  site:{name:'Şantiye sahası',sectors:['construction'],feeMinor:5000,propertyMinor:80_000},
  mine:{name:'Maden',sectors:['construction','production'],feeMinor:6000,propertyMinor:110_000},
  port:{name:'Liman',sectors:['logistics','hotel','agriculture'],feeMinor:6000,propertyMinor:110_000},
  rail:{name:'Tren garı',sectors:['logistics'],feeMinor:5000,propertyMinor:80_000},
  airport:{name:'Havaalanı',sectors:['logistics','hotel'],feeMinor:7000,propertyMinor:130_000},
  factory:{name:'Fabrika',sectors:['production','technology'],feeMinor:7000,propertyMinor:130_000},
  bank:{name:'Banka',sectors:['technology','realestate','services'],feeMinor:6000,propertyMinor:110_000},
  gallery:{name:'Araç Galerisi ve servis',sectors:['retail','realestate'],feeMinor:5000,propertyMinor:90_000},
  farm:{name:'Çiftlik',sectors:['agriculture'],feeMinor:4000,propertyMinor:75_000},
};
export const sitesFor=(sector:string)=>Object.keys(companySites).filter(id=>!companySites[id].sectors||companySites[id].sectors!.includes(sector as SectorId));

const good=(product:string,unitPriceMinor=600)=>({product,unitPriceMinor,unitCostMinor:Math.round(unitPriceMinor*2/3)});
/** What a company of each sector makes and sells. Cost is two thirds of the usual price everywhere, so no sector is the one to pick. */
export const sectorGoods:Record<SectorId,{product:string;unitPriceMinor:number;unitCostMinor:number}>={
  retail:good('Mahalle ihtiyaç paketi'),services:good('Hizmet paketi'),construction:good('Yapı malzemesi seti'),logistics:good('Taşıma paketi'),technology:good('Yazılım paketi'),
  production:good('Sanayi ürünü'),restaurant:good('Yemek paketi'),hotel:good('Konaklama paketi'),realestate:good('Emlak hizmet paketi'),agriculture:good('Tarım ürünü kasası'),
};

export const companyVehicles={
  scooter:{name:'Servis motosikleti',priceMinor:15_000,demand:2,document:'driving_b'},
  van:{name:'Panelvan',priceMinor:40_000,demand:4,document:'driving_b'},
  truck:{name:'Kamyon',priceMinor:90_000,demand:8,document:'driving_c'},
} as const;
export type VehicleId=keyof typeof companyVehicles;
export const companyCampaigns={
  flyer:{name:'El ilanı',priceMinor:1500,demand:3,days:3},
  radio:{name:'Radyo reklamı',priceMinor:4000,demand:6,days:4},
  digital:{name:'Dijital kampanya',priceMinor:8000,demand:12,days:5},
} as const;
export type CampaignId=keyof typeof companyCampaigns;

export const companyLogos={store:'M4 10 5.500 4h13L20 10M4 10v10h16V10M4 10c1 2.500 4 2.500 5 0 1 2.500 5 2.500 6 0 1 2.500 4 2.500 5 0M10 20v-5h4v5',
  tower:'M6 21V4h9v17M15 9h4v12M3 21h18M9 8v.01M12 8v.01M9 12v.01M12 12v.01M9 16v.01M12 16v.01',gear:'M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M5.600 18.400l2.200-2.200M16.200 7.800l2.200-2.200',
  leaf:'M5 19C4 10 10 5 20 4c0 10-5 16-14 14M5 20c2-5 5-8 9-10',wheel:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM12 3v6.500M4.500 17l5.300-3.500M19.500 17l-5.300-3.500',
  spark:'M13 3 5.500 13.500H11L10 21l8-11h-5.500L13 3Z',crown:'M4 18V8l4.500 4L12 5l3.500 7L20 8v10H4Z',home:'M4 11.500 12 4l8 7.500M6 10v10h12V10M10 20v-6h4v6'} as const;
export const companyColors={green:'#0f7a66',blue:'#2f6db5',red:'#b5473c',orange:'#c9761d',purple:'#7650a8',black:'#2d3a45'} as const;

export const businessRules={
  registrationMinor:2000,
  branchDemand:6,branchStock:20,propertyStock:10,
  maxVehicles:5,maxUnits:6,maxPositions:10,
  resale:{vehicle:.5,property:.8,stock:.5},     // what liquidation and a sale to the game bring
  price:{min:.6,max:2},
  deal:{maxQuantity:60,minUnitMinor:300,maxUnitMinor:900,maxPending:5},
  /** A company may ask at most this many times its worth, plus a fixed part for the name. */
  sale:{times:3,plusMinor:100_000,minMinor:1000},
  tender:{quantity:[6,9,12,15],unitMinor:800,bond:.1,openDays:1,deliverDays:4},
  arrearsHours:24,                              // wages unpaid for a whole day: the company is bankrupt
};
export const tenderTitles=['Okul destek paketleri','Hastane ihtiyaç alımı','Belediye malzeme alımı','Park yenileme alımı','İtfaiye donanım alımı','Kışla iaşe alımı'];
/** Dearer goods find fewer buyers, cheaper goods more. */
export const priceFactor=(price:number,usual:number)=>Math.max(.2,Math.min(1.5,1.8-.8*price/usual));
export const foundingCost=(sector:string,site:string)=>({registration:businessRules.registrationMinor,licence:sectorLicences[sector as SectorId]?.feeMinor??0,site:companySites[site]?.feeMinor??0});
export const taxNumber=(registry:number)=>String(1_000_000_000+registry*7919%9_000_000_000);
export const bankNumber=(registry:number)=>'PL'+String(registry).padStart(16,'0').replace(/(.{4})/g,' $1');
