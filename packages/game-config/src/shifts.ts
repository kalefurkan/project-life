import {professionRules,workHours,type Profession} from './professions.ts';

/** Shifts in game time. A standard shift is eight game hours; how long that takes for real is the calendar's rate. */
/** Passive work: an open shift also earns this share of its pay for the hours the character is online at the workplace without a duty. */
export const passiveWork={factor:.25,stepHours:.5} as const;
export const shiftRules={
  hours:8,
  /** Work counts for at most this long after a duty; leaving the game running earns nothing more. */
  windowHours:2,
  /** The shortest pause between two duties, and what the bonus asks for. */
  gapHours:.5,bonusDuties:4,bonusHours:7.5,
  lastStart:1,tries:3,maxFlags:3,
  /** Paid leave opens after this many shifts of the same contract. */
  leaveAfter:3,bonusPercent:10,leaveDays:2,
  /** Answer times this much alike, this many in a row, are not a person's. */
  regularCount:6,regularSpreadMs:40,
} as const;
export type Shift={id:string;name:string;from:number;to:number};
const pad=(hour:number)=>String(hour).padStart(2,'0')+':00';
/** The shifts a post can be worked in, cut from its working hours. */
export function shiftsOf(p:Profession):Shift[] {
  const {from,to}=workHours[p.hours], list:[string,string,number][]=to-from>=24?[['night','Gece',0],['day','Gündüz',8],['evening','Akşam',16]]
    :to-from>=16?[['day','Sabah',from],['evening','Akşam',from+8]]:[['day','Erken',from],['late','Geç',to-8]];
  return list.map(([id,name,start])=>({id,name:`${name} ${pad(start)}–${pad(start+shiftRules.hours)}`,from:start,to:start+shiftRules.hours}));
}
export const shiftOf=(p:Profession,id?:string|null)=>shiftsOf(p).find(item=>item.id===id)??shiftsOf(p)[0];
export const contractStatuses={active:'Yürürlükte',on_leave:'İzinde',ended:'Sona erdi'} as const;
export const employerOf=(p:Profession,workplace:string)=>p.selfEmployed?'Kendi hesabına':p.class==='public'?`Kamu · ${workplace}`:`${workplace} işletmesi`;

export const miniNames={
  greet:'Müşteriyi karşıla',hair:'Saç modelini seç',cut:'Saçı kes',cash:'Para üstünü ver',sort:'Rafı düzenle',stock:'Eksik ürünü bul',count:'Sayım yap',map:'Adresi bul',
  mix:'Sırayı kur',wall:'Deseni ör',logic:'Mantık bulmacası',bug:'Hatalı satırı bul',project:'Projeyi sırala',incident:'Olayı çöz',report:'Raporu yaz',traffic:'Trafiği yönet',path:'Sırayla bağla',
} as const;
export type Mini=keyof typeof miniNames;
const at=(kinds:string,mini:Mini)=>kinds.split(' ').map(kind=>[kind,mini] as const);
/** The mini task that fits a piece of furniture; a duty can name another one in its data. */
export const miniAt:Record<string,Mini>=Object.fromEntries([
  ...at('counter safe','cash'),...at('shelf tools pharmacy lamp','sort'),...at('crates parcels containers luggage timber cart','count'),...at('stove dough coffee pastry mixer lab oven seedlings','mix'),
  ...at('bench panel pipes hvac lift tyres weld saw sewing press conveyor rebar ladder hose chair mirror','path'),...at('wall formwork paint floor field planter materials bed sink wash track seam animals course','wall'),
  ...at('computer server','logic'),...at('drawing plans','project'),...at('desk lectern court podium table meeting flag','report'),...at('radio gate','incident'),
  ...at('van truck taxi bus train plane ship boat tractor excavator crane forklift engine patrol car map keys','map'),...at('signal','traffic'),
]);
/** Which step of a duty asks for a mini task: the ones named in the data, otherwise the middle one. */
export function miniOf(p:Profession,task:number,step:number,kindOf:(spot:string)=>string):Mini|undefined {
  const steps=p.duties[task].steps;
  if(steps.some(item=>item.mini)) return steps[step].mini;
  return step===Math.floor(steps.length/2)?miniAt[kindOf(steps[step].spot)]??'report':undefined;
}
export const dutyCap=professionRules.dutiesPerDay;
