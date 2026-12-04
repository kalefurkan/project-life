/**
 * §18 building and contracting. A construction company (the contractor) builds on a plot of land: for the plot's
 * owner under a contract, on land the company's owner holds, or for the city after winning a public tender.
 * Amounts are game money in minor units; days are game days.
 */
export const buildMaterials={
  cement:{name:'Çimento',unitMinor:120},concrete:{name:'Beton',unitMinor:200},iron:{name:'Demir',unitMinor:180},steel:{name:'Çelik',unitMinor:260},
  brick:{name:'Tuğla',unitMinor:60},wood:{name:'Ahşap',unitMinor:90},glass:{name:'Cam',unitMinor:150},cable:{name:'Elektrik kablosu',unitMinor:80},
  pipe:{name:'Boru',unitMinor:70},paint:{name:'Boya',unitMinor:50},ceramic:{name:'Seramik',unitMinor:110},insulation:{name:'Yalıtım malzemesi',unitMinor:95},
} as const;
export type BuildMaterial=keyof typeof buildMaterials;

/** Machines a contractor buys, or hires with an operator for one stage. */
export const buildMachines={
  backhoe:{name:'Kepçe',priceMinor:60_000,hireMinor:2_500},
  excavator:{name:'Ekskavatör',priceMinor:90_000,hireMinor:3_500},
  crane:{name:'Vinç',priceMinor:140_000,hireMinor:5_000},
  forklift:{name:'Forklift',priceMinor:35_000,hireMinor:1_500},
  mixer:{name:'Beton mikseri',priceMinor:70_000,hireMinor:3_000},
  truck:{name:'Kamyon',priceMinor:90_000,hireMinor:3_000},
  bulldozer:{name:'Buldozer',priceMinor:110_000,hireMinor:4_000},
} as const;
export type BuildMachine=keyof typeof buildMachines;

type Stage={name:string;
  /** paperwork: a fee and a click. work: workers on the plot. check: the city's inspection. */
  kind:'select'|'paper'|'order'|'work'|'check'|'handover';
  /** Materials per size step of the building; taken from the project's stock when the stage ends. */
  materials?:Partial<Record<BuildMaterial,number>>;
  /** Any one of these must be owned by the company or hired for the stage. */
  machines?:BuildMachine[];
  /** Work units per size step. */
  work?:number;
  feeMinor?:number};
/** The fifteen stages, in order. Stage numbers in the database are 1-based like this list. */
export const buildStages:Stage[]=[
  {name:'Arsa seçimi',kind:'select'},
  {name:'Proje hazırlama',kind:'paper',feeMinor:4_000},
  {name:'İnşaat izni',kind:'paper',feeMinor:3_000},
  {name:'Malzeme satın alma',kind:'order',machines:['truck','forklift']},
  {name:'Hafriyat',kind:'work',machines:['excavator','backhoe','bulldozer'],work:2},
  {name:'Temel atma',kind:'work',materials:{cement:6,concrete:8,iron:6},machines:['mixer'],work:3},
  {name:'Taşıyıcı sistem',kind:'work',materials:{steel:6,iron:4,concrete:6},machines:['crane'],work:3},
  {name:'Duvarlar',kind:'work',materials:{brick:20,cement:4},machines:['forklift','crane'],work:3},
  {name:'Elektrik tesisatı',kind:'work',materials:{cable:8},work:2},
  {name:'Su tesisatı',kind:'work',materials:{pipe:8},work:2},
  {name:'Çatı',kind:'work',materials:{wood:8,insulation:4},machines:['crane'],work:2},
  {name:'İç mekân',kind:'work',materials:{ceramic:8,paint:6,wood:4},work:2},
  {name:'Dış cephe',kind:'work',materials:{glass:6,paint:6,insulation:4},machines:['crane','forklift'],work:2},
  {name:'Denetim',kind:'check',feeMinor:2_500},
  {name:'Teslim',kind:'handover'},
];
export const buildRules={
  /** Seconds one work unit takes on the plot, and what it pays the worker from the company account. */
  unitSeconds:6, unitPayMinor:2_500, reach:2.2,
  cost:{fullness:4,hydration:6,energy:7},
  /** Size step of a building type: materials and work are multiplied by it. */
  sizeOf:(valueMinor:number)=>valueMinor>=600_000?3:valueMinor>=250_000?2:1,
  /** Apartments a finished residence or apartment block is divided into, each sold on its own. */
  unitsOf:(type:string,floors:number)=>type==='residence'?Math.min(6,floors):type==='apartment'?2:0,
  tender:{everyDays:3,openDays:1,buildDays:12,types:['office','shop','depot'] as const,margin:1.3},
};
export const stageMaterials=(stage:number,size:number)=>Object.fromEntries(Object.entries(buildStages[stage-1]?.materials??{}).map(([id,n])=>[id,n*size])) as Partial<Record<BuildMaterial,number>>;
export const stageWork=(stage:number,size:number)=>(buildStages[stage-1]?.work??0)*size;
/** Everything a whole building needs, to plan the order. */
export const projectMaterials=(size:number)=>{
  const total:Partial<Record<BuildMaterial,number>>={};
  buildStages.forEach((_,i)=>{for(const [id,n] of Object.entries(stageMaterials(i+1,size))) total[id as BuildMaterial]=(total[id as BuildMaterial]??0)+n;});
  return total;
};
export const materialCost=(materials:Partial<Record<BuildMaterial,number>>)=>Object.entries(materials).reduce((sum,[id,n])=>sum+buildMaterials[id as BuildMaterial].unitMinor*(n??0),0);
