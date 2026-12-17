import type {PoolClient} from 'pg';

type TransferReason = 'arena_reward'|'coop_reward'|'player_contract_escrow'|'player_contract_payment'|'player_contract_refund'|'starting_grant'|'market_buy'|'bank_deposit'|'bank_withdraw'|'market_work'|'courier_delivery'|'barber_service'|'construction_work'|'office_work'|'company_capital'|'company_funding'|'company_withdrawal'|'payroll'|'company_production'|'company_sale'|'starter_quest'|'apprenticeship'|'pension'|'tuition'|'profession_work'|'paid_leave'|'company_fee'|'company_licence'|'company_site'|'company_vehicle'|'company_property'|'company_advert'|'company_deal'|'tender_bond'|'tender_refund'|'tender_payment'|'company_purchase'|'company_assets'|'wage_guarantee'|'company_liquidation'|'vehicle_rental'|'vehicle_purchase'|'vehicle_resale'|'vehicle_fuel'|'vehicle_service'|'transit_fare'|'vat'|'income_tax'|'corporate_tax'|'vehicle_tax'|'premium_purchase'|'premium_spend'|'bank_transfer'|'salary_account'|'term_deposit'|'term_deposit_return'|'deposit_interest'|'loan_disbursement'|'loan_repayment'|'property_purchase'|'property_sale'|'property_rent'|'property_upkeep'|'property_tax'|'property_development'|'property_build'|'property_permit'|'furniture_purchase'|'construction_contract'|'construction_payment'|'construction_fee'|'construction_material'|'machine_purchase'|'machine_hire'|'construction_wage'|'supply_purchase'|'supply_carry'|'party_fee'|'party_donation'|'party_campaign'|'police_fine'|'police_refund'|'npc_task'|'npc_sale'|'npc_wage'|'admin_adjust'|'goal_reward';

export async function transfer(client:PoolClient,to:string,from:string,amount:number,reason:TransferReason) {
  const {rows:[entry]}=await client.query<{id:string}>(
    'INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,$2,$3,$4) RETURNING id',
    [to,from,amount,reason]
  );
  return entry.id;
}
