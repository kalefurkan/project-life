import type {SectorId} from './index.ts';

/**
 * §19 production and supply. Every good has a recipe (its inputs), the sector and premises that make it, how long a batch
 * takes, how many people it needs, how much room it takes in store, what it weighs on a truck and its usual price.
 * Three chains end at the player:
 *   food:         farm → wheat, vegetables → factory → flour, packaged food → retail → market shelf
 *   construction: mine → stone, ore → factory → cement, brick, iron, steel → (transport) → building site
 *   furniture:    farm/forest → timber → workshop → timber planks → furniture → retail → home
 * Amounts are game money in minor units.
 */
export type GoodId='wheat'|'vegetables'|'flour'|'packaged_food'|'stone'|'ore'|'cement'|'brick'|'iron'|'steel'|'timber'|'wood'|'furniture';
export type Good={name:string;chain:'food'|'construction'|'furniture';sector:SectorId;
  /** Premises the batch is made at: the company must hold one of them. */
  sites:string[];
  inputs:Partial<Record<GoodId,number>>;
  /** Units one batch gives, how long it takes and how many people (owner and staff) it needs. */
  batch:number;seconds:number;labor:number;
  /** Usual price of one unit; the NPC producers sell at this, and raw goods cost a part of it to grow or dig. */
  priceMinor:number;
  /** Store room and truck load of one unit. */
  bulk:number;
  /** Who the good is sold to: other companies (inputs) or, through a retail company, players. */
  final?:boolean};

const good=(g:Good)=>g;
export const goods:Record<GoodId,Good>={
  wheat:good({name:'Buğday',chain:'food',sector:'agriculture',sites:['farm'],inputs:{},batch:6,seconds:8,labor:1,priceMinor:40,bulk:1}),
  vegetables:good({name:'Sebze',chain:'food',sector:'agriculture',sites:['farm'],inputs:{},batch:6,seconds:8,labor:1,priceMinor:60,bulk:1,final:true}),
  flour:good({name:'Un',chain:'food',sector:'production',sites:['factory'],inputs:{wheat:2},batch:3,seconds:10,labor:1,priceMinor:130,bulk:1}),
  packaged_food:good({name:'Paketli gıda',chain:'food',sector:'production',sites:['factory'],inputs:{flour:1,vegetables:1},batch:3,seconds:10,labor:2,priceMinor:320,bulk:1,final:true}),
  stone:good({name:'Taş',chain:'construction',sector:'production',sites:['mine'],inputs:{},batch:6,seconds:8,labor:1,priceMinor:20,bulk:2}),
  ore:good({name:'Demir cevheri',chain:'construction',sector:'production',sites:['mine'],inputs:{},batch:6,seconds:8,labor:1,priceMinor:45,bulk:2}),
  cement:good({name:'Çimento',chain:'construction',sector:'production',sites:['factory'],inputs:{stone:3},batch:3,seconds:10,labor:1,priceMinor:120,bulk:2}),
  brick:good({name:'Tuğla',chain:'construction',sector:'production',sites:['factory'],inputs:{stone:1},batch:3,seconds:8,labor:1,priceMinor:60,bulk:2}),
  iron:good({name:'Demir',chain:'construction',sector:'production',sites:['factory'],inputs:{ore:2},batch:2,seconds:10,labor:1,priceMinor:180,bulk:2}),
  steel:good({name:'Çelik',chain:'construction',sector:'production',sites:['factory'],inputs:{iron:1,ore:1},batch:2,seconds:12,labor:2,priceMinor:260,bulk:2}),
  timber:good({name:'Tomruk',chain:'furniture',sector:'agriculture',sites:['farm'],inputs:{},batch:4,seconds:8,labor:1,priceMinor:30,bulk:2}),
  wood:good({name:'Kereste',chain:'furniture',sector:'production',sites:['workshop','factory'],inputs:{timber:2},batch:3,seconds:8,labor:1,priceMinor:90,bulk:1}),
  furniture:good({name:'Mobilya parçası',chain:'furniture',sector:'production',sites:['workshop','factory'],inputs:{wood:3},batch:2,seconds:12,labor:2,priceMinor:600,bulk:3,final:true}),
};
export const goodIds=Object.keys(goods) as GoodId[];

export const supplyRules={
  /** Store room of each premises; a company's room is the sum over its premises. */
  storage:{depot:240,factory:160,mine:160,farm:160,port:200,rail:200,workshop:100} as Record<string,number>,
  storageDefault:60,
  /** A raw good still costs this share of its price to grow or dig (seed, fuel, tools). */
  rawCost:.4,
  /** Quality 1–3: what it does to the price; one level better than the inputs when enough people work on it. */
  quality:{1:1,2:1.2,3:1.45} as Record<number,number>,
  /** Shipping: per unit of load per neighbourhood crossed; a logistics company earns it, without one the NPC carrier does. */
  carryMinorPerBulkHop:4,carryBaseMinor:20,
  /** Seconds a load is on the road per neighbourhood crossed; goods from the buyer's own neighbourhood arrive at once. */
  carrySecondsPerHop:20,
  /** The share of each purchase NPC producers still fill: all of it with no player producer, falling with each one. */
  npc:{fullShare:1,perProducer:.15,minShare:.2},
  listing:{minFactor:.5,maxFactor:2},
  maxBatches:5,
};

/** What a market shelf item or a piece of furniture uses up from the chain. */
export const shelfGoods:Record<string,{good:GoodId;units:number}|undefined>={sandwich:{good:'packaged_food',units:1},apple:{good:'vegetables',units:1}};
export const furnitureUnits=(priceMinor:number)=>Math.max(1,Math.round(priceMinor/goods.furniture.priceMinor/5));
/** §18 materials that come from the construction chain; the rest still come only from NPC suppliers. */
export const materialGoods:Record<string,GoodId|undefined>={cement:'cement',brick:'brick',iron:'iron',steel:'steel',wood:'wood'};

/** NPC share of a purchase given the number of player companies that hold the good; an admin override wins. */
export const npcShare=(producers:number,override?:number|null)=>
  override!==null&&override!==undefined?Math.max(0,Math.min(1,override)):Math.max(supplyRules.npc.minShare,supplyRules.npc.fullShare-supplyRules.npc.perProducer*producers);
/** Quality of a batch: the average of its inputs (raw goods start at 1), one better with twice the people it needs. */
export const batchQuality=(inputQualities:number[],people:number,labor:number)=>{
  const base=inputQualities.length?Math.round(inputQualities.reduce((a,b)=>a+b,0)/inputQualities.length):1;
  return Math.min(3,base+(people>=labor*2?1:0));
};
