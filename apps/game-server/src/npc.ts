import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {fiscalCharge,goods,marketProducts,npcDailyCap,npcEconomy,npcNames,supplyRules,type GoodId} from '@life/game-config';
import type {HoodZone,NpcRequest,NpcRequestState} from '@life/shared';
import {hoodIds,specOf} from '@life/world-system';
import {lockCompany} from './company.ts';
import {rateOf} from './fiscal.ts';
import {transfer} from './ledger.ts';
import {originOf} from './location.ts';
import {companyPayer} from './supply.ts';
import {transaction} from './transaction.ts';

/** §37: NPC customers, NPC wages and the small requests NPC townspeople make. NPCs are always named as such. */
const today="(clock_timestamp() AT TIME ZONE 'Europe/Istanbul')::date";

/** One pass of NPC shoppers over one company: they buy a slice of the day's cap from what it has priced for sale. */
async function shopAt(client:PoolClient,companyId:string) {
  const company=await lockCompany(client,'id',companyId);
  if(!company) return 0;
  const {rows:[day]}=await client.query<{spent:number;players:string}>(
    `SELECT coalesce((SELECT amount_minor FROM npc_sales WHERE company_id=$1 AND day=${today}),0) AS spent,
       coalesce((SELECT sum(goods_minor) FROM supply_shipments WHERE seller_company=$1 AND created_at>clock_timestamp()-interval '1 day'),0) AS players`,[companyId]);
  const cap=npcDailyCap(Number(day.players));
  let budget=Math.min(cap-day.spent,Math.ceil(cap/npcEconomy.customer.passes)), units=0, paid=0;
  if(budget<=0) return 0;
  const retail=company.sector==='retail';
  const {rows}=await client.query<{good:GoodId;quality:number;quantity:number;price:number|null}>(
    `SELECT g.good,g.quality,g.quantity,p.price_minor AS price FROM company_goods g LEFT JOIN company_good_prices p ON p.company_id=g.company_id AND p.good=g.good
     WHERE g.company_id=$1 AND g.quantity>0 ORDER BY random() FOR UPDATE OF g`,[companyId]);
  for(const row of rows) {
    const usual=goods[row.good]?.priceMinor;
    // A shop sells finished goods over its counter; a producer only what it has put a price on.
    const asked=row.price??(retail&&usual?Math.round(usual*npcEconomy.customer.shelfFactor):null);
    if(!usual||asked===null||asked>usual*npcEconomy.customer.maxFactor) continue;
    const unit=Math.round(asked*(supplyRules.quality[row.quality]??1));
    const n=Math.min(row.quantity,Math.floor(budget/unit));
    if(n<1) continue;
    await client.query('UPDATE company_goods SET quantity=quantity-$4 WHERE company_id=$1 AND good=$2 AND quality=$3',[companyId,row.good,row.quality,n]);
    units+=n;paid+=n*unit;budget-=n*unit;
  }
  if(!paid) return 0;
  await transfer(client,company.accountId,'treasury',paid,'npc_sale');
  await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[companyId,paid]);
  const tax=retail?fiscalCharge(paid,await rateOf(client,'sales')):0;
  if(tax) {await transfer(client,'treasury',company.accountId,tax,'vat');await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[companyId,tax]);}
  await client.query(`INSERT INTO npc_sales(company_id,day,units,amount_minor) VALUES ($1,${today},$2,$3)
    ON CONFLICT (company_id,day) DO UPDATE SET units=npc_sales.units+EXCLUDED.units,amount_minor=npc_sales.amount_minor+EXCLUDED.amount_minor`,[companyId,units,paid]);
  return paid;
}

/** Charges the NPC workers whose paid day is over; one the company cannot pay leaves. */
async function payWorkers(client:PoolClient,companyId:string) {
  const company=await lockCompany(client,'id',companyId);
  if(!company) return;
  const {rows}=await client.query<{id:string}>('SELECT id FROM npc_workers WHERE company_id=$1 AND paid_until<=clock_timestamp()',[companyId]);
  const pay=companyPayer(client,company);
  for(const {id} of rows) {
    try {
      await pay('treasury',npcEconomy.worker.dailyWageMinor,'npc_wage');
      await client.query("UPDATE npc_workers SET paid_until=clock_timestamp()+interval '1 day' WHERE id=$1",[id]);
    } catch(error) {
      if((error as {code?:string}).code!=='COMPANY_FUNDS_LOW') throw error;
      await client.query('DELETE FROM npc_workers WHERE id=$1',[id]);
    }
  }
}

export async function npcSweep(db:Pool,only?:string[]) {
  const {rows}=await db.query<{id:string;sells:boolean;owes:boolean}>(
    `SELECT c.id,EXISTS(SELECT 1 FROM company_goods g WHERE g.company_id=c.id AND g.quantity>0) AS sells,
       EXISTS(SELECT 1 FROM npc_workers w WHERE w.company_id=c.id AND w.paid_until<=clock_timestamp()) AS owes
     FROM companies c WHERE c.closed_at IS NULL AND ($1::uuid[] IS NULL OR c.id=ANY($1::uuid[]))`,[only??null]);
  let sold=0;
  for(const row of rows) {
    if(row.owes) await transaction(db,client=>payWorkers(client,row.id));
    if(row.sells) sold+=await transaction(db,client=>shopAt(client,row.id));
  }
  return sold;
}

/** The day's requests are drawn once, when the character first looks. */
async function requestsOf(client:PoolClient,character:string):Promise<NpcRequestState> {
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[character]);
  const read=async()=>(await client.query<{id:string;kind:'bring'|'visit';npcName:string;sku:string|null;quantity:number|null;hood:HoodZone|null;rewardMinor:number;done:boolean}>(
    `SELECT id,kind,npc_name AS "npcName",sku,quantity,hood,reward_minor AS "rewardMinor",done_at IS NOT NULL AS done
     FROM npc_requests WHERE character_id=$1 AND day=${today} ORDER BY slot`,[character])).rows;
  let rows=await read();
  if(!rows.length) {
    const here=await originOf(client,character);
    const pick=<T>(list:readonly T[])=>list[Math.floor(Math.random()*list.length)]!;
    for(let slot=0;slot<npcEconomy.request.perDay;slot++) {
      const visit=slot===npcEconomy.request.perDay-1, product=pick(marketProducts), quantity=1+Math.floor(Math.random()*2);
      await client.query(`INSERT INTO npc_requests(character_id,day,slot,kind,npc_name,sku,quantity,hood,reward_minor) VALUES ($1,${today},$2,$3,$4,$5,$6,$7,$8)`,
        [character,slot,visit?'visit':'bring',pick(npcNames),visit?null:product.sku,visit?null:quantity,visit?pick(hoodIds.filter(id=>id!==here)):null,
          visit?npcEconomy.request.visitMinor:product.priceMinor*quantity+npcEconomy.request.bringBonusMinor]);
    }
    rows=await read();
  }
  const list:NpcRequest[]=rows.map(row=>({id:row.id,npcName:row.npcName,rewardMinor:row.rewardMinor,done:row.done,
    text:row.kind==='visit'?`${specOf[row.hood!].name} mahallesine bir zarf götür.`
      :`Marketten ${row.quantity} adet ${marketProducts.find(item=>item.sku===row.sku)?.name.toLocaleLowerCase('tr-TR')??row.sku} getir.`}));
  return {requests:list};
}

type Refusal='REQUEST_MISSING'|'REQUEST_ITEMS'|'REQUEST_PLACE';
async function claim(client:PoolClient,character:string,id:string):Promise<Refusal|undefined> {
  const {rows:[row]}=await client.query<{kind:string;sku:string|null;quantity:number|null;hood:string|null;reward:number}>(
    `SELECT kind,sku,quantity,hood,reward_minor AS reward FROM npc_requests WHERE id=$1 AND character_id=$2 AND day=${today} AND done_at IS NULL FOR UPDATE`,[id,character]);
  if(!row) return 'REQUEST_MISSING';
  if(row.kind==='visit') {if(await originOf(client,character)!==row.hood) return 'REQUEST_PLACE';}
  else {
    const {rows:[stack]}=await client.query<{quantity:number}>('SELECT quantity FROM inventory_items WHERE character_id=$1 AND sku=$2 FOR UPDATE',[character,row.sku]);
    if(!stack||stack.quantity<row.quantity!) return 'REQUEST_ITEMS';
    if(stack.quantity===row.quantity) await client.query('DELETE FROM inventory_items WHERE character_id=$1 AND sku=$2',[character,row.sku]);
    else await client.query('UPDATE inventory_items SET quantity=quantity-$3 WHERE character_id=$1 AND sku=$2',[character,row.sku,row.quantity]);
  }
  await transfer(client,'wallet:'+character,'treasury',row.reward,'npc_task');
  await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[character,row.reward]);
  await client.query('UPDATE npc_requests SET done_at=clock_timestamp() WHERE id=$1',[id]);
}

export function registerNpc(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return {status:404,code:'CHARACTER_REQUIRED',id:null};
    return {status:200,code:'',id:character.id};
  }
  api.get('/npc/requests',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,client=>requestsOf(client,id));
  });
  api.post<{Body:{requestId:string}}>('/npc/requests/claim',{schema:{body:{type:'object',additionalProperties:false,required:['requestId'],
    properties:{requestId:{type:'string',format:'uuid'}}}}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    const result=await transaction(db,async client=>{
      const refused=await claim(client,id,request.body.requestId);
      return refused?{refused}:{state:await requestsOf(client,id)};
    });
    return 'refused' in result?reply.code(409).send({code:result.refused}):result.state;
  });
  const timer=setInterval(()=>{void npcSweep(db).catch(error=>api.log.error(error,'NPC pass failed'));},npcEconomy.customer.sweepSeconds*1000);
  timer.unref();
  api.addHook('onClose',async()=>{clearInterval(timer);});
}
