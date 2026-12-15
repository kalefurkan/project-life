import {hastened,premiumRules,storePromotion} from '@life/game-config';
import {isMember} from './premium.ts';
import {rateOf} from './fiscal.ts';
import {fiscalCharge} from '@life/game-config';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {batchQuality,goodIds,goods,npcEconomy,npcNames,npcShare,supplyRules,type GoodId} from '@life/game-config';
import type {HoodZone,SupplyCommand,SupplyState} from '@life/shared';
import {roomHosts,specOf} from '@life/world-system';
import {lockCompany,lockManagedCompany,money,type Company} from './company.ts';
import {Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {transaction} from './transaction.ts';

/**
 * §19 production and supply. Companies make goods from their inputs at their premises, keep them in store and sell them on:
 * raw goods and parts to other companies, finished goods through retail companies to players and to building sites.
 * A purchase is filled by player companies first, with NPC producers taking a share that falls as players take over.
 * Goods that cross neighbourhoods are carried by a logistics company for a fee, or by the NPC carrier.
 */
type Db=Pick<PoolClient,'query'>;
export type Payer=(to:string,amount:number,reason:Parameters<typeof transfer>[4])=>Promise<void>;

/** Where a company stands: the neighbourhood of its main premises. */
export const siteHood=(site:string)=>(roomHosts[`w_${site}` as never] as HoodZone|undefined)??'district';
async function hoodOf(client:Db,companyId:string) {
  const {rows:[main]}=await client.query<{site:string}>('SELECT site FROM company_sites WHERE company_id=$1 ORDER BY main DESC LIMIT 1',[companyId]);
  return main?siteHood(main.site):'district';
}
/** Neighbourhoods crossed between two places of the city grid. */
export function hopsBetween(a:string,b:string) {
  const x=specOf[a as HoodZone], y=specOf[b as HoodZone];
  return x&&y?Math.abs(x.col-y.col)+Math.abs(x.row-y.row):0;
}
export const carryFee=(good:GoodId,quantity:number,hops:number)=>hops?supplyRules.carryBaseMinor+Math.ceil(goods[good].bulk*quantity*hops*supplyRules.carryMinorPerBulkHop):0;

async function sitesOf(client:Db,companyId:string) {
  return (await client.query<{site:string}>('SELECT site FROM company_sites WHERE company_id=$1',[companyId])).rows.map(row=>row.site);
}
async function storageOf(client:Db,companyId:string) {
  const room=(await sitesOf(client,companyId)).reduce((sum,site)=>sum+(supplyRules.storage[site]??supplyRules.storageDefault),0);
  // §36: the owner's warehouse pack.
  const {rowCount}=await client.query("SELECT 1 FROM premium_items i JOIN companies c ON c.owner_id=i.character_id WHERE c.id=$1 AND i.item_id='warehouse_pack'",[companyId]);
  return rowCount?Math.floor(room*(1+storePromotion.warehouseBonus)):room;
}
/** Room taken in store: goods held and the output of batches still in the making. */
async function usedOf(client:Db,companyId:string) {
  const {rows}=await client.query<{good:GoodId;quantity:number}>(
    `SELECT good,quantity FROM company_goods WHERE company_id=$1 UNION ALL SELECT good,quantity FROM production_runs WHERE company_id=$1 AND done_at IS NULL
     UNION ALL SELECT good,quantity FROM supply_deliveries WHERE company_id=$1 AND done_at IS NULL`,[companyId]);
  return rows.reduce((sum,row)=>sum+(goods[row.good]?.bulk??1)*row.quantity,0);
}
async function peopleOf(client:Db,companyId:string) {
  const {rows:[row]}=await client.query<{n:number}>('SELECT count(*)::int AS n FROM company_staff WHERE company_id=$1 AND ended_at IS NULL',[companyId]);
  return 1+row.n;
}
const npcWorkersOf=async(client:Db,companyId:string)=>
  (await client.query<{id:string;name:string}>('SELECT id,name FROM npc_workers WHERE company_id=$1 ORDER BY paid_until,id',[companyId])).rows;
export const makeableBy=(sector:string,sites:string[])=>goodIds.filter(id=>goods[id].sector===sector&&goods[id].sites.some(site=>sites.includes(site)));

async function put(client:Db,companyId:string,good:string,quality:number,quantity:number) {
  await client.query(`INSERT INTO company_goods(company_id,good,quality,quantity) VALUES ($1,$2,$3,$4)
    ON CONFLICT (company_id,good,quality) DO UPDATE SET quantity=company_goods.quantity+EXCLUDED.quantity`,[companyId,good,quality,quantity]);
}
/** Takes units from store, worst quality first; returns the quality of each unit taken. */
async function take(client:Db,companyId:string,good:string,quantity:number) {
  const {rows}=await client.query<{quality:number;quantity:number}>(
    'SELECT quality,quantity FROM company_goods WHERE company_id=$1 AND good=$2 AND quantity>0 ORDER BY quality FOR UPDATE',[companyId,good]);
  if(rows.reduce((sum,row)=>sum+row.quantity,0)<quantity) throw new Refused('INPUT_MISSING');
  const taken:number[]=[];
  let left=quantity;
  for(const row of rows) {
    const n=Math.min(left,row.quantity);
    if(!n) continue;
    await client.query('UPDATE company_goods SET quantity=quantity-$3 WHERE company_id=$1 AND good=$2 AND quality=$4',[companyId,good,n,row.quality]);
    for(let i=0;i<n;i++) taken.push(row.quality);
    left-=n;
  }
  return taken;
}
/** Finished batches go into store. */
export async function collectRuns(client:Db,companyId:string) {
  const {rows}=await client.query<{id:string;good:string;quality:number;quantity:number}>(
    `UPDATE production_runs SET done_at=clock_timestamp() WHERE company_id=$1 AND done_at IS NULL AND ready_at<=clock_timestamp() RETURNING id,good,quality,quantity`,[companyId]);
  for(const run of rows) await put(client,companyId,run.good,run.quality,run.quantity);
  // Loads that finished their journey.
  const {rows:arrived}=await client.query<{good:string;quality:number;quantity:number}>(
    `UPDATE supply_deliveries SET done_at=clock_timestamp() WHERE company_id=$1 AND done_at IS NULL AND ready_at<=clock_timestamp() RETURNING good,quality,quantity`,[companyId]);
  for(const load of arrived) await put(client,companyId,load.good,load.quality,load.quantity);
}

/** A logistics company with a van or truck carries the load; the one that carried least lately goes first. */
async function carrierFor(client:Db,exclude:string[]) {
  const {rows:[row]}=await client.query<{id:string;accountId:string;name:string}>(
    `SELECT c.id,c.account_id AS "accountId",c.name FROM companies c
     WHERE c.sector='logistics' AND c.closed_at IS NULL AND NOT (c.id=ANY($1::uuid[]))
       AND EXISTS (SELECT 1 FROM company_vehicles v WHERE v.company_id=c.id AND v.model IN ('van','truck'))
     ORDER BY (SELECT count(*) FROM supply_shipments s WHERE s.carrier_company=c.id AND s.created_at>now()-interval '1 day'),c.id LIMIT 1`,[exclude]);
  return row;
}
async function overrideOf(client:Db) {
  const {rows:[row]}=await client.query<{share:string|null}>('SELECT npc_share AS share FROM supply_settings WHERE id');
  return row?.share===null||row?.share===undefined?null:Number(row.share);
}

type Buyer={company?:{id:string;accountId:string};character?:string};
type Source={good:GoodId;quantity:number;toHood:string;buyer:Buyer;pay:Payer;purpose:'input'|'shelf'|'furniture'|'site';
  /** Price per unit fixed by the shop (a shelf item, a piece of furniture); otherwise the seller's asking price. */
  unitMinor?:number};

/**
 * Fills one purchase. Sellers: retail companies for a player's shelf item or furniture, the producing sector otherwise.
 * The NPC producers fill their share, and whatever the players cannot. Returns what was paid for goods and for carrying.
 */
export async function source(client:Db,order:Source) {
  const toPlayer=order.purpose==='shelf'||order.purpose==='furniture', good=goods[order.good];
  const {rows:listings}=await client.query<{id:string;accountId:string;quality:number;quantity:number;price:number;site:string|null}>(
    `SELECT c.id,c.account_id AS "accountId",g.quality,g.quantity,coalesce(p.price_minor,0) AS price,
       (SELECT s.site FROM company_sites s WHERE s.company_id=c.id ORDER BY s.main DESC LIMIT 1) AS site
     FROM company_goods g JOIN companies c ON c.id=g.company_id LEFT JOIN company_good_prices p ON p.company_id=g.company_id AND p.good=g.good
     WHERE g.good=$1 AND g.quantity>0 AND c.closed_at IS NULL AND c.sector=$2 AND ($3::uuid IS NULL OR c.id<>$3) AND ($4 OR p.price_minor IS NOT NULL)
     ORDER BY ${toPlayer?'g.quality DESC,random()':'p.price_minor*(CASE g.quality WHEN 3 THEN 1.45 WHEN 2 THEN 1.2 ELSE 1 END),g.quality DESC'}
     FOR UPDATE OF g`,[order.good,toPlayer?'retail':good.sector,order.buyer.company?.id??null,toPlayer]);
  const sellers=new Set(listings.map(row=>row.id)).size;
  const share=npcShare(sellers,await overrideOf(client));
  let npcUnits=sellers?Math.round(order.quantity*share):order.quantity, playerUnits=order.quantity-npcUnits;
  let goodsMinor=0, carryMinor=0;
  const salesRate=toPlayer?await rateOf(client,'sales'):0;
  const record=async(seller:{id:string}|null,quality:number,quantity:number,from:string,paid:number,carry:number,carrier:{id:string}|null)=>{
    await client.query(`INSERT INTO supply_shipments(good,quality,quantity,seller_company,buyer_company,buyer_character,carrier_company,from_hood,to_hood,goods_minor,carry_minor,purpose)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [order.good,quality,quantity,seller?.id??null,order.buyer.company?.id??null,order.buyer.character??null,carrier?.id??null,from,order.toHood,paid,carry,order.purpose]);
  };
  for(const row of listings) {
    if(!playerUnits) break;
    const n=Math.min(playerUnits,row.quantity), unit=order.unitMinor??Math.round(row.price*(supplyRules.quality[row.quality]??1));
    const from=row.site?siteHood(row.site):'district', paid=unit*n;
    // A shop sells over its own counter; a producer's goods are carried to the buyer.
    const carry=toPlayer?0:carryFee(order.good,n,hopsBetween(from,order.toHood));
    const carrier=carry?await carrierFor(client,[row.id,...order.buyer.company?[order.buyer.company.id]:[]]):undefined;
    await client.query('UPDATE company_goods SET quantity=quantity-$4 WHERE company_id=$1 AND good=$2 AND quality=$3',[row.id,order.good,row.quality,n]);
    await order.pay(row.accountId,paid,toPlayer?(order.purpose==='furniture'?'furniture_purchase':'market_buy'):'supply_purchase');
    // The payer's money reached the seller's ledger account above; its balance column follows.
    await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[row.id,paid]);
    if(toPlayer) {const tax=fiscalCharge(paid,salesRate);if(tax){await transfer(client as PoolClient,'treasury',row.accountId,tax,'vat');await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[row.id,tax]);}}
    if(carry) await order.pay(carrier?carrier.accountId:'market',carry,'supply_carry');
    if(carry&&carrier) await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[carrier.id,carry]);
    if(order.buyer.company&&order.purpose==='input') {
      const hops=hopsBetween(from,order.toHood);
      if(hops) await client.query(`INSERT INTO supply_deliveries(company_id,good,quality,quantity,from_hood,to_hood,ready_at) VALUES ($1,$2,$3,$4,$5,$6,clock_timestamp()+$7*interval '1 second')`,
        [order.buyer.company.id,order.good,row.quality,n,from,order.toHood,hops*supplyRules.carrySecondsPerHop]);
      else await put(client,order.buyer.company.id,order.good,row.quality,n);
    }
    await record(row,row.quality,n,from,paid,carry,carrier??null);
    goodsMinor+=paid;carryMinor+=carry;playerUnits-=n;
  }
  // NPC producers: their share and whatever the players could not sell. Basic needs never run out.
  npcUnits+=playerUnits;
  if(npcUnits) {
    const paid=(order.unitMinor??good.priceMinor)*npcUnits;
    await order.pay('market',paid,toPlayer?(order.purpose==='furniture'?'furniture_purchase':'market_buy'):'supply_purchase');
    const tax=fiscalCharge(paid,salesRate);
    if(tax) await transfer(client as PoolClient,'treasury','market',tax,'vat');
    if(order.buyer.company&&order.purpose==='input') await put(client,order.buyer.company.id,order.good,1,npcUnits);
    await record(null,1,npcUnits,order.toHood,paid,0,null);
    goodsMinor+=paid;
  }
  return {goodsMinor,carryMinor};
}

/** Pays from a company account, keeping its wage reserve. */
export function companyPayer(client:Db,company:Company):Payer {
  return async(to,amount,reason)=>{
    if(amount<=0) return;
    const funds=await money(client as PoolClient,company);
    if(funds.withdrawableMinor<amount) throw new Refused('COMPANY_FUNDS_LOW');
    await transfer(client as PoolClient,to,company.accountId,amount,reason);
    await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,amount]);
    company.balanceMinor-=amount;
  };
}

async function act(client:PoolClient,character:string,body:SupplyCommand) {
  const good='good' in body?goods[body.good as GoodId]:undefined!;
  if('good' in body&&!good) throw new Refused('GOOD_UNKNOWN');
  switch(body.kind) {
  case 'produce': {
    const company=await lockManagedCompany(client,character,'produce_goods');
    await collectRuns(client,company.id);
    if(!makeableBy(company.sector,await sitesOf(client,company.id)).includes(body.good as GoodId)) throw new Refused('GOOD_NOT_MADE_HERE');
    // §37: NPC workers fill missing hands, not quality, and make such a batch slower.
    const people=await peopleOf(client,company.id);
    if(people+(await npcWorkersOf(client,company.id)).length<good.labor) throw new Refused('LABOR_SHORT');
    const seconds=good.seconds*body.batches*(people<good.labor?npcEconomy.worker.slowFactor:1);
    const {rows:[busy]}=await client.query('SELECT 1 FROM production_runs WHERE company_id=$1 AND good=$2 AND done_at IS NULL',[company.id,body.good]);
    if(busy) throw new Refused('RUN_OPEN');
    const quantity=good.batch*body.batches;
    if(await usedOf(client,company.id)+good.bulk*quantity>await storageOf(client,company.id)) throw new Refused('STORE_FULL');
    const qualities:number[]=[];
    for(const [input,per] of Object.entries(good.inputs)) qualities.push(...await take(client,company.id,input,(per??0)*body.batches));
    // Raw goods still cost seed, fuel and tools.
    if(!Object.keys(good.inputs).length) await companyPayer(client,company)('market',Math.round(good.priceMinor*supplyRules.rawCost*quantity),'company_production');
    const quality=batchQuality(qualities,people,good.labor);
    await client.query(`INSERT INTO production_runs(company_id,good,quantity,quality,ready_at) VALUES ($1,$2,$3,$4,clock_timestamp()+$5*interval '1 second')`,
      [company.id,body.good,quantity,quality,await isMember(client,character)?hastened(seconds,premiumRules.bonus.production):seconds]);
    return;
  }
  case 'buy': {
    const company=await lockManagedCompany(client,character,'produce_goods');
    await collectRuns(client,company.id);
    if(await usedOf(client,company.id)+good.bulk*body.quantity>await storageOf(client,company.id)) throw new Refused('STORE_FULL');
    // Shops stock finished goods; producers buy their inputs.
    const wanted=company.sector==='retail'?Boolean(good.final):goodIds.some(id=>goods[id].sector===company.sector&&body.good in goods[id].inputs);
    if(!wanted) throw new Refused('GOOD_NOT_USED');
    await source(client,{good:body.good as GoodId,quantity:body.quantity,toHood:await hoodOf(client,company.id),buyer:{company},pay:companyPayer(client,company),purpose:'input'});
    return;
  }
  case 'hire_npc': {
    const company=await lockCompany(client,'owner',character);
    if(!company) throw new Refused('COMPANY_REQUIRED');
    if(!makeableBy(company.sector,await sitesOf(client,company.id)).length) throw new Refused('GOOD_NOT_MADE_HERE');
    const workers=await npcWorkersOf(client,company.id);
    if(workers.length>=npcEconomy.worker.max) throw new Refused('NPC_LIMIT');
    // The first day is paid at once; the pass charges each further one.
    await companyPayer(client,company)('treasury',npcEconomy.worker.dailyWageMinor,'npc_wage');
    const free=npcNames.filter(name=>!workers.some(item=>item.name===name));
    await client.query("INSERT INTO npc_workers(company_id,name,paid_until) VALUES ($1,$2,clock_timestamp()+interval '1 day')",
      [company.id,free[Math.floor(Math.random()*free.length)]]);
    return;
  }
  case 'dismiss_npc': {
    const company=await lockCompany(client,'owner',character);
    if(!company) throw new Refused('COMPANY_REQUIRED');
    await client.query('DELETE FROM npc_workers WHERE id=$1 AND company_id=$2',[body.workerId,company.id]);
    return;
  }
  case 'price': {
    const company=await lockCompany(client,'owner',character);
    if(!company) throw new Refused('COMPANY_REQUIRED');
    if(body.priceMinor===null) {await client.query('DELETE FROM company_good_prices WHERE company_id=$1 AND good=$2',[company.id,body.good]);return;}
    const {minFactor,maxFactor}=supplyRules.listing;
    if(body.priceMinor<good.priceMinor*minFactor||body.priceMinor>good.priceMinor*maxFactor) throw new Refused('PRICE_RANGE');
    await client.query(`INSERT INTO company_good_prices(company_id,good,price_minor) VALUES ($1,$2,$3)
      ON CONFLICT (company_id,good) DO UPDATE SET price_minor=EXCLUDED.price_minor`,[company.id,body.good,body.priceMinor]);
    return;
  }
  }
}

export async function supplyState(client:Db,character:string):Promise<SupplyState> {
  const {rows:[own]}=await client.query<{id:string}>(
    `SELECT id FROM companies WHERE owner_id=$1 AND active AND closed_at IS NULL
     UNION ALL SELECT company_id FROM company_staff WHERE character_id=$1 AND ended_at IS NULL LIMIT 1`,[character]);
  let company:SupplyState['company']=null;
  if(own) {
    await collectRuns(client,own.id);
    const {rows:[row]}=await client.query<{name:string;sector:string}>('SELECT name,sector FROM companies WHERE id=$1',[own.id]);
    const sites=await sitesOf(client,own.id);
    const {rows:held}=await client.query<{good:string;quality:number;quantity:number}>('SELECT good,quality,quantity FROM company_goods WHERE company_id=$1 AND quantity>0 ORDER BY good,quality',[own.id]);
    const {rows:prices}=await client.query<{good:string;price:number}>('SELECT good,price_minor AS price FROM company_good_prices WHERE company_id=$1',[own.id]);
    const {rows:runs}=await client.query<{id:string;good:string;quantity:number;quality:number;readyAt:Date}>(
      'SELECT id,good,quantity,quality,ready_at AS "readyAt" FROM production_runs WHERE company_id=$1 AND done_at IS NULL ORDER BY ready_at',[own.id]);
    company={id:own.id,name:row.name,sector:row.sector,hood:await hoodOf(client,own.id),storage:await storageOf(client,own.id),used:await usedOf(client,own.id),people:await peopleOf(client,own.id),
      npcWorkers:await npcWorkersOf(client,own.id),
      npcSales:(await client.query<{units:number;amountMinor:number}>(
        `SELECT units,amount_minor AS "amountMinor" FROM npc_sales WHERE company_id=$1 AND day=(clock_timestamp() AT TIME ZONE 'Europe/Istanbul')::date`,[own.id])).rows[0]??{units:0,amountMinor:0},
      transit:(await client.query<{good:string;quality:number;quantity:number;fromHood:string;readyAt:Date}>(
        `SELECT good,quality,quantity,from_hood AS "fromHood",ready_at AS "readyAt" FROM supply_deliveries WHERE company_id=$1 AND done_at IS NULL ORDER BY ready_at`,[own.id])).rows.map(load=>({...load,readyAt:new Date(load.readyAt).toISOString()})),
      goods:held,prices:Object.fromEntries(prices.map(item=>[item.good,item.price])),runs:runs.map(run=>({...run,readyAt:new Date(run.readyAt).toISOString()})),makeable:makeableBy(row.sector,sites)};
  }
  const override=await overrideOf(client);
  const market:SupplyState['market']=[];
  for(const id of goodIds) {
    const {rows:[row]}=await client.query<{sellers:number;best:number|null}>(
      `SELECT count(DISTINCT g.company_id)::int AS sellers,min(p.price_minor) AS best FROM company_goods g JOIN companies c ON c.id=g.company_id
       JOIN company_good_prices p ON p.company_id=g.company_id AND p.good=g.good WHERE g.good=$1 AND g.quantity>0 AND c.closed_at IS NULL AND c.sector=$2`,[id,goods[id].sector]);
    market.push({good:id,npcPriceMinor:goods[id].priceMinor,sellers:row.sellers,bestPriceMinor:row.best,npcShare:npcShare(row.sellers,override)});
  }
  const {rows:shipments}=await client.query<SupplyState['shipments'][number]&{at:Date}>(
    `SELECT s.id,s.good,s.quality,s.quantity,coalesce(a.name,'NPC üretici') AS seller,coalesce(b.name,ch.name,'Şantiye') AS buyer,coalesce(k.name,CASE WHEN s.carry_minor>0 THEN 'NPC nakliye' ELSE '—' END) AS carrier,
       s.from_hood AS "fromHood",s.to_hood AS "toHood",s.goods_minor AS "goodsMinor",s.carry_minor AS "carryMinor",s.purpose,s.created_at AS at
     FROM supply_shipments s LEFT JOIN companies a ON a.id=s.seller_company LEFT JOIN companies b ON b.id=s.buyer_company LEFT JOIN companies k ON k.id=s.carrier_company
     LEFT JOIN characters ch ON ch.id=s.buyer_character
     WHERE $1::uuid IS NOT NULL AND $1 IN (s.seller_company,s.buyer_company,s.carrier_company) ORDER BY s.created_at DESC LIMIT 12`,[own?.id??null]);
  return {company,market,shipments:shipments.map(item=>({...item,at:new Date(item.at).toISOString()})),npcOverride:override};
}

const good={enum:goodIds};
const requestId={type:'string',maxLength:40};
const schema={oneOf:[
  {type:'object',additionalProperties:false,required:['kind','good','batches'],properties:{requestId,kind:{const:'produce'},good,batches:{type:'integer',minimum:1,maximum:supplyRules.maxBatches}}},
  {type:'object',additionalProperties:false,required:['kind','good','quantity'],properties:{requestId,kind:{const:'buy'},good,quantity:{type:'integer',minimum:1,maximum:60}}},
  {type:'object',additionalProperties:false,required:['kind'],properties:{requestId,kind:{const:'hire_npc'}}},
  {type:'object',additionalProperties:false,required:['kind','workerId'],properties:{requestId,kind:{const:'dismiss_npc'},workerId:{type:'string',format:'uuid'}}},
  {type:'object',additionalProperties:false,required:['kind','good','priceMinor'],properties:{requestId,kind:{const:'price'},good,priceMinor:{type:['integer','null'],minimum:1,maximum:100_000}}},
]};

export function registerSupply(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return {status:404,code:'CHARACTER_REQUIRED',id:null};
    return {status:200,code:'',id:character.id};
  }
  api.get('/supply',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,client=>supplyState(client,id));
  });
  api.post<{Body:SupplyCommand}>('/supply/action',{schema:{body:schema}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    try {
      return await transaction(db,async client=>{await act(client,id,request.body);return supplyState(client,id);});
    } catch(error) {
      // Refusals of this module and of the company rules (forbidden, no company) carry a code; anything else is a fault.
      const known=error as {code?:string;status?:number};
      if(error instanceof Refused) return reply.code(409).send({code:known.code});
      if(typeof known.status==='number'&&known.code&&/^[A-Z_]+$/.test(known.code)) return reply.code(known.status).send({code:known.code});
      throw error;
    }
  });
}
