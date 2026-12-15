/**
 * V2 F1-03: a daily economy model built from the game's own numbers (wages, prices, rents, taxes, NPC demand).
 * It is a MODEL, not a measurement of live play: the unknowns (how much of a played hour is real work, how long people
 * play) are parameters, and the report shows how the result moves with them. Run: node --experimental-strip-types tools/economy-sim/model.ts
 */
import {marketProducts,needRules,npcEconomy,npcDailyCap,professions,propertyTypes,professionRules,taxRules,rules} from '../../packages/game-config/src/index.ts';

const gameDaysPerRealDay=24*60/rules.minutesPerDay;           // 12
const pays=Object.values(professions).filter(p=>!p.selfEmployed&&p.salary.start>0);
const startWage=pays.map(p=>p.salary.start).sort((a,b)=>a-b);
const median=startWage[Math.floor(startWage.length/2)];       // minor units for a full game day of duties

const sandwich=marketProducts.find(p=>p.sku==='sandwich')!, water=marketProducts.find(p=>p.sku==='water')!;
/** Minor units a played hour costs to keep fullness and hydration up (they fall 1 a minute while playing). */
const foodPerPlayedHour=(60/sandwich.effect.fullness)*sandwich.priceMinor+(60/water.effect.hydration)*water.priceMinor;

export type Scenario={agents:number;playHours:number;workShare:number;homeRent:boolean;days:number};
export function run(s:Scenario) {
  const rentPerRealDay=s.homeRent?propertyTypes.apartment.rentMinor*gameDaysPerRealDay:0;
  const upkeep=0;
  const gdPerPlayedHour=60/rules.minutesPerDay;                // game days that pass in one played hour
  // A game day of work pays `median`; working all of a played hour would earn gdPerPlayedHour*median, capped by the duties a day allows.
  const wageGross=s.playHours*s.workShare*gdPerPlayedHour*median;
  const incomeTax=wageGross*taxRules.income;
  const food=s.playHours*foodPerPlayedHour*(1+0);              // shop prices already include VAT
  const vat=food*taxRules.vat/(1+taxRules.vat);
  const net=wageGross-incomeTax-food-rentPerRealDay-upkeep;
  const npcRequests=npcEconomy.request.perDay*(npcEconomy.request.bringBonusMinor+1500)*0.5; // half of the day's requests are done
  const faucetPerAgent=wageGross+npcRequests;                  // money entering from the treasury per real day
  const sinkPerAgent=incomeTax+food+rentPerRealDay;            // money leaving to the market/treasury per real day
  // NPC shoppers: each shop sells up to the cap, minus what players buy from it. One shop per 20 agents.
  const shops=Math.max(1,Math.floor(s.agents/20));
  const playerVolumePerShop=food*s.agents/shops*0.3;           // 30 % of food bought from player shops
  const npcShopRevenue=shops*npcDailyCap(playerVolumePerShop);
  const faucet=faucetPerAgent*s.agents+npcShopRevenue;
  const sink=sinkPerAgent*s.agents;
  const supplyEnd=250*100*s.agents+(faucet-sink)*s.days;      // starting grant 250 TL each
  return {net,faucetPerAgent,sinkPerAgent,shops,npcShopRevenue,balanceRatio:faucet/sink,perAgentEnd:supplyEnd/s.agents,vat:vat*s.agents};
}

const fmt=(minor:number)=>`₺${(minor/100).toFixed(0)}`;
console.log(`Ortalama başlangıç maaşı (oyun günü): ${fmt(median)} · bir oynanmış saatin yemek maliyeti: ${fmt(foodPerPlayedHour)} · kira (daire, gerçek gün): ${fmt(propertyTypes.apartment.rentMinor*gameDaysPerRealDay)}`);
console.log('ajan | oyun sa/gün | çalışma payı | kira | günlük net/ajan | faucet/sink | 90 gün sonu ort. bakiye');
for(const agents of [1,10,50,100,500,1000,5000]) for(const [playHours,workShare,homeRent] of [[1,.3,true],[1,.6,true],[2,.5,true],[2,.5,false],[4,.5,true]] as const) {
  const r=run({agents,playHours,workShare,homeRent,days:90});
  console.log(`${agents} | ${playHours} | ${workShare} | ${homeRent?'var':'yok'} | ${fmt(r.net)} | ${r.balanceRatio.toFixed(2)} | ${fmt(r.perAgentEnd)}`);
}
