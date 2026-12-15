/**
 * §40: the numbers and switches the panel may change while the game runs. The config objects are changed in place,
 * by the server when it starts and after every change, and by the client once when it loads.
 */
import {barberRules,constructionRules,courierRules,furniture,marketProducts,marketTasks,officeTasks,pensionRules,professionRules,professions,
  promotionRules,propertyTypes,starterQuests,courses,goalRules} from './index.ts';
import {npcEconomy} from './npc.ts';
import {vehiclePrices} from './vehicles.ts';
import {premiumItems} from './premium.ts';
import type {PanelSection} from './panel.ts';

export type Tunable={key:string;section:PanelSection;label:string;initial:number;min:number;max:number};
type Entry=Tunable&{set:(value:number)=>void};
export type Switch={key:string;section:PanelSection;label:string};
export type Settings=Record<string,number|false>;

let entries:Map<string,Entry>|undefined;
let off=new Set<string>();

/** A number may be moved between a quarter and four times what the game ships with. */
function build() {
  const map=new Map<string,Entry>();
  const add=(section:PanelSection,key:string,label:string,target:object,field:string)=>{
    const bag=target as Record<string,number>, initial=bag[field];
    if(typeof initial!=='number'||initial<=0) return;
    map.set(key,{key,section,label,initial,min:Math.ceil(initial/4),max:initial*4,set:value=>{bag[field]=value;}});
  };
  for(const p of Object.values(professions)) {
    const base={...p.salary};
    map.set(`salary:${p.id}`,{key:`salary:${p.id}`,section:'jobs',label:`${p.name} · başlangıç maaşı`,initial:base.start,min:Math.ceil(base.start/4),max:base.start*4,
      set:value=>{const factor=value/base.start;p.salary.start=value;p.salary.min=Math.round(base.min*factor);p.salary.max=Math.round(base.max*factor);}});
  }
  for(const [id,task] of Object.entries(marketTasks)) add('jobs',`pay:market_${id}`,`Market görevi (${id}) ücreti`,task,'payMinor');
  for(const [id,task] of Object.entries(officeTasks)) add('jobs',`pay:office_${id}`,`Ofis görevi (${id}) ücreti`,task,'payMinor');
  add('jobs','pay:courier','Kurye teslimat ücreti',courierRules,'payMinor');
  add('jobs','pay:barber','Berber hizmet ücreti',barberRules,'payMinor');
  add('jobs','pay:construction','İnşaat taşıma ücreti',constructionRules,'payMinor');
  add('jobs','pay:pension','Günlük emekli aylığı',pensionRules,'dailyMinor');
  add('skills','skill:duty_xp','Görev başına deneyim',professionRules,'xpPerDuty');
  add('skills','skill:promotion_point','Terfi puanı başına şans',promotionRules,'perPoint');
  for(const item of marketProducts) add('economy',`price:${item.sku}`,`${item.name} fiyatı`,item,'priceMinor');
  for(const [id,item] of Object.entries(furniture)) add('economy',`price:furniture_${id}`,`${item.name} fiyatı`,item,'priceMinor');
  for(const id of Object.keys(vehiclePrices)) add('economy',`price:vehicle_${id}`,`Araç (${id}) fiyatı`,vehiclePrices,id);
  for(const [id,type] of Object.entries(propertyTypes)) {
    add('map',`property:${id}:value`,`${type.name} değeri`,type,'valueMinor');
    add('map',`property:${id}:rent`,`${type.name} kirası`,type,'rentMinor');
  }
  add('npc','npc:customer_daily','NPC müşterinin günlük tavanı',npcEconomy.customer,'dailyMinor');
  add('npc','npc:worker_wage','NPC çalışanın günlük ücreti',npcEconomy.worker,'dailyWageMinor');
  add('npc','npc:realtor_rent','NPC emlakçı kira çarpanı',npcEconomy.realtor,'rentFactor');
  add('npc','npc:job_ads','Panoda NPC ilanlarıyla doldurulan ilan sayısı',npcEconomy.jobAds,'fillTo');
  add('npc','npc:request_bring','Getirme isteği primi',npcEconomy.request,'bringBonusMinor');
  add('npc','npc:request_visit','Ziyaret isteği ödemesi',npcEconomy.request,'visitMinor');
  for(const quest of starterQuests) add('tasks',`quest:${quest.id}`,`Başlangıç görevi (${quest.id}) ödülü`,quest,'rewardMinor');
  add('tasks','goals:daily','Günlük hedef ödülü',goalRules,'dailyRewardMinor');
  add('tasks','goals:weekly','Haftalık hedef ödülü',goalRules,'weeklyRewardMinor');
  for(const item of premiumItems) add('premium',`stars:${item.id}`,`${item.name} (yıldız)`,item,'stars');
  return map;
}
const all=()=>entries??=build();

export const tunables=():Tunable[]=>[...all().values()].map(({set:_set,...rest})=>rest);
export const switches=():Switch[]=>[
  ...Object.values(professions).filter(p=>p.entry==='open').map(p=>({key:`off:profession:${p.id}`,section:'jobs' as const,label:`${p.name} · işe başvuru`})),
  ...Object.entries(courses).map(([id,course])=>({key:`off:course:${id}`,section:'skills' as const,label:`${course.name} · kayıt`})),
  ...Object.entries(propertyTypes).map(([id,type])=>({key:`off:property:${id}`,section:'map' as const,label:`${type.name} · satın alma`})),
  ...premiumItems.map(item=>({key:`off:premium:${item.id}`,section:'premium' as const,label:`${item.name} · satış`})),
];

/** Puts every number back to what the game ships with, then applies the stored changes. Unknown keys are ignored. */
export function applySettings(settings:Settings) {
  for(const entry of all().values()) {
    const value=settings[entry.key];
    entry.set(typeof value==='number'&&value>=entry.min&&value<=entry.max?value:entry.initial);
  }
  off=new Set(Object.keys(settings).filter(key=>key.startsWith('off:')&&settings[key]===false));
}
export const switchedOff=(key:string)=>off.has('off:'+key);
