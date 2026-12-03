import type {PoolClient} from 'pg';

type TransferReason = 'starting_grant'|'market_buy'|'bank_deposit'|'bank_withdraw'|'market_work'|'courier_delivery'|'barber_service'|'construction_work'|'office_work'|'company_capital'|'company_funding'|'company_withdrawal'|'payroll'|'company_production'|'company_sale'|'starter_quest'|'apprenticeship'|'pension'|'tuition'|'profession_work'|'paid_leave';

export async function transfer(client:PoolClient,to:string,from:string,amount:number,reason:TransferReason) {
  const {rows:[entry]}=await client.query<{id:string}>(
    'INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,$2,$3,$4) RETURNING id',
    [to,from,amount,reason]
  );
  return entry.id;
}
