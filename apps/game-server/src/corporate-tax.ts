import type {PoolClient} from 'pg';
import {fiscalCharge,gameDayMs} from '@life/game-config';
import type {Company} from './company.ts';
import {rateOf} from './fiscal.ts';
import {transfer} from './ledger.ts';

const turnover=['company_sale','company_deal','tender_payment','construction_payment','supply_purchase','market_buy','furniture_purchase','supply_carry'];
const costs=['company_production','company_deal','payroll','construction_wage','construction_material',
  'construction_fee','machine_hire','supply_purchase','supply_carry','vat','company_advert'];
type OperatingDay={day:string;profit:string};

async function operatingProfit(client:PoolClient,company:Company,from:number|null,through:number) {
  const seconds=gameDayMs/1000;
  const {rows}=await client.query<OperatingDay>(`
    SELECT floor(extract(epoch FROM t.created_at)/$3)::bigint AS day,
      sum(CASE WHEN t.debit_account=$2 AND t.reason=ANY($6::text[]) THEN t.amount_minor
               WHEN t.credit_account=$2 AND t.reason=ANY($7::text[]) THEN -t.amount_minor ELSE 0 END) AS profit
    FROM ledger_transfers t JOIN companies c ON c.id=$1
    WHERE (t.debit_account=$2 OR t.credit_account=$2)
      AND t.created_at>=greatest(c.corporate_tax_started_at,to_timestamp($4*$3))
      AND t.created_at<to_timestamp(($5+1)*$3)
    GROUP BY 1 ORDER BY 1`,[company.id,company.accountId,seconds,from,through,turnover,costs]);
  return rows;
}

async function assessment(client:PoolClient,rows:OperatingDay[]) {
  let due=0;
  for(const row of rows) {
    if(Number(row.profit)<=0) continue;
    due+=fiscalCharge(Number(row.profit),await rateOf(client,'corporate',Number(row.day)));
  }
  return due;
}

/** Caller holds the company row; the cursor, ledger transfer and balance move together. */
export async function collectCorporateTax(client:PoolClient,company:Company,through:number) {
  const {rows:[state]}=await client.query<{corporate_tax_day:string|null;corporate_tax_due_minor:string}>(
    'SELECT corporate_tax_day,corporate_tax_due_minor FROM companies WHERE id=$1',[company.id]);
  const cursor=state.corporate_tax_day===null?null:Number(state.corporate_tax_day);
  const taxableDays=cursor===null||cursor<through?await operatingProfit(client,company,cursor===null?null:cursor+1,through):[];
  const total=Number(state.corporate_tax_due_minor)+await assessment(client,taxableDays);
  const paid=Math.min(total,Math.max(0,company.balanceMinor));
  if(paid) await transfer(client,'treasury',company.accountId,paid,'corporate_tax');
  await client.query(`UPDATE companies SET corporate_tax_day=$2,corporate_tax_due_minor=$3,balance_minor=balance_minor-$4
    WHERE id=$1`,[company.id,Math.max(through,cursor??through),total-paid,paid]);
  company.balanceMinor-=paid;
}

/** Today's tax stays with the business until the game day closes, even if its owner tries to withdraw earnings. */
export async function reserveCorporateTax(client:PoolClient,company:Company,day:number) {
  return assessment(client,await operatingProfit(client,company,day,day));
}
