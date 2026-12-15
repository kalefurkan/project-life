import {collectCorporateTax} from './corporate-tax.ts';
import {rateOf,licenceRateFor,reserveNationalTender} from './fiscal.ts';
import {fiscalCharge,propertyTypes,siteProperty} from '@life/game-config';
import {siteHood} from './supply.ts';
import {randomUUID} from 'node:crypto';
import type {Pool,PoolClient} from 'pg';
import {bankNumber,businessRules,companyCampaigns,companyRules,companySites,companyTradeRules,companyVehicles,foundingCost,formOf,gameDayIndex,gameDayMs,licenceMissing,nextForm,priceFactor,sectorGoods,sectorLicences,sitesFor,taxNumber,tenderTitles,
  type CampaignId,type CompanyFormId,type SectorId,type VehicleId} from '@life/game-config';
import type {CompanyAction,CompanyBusiness,CompanyState,CompanyTender,CompanyTrade,Zone} from '@life/shared';
import {affordsRaise,clean,lockCompany,lockManagedCompany,money,promoteStaff,reject,settlePayroll,validName,type Company} from './company.ts';
import {documentsOf} from './documents.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {seats} from './seats.ts';
import {gainExperience} from './skills.ts';
import {transaction} from './transaction.ts';

type Who={id:string;age:number};
const limit=2_000_000_000;
const sum=async(client:PoolClient,id:string)=>Number((await client.query<{v:string}>('SELECT coalesce(sum(delta_minor),0) AS v FROM ledger_entries WHERE account_id=$1',[id])).rows[0].v);
/** Papers are signed and vehicles bought where that is done in the city. */
async function mustBeIn(client:PoolClient,id:string,zone:Zone) {
  const {rows:[row]}=await client.query<{zone:Zone}>('SELECT zone FROM character_positions WHERE character_id=$1',[id]);
  if((seats.get(id)??row)?.zone!==zone) throw reject('WRONG_PLACE');
}
async function owned(client:PoolClient,id:string) {
  const company=await lockCompany(client,'owner',id);
  if(!company) throw reject('COMPANY_REQUIRED');
  return company;
}
/** Money leaves the company only when the wages it owes and reserves stay behind. */
async function spend(client:PoolClient,company:Company,to:string,amount:number,reason:Parameters<typeof transfer>[4]) {
  const funds=await money(client,company);
  if(funds.withdrawableMinor<amount) throw reject('COMPANY_FUNDS_LOW');
  await transfer(client,to,company.accountId,amount,reason);
  await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,amount]);
  company.balanceMinor-=amount;
}
export async function receive(client:PoolClient,company:Company,from:string,amount:number,reason:Parameters<typeof transfer>[4]) {
  if(amount<=0) return;
  if(company.balanceMinor+amount>limit) throw reject('COMPANY_BALANCE_LIMIT');
  const payment=await transfer(client,company.accountId,from,amount,reason);
  await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[company.id,amount]);
  company.balanceMinor+=amount;
  return payment;
}
async function pay(client:PoolClient,id:string,to:string,amount:number,reason:Parameters<typeof transfer>[4]) {
  if(!amount) return;
  const state=await lockState(client,id);
  if(state.balanceMinor<amount) throw reject('INSUFFICIENT_FUNDS');
  await transfer(client,to,'wallet:'+id,amount,reason);
  await client.query('UPDATE life_state SET balance_minor=balance_minor-$2 WHERE character_id=$1',[id,amount]);
}
async function addStock(client:PoolClient,companyId:string,quantity:number) {
  await client.query('INSERT INTO company_inventory(company_id,quantity) VALUES($1,$2) ON CONFLICT(company_id) DO UPDATE SET quantity=company_inventory.quantity+excluded.quantity',[companyId,quantity]);
}
const takeStock=(client:PoolClient,companyId:string,quantity:number)=>client.query('UPDATE company_inventory SET quantity=quantity-$2 WHERE company_id=$1',[companyId,quantity]);

/** Stock, demand and price of one company, with everything that changes them. */
export async function tradeState(client:PoolClient,companyId:string,day:number):Promise<CompanyTrade> {
  const {rows:[row]}=await client.query<{kind:string;sector:SectorId;price:number|null;stock:number;sold:number;branches:number;ownedSites:number;models:VehicleId[];campaign:CampaignId|null}>(
    `SELECT c.kind,c.sector,c.price_minor AS price,
       coalesce((SELECT quantity FROM company_inventory WHERE company_id=$1),0) AS stock,
       coalesce((SELECT quantity FROM company_daily_sales WHERE company_id=$1 AND day=$2),0) AS sold,
       (SELECT count(*)::int FROM company_sites WHERE company_id=$1 AND NOT main) AS branches,
       (SELECT count(*)::int FROM company_sites WHERE company_id=$1 AND owned) AS "ownedSites",
       ARRAY(SELECT model FROM company_vehicles WHERE company_id=$1) AS models,
       (SELECT campaign FROM company_adverts WHERE company_id=$1 AND until_day>=$2 LIMIT 1) AS campaign
     FROM companies c WHERE c.id=$1`,[companyId,day]);
  const goods=sectorGoods[row.sector], unitPriceMinor=row.price??goods.unitPriceMinor;
  const reach=companyTradeRules.dailyDemand+formOf(row.kind).demand+row.branches*businessRules.branchDemand
    +row.models.reduce((total,model)=>total+companyVehicles[model].demand,0)+(row.campaign?companyCampaigns[row.campaign].demand:0);
  const demand=Math.floor(reach*priceFactor(unitPriceMinor,goods.unitPriceMinor)+1e-9);
  return {stock:row.stock,demand,demandRemaining:Math.max(0,demand-row.sold),product:goods.product,unitPriceMinor,usualMinor:goods.unitPriceMinor,
    stockLimit:companyTradeRules.stockLimit+row.branches*businessRules.branchStock+row.ownedSites*businessRules.propertyStock,batchCostMinor:goods.unitCostMinor*companyTradeRules.batchSize};
}
/** What vehicles, buildings and goods would bring if the company sold them today. */
async function assetsOf(client:PoolClient,company:Company) {
  const {rows:vehicles}=await client.query<{model:VehicleId}>('SELECT model FROM company_vehicles WHERE company_id=$1',[company.id]);
  const {rows:sites}=await client.query<{site:string}>('SELECT site FROM company_sites WHERE company_id=$1 AND owned',[company.id]);
  const {rows:[stock]}=await client.query<{quantity:number}>('SELECT quantity FROM company_inventory WHERE company_id=$1',[company.id]);
  const {resale}=businessRules;
  return vehicles.reduce((total,item)=>total+Math.round(companyVehicles[item.model].priceMinor*resale.vehicle),0)
    +sites.reduce((total,item)=>total+Math.round(companySites[item.site].propertyMinor*resale.property),0)
    +Math.round((stock?.quantity??0)*sectorGoods[company.sector as SectorId].unitCostMinor*resale.stock);
}
const maxAsking=(company:Company,assets:number)=>Math.round(Math.min(limit,(company.balanceMinor+assets)*businessRules.sale.times+businessRules.sale.plusMinor));

export async function businessOf(client:PoolClient,company:Company,day:number):Promise<CompanyBusiness> {
  const {rows:[row]}=await client.query<{logo:string;color:string;registry:string;asking:number|null;due:number|null}>(
    `SELECT logo,logo_color AS color,registry,asking_minor AS asking,
       (SELECT extract(epoch FROM clock_timestamp()-min(created_at))/3600 FROM payroll_records WHERE company_id=$1 AND status='unpaid')::float8 AS due FROM companies WHERE id=$1`,[company.id]);
  const {rows:licences}=await client.query<{licence:SectorId}>('SELECT licence FROM company_licences WHERE company_id=$1',[company.id]);
  const {rows:sites}=await client.query<CompanyBusiness['sites'][number]>('SELECT id,site,main,owned FROM company_sites WHERE company_id=$1 ORDER BY main DESC,created_at',[company.id]);
  const {rows:vehicles}=await client.query<CompanyBusiness['vehicles'][number]>('SELECT id,model FROM company_vehicles WHERE company_id=$1 ORDER BY created_at',[company.id]);
  const {rows:[advert]}=await client.query<{campaign:string;until:string}>('SELECT campaign,until_day AS until FROM company_adverts WHERE company_id=$1 AND until_day>=$2',[company.id,day]);
  const {rows:units}=await client.query<CompanyBusiness['units'][number]>(
    'SELECT u.id,u.name,u.area,(SELECT count(*)::int FROM company_staff WHERE unit_id=u.id AND ended_at IS NULL) AS members FROM company_units u WHERE company_id=$1 ORDER BY name',[company.id]);
  const {rows:positions}=await client.query<CompanyBusiness['positions'][number]>('SELECT id,title,wage_minor AS "wageMinor" FROM company_positions WHERE company_id=$1 ORDER BY title',[company.id]);
  const {rows:deals}=await client.query<CompanyBusiness['deals'][number]>(
    `SELECT d.id,p.name AS partner,d.proposer_id=$1 AS mine,d.seller_id=$1 AS selling,d.quantity,d.unit_minor AS "unitMinor",d.status FROM company_deals d
     JOIN companies p ON p.id=CASE WHEN d.proposer_id=$1 THEN d.partner_id ELSE d.proposer_id END
     WHERE d.proposer_id=$1 OR d.partner_id=$1 ORDER BY (d.status='pending') DESC,d.created_at DESC LIMIT 15`,[company.id]);
  const {rows:entries}=await client.query<CompanyBusiness['entries'][number]>(
    `SELECT id,reason,CASE WHEN debit_account=$1 THEN amount_minor ELSE -amount_minor END AS "amountMinor",created_at AS at
     FROM ledger_transfers WHERE debit_account=$1 OR credit_account=$1 ORDER BY created_at DESC,id LIMIT 15`,[company.accountId]);
  const assetsMinor=await assetsOf(client,company), registry=Number(row.registry);
  return {logo:row.logo,color:row.color,taxNo:taxNumber(registry),bankNo:bankNumber(registry),licences:licences.map(item=>sectorLicences[item.licence]?.name??item.licence),sites,vehicles,
    advert:advert?{campaign:advert.campaign,daysLeft:Number(advert.until)-day+1}:null,units,positions,deals,entries,assetsMinor,askingMinor:row.asking,maxAskingMinor:maxAsking(company,assetsMinor),
    insolventHours:row.due===null?null:Math.max(0,Math.ceil(businessRules.arrearsHours-row.due))};
}

/** The parts of the company panel that everyone sees. */
export async function marketOf(client:PoolClient,characterId:string,day:number,own:string|undefined):Promise<Pick<CompanyState,'documents'|'companies'|'canFound'|'lastClosed'|'directory'|'forSale'|'tenders'|'fundMinor'>> {
  const {rows:companies}=await client.query<CompanyState['companies'][number]>('SELECT id,name,kind,active FROM companies WHERE owner_id=$1 AND closed_at IS NULL ORDER BY created_at',[characterId]);
  const {rows:[last]}=await client.query<{name:string;reason:'closed'|'bankrupt'}>('SELECT name,close_reason AS reason FROM companies WHERE owner_id=$1 AND close_reason IS NOT NULL ORDER BY closed_at DESC LIMIT 1',[characterId]);
  const {rows:directory}=own?await client.query<CompanyState['directory'][number]>('SELECT id,name,sector FROM companies WHERE closed_at IS NULL AND id<>$1 ORDER BY created_at DESC LIMIT 60',[own]):{rows:[]};
  const {rows:forSale}=await client.query<CompanyState['forSale'][number]>(
    `SELECT c.id,c.name,c.kind,c.sector,c.asking_minor AS "priceMinor",c.balance_minor AS "balanceMinor",
       coalesce((SELECT sum(amount_minor) FROM payroll_records WHERE company_id=c.id AND status='unpaid'),0)::int AS "arrearsMinor",
       (SELECT count(*)::int FROM company_staff WHERE company_id=c.id AND ended_at IS NULL) AS staff
     FROM companies c WHERE c.closed_at IS NULL AND c.asking_minor IS NOT NULL AND c.owner_id<>$1 ORDER BY c.created_at DESC LIMIT 30`,[characterId]);
  const {rows:tenders}=await client.query<Omit<CompanyTender,'minutesLeft'|'bid'>&{closes:string;due:string;amount:number|null;bond:number;mark:NonNullable<CompanyTender['bid']>['status']}>(
    `SELECT t.id,t.kind,t.title,t.quantity,t.max_minor AS "maxMinor",t.closes_day AS closes,t.due_day AS due,t.status,
       (SELECT count(*)::int FROM tender_bids WHERE tender_id=t.id) AS bids,
       (SELECT w.name FROM tender_bids b JOIN companies w ON w.id=b.company_id WHERE b.tender_id=t.id AND b.status IN ('won','delivered','failed') LIMIT 1) AS winner,
       m.amount_minor AS amount,m.bond_minor AS bond,m.status AS mark
     FROM tenders t LEFT JOIN tender_bids m ON m.tender_id=t.id AND m.company_id=$1
     WHERE t.id IN (SELECT id FROM tenders WHERE kind<>'municipal' AND day BETWEEN $2::bigint-6 AND $2::bigint
       ORDER BY (status='open') DESC,day DESC,id LIMIT 6)
       OR (t.kind='municipal' AND (t.status IN ('open','awarded') OR t.due_day>=$2::bigint-6))
     ORDER BY (t.status='open') DESC,t.day DESC,t.id`,[own??null,day]);
  return {documents:await documentsOf(client,characterId),companies,canFound:canAdd(companies),lastClosed:last??null,directory,forSale,fundMinor:await sum(client,'wage_guarantee'),
    tenders:tenders.map(({closes,due,amount,bond,mark,...item})=>({...item,minutesLeft:minutesUntil(Number(item.status==='open'?closes:due)+(item.status==='open'?0:1)),
      bid:amount===null?null:{amountMinor:amount,bondMinor:bond,status:mark}}))};
}
const minutesUntil=(day:number)=>Math.max(0,Math.ceil((day*gameDayMs-Date.now())/60_000));
/** One company each; the owner of a holding may add subsidiaries. */
const canAdd=(list:{kind:string}[])=>!list.length||list.length<=Math.max(0,...list.map(item=>formOf(item.kind).subsidiaries??0));

async function ownList(client:PoolClient,id:string) {
  // The owner row serialises everything that changes how many companies one person has.
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[id]);
  return (await client.query<{id:string;kind:string}>('SELECT id,kind FROM companies WHERE owner_id=$1 AND closed_at IS NULL',[id])).rows;
}
async function mayOwnMore(client:PoolClient,who:Who) {
  if(who.age<companyRules.minAge) throw reject('TOO_YOUNG');
  if((await client.query('SELECT 1 FROM characters WHERE id=$1 AND retired_at IS NOT NULL',[who.id])).rowCount) throw reject('RETIRED');
  const list=await ownList(client,who.id);
  if(!canAdd(list)) throw reject('COMPANY_EXISTS');
  if((await client.query('SELECT 1 FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[who.id])).rowCount) throw reject('EMPLOYED');
  return list;
}

export async function found(client:PoolClient,who:Who,body:Extract<CompanyAction,{kind:'found'}>) {
  const name=clean(body.name), form=formOf(body.companyKind), sector=body.sector as SectorId;
  if(!validName(name)) throw reject('INVALID_NAME',400);
  if(form.sector&&form.sector!==sector) throw reject('COMPANY_SECTOR');
  if(!sitesFor(sector).includes(body.site)) throw reject('COMPANY_SITE');
  if(body.capitalMinor<form.capitalMinor) throw reject('CAPITAL_LOW');
  const list=await mayOwnMore(client,who);
  if(list.length&&body.companyKind==='holding') throw reject('COMPANY_EXISTS');
  const documents=await documentsOf(client,who.id);
  if(licenceMissing(form.documents,documents)||licenceMissing(sectorLicences[sector].documents,documents)) throw reject('COMPANY_DOCUMENT');
  const cost=foundingCost(sector,body.site), state=await lockState(client,who.id);
  cost.licence=fiscalCharge(cost.licence,await licenceRateFor(client,who.id));
  if(state.balanceMinor<body.capitalMinor+cost.registration+cost.licence+cost.site) throw reject('INSUFFICIENT_FUNDS');
  await mustBeIn(client,who.id,'w_hall');
  const companyId=randomUUID(), account='company:'+companyId;
  await client.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
  await client.query('UPDATE companies SET active=false WHERE owner_id=$1 AND active',[who.id]);
  const {rowCount}=await client.query(
    `INSERT INTO companies(id,owner_id,name,kind,sector,account_id,balance_minor,logo,logo_color) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING`,
    [companyId,who.id,name,body.companyKind,sector,account,body.capitalMinor,body.logo,body.color]);
  if(!rowCount) throw reject('NAME_TAKEN');
  await pay(client,who.id,account,body.capitalMinor,'company_capital');
  await pay(client,who.id,'treasury',cost.registration,'company_fee');
  await pay(client,who.id,'treasury',cost.licence,'company_licence');
  await pay(client,who.id,'market',cost.site,'company_site');
  await client.query('INSERT INTO company_licences(company_id,licence,fee_minor) VALUES ($1,$2,$3)',[companyId,sector,cost.licence]);
  await client.query('INSERT INTO company_sites(company_id,site,main) VALUES ($1,$2,true)',[companyId,body.site]);
  await gainExperience(client,who.id,'found');
}

/** Produces or sells for a company whose row the caller holds. */
export async function trade(client:PoolClient,company:Company,kind:'produce_goods'|'sell_goods',day:number) {
  const now=await tradeState(client,company.id,day);
  if(kind==='produce_goods') {
    if(now.stock+companyTradeRules.batchSize>now.stockLimit) throw reject('COMPANY_STOCK_FULL');
    if((await money(client,company)).withdrawableMinor<now.batchCostMinor) throw reject('PRODUCTION_FUNDS_LOW');
    await spend(client,company,'market',now.batchCostMinor,'company_production');
    return addStock(client,company.id,companyTradeRules.batchSize);
  }
  const quantity=Math.min(now.stock,now.demandRemaining);
  if(!now.stock) throw reject('COMPANY_STOCK_EMPTY');
  if(!quantity) throw reject('COMPANY_DEMAND_FILLED');
  const revenue=quantity*now.unitPriceMinor, vat=fiscalCharge(revenue,await rateOf(client,'sales',day));
  await receive(client,company,'market',revenue,'company_sale');
  // VAT on the sale goes straight to the treasury.
  if(vat) {
    await transfer(client,'treasury',company.accountId,vat,'vat');
    await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,vat]);
    company.balanceMinor-=vat;
  }
  await takeStock(client,company.id,quantity);
  await client.query('INSERT INTO company_daily_sales(company_id,day,quantity) VALUES($1,$2,$3) ON CONFLICT(company_id,day) DO UPDATE SET quantity=company_daily_sales.quantity+excluded.quantity',[company.id,day,quantity]);
  await settlePayroll(client,company);
}

/** Rows of several companies are always locked in the same order. */
async function lockBoth(client:PoolClient,ids:string[]) {
  for(const id of [...ids].sort()) await client.query('SELECT 1 FROM companies WHERE id=$1 FOR UPDATE',[id]);
}
/** A member of staff an action is about. Managers act on ordinary staff only: never on themselves or on another manager. */
async function staffOf(client:PoolClient,company:Company,staffId:string,actor:string) {
  const {rows:[row]}=await client.query<{id:string;wage:number;area:string;role:string;person:string}>(
    'SELECT id,wage_minor AS wage,department AS area,role,character_id AS person FROM company_staff WHERE id=$1 AND company_id=$2 AND ended_at IS NULL FOR UPDATE',[staffId,company.id]);
  if(!row) throw reject('STAFF_MISSING');
  if(company.ownerId!==actor&&(row.person===actor||row.role!=='member')) throw reject('COMPANY_FORBIDDEN');
  return row;
}

/** Everything an owner decides about the business. Returns false for requests that belong elsewhere. */
export async function manage(client:PoolClient,who:Who,body:CompanyAction,now:number):Promise<boolean> {
  const id=who.id, day=gameDayIndex(now);
  switch(body.kind) {
    case 'found': await found(client,who,body);return true;
    case 'switch_company': {
      await ownList(client,id);
      const company=await lockCompany(client,'id',body.companyId);
      if(!company||company.ownerId!==id) throw reject('COMPANY_REQUIRED');
      await client.query('UPDATE companies SET active=false WHERE owner_id=$1 AND active',[id]);
      await client.query('UPDATE companies SET active=true WHERE id=$1',[company.id]);
      return true;
    }
    case 'convert_company': {
      await mustBeIn(client,id,'w_hall');
      const company=await owned(client,id), next=nextForm[company.kind as CompanyFormId];
      if(!next) throw reject('COMPANY_TOP_FORM');
      const form=formOf(next);
      if(next==='holding'&&(await ownList(client,id)).some(item=>item.kind==='holding')) throw reject('COMPANY_EXISTS');
      if(licenceMissing(form.documents,await documentsOf(client,id))) throw reject('COMPANY_DOCUMENT');
      await spend(client,company,'treasury',businessRules.registrationMinor,'company_fee');
      if(company.balanceMinor<form.capitalMinor) throw reject('CAPITAL_LOW');
      await client.query('UPDATE companies SET kind=$2 WHERE id=$1',[company.id,next]);
      return true;
    }
    case 'close_company': {
      const list=await ownList(client,id), company=await owned(client,id);
      if(company.kind==='holding'&&list.length>1) throw reject('HOLDING_HAS_COMPANIES');
      await settlePayroll(client,company);
      await liquidate(client,company);
      return true;
    }
    case 'set_wage': {
      const company=await lockManagedCompany(client,id,body.kind);
      await settlePayroll(client,company);
      const staff=await staffOf(client,company,body.staffId,id);
      // Work under way keeps the pay it was started for.
      if(body.wageMinor<staff.wage&&(await client.query('SELECT 1 FROM company_shifts WHERE staff_id=$1 AND payroll_id IS NULL',[staff.id])).rowCount) throw reject('WAGE_SHIFT_OPEN');
      if(body.wageMinor>staff.wage&&!await affordsRaise(client,company,body.wageMinor-staff.wage)) throw reject('RESERVE_LOW');
      await client.query('UPDATE company_staff SET wage_minor=$2 WHERE id=$1',[staff.id,body.wageMinor]);
      return true;
    }
    case 'promote_staff': {
      const company=await lockManagedCompany(client,id,body.kind);
      await settlePayroll(client,company);
      await staffOf(client,company,body.staffId,id);
      await promoteStaff(client,company,body.staffId,id,day);
      await gainExperience(client,id,'assign');
      return true;
    }
    case 'add_position': {
      const company=await lockManagedCompany(client,id,body.kind), title=clean(body.title);
      if(!validName(title)) throw reject('INVALID_TITLE',400);
      if(Number((await client.query('SELECT 1 FROM company_positions WHERE company_id=$1',[company.id])).rowCount)>=businessRules.maxPositions) throw reject('POSITION_LIMIT');
      if(!(await client.query('INSERT INTO company_positions(company_id,title,wage_minor) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[company.id,title,body.wageMinor])).rowCount) throw reject('POSITION_EXISTS');
      return true;
    }
    case 'remove_position': {
      const company=await lockManagedCompany(client,id,body.kind);
      if(!(await client.query('DELETE FROM company_positions WHERE id=$1 AND company_id=$2',[body.positionId,company.id])).rowCount) throw reject('POSITION_MISSING');
      return true;
    }
    case 'set_position': {
      const company=await lockManagedCompany(client,id,body.kind), staff=await staffOf(client,company,body.staffId,id);
      const {rowCount}=await client.query('UPDATE company_staff s SET position=p.title FROM company_positions p WHERE s.id=$1 AND p.id=$2 AND p.company_id=$3',[staff.id,body.positionId,company.id]);
      if(!rowCount) throw reject('POSITION_MISSING');
      return true;
    }
    case 'add_unit': {
      const company=await lockManagedCompany(client,id,body.kind), name=clean(body.name);
      if(!validName(name)) throw reject('INVALID_TITLE',400);
      if(Number((await client.query('SELECT 1 FROM company_units WHERE company_id=$1',[company.id])).rowCount)>=businessRules.maxUnits) throw reject('UNIT_LIMIT');
      if(!(await client.query('INSERT INTO company_units(company_id,name,area) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[company.id,name,body.area])).rowCount) throw reject('UNIT_EXISTS');
      return true;
    }
    case 'remove_unit': {
      const company=await lockManagedCompany(client,id,body.kind);
      if(!(await client.query('DELETE FROM company_units WHERE id=$1 AND company_id=$2',[body.unitId,company.id])).rowCount) throw reject('UNIT_MISSING');
      return true;
    }
    case 'set_unit': {
      const company=await lockManagedCompany(client,id,body.kind), staff=await staffOf(client,company,body.staffId,id);
      const {rows:[unit]}=await client.query<{area:string}>('SELECT area FROM company_units WHERE id=$1 AND company_id=$2',[body.unitId,company.id]);
      if(!unit) throw reject('UNIT_MISSING');
      // Another area of work means its post has to be given again; a title above the new post does not stay.
      if(unit.area!==staff.area) {
        await client.query("UPDATE company_staff SET department=$2,role='member',rank=least(rank,3) WHERE id=$1",[staff.id,unit.area]);
        await client.query("UPDATE company_promotions SET status='withdrawn',decided_at=clock_timestamp() WHERE staff_id=$1 AND status='pending'",[staff.id]);
      }
      await client.query('UPDATE company_staff SET unit_id=$2 WHERE id=$1',[staff.id,body.unitId]);
      return true;
    }
    case 'set_price': {
      const company=await lockManagedCompany(client,id,body.kind), usual=sectorGoods[company.sector as SectorId].unitPriceMinor;
      if(body.priceMinor<usual*businessRules.price.min||body.priceMinor>usual*businessRules.price.max) throw reject('PRICE_RANGE');
      await client.query('UPDATE companies SET price_minor=$2 WHERE id=$1',[company.id,body.priceMinor]);
      return true;
    }
    case 'open_branch': {
      const company=await lockManagedCompany(client,id,body.kind);
      if(!sitesFor(company.sector).includes(body.site)) throw reject('COMPANY_SITE');
      const {rowCount}=await client.query('SELECT 1 FROM company_sites WHERE company_id=$1 AND NOT main',[company.id]);
      if(Number(rowCount)>=formOf(company.kind).branches) throw reject('BRANCH_LIMIT');
      if(!(await client.query('INSERT INTO company_sites(company_id,site,main) VALUES ($1,$2,false) ON CONFLICT DO NOTHING',[company.id,body.site])).rowCount) throw reject('BRANCH_EXISTS');
      await spend(client,company,'market',companySites[body.site].feeMinor,'company_site');
      return true;
    }
    case 'close_branch': case 'buy_property': case 'sell_property': {
      const company=await lockManagedCompany(client,id,body.kind);
      const {rows:[site]}=await client.query<{id:string;main:boolean;owned:boolean}>('SELECT id,main,owned FROM company_sites WHERE company_id=$1 AND site=$2',[company.id,body.site]);
      if(!site) throw reject('COMPANY_SITE');
      const price=companySites[body.site].propertyMinor;
      if(body.kind==='buy_property') {
        if(site.owned) throw reject('PROPERTY_OWNED');
        await mustBeIn(client,id,'w_hall');
        await spend(client,company,'market',price,'company_property');
        // The premises enter the land registry as the company's own entry (§17).
        const hood=siteHood(body.site), propertyId=`${hood}:company:${body.site}-${company.id.slice(0,8)}`, kind=siteProperty[body.site]??'office';
        await client.query(`INSERT INTO properties(id,hood,type,use,charged_day,company_id) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE SET company_id=EXCLUDED.company_id`,
          [propertyId,hood,kind,propertyTypes[kind].uses[0],day,company.id]);
        await client.query('UPDATE company_sites SET owned=true,property_id=$2 WHERE id=$1',[site.id,propertyId]);
        return true;
      }
      if(body.kind==='close_branch'&&site.main) throw reject('MAIN_SITE');
      if(body.kind==='sell_property'&&!site.owned) throw reject('PROPERTY_MISSING');
      if(site.owned) await receive(client,company,'market',Math.round(price*businessRules.resale.property),'company_assets');
      if(site.owned) await client.query('UPDATE properties SET company_id=NULL WHERE company_id=$1 AND id=(SELECT property_id FROM company_sites WHERE id=$2)',[company.id,site.id]);
      if(body.kind==='close_branch') await client.query('DELETE FROM company_sites WHERE id=$1',[site.id]);
      else await client.query('UPDATE company_sites SET owned=false,property_id=NULL WHERE id=$1',[site.id]);
      await settlePayroll(client,company);
      return true;
    }
    case 'buy_vehicle': {
      const company=await lockManagedCompany(client,id,body.kind), model=companyVehicles[body.model as VehicleId];
      await mustBeIn(client,id,'w_gallery');
      // Someone in the company has to be allowed to drive it.
      const {rows}=await client.query<{id:string}>('SELECT character_id AS id FROM company_staff WHERE company_id=$1 AND ended_at IS NULL',[company.id]);
      const drivers=await client.query('SELECT 1 FROM character_certificates WHERE certificate=$2 AND character_id=ANY($1::uuid[])',[[id,...rows.map(row=>row.id)],model.document]);
      if(!drivers.rowCount) throw reject('VEHICLE_DRIVER');
      if(Number((await client.query('SELECT 1 FROM company_vehicles WHERE company_id=$1',[company.id])).rowCount)>=businessRules.maxVehicles) throw reject('VEHICLE_LIMIT');
      const tax=fiscalCharge(model.priceMinor,await rateOf(client,'vehicle',day));
      if((await money(client,company)).withdrawableMinor<model.priceMinor+tax) throw reject('COMPANY_FUNDS_LOW');
      await spend(client,company,'market',model.priceMinor,'company_vehicle');
      if(tax) await spend(client,company,'treasury',tax,'vehicle_tax');
      await client.query('INSERT INTO company_vehicles(company_id,model) VALUES ($1,$2)',[company.id,body.model]);
      return true;
    }
    case 'sell_vehicle': {
      const company=await lockManagedCompany(client,id,body.kind);
      const {rows:[car]}=await client.query<{model:VehicleId}>('DELETE FROM company_vehicles WHERE id=$1 AND company_id=$2 RETURNING model',[body.vehicleId,company.id]);
      if(!car) throw reject('VEHICLE_MISSING');
      await receive(client,company,'market',Math.round(companyVehicles[car.model].priceMinor*businessRules.resale.vehicle),'company_assets');
      await settlePayroll(client,company);
      return true;
    }
    case 'advertise': {
      const company=await lockManagedCompany(client,id,body.kind), plan=companyCampaigns[body.campaign as CampaignId];
      if((await client.query('SELECT 1 FROM company_adverts WHERE company_id=$1 AND until_day>=$2',[company.id,day])).rowCount) throw reject('ADVERT_RUNNING');
      await spend(client,company,'market',plan.priceMinor,'company_advert');
      await client.query('INSERT INTO company_adverts(company_id,campaign,from_day,until_day) VALUES ($1,$2,$3,$4)',[company.id,body.campaign,day,day+plan.days-1]);
      return true;
    }
    case 'offer_deal': {
      const company=await lockManagedCompany(client,id,body.kind);
      const {rows:[partner]}=await client.query<{owner:string}>('SELECT owner_id AS owner FROM companies WHERE id=$1 AND closed_at IS NULL',[body.partnerId]);
      if(!partner) throw reject('DEAL_PARTNER');
      if(body.partnerId===company.id) throw reject('DEAL_PARTNER');
      if(Number((await client.query("SELECT 1 FROM company_deals WHERE proposer_id=$1 AND status='pending'",[company.id])).rowCount)>=businessRules.deal.maxPending) throw reject('DEAL_LIMIT');
      await client.query('INSERT INTO company_deals(proposer_id,partner_id,seller_id,quantity,unit_minor) VALUES ($1,$2,$3,$4,$5)',
        [company.id,body.partnerId,body.side==='sell'?company.id:body.partnerId,body.quantity,body.unitMinor]);
      return true;
    }
    case 'decide_deal': {
      const mine=(await lockManagedCompany(client,id,body.kind)).id;
      const {rows:[peek]}=await client.query<{proposer:string;partner:string}>('SELECT proposer_id AS proposer,partner_id AS partner FROM company_deals WHERE id=$1',[body.dealId]);
      if(!peek||![peek.proposer,peek.partner].includes(mine)) throw reject('DEAL_MISSING');
      await lockBoth(client,[peek.proposer,peek.partner]);
      const company=await lockCompany(client,'id',mine);
      if(!company) throw reject('COMPANY_REQUIRED');
      const {rows:[deal]}=await client.query<{seller:string;quantity:number;unit:number}>("SELECT seller_id AS seller,quantity,unit_minor AS unit FROM company_deals WHERE id=$1 AND status='pending' FOR UPDATE",[body.dealId]);
      if(!deal) throw reject('DEAL_MISSING');
      if((body.decision==='withdraw')!==(peek.proposer===mine)) throw reject('DEAL_MISSING');
      if(body.decision==='accept') {
        const other=await lockCompany(client,'id',peek.proposer);
        if(!other) throw reject('DEAL_PARTNER');
        const [seller,buyer]=deal.seller===company.id?[company,other]:[other,company];
        if((await tradeState(client,seller.id,day)).stock<deal.quantity) throw reject('DEAL_STOCK');
        const room=await tradeState(client,buyer.id,day);
        if(room.stock+deal.quantity>room.stockLimit) throw reject('DEAL_ROOM');
        const total=deal.quantity*deal.unit;
        if((await money(client,buyer)).withdrawableMinor<total) throw reject('DEAL_FUNDS');
        if(seller.balanceMinor+total>limit) throw reject('COMPANY_BALANCE_LIMIT');
        await spend(client,buyer,seller.accountId,total,'company_deal');
        await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[seller.id,total]);
        seller.balanceMinor+=total;
        await takeStock(client,seller.id,deal.quantity);
        await addStock(client,buyer.id,deal.quantity);
        await settlePayroll(client,seller);
      }
      await client.query('UPDATE company_deals SET status=$2,decided_at=clock_timestamp() WHERE id=$1',[body.dealId,({accept:'accepted',refuse:'refused',withdraw:'withdrawn'})[body.decision]]);
      return true;
    }
    case 'bid_tender': {
      await mustBeIn(client,id,'w_hall');
      const company=await lockManagedCompany(client,id,body.kind);
      const {rows:[tender]}=await client.query<{max:number;closes:string;kind:string}>("SELECT max_minor AS max,closes_day AS closes,kind FROM tenders WHERE id=$1 AND status='open' FOR UPDATE",[body.tenderId]);
      if(!tender||Number(tender.closes)<=day) throw reject('TENDER_CLOSED');
      if(tender.kind!=='goods'&&company.sector!=='construction') throw reject('CONTRACTOR_REQUIRED');
      if(body.amountMinor>tender.max) throw reject('TENDER_MAX');
      if((await client.query('SELECT 1 FROM tender_bids b JOIN companies c ON c.id=b.company_id WHERE b.tender_id=$1 AND c.owner_id=$2',[body.tenderId,company.ownerId])).rowCount) throw reject('TENDER_BID_DONE');
      const bond=Math.max(1,Math.round(tender.max*businessRules.tender.bond));
      await spend(client,company,'tender_bonds',bond,'tender_bond');
      await client.query('INSERT INTO tender_bids(tender_id,company_id,amount_minor,bond_minor) VALUES ($1,$2,$3,$4)',[body.tenderId,company.id,body.amountMinor,bond]);
      return true;
    }
    case 'deliver_tender': {
      const company=await lockManagedCompany(client,id,body.kind);
      const {rows:[job]}=await client.query<{bid:string;amount:number;bond:number;quantity:number;due:string}>(
        `SELECT b.id AS bid,b.amount_minor AS amount,b.bond_minor AS bond,t.quantity,t.due_day AS due FROM tenders t JOIN tender_bids b ON b.tender_id=t.id
         WHERE t.id=$1 AND t.status='awarded' AND t.kind='goods' AND b.company_id=$2 AND b.status='won' FOR UPDATE OF t,b`,[body.tenderId,company.id]);
      if(!job||Number(job.due)<day) throw reject('TENDER_CLOSED');
      if((await tradeState(client,company.id,day)).stock<job.quantity) throw reject('TENDER_STOCK');
      await takeStock(client,company.id,job.quantity);
      await receive(client,company,'treasury',job.amount,'tender_payment');
      await receive(client,company,'tender_bonds',job.bond,'tender_refund');
      await client.query("UPDATE tender_bids SET status='delivered' WHERE id=$1",[job.bid]);
      await client.query("UPDATE tenders SET status='delivered' WHERE id=$1",[body.tenderId]);
      await settlePayroll(client,company);
      await gainExperience(client,id,'sell');
      return true;
    }
    case 'offer_company': {
      const list=await ownList(client,id), company=await owned(client,id);
      if(company.kind==='holding'&&list.length>1) throw reject('HOLDING_HAS_COMPANIES');
      if(body.priceMinor>maxAsking(company,await assetsOf(client,company))) throw reject('ASKING_HIGH');
      await client.query('UPDATE companies SET asking_minor=$2 WHERE id=$1',[company.id,body.priceMinor]);
      return true;
    }
    case 'cancel_sale': {
      const company=await owned(client,id);
      await client.query('UPDATE companies SET asking_minor=NULL WHERE id=$1',[company.id]);
      return true;
    }
    case 'buy_company': {
      const {rows:[peek]}=await client.query<{owner:string}>('SELECT owner_id AS owner FROM companies WHERE id=$1 AND closed_at IS NULL AND asking_minor IS NOT NULL',[body.companyId]);
      if(!peek) throw reject('SALE_MISSING');
      if(peek.owner===id) throw reject('OWN_COMPANY');
      await mustBeIn(client,id,'w_hall');
      // Both owners first, in a fixed order, then the company.
      for(const person of [id,peek.owner].sort()) await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[person]);
      const company=await lockCompany(client,'id',body.companyId);
      if(!company||company.ownerId!==peek.owner) throw reject('SALE_MISSING');
      const {rows:[offer]}=await client.query<{price:number|null}>('SELECT asking_minor AS price FROM companies WHERE id=$1',[company.id]);
      if(offer.price!==body.priceMinor) throw reject('SALE_MISSING');
      const list=await mayOwnMore(client,who);
      const documents=await documentsOf(client,id);
      if(list.length&&company.kind==='holding') throw reject('COMPANY_EXISTS');
      if(licenceMissing(formOf(company.kind).documents,documents)||licenceMissing(sectorLicences[company.sector as SectorId].documents,documents)) throw reject('COMPANY_DOCUMENT');
      if(company.kind==='holding'&&(await ownList(client,company.ownerId)).length>1) throw reject('SALE_MISSING');
      const wallets=new Map<string,number>();
      for(const person of [id,company.ownerId].sort()) wallets.set(person,(await lockState(client,person)).balanceMinor);
      if(wallets.get(id)!<body.priceMinor) throw reject('INSUFFICIENT_FUNDS');
      if(wallets.get(company.ownerId)!+body.priceMinor>limit) throw reject('COMPANY_BALANCE_LIMIT');
      await pay(client,id,'wallet:'+company.ownerId,body.priceMinor,'company_purchase');
      await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[company.ownerId,body.priceMinor]);
      await client.query('UPDATE companies SET active=false WHERE owner_id=$1 AND active',[id]);
      await client.query('UPDATE companies SET owner_id=$2,active=true,asking_minor=NULL WHERE id=$1',[company.id,id]);
      await client.query("UPDATE job_applications a SET status='withdrawn',decided_at=clock_timestamp() FROM job_listings l WHERE l.id=a.listing_id AND l.company_id=$1 AND a.character_id=$2 AND a.status='pending'",[company.id,id]);
      await activateAnother(client,company.ownerId);
      return true;
    }
  }
  return false;
}
async function activateAnother(client:PoolClient,owner:string) {
  await client.query(`UPDATE companies SET active=true WHERE id=(SELECT id FROM companies WHERE owner_id=$1 AND closed_at IS NULL ORDER BY created_at LIMIT 1)
    AND NOT EXISTS(SELECT 1 FROM companies WHERE owner_id=$1 AND closed_at IS NULL AND active)`,[owner]);
}

/**
 * Ends a company whose row the caller holds. Order of payment: wages earned from what it has and can sell,
 * then wages from the guarantee fund, and only a company without wage debt leaves money to its owner.
 */
export async function liquidate(client:PoolClient,company:Company) {
  // Work under way is paid for the part that is done.
  const {rows:open}=await client.query<{shift:string;staff:string;character:string;day:string;steps:number;wage:number}>(
    `SELECT w.id AS shift,s.id AS staff,s.character_id AS character,w.day,w.completed_steps AS steps,s.wage_minor AS wage FROM company_shifts w JOIN company_staff s ON s.id=w.staff_id
     WHERE s.company_id=$1 AND s.ended_at IS NULL AND w.payroll_id IS NULL`,[company.id]);
  for(const item of open) {
    const earned=Math.round(item.wage*item.steps/3);
    if(earned) await client.query("INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status) VALUES ($1,$2,$3,$4,$5,'unpaid') ON CONFLICT DO NOTHING",[item.staff,company.id,item.character,item.day,earned]);
    await client.query('DELETE FROM company_shifts WHERE id=$1',[item.shift]);
  }
  const {rows:bids}=await client.query<{id:string;tender:string;bond:number;status:string;kind:string}>(`
    SELECT b.id,b.tender_id AS tender,b.bond_minor AS bond,b.status,t.kind
    FROM tender_bids b JOIN tenders t ON t.id=b.tender_id
    WHERE b.company_id=$1 AND b.status IN ('sealed','won') FOR UPDATE OF b`,[company.id]);
  for(const bid of bids) {
    if(bid.status==='won'&&bid.kind!=='municipal') {
      await forfeit(client,bid);
      continue;
    }
    await receive(client,company,'tender_bonds',bid.bond,'tender_refund');
    await client.query("UPDATE tender_bids SET status='lost' WHERE id=$1",[bid.id]);
    if(bid.status==='won') await client.query("UPDATE tenders SET status='void' WHERE id=$1",[bid.tender]);
  }
  await receive(client,company,'market',await assetsOf(client,company),'company_assets');
  await client.query('DELETE FROM company_vehicles WHERE company_id=$1',[company.id]);
  await client.query('UPDATE company_inventory SET quantity=0 WHERE company_id=$1',[company.id]);
  await client.query('DELETE FROM company_sites WHERE company_id=$1',[company.id]);
  const {rowCount:debts}=await client.query("SELECT 1 FROM payroll_records WHERE company_id=$1 AND status='unpaid'",[company.id]);
  await settlePayroll(client,company);
  await collectCorporateTax(client,company,gameDayIndex(Date.now()));
  const unpaid=async()=>Number((await client.query("SELECT 1 FROM payroll_records WHERE company_id=$1 AND status='unpaid'",[company.id])).rowCount);
  const bankrupt=Boolean(debts&&await unpaid());
  if(bankrupt) {
    // What is left is too small for a whole wage: it joins the fund, which pays the rest as far as it goes.
    if(company.balanceMinor) await drain(client,company,'wage_guarantee','company_liquidation');
    await payFromFund(client,company.id);
  } else if(company.balanceMinor) {
    const owner=await lockState(client,company.ownerId), amount=company.balanceMinor;
    if(owner.balanceMinor+amount>limit) throw reject('COMPANY_BALANCE_LIMIT');
    await drain(client,company,'wallet:'+company.ownerId,'company_liquidation');
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[company.ownerId,amount]);
  }
  await client.query("UPDATE company_promotions SET status='withdrawn',decided_at=clock_timestamp() WHERE status='pending' AND staff_id IN (SELECT id FROM company_staff WHERE company_id=$1)",[company.id]);
  await client.query('UPDATE company_staff SET ended_at=clock_timestamp() WHERE company_id=$1 AND ended_at IS NULL',[company.id]);
  await client.query("UPDATE job_applications SET status='rejected',decided_at=clock_timestamp() WHERE status='pending' AND listing_id IN (SELECT id FROM job_listings WHERE company_id=$1)",[company.id]);
  await client.query("UPDATE job_listings SET status='closed' WHERE company_id=$1 AND status='open'",[company.id]);
  await client.query("UPDATE company_deals SET status='withdrawn',decided_at=clock_timestamp() WHERE status='pending' AND (proposer_id=$1 OR partner_id=$1)",[company.id]);
  await client.query('UPDATE companies SET closed_at=clock_timestamp(),close_reason=$2,asking_minor=NULL WHERE id=$1',[company.id,bankrupt?'bankrupt':'closed']);
  await activateAnother(client,company.ownerId);
}
async function drain(client:PoolClient,company:Company,to:string,reason:Parameters<typeof transfer>[4]) {
  await transfer(client,to,company.accountId,company.balanceMinor,reason);
  await client.query('UPDATE companies SET balance_minor=0 WHERE id=$1',[company.id]);
  company.balanceMinor=0;
}
async function forfeit(client:PoolClient,bid:{id:string;tender:string;bond:number}) {
  await transfer(client,'wage_guarantee','tender_bonds',bid.bond,'tender_bond');
  await client.query("UPDATE tender_bids SET status='failed' WHERE id=$1",[bid.id]);
  await client.query("UPDATE tenders SET status='failed' WHERE id=$1",[bid.tender]);
}
/** Pays earned wages of a closed company as far as the fund goes, smallest debts first so that most people are paid. */
async function payFromFund(client:PoolClient,companyId:string) {
  await client.query("SELECT 1 FROM ledger_accounts WHERE id='wage_guarantee' FOR UPDATE");
  let left=await sum(client,'wage_guarantee'), paid=0;
  const {rows}=await client.query<{id:string;person:string;amount:number}>("SELECT id,character_id AS person,amount_minor AS amount FROM payroll_records WHERE company_id=$1 AND status='unpaid' ORDER BY amount_minor,day,id FOR UPDATE",[companyId]);
  const due=rows.filter(row=>{if(row.amount>left) return false;left-=row.amount;return true;});
  const wallets=new Map<string,number>();
  for(const person of [...new Set(due.map(row=>row.person))].sort()) wallets.set(person,(await lockState(client,person)).balanceMinor);
  for(const row of due) {
    if(wallets.get(row.person)!+row.amount>limit) continue;
    wallets.set(row.person,wallets.get(row.person)!+row.amount);
    const transferId=await transfer(client,'wallet:'+row.person,'wage_guarantee',row.amount,'wage_guarantee');
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[row.person,row.amount]);
    await client.query("UPDATE payroll_records SET status='paid',transfer_id=$2,paid_at=clock_timestamp() WHERE id=$1",[row.id,transferId]);
    paid+=row.amount;
  }
  return paid;
}

/** Background pass: bankruptcies, what closed companies still owe, and public tenders. */
export async function businessSweep(db:Pool,now=Date.now(),only?:string[]) {
  const day=gameDayIndex(now);
  const {rows:taxable}=await db.query<{id:string}>(`
    SELECT id FROM companies WHERE closed_at IS NULL
      AND (corporate_tax_day IS NULL OR corporate_tax_day<$1 OR corporate_tax_due_minor>0 AND balance_minor>0)
      AND ($2::uuid[] IS NULL OR id=ANY($2::uuid[]))`,[day-1,only??null]);
  for(const {id} of taxable) await transaction(db,async client=>{
    const company=await lockCompany(client,'id',id);
    if(company) await collectCorporateTax(client,company,day-1);
  });
  const {rows:late}=await db.query<{id:string}>(
    `SELECT DISTINCT c.id FROM companies c JOIN payroll_records p ON p.company_id=c.id WHERE c.closed_at IS NULL AND p.status='unpaid'
     AND p.created_at<clock_timestamp()-$1*interval '1 hour' AND ($2::uuid[] IS NULL OR c.id=ANY($2::uuid[]))`,[businessRules.arrearsHours,only??null]);
  for(const {id} of late) await transaction(db,async client=>{
    const company=await lockCompany(client,'id',id);
    if(!company) return;
    await settlePayroll(client,company);
    const {rowCount}=await client.query("SELECT 1 FROM payroll_records WHERE company_id=$1 AND status='unpaid' AND created_at<clock_timestamp()-$2*interval '1 hour'",[id,businessRules.arrearsHours]);
    if(rowCount) await liquidate(client,company);
  });
  const {rows:owing}=await db.query<{id:string}>(
    "SELECT DISTINCT c.id FROM companies c JOIN payroll_records p ON p.company_id=c.id WHERE c.closed_at IS NOT NULL AND p.status='unpaid' AND ($1::uuid[] IS NULL OR c.id=ANY($1::uuid[]))",[only??null]);
  for(const {id} of owing) await transaction(db,client=>payFromFund(client,id));
  await tenderSweep(db,day);
}
export async function tenderSweep(db:Pool,day:number) {
  const {tender}=businessRules, quantity=tender.quantity[day%tender.quantity.length];
  const max=quantity*tender.unitMinor;
  await transaction(db,async client=>{
    const existing=await client.query("SELECT 1 FROM tenders WHERE day=$1 AND kind='goods'",[day]);
    if(existing.rowCount||!await reserveNationalTender(client,max,day)) return;
    await client.query('INSERT INTO tenders(day,title,quantity,max_minor,closes_day,due_day) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',
      [day,tenderTitles[day%tenderTitles.length],quantity,max,day+tender.openDays,day+tender.openDays+tender.deliverDays]);
  });
  const {rows}=await db.query<{id:string}>("SELECT id FROM tenders WHERE (status='open' AND closes_day<=$1) OR (status='awarded' AND due_day<$1)",[day]);
  for(const {id} of rows) await transaction(db,async client=>{
    // Companies before the tender, as everywhere else.
    await client.query('SELECT 1 FROM companies WHERE id IN (SELECT company_id FROM tender_bids WHERE tender_id=$1) ORDER BY id FOR UPDATE',[id]);
    const {rows:[row]}=await client.query<{status:string;kind:string}>("SELECT status,kind FROM tenders WHERE id=$1 AND ((status='open' AND closes_day<=$2) OR (status='awarded' AND due_day<$2)) FOR UPDATE",[id,day]);
    if(!row) return;
    const {rows:bids}=await client.query<{id:string;tender:string;company:string;bond:number;status:string}>(
      "SELECT id,tender_id AS tender,company_id AS company,bond_minor AS bond,status FROM tender_bids WHERE tender_id=$1 AND status IN ('sealed','won') ORDER BY amount_minor,created_at,id",[id]);
    if(row.status==='awarded'&&row.kind!=='municipal') {for(const bid of bids) await forfeit(client,bid);return;}
    // An expired municipal contract returns the bond without paying the contract price.
    const best=row.status==='open'?bids.shift():undefined;
    for(const bid of bids) {
      const company=await lockCompany(client,'id',bid.company);
      if(company) await receive(client,company,'tender_bonds',bid.bond,'tender_refund');
      await client.query("UPDATE tender_bids SET status='lost' WHERE id=$1",[bid.id]);
    }
    if(best) await client.query("UPDATE tender_bids SET status='won' WHERE id=$1",[best.id]);
    await client.query('UPDATE tenders SET status=$2 WHERE id=$1',[id,best?'awarded':'void']);
  });
}
