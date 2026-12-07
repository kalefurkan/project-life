import type {PoolClient} from 'pg';
import {districtOfRow,fiscalCharge,fiscalRules,fiscalWindowDays,gameDayIndex,gameDayMs,type FiscalKind} from '@life/game-config';
import type {FiscalRate,TreasuryState} from '@life/shared';
import {isOutdoor,specOf} from '@life/world-system';
import {seats} from './seats.ts';
import {transfer} from './ledger.ts';

type Db=Pick<PoolClient,'query'>;
type RateChange={scope:string;kind:FiscalKind;basis_points:number;effective_day:string};
export const fiscalDistrict=(hood:string)=>isOutdoor(hood)?districtOfRow(specOf[hood].row).id:undefined;

export async function recordFiscalRate(client:Db,recordId:string,scope:string,kind:string,rate:number) {
  await client.query(`
    INSERT INTO fiscal_rate_changes(record_id,scope,kind,basis_points,effective_day)
    VALUES($1,$2,$3,$4,$5)`,[recordId,scope,kind,rate,gameDayIndex(Date.now())+1]);
}

export async function rateOf(client:Db,kind:FiscalKind,day=gameDayIndex(Date.now()),district?:string) {
  const {rows}=await client.query<RateChange>(`
    SELECT DISTINCT ON(scope) scope,basis_points FROM fiscal_rate_changes
    WHERE kind=$1 AND effective_day<=$2 AND scope IN ('national',$3)
    ORDER BY scope,effective_day DESC,sequence DESC`,[kind,day,district??null]);
  return (rows.find(row=>row.scope==='national')?.basis_points??fiscalRules[kind].initial)
    +(rows.find(row=>row.scope===district)?.basis_points??0);
}

export async function licenceRateFor(client:Db,character:string,day?:number) {
  const live=seats.get(character);
  const origin=live?.origin??(await client.query<{origin:string}>(
    'SELECT origin FROM character_positions WHERE character_id=$1',[character])).rows[0]?.origin;
  return rateOf(client,'business_licence',day,fiscalDistrict(origin??''));
}

export async function propertyTaxBetween(client:Db,hood:string,value:number,from:number,to:number) {
  const district=fiscalDistrict(hood);
  const {rows}=await client.query<RateChange>(`
    SELECT DISTINCT ON(effective_day,scope) effective_day,scope,basis_points FROM fiscal_rate_changes
    WHERE kind='property' AND effective_day<$1 AND scope IN ('national',$2)
    ORDER BY effective_day,scope,sequence DESC`,[to,district??null]);
  let cursor=from, total=0, national:number=fiscalRules.property.initial, local=0;
  for(const change of rows) {
    const day=Math.max(from,Number(change.effective_day));
    total+=(day-cursor)*fiscalCharge(value,national+local);
    cursor=day;
    if(change.scope==='national') national=change.basis_points;
    else local=change.basis_points;
  }
  return total+(to-cursor)*fiscalCharge(value,national+local);
}

export async function incomeTax(client:PoolClient,character:string,gross:number,day?:number) {
  if(!gross) return 0;
  const tax=fiscalCharge(gross,await rateOf(client,'income',day));
  if(tax) await transfer(client,'treasury','wallet:'+character,tax,'income_tax');
  return tax;
}

export async function treasuryState(client:Db,now=Date.now()):Promise<TreasuryState> {
  const day=gameDayIndex(now);
  const {rows:changes}=await client.query<RateChange>(`
    SELECT DISTINCT ON(scope,kind,effective_day<=$1) scope,kind,basis_points,effective_day
    FROM fiscal_rate_changes ORDER BY scope,kind,effective_day<=$1,effective_day DESC,sequence DESC`,[day]);
  const keys=new Set([...Object.keys(fiscalRules).map(kind=>`national:${kind}`),...changes.map(row=>`${row.scope}:${row.kind}`)]);
  const rates:FiscalRate[]=[...keys].map(key=>{
    const [scope,kind]=key.split(':');
    const current=changes.find(row=>row.scope===scope&&row.kind===kind&&Number(row.effective_day)<=day);
    const pending=changes.find(row=>row.scope===scope&&row.kind===kind&&Number(row.effective_day)>day);
    return {scope,kind,basisPoints:current?.basis_points??(scope==='national'?fiscalRules[kind as FiscalKind].initial:0),
      pending:pending?.basis_points??null,effectiveDay:pending?Number(pending.effective_day):null};
  });
  const {rows:[balance]}=await client.query<{amount:string}>(
    "SELECT coalesce(sum(delta_minor),0) AS amount FROM ledger_entries WHERE account_id='treasury'");
  const {rows}=await client.query<{receipt:boolean;category:string;amount:string}>(`
    SELECT t.debit_account='treasury' AS receipt,
      CASE WHEN t.debit_account='treasury' THEN t.reason
        WHEN t.reason='tender_payment' THEN coalesce(p.kind,'public_tender')
        WHEN t.reason='payroll' THEN 'municipal_service'
        WHEN t.reason IN ('profession_work','paid_leave','market_work','courier_delivery','office_work','barber_service','construction_work')
          THEN 'public_wages'
        ELSE t.reason END AS category,
      sum(t.amount_minor) AS amount
    FROM ledger_transfers t
    LEFT JOIN tenders tender ON tender.municipal_payment_id=t.id
    LEFT JOIN municipal_allocations a ON a.id=tender.municipal_allocation_id
    LEFT JOIN municipal_project_proposals p ON p.id=a.proposal_id
    WHERE (t.debit_account='treasury' OR t.credit_account='treasury') AND t.created_at>=to_timestamp($1)
    GROUP BY 1,2 ORDER BY 1,2`,[(day-fiscalWindowDays+1)*gameDayMs/1000]);
  const entries=(receipt:boolean)=>rows.filter(row=>row.receipt===receipt).map(({category,amount})=>({category,amountMinor:Number(amount)}));
  return {rates,day,windowDays:fiscalWindowDays,balanceMinor:Number(balance.amount),receipts:entries(true),payments:entries(false)};
}

/** National tenders reserve the unallocated national budget before being listed. */
export async function reserveNationalTender(client:Db,price:number,day:number) {
  const {rows:[national]}=await client.query<{ceiling_minor:number}>(
    "SELECT ceiling_minor FROM public_budget_limits WHERE scope='national' FOR UPDATE");
  const {rows:[limits]}=await client.query<{amount:string}>(
    "SELECT coalesce(sum(ceiling_minor),0) AS amount FROM public_budget_limits WHERE scope<>'national'");
  const {rows:[contracts]}=await client.query<{amount:string}>(`
    SELECT coalesce(sum(CASE WHEN t.status='delivered' THEN b.amount_minor ELSE t.max_minor END),0) AS amount
    FROM tenders t LEFT JOIN tender_bids b ON b.tender_id=t.id AND b.status='delivered'
    WHERE t.kind IN ('goods','build') AND
      (t.status IN ('open','awarded') OR t.status='delivered' AND t.day>=$1)`,[day-fiscalWindowDays+1]);
  return price+Number(limits.amount)+Number(contracts.amount)<=national.ceiling_minor;
}
