import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import type {EconomyReport,GameCalendar,SupplyShare} from '@life/shared';
import {goodIds,goods,npcShare,sectorGoods,type PanelSection,type SectorId} from '@life/game-config';
import {readCalendar} from './character.ts';
import {transaction} from './transaction.ts';
import {appoint,governmentState} from './government.ts';
import {Refused} from './finance.ts';
import {managers} from './panel.ts';
import {moderate,moderationState} from './social.ts';
import {moderationRules} from '@life/game-config';
import type {ModerationCommand} from '@life/shared';

/** The first parts of the management panel; §40's roles decide who reaches each. */
export function registerAdmin(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const allowed=managers(db,identity);
  const manager=async(request:FastifyRequest,section:PanelSection,edit=false)=>(await allowed(request,section,edit))?.id;
  // Everyone else gets the answer of a page that does not exist.
  api.get('/admin/calendar',async(request,reply)=>await manager(request,'government')?readCalendar(db):reply.code(404).send({code:'NOT_FOUND'}));
  api.get('/admin/economy',async(request,reply)=>await manager(request,'economy')?transaction(db,client=>economyReport(client)):reply.code(404).send({code:'NOT_FOUND'}));
  api.post<{Body:{minutesPerDay:number;paused:boolean}}>('/admin/calendar',{schema:{body:{type:'object',additionalProperties:false,required:['minutesPerDay','paused'],
    properties:{minutesPerDay:{type:'number',minimum:10,maximum:1440},paused:{type:'boolean'}}}}},async(request,reply)=>{
    const id=await manager(request,'government',true);
    if(!id) return reply.code(404).send({code:'NOT_FOUND'});
    const {minutesPerDay,paused}=request.body;
    return transaction(db,async client=>{
      const before:GameCalendar=await readCalendar(client);
      await client.query('SELECT set_game_calendar($1,days_per_year,$2) FROM game_calendar',[minutesPerDay,paused]);
      await client.query("INSERT INTO admin_audit(user_id,event,detail) VALUES ($1,'calendar',$2)",[id,JSON.stringify({from:before,to:{minutesPerDay,paused}})]);
      return readCalendar(client);
    });
  });
  // §19: the NPC producers' share of purchases. Null leaves it to the automatic rule (falling with each player producer).
  api.get('/admin/supply',async(request,reply)=>await manager(request,'economy')?transaction(db,client=>supplyShare(client)):reply.code(404).send({code:'NOT_FOUND'}));
  api.post<{Body:{npcShare:number|null}}>('/admin/supply',{schema:{body:{type:'object',additionalProperties:false,required:['npcShare'],
    properties:{npcShare:{anyOf:[{type:'number',minimum:0,maximum:1},{type:'null'}]}}}}},async(request,reply)=>{
    const id=await manager(request,'economy',true);
    if(!id) return reply.code(404).send({code:'NOT_FOUND'});
    return transaction(db,async client=>{
      const before=await supplyShare(client);
      await client.query('UPDATE supply_settings SET npc_share=$1,updated_at=clock_timestamp()',[request.body.npcShare]);
      await client.query("INSERT INTO admin_audit(user_id,event,detail) VALUES ($1,'supply',$2)",[id,JSON.stringify({from:before.override,to:request.body.npcShare})]);
      return supplyShare(client);
    });
  });
  // §33: reports from players, and who is silenced.
  api.get('/admin/moderation',async(request,reply)=>await manager(request,'reports')?moderationState(db):reply.code(404).send({code:'NOT_FOUND'}));
  const uuid={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
  api.post<{Body:ModerationCommand}>('/admin/moderation',{schema:{body:{oneOf:[
    {type:'object',additionalProperties:false,required:['kind','report'],properties:{kind:{const:'dismiss'},report:uuid}},
    {type:'object',additionalProperties:false,required:['kind','report','hours'],properties:{kind:{const:'mute'},report:uuid,hours:{enum:[...moderationRules.muteHours]}}},
    {type:'object',additionalProperties:false,required:['kind','character'],properties:{kind:{const:'lift'},character:uuid}}]}}},async(request,reply)=>{
    const id=await manager(request,'reports',true);
    if(!id) return reply.code(404).send({code:'NOT_FOUND'});
    try {
      return await transaction(db,async client=>{
        await moderate(client,request.body);
        await client.query("INSERT INTO admin_audit(user_id,event,detail) VALUES ($1,'moderation',$2)",[id,JSON.stringify(request.body)]);
        return moderationState(client);
      });
    } catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
  });
  // §20: until §22 elections, a manager puts a character into an office (or back to the NPC deputy with null).
  api.post<{Body:{officeId:string;name:string|null}}>('/admin/government',{schema:{body:{type:'object',additionalProperties:false,required:['officeId','name'],
    properties:{officeId:{type:'string',maxLength:60},name:{type:['string','null'],maxLength:60}}}}},async(request,reply)=>{
    const id=await manager(request,'government',true);
    if(!id) return reply.code(404).send({code:'NOT_FOUND'});
    try {
      return await transaction(db,async client=>{
        await appoint(client,request.body.officeId,request.body.name,id);
        await client.query("INSERT INTO admin_audit(user_id,event,detail) VALUES ($1,'government',$2)",[id,JSON.stringify(request.body)]);
        return governmentState(client,null);
      });
    } catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
  });
}

/** The override and, good by good, how many player producers hold stock and what share the NPCs take now. */
export async function supplyShare(client:Pick<PoolClient,'query'>):Promise<SupplyShare> {
  const {rows:[row]}=await client.query<{v:string|null}>('SELECT npc_share AS v FROM supply_settings');
  const override=row?.v===null||row?.v===undefined?null:Number(row.v);
  const {rows}=await client.query<{good:string;n:string}>(`SELECT g.good,count(DISTINCT g.company_id) AS n FROM company_goods g JOIN companies c ON c.id=g.company_id
    WHERE g.quantity>0 AND c.closed_at IS NULL GROUP BY g.good`);
  const count=new Map(rows.map(r=>[r.good,Number(r.n)]));
  return {override,goods:goodIds.map(good=>({good,name:goods[good].name,producers:count.get(good)??0,share:npcShare(count.get(good)??0,override)}))};
}

const held=`(a.character_id IS NOT NULL OR a.id LIKE 'bank:%' OR a.id LIKE 'term:%' OR EXISTS(SELECT 1 FROM companies c WHERE c.account_id=a.id))`;
const system=`(NOT ${held} AND a.id NOT LIKE 'premium%')`;
const brackets=[[0,10_000,'₺ 0–100'],[10_000,100_000,'₺ 100–1.000'],[100_000,1_000_000,'₺ 1.000–10.000'],[1_000_000,10_000_000,'₺ 10.000–100.000'],[10_000_000,Infinity,'₺ 100.000+']] as const;

/** Reads the whole economy from the ledger. Nothing here trusts a stored balance except the wallets used for wealth. */
export async function economyReport(client:Pick<PoolClient,'query'>):Promise<EconomyReport> {
  const {minutesPerDay}=await readCalendar(client);
  const since=`clock_timestamp()-make_interval(mins=>$1)`;
  const num=(v:unknown)=>Number(v??0);
  const {rows:[supply]}=await client.query(`SELECT coalesce(sum(e.delta_minor),0) AS v FROM ledger_entries e JOIN ledger_accounts a ON a.id=e.account_id WHERE ${held}`);
  const flow=async(from:string,to:string)=>(await client.query<{reason:string;v:string}>(
    `SELECT t.reason,sum(t.amount_minor) AS v FROM ledger_transfers t JOIN ledger_accounts a ON a.id=t.credit_account JOIN ledger_accounts b ON b.id=t.debit_account
     WHERE t.created_at>${since} AND ${from} AND ${to.replaceAll('a.','b.')} GROUP BY t.reason ORDER BY v DESC`,[minutesPerDay])).rows.map(row=>({reason:row.reason,amountMinor:num(row.v)}));
  const sources=await flow(system,held), sinks=await flow(held,system);
  const minted=sources.reduce((sum,item)=>sum+item.amountMinor,0), spent=sinks.reduce((sum,item)=>sum+item.amountMinor,0), supplyMinor=num(supply.v);
  const {rows:[wage]}=await client.query(`SELECT avg(amount_minor) AS v FROM ledger_transfers WHERE reason IN ('payroll','profession_work') AND created_at>clock_timestamp()-make_interval(mins=>$1)`,[minutesPerDay*7]);
  const {rows:[property]}=await client.query(`SELECT avg(amount_minor) AS v FROM ledger_transfers WHERE reason='company_property'`);
  // The price index compares what open companies ask with the usual price of their product.
  const {rows:firms}=await client.query<{sector:string;price:number|null}>('SELECT sector,price_minor AS price FROM companies WHERE closed_at IS NULL');
  const ratios=firms.map(firm=>{const usual=sectorGoods[firm.sector as SectorId]?.unitPriceMinor;return usual?(firm.price??usual)/usual:null;}).filter((v):v is number=>v!==null);
  const prices={ratio:ratios.length?ratios.reduce((a,b)=>a+b,0)/ratios.length:null};
  const {rows:[revenue]}=await client.query(`SELECT coalesce(sum(t.amount_minor),0) AS v FROM ledger_transfers t JOIN companies c ON c.account_id=t.debit_account
     WHERE t.reason IN ('company_sale','company_deal','tender_payment') AND t.created_at>${since}`,[minutesPerDay]);
  const {rows:[tax]}=await client.query(`SELECT coalesce(sum(amount_minor) FILTER (WHERE created_at>${since}),0) AS day,coalesce(sum(amount_minor),0) AS total,
     coalesce(sum(amount_minor) FILTER (WHERE reason='vat'),0) AS vat,coalesce(sum(amount_minor) FILTER (WHERE reason='income_tax'),0) AS income
     FROM ledger_transfers WHERE reason IN ('vat','income_tax')`,[minutesPerDay]);
  const {rows:people}=await client.query<{v:string}>('SELECT (balance_minor+bank_balance_minor)::bigint AS v FROM life_state ORDER BY 1');
  const worth=people.map(row=>num(row.v)), total=worth.reduce((a,b)=>a+b,0), n=worth.length;
  const gini=n&&total?worth.reduce((sum,v,i)=>sum+(2*(i+1)-n-1)*v,0)/(n*total):null;
  const top=n&&total?worth.slice(Math.floor(n*.9)).reduce((a,b)=>a+b,0)/total*100:null;
  const {rows:[premium]}=await client.query(`SELECT coalesce(sum(amount_minor),0) AS v FROM ledger_transfers WHERE reason='premium_purchase'`);
  return {supplyMinor,day:{mintedMinor:minted,spentMinor:spent,netMinor:minted-spent,growthPercent:supplyMinor?Math.round((minted-spent)/supplyMinor*1000)/10:null},
    sources,sinks,averageWageMinor:wage.v===null?null:Math.round(num(wage.v)),averagePropertyMinor:property.v===null?null:Math.round(num(property.v)),
    priceIndex:prices.ratio===null?null:Math.round(prices.ratio*100),companyRevenueMinor:num(revenue.v),
    taxMinor:{day:num(tax.day),total:num(tax.total),vat:num(tax.vat),income:num(tax.income)},
    wealth:{people:n,medianMinor:n?worth[Math.floor(n/2)]:0,top10Percent:top===null?null:Math.round(top*10)/10,gini:gini===null?null:Math.round(gini*100)/100,
      brackets:brackets.map(([from,to,label])=>({label,people:worth.filter(v=>v>=from&&v<to).length}))},
    premiumIssued:num(premium.v)};
}
