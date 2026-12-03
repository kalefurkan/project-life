import {createHash,randomUUID} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {directorGate,missing,ageRequirements,companyCareerProgress,companyDepartments,companyRoles,companyRules,companyShiftRules,companyTradeRules,competence,gameDayIndex,needRules,roleSkills,sectorSkills,skillGains,skillRules,type SkillId} from '@life/game-config';
import type {CompanyAction,CompanyApplicant,CompanyKind,CompanyManagement,CompanyOwnedListing,CompanyListing,CompanyState} from '@life/shared';
import {unfitForWork,workEffects} from './needs.ts';
import {ageOf,ageSql} from './age.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {documentsOf} from './documents.ts';
import {competenceOf,gainExperience,gainSkills,levelsOf,skillXp} from './skills.ts';
import {transaction} from './transaction.ts';

/** A refused request. It is thrown so the whole database transaction rolls back: nothing a refused request started survives. */
class Rejected extends Error {
  code:string;
  status:number;
  // No parameter properties: the server runs with Node's type stripping, which does not support them.
  constructor(code:string,status=409) {super(code);this.code=code;this.status=status;}
}
const reject=(code:string,status=409)=>new Rejected(code,status);
type Company = {id:string; ownerId:string; name:string; kind:CompanyKind; sector:string; accountId:string; balanceMinor:number};

const requestId={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'};
const amount={type:'integer',minimum:1,maximum:companyRules.maxTransferMinor};
const text={type:'string',maxLength:60};
const action=(kind:string|string[],properties:Record<string,unknown>={})=>({
  type:'object',additionalProperties:false,required:['requestId','kind',...Object.keys(properties)],
  properties:{requestId,kind:Array.isArray(kind)?{enum:kind}:{const:kind},...properties},
});
const actionSchema={oneOf:[
  action('found',{name:text,companyKind:{enum:Object.keys(companyRules.kinds)},sector:{enum:Object.keys(companyRules.sectors)}}),
  action(['fund','withdraw'],{amountMinor:amount}),
  action('post_listing',{title:text,wageMinor:{type:'integer',minimum:companyRules.wage.minMinor,maximum:companyRules.wage.maxMinor},
    slots:{type:'integer',minimum:1,maximum:companyRules.maxSlotsPerListing}}),
  action('close_listing',{listingId:requestId}),
  action('apply',{listingId:requestId}),
  action('withdraw_application',{applicationId:requestId}),
  action('decide',{applicationId:requestId,decision:{enum:['hire','reject']}}),
  action('assign_staff',{staffId:requestId,department:{enum:Object.keys(companyDepartments)},role:{enum:Object.keys(companyRoles)}}),
  action('fire',{staffId:requestId}),
  action('quit'),
  action('start_shift'),
  action(['produce_goods','sell_goods']),
  action('work_shift',{shiftId:requestId,step:{type:'integer',minimum:0,maximum:companyShiftRules.tasks.length-1},
    choice:{enum:Object.keys(companyShiftRules.folders)}}),
]};

const clean=(value:string)=>value.normalize('NFC').trim().replace(/ +/g,' ');
const validName=(value:string)=>value.length>=3&&value.length<=40&&/^[\p{L}\p{N}][\p{L}\p{N} '&.-]*[\p{L}\p{N}.]$/u.test(value);
const digest=(body:Record<string,unknown>)=>{
  const {requestId:_ignored,...rest}=body;
  return createHash('sha256').update(JSON.stringify(Object.keys(rest).sort().map(key=>[key,rest[key]]))).digest('hex');
};

async function characterOf(client:PoolClient,userId:string) {
  const {rows:[row]}=await client.query<{id:string;name:string;age:number}>(`SELECT id,name,${ageSql} AS age FROM characters WHERE user_id=$1`,[userId]);
  return row;
}
async function lockCompany(client:PoolClient,where:'owner'|'id',value:string):Promise<Company|undefined> {
  const {rows:[row]}=await client.query<Company>(
    `SELECT id,owner_id AS "ownerId",name,kind,sector,account_id AS "accountId",balance_minor AS "balanceMinor"
     FROM companies WHERE ${where==='owner'?'owner_id':'id'}=$1 AND closed_at IS NULL FOR UPDATE`,[value]);
  return row;
}

/** What the company has to keep: arrears first, then a few days of wages. Wages already earned are never spent on anything else. */
async function money(client:PoolClient,company:Pick<Company,'id'|'balanceMinor'>) {
  const {rows:[row]}=await client.query<{payroll:string;arrears:string}>(
    `SELECT coalesce((SELECT sum(wage_minor) FROM company_staff WHERE company_id=$1 AND ended_at IS NULL),0) AS payroll,
            coalesce((SELECT sum(amount_minor) FROM payroll_records WHERE company_id=$1 AND status='unpaid'),0) AS arrears`,[company.id]);
  const dailyPayrollMinor=Number(row.payroll), arrearsMinor=Number(row.arrears);
  const reserveMinor=arrearsMinor+companyRules.reserveDays*dailyPayrollMinor;
  return {dailyPayrollMinor,arrearsMinor,reserveMinor,withdrawableMinor:Math.max(0,company.balanceMinor-reserveMinor)};
}

/** Pays earned wages oldest first while the caller holds the company row lock. */
export async function settlePayroll(client:PoolClient,company:Company) {
  const {rows:due}=await client.query<{id:string;characterId:string;amount:number}>(
    `SELECT id,character_id AS "characterId",amount_minor AS amount FROM payroll_records
     WHERE company_id=$1 AND status='unpaid' ORDER BY day,id`,[company.id]);
  // Wallets are locked in a fixed order so that two companies paying the same person cannot deadlock.
  const wallets=new Map<string,number>();
  for(const id of [...new Set(due.map(record=>record.characterId))].sort()) {
    const state=await lockState(client,id);
    wallets.set(id,state.balanceMinor+state.bankBalanceMinor);
  }
  let balance=company.balanceMinor, paid=0;
  for(const record of due) {
    if(balance<record.amount) break;
    const wallet=wallets.get(record.characterId)!;
    if(wallet+record.amount>2_000_000_000) continue;
    wallets.set(record.characterId,wallet+record.amount);
    const transferId=await transfer(client,'wallet:'+record.characterId,company.accountId,record.amount,'payroll');
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[record.characterId,record.amount]);
    await client.query("UPDATE payroll_records SET status='paid',transfer_id=$2,paid_at=clock_timestamp() WHERE id=$1",[record.id,transferId]);
    balance-=record.amount;paid+=record.amount;
  }
  if(paid) await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,paid]);
  company.balanceMinor=balance;
  return paid;
}

/** Background pass: every company with employees or arrears is settled, even when nobody is online. */
export async function payrollSweep(db:Pool,only?:string[]) {
  const {rows}=await db.query<{id:string}>(
    `SELECT DISTINCT c.id FROM companies c WHERE c.closed_at IS NULL AND (
       EXISTS(SELECT 1 FROM payroll_records p WHERE p.company_id=c.id AND p.status='unpaid'))
       AND ($1::uuid[] IS NULL OR c.id = ANY($1::uuid[]))`,[only??null]);
  let paid=0;
  for(const {id} of rows) {
    paid+=await transaction(db,async client=>{
      const company=await lockCompany(client,'id',id);
      return company?settlePayroll(client,company):0;
    });
  }
  return paid;
}

async function ownedListings(client:PoolClient,companyId:string) {
  const {rows}=await client.query<CompanyOwnedListing>(
      `SELECT id,title,wage_minor AS "wageMinor",slots,filled,status FROM job_listings WHERE company_id=$1
       ORDER BY (status='open') DESC,created_at DESC LIMIT 20`,[companyId]);
  return rows;
}

/** How suitable people are for a sector, read in one query. */
async function competences(client:PoolClient,ids:string[],sector:string|undefined) {
  const {rows}=ids.length?await client.query<{id:string;skill:string;xp:number}>(
    'SELECT character_id AS id,skill,xp FROM character_skills WHERE character_id=ANY($1::uuid[])',[ids]):{rows:[]};
  return new Map(ids.map(id=>[id,competence(sectorSkills[sector as keyof typeof sectorSkills]??{},
    levelsOf(Object.fromEntries(rows.filter(row=>row.id===id).map(row=>[row.skill,row.xp]))))]));
}

async function pendingApplicants(client:PoolClient,companyId:string) {
  const {rows}=await client.query<Omit<CompanyApplicant,'competence'>&{sector:string;characterId:string}>(
      `SELECT c.sector,a.character_id AS "characterId",a.id,a.listing_id AS "listingId",l.title,ch.name,${ageOf('ch.')} AS age,l.wage_minor AS "wageMinor",a.created_at AS "createdAt"
       FROM job_applications a JOIN job_listings l ON l.id=a.listing_id JOIN companies c ON c.id=l.company_id JOIN characters ch ON ch.id=a.character_id
       WHERE l.company_id=$1 AND a.status='pending' ORDER BY a.created_at LIMIT 50`,[companyId]);
  const points=await competences(client,rows.map(row=>row.characterId),rows[0]?.sector);
  return rows.map(({sector:_sector,characterId,...row})=>({...row,competence:points.get(characterId)!}));
}

async function lockManagedCompany(client:PoolClient,characterId:string,department:'operations'|'hr') {
  const own=await lockCompany(client,'owner',characterId);
  if(own) return own;
  const {rows:[membership]}=await client.query<{companyId:string}>(
    'SELECT company_id AS "companyId" FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[characterId]);
  if(!membership) throw reject('COMPANY_REQUIRED');
  const company=await lockCompany(client,'id',membership.companyId);
  if(!company) throw reject('COMPANY_REQUIRED');
  const {rowCount}=await client.query(
    "SELECT 1 FROM company_staff WHERE character_id=$1 AND company_id=$2 AND ended_at IS NULL AND (role='director' OR (department=$3 AND role='lead'))",
    [characterId,company.id,department]);
  if(!rowCount) throw reject('COMPANY_FORBIDDEN');
  return company;
}

async function completedCompanyShifts(client:PoolClient,characterIds:string[]) {
  if(characterIds.length===0) return new Map<string,number>();
  const {rows}=await client.query<{characterId:string;count:number}>(
    `SELECT staff.character_id AS "characterId", count(*)::int AS count
     FROM company_staff staff JOIN company_shifts shift ON shift.staff_id=staff.id
     WHERE staff.character_id=ANY($1::uuid[]) AND shift.payroll_id IS NOT NULL
     GROUP BY staff.character_id`,[characterIds]);
  return new Map(rows.map(row=>[row.characterId,row.count]));
}

export async function companyState(client:PoolClient,characterId:string,now:number):Promise<CompanyState> {
  const {rows:[me]}=await client.query<{age:number}>(`SELECT ${ageSql} AS age FROM characters WHERE id=$1`,[characterId]);
  const {rows:[job]}=await client.query<{companyId:string}>(
    'SELECT company_id AS "companyId" FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[characterId]);
  const employer=job?await lockCompany(client,'id',job.companyId):undefined;
  const {rows:[employment]}=await client.query<NonNullable<CompanyState['employment']>>(
    `SELECT s.id AS "staffId",s.department,s.role,c.name AS "companyName",s.position,s.wage_minor AS "wageMinor",s.hired_at AS "hiredAt"
     FROM company_staff s JOIN companies c ON c.id=s.company_id WHERE s.character_id=$1 AND s.company_id=$2 AND s.ended_at IS NULL`,[characterId,employer?.id??null]);
  const {rows:applications}=await client.query<CompanyState['applications'][number]>(
    `SELECT a.id,a.listing_id AS "listingId",l.title,c.name AS "companyName",a.status,a.created_at AS "createdAt"
     FROM job_applications a JOIN job_listings l ON l.id=a.listing_id JOIN companies c ON c.id=l.company_id
     WHERE a.character_id=$1 ORDER BY (a.status='pending') DESC,a.created_at DESC LIMIT 20`,[characterId]);
  const {rows:listings}=await client.query<CompanyListing>(
    `SELECT l.id,c.id AS "companyId",c.name AS "companyName",l.title,l.wage_minor AS "wageMinor",l.slots-l.filled AS "slotsLeft",l.min_age AS "minAge"
     FROM job_listings l JOIN companies c ON c.id=l.company_id
     WHERE l.status='open' AND l.filled<l.slots AND c.closed_at IS NULL AND c.owner_id<>$1 ORDER BY l.created_at DESC LIMIT 50`,[characterId]);
  const company=await lockCompany(client,'owner',characterId);
  let mine:CompanyState['company']=null;
  if(company) {
    const funds=await money(client,company);
    const own=await ownedListings(client,company.id);
    const applicants=await pendingApplicants(client,company.id);
    const {rows:staff}=await client.query<Omit<NonNullable<CompanyState['company']>['staff'][number],'career'|'competence'>&{characterId:string;age:number}>(
      `SELECT ${ageOf('ch.')} AS age,s.id,s.character_id AS "characterId",ch.name,s.position,s.department,s.role,s.wage_minor AS "wageMinor",s.hired_at AS "hiredAt"
       FROM company_staff s JOIN characters ch ON ch.id=s.character_id WHERE s.company_id=$1 AND s.ended_at IS NULL ORDER BY s.hired_at`,[company.id]);
    const {rows:payroll}=await client.query<NonNullable<CompanyState['company']>['payroll'][number]>(
      `SELECT p.id,ch.name,p.day::int,p.amount_minor AS "amountMinor",p.status FROM payroll_records p
       JOIN characters ch ON ch.id=p.character_id WHERE p.company_id=$1 ORDER BY p.day DESC,p.created_at DESC LIMIT 12`,[company.id]);
    const trade=await tradeState(client,company.id,gameDayIndex(now));
    const staffProgress=await completedCompanyShifts(client,staff.map(item=>item.characterId));
    const points=await competences(client,staff.map(item=>item.characterId),company.sector);
    mine={trade,id:company.id,name:company.name,kind:company.kind,sector:company.sector,balanceMinor:company.balanceMinor,...funds,
      listings:own,applicants,staff:staff.map(({characterId,age,...item})=>({...item,competence:points.get(characterId)!,career:companyCareerProgress(staffProgress.get(characterId)??0,age,item.role)})),payroll};
  }
  let management:CompanyManagement|null=null, secondManagement:CompanyManagement|null=null;
  if(employer&&employment&&employment.role!=='member'&&employment.department!=='general') {
    const view=async(department:'operations'|'hr'):Promise<CompanyManagement>=>department==='operations'
      ? {department,trade:await tradeState(client,employer.id,gameDayIndex(now)),
        canProduce:(await money(client,employer)).withdrawableMinor>=companyTradeRules.batchCostMinor}
      : {department,applicants:await pendingApplicants(client,employer.id),listings:await ownedListings(client,employer.id)};
    management=await view(employment.department);
    if(employment.role==='director') secondManagement=await view(employment.department==='hr'?'operations':'hr');
  }
  const staffId=employment?.staffId??null;
  const shift=staffId?await openShift(client,staffId):undefined;
  const {rows:[wage]}=await client.query<NonNullable<CompanyState['lastWage']>>(
    `SELECT amount_minor AS "amountMinor",status FROM payroll_records
     WHERE character_id=$1 ORDER BY day DESC,created_at DESC,id DESC LIMIT 1`,[characterId]);
  const progress=await completedCompanyShifts(client,[characterId]);
  return {age:me.age,career:companyCareerProgress(progress.get(characterId)??0,me.age,employment?.role),management,secondManagement,employment:employment??null,applications,listings,company:mine,
    shift:shift?{id:shift.id,completedSteps:shift.completedSteps,readyAt:shift.readyAt}:null,
    canStartShift:Boolean(staffId&&!shift&&await dayAvailable(client,staffId,gameDayIndex(now))),lastWage:wage??null};
}

async function openShift(client:PoolClient,staffId:string) {
  const {rows:[shift]}=await client.query<NonNullable<CompanyState['shift']>&{day:string; ready:boolean}>(
    `SELECT id,day,completed_steps AS "completedSteps",ready_at AS "readyAt",ready_at<=clock_timestamp() AS ready
     FROM company_shifts WHERE staff_id=$1 AND payroll_id IS NULL`,[staffId]);
  return shift;
}

async function dayAvailable(client:PoolClient,staffId:string,day:number) {
  const {rowCount}=await client.query('SELECT 1 FROM payroll_records WHERE staff_id=$1 AND day=$2',[staffId,day]);
  return !rowCount;
}

async function workShift(client:PoolClient,characterId:string,body:Extract<CompanyAction,{kind:'start_shift'|'work_shift'}>,now:number) {
  const {rows:[job]}=await client.query<{companyId:string}>(
    'SELECT company_id AS "companyId" FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[characterId]);
  if(!job) throw reject('NOT_EMPLOYED');
  const company=await lockCompany(client,'id',job.companyId);
  if(!company) throw reject('COMPANY_REQUIRED');
  const {rows:[staff]}=await client.query<{id:string;wage:number}>(
    'SELECT id,wage_minor AS wage FROM company_staff WHERE character_id=$1 AND company_id=$2 AND ended_at IS NULL',
    [characterId,company.id]);
  if(!staff) throw reject('NOT_EMPLOYED');

  const shift=await openShift(client,staff.id);
  const weights=sectorSkills[company.sector as keyof typeof sectorSkills];
  const skilled=Math.floor(await competenceOf(client,characterId,weights))-1;
  const seconds=Math.round(companyShiftRules.secondsPerStep*(1-skilled*skillRules.timePerLevel)*100)/100;
  if(body.kind==='start_shift') {
    if(shift) throw reject('SHIFT_ACTIVE');
    const day=gameDayIndex(now);
    if(!await dayAvailable(client,staff.id,day)) throw reject('SHIFT_DAY_DONE');
    const state=await lockState(client,characterId);
    const unfit=unfitForWork(state);
    if(unfit) throw reject(unfit);
    if((['fullness','hydration','energy'] as const).some(need=>state[need]<-(needRules.companyShift[need]??0))) throw reject('NEEDS_LOW');
    await client.query(
      "INSERT INTO company_shifts(staff_id,day,ready_at) VALUES ($1,$2,clock_timestamp()+$3 * interval '1 second')",
      [staff.id,day,seconds]);
    return;
  }
  if(!shift||shift.id!==body.shiftId||shift.completedSteps!==body.step) throw reject('SHIFT_CHANGED');
  if(!shift.ready) throw reject('SHIFT_EARLY');
  if(companyShiftRules.tasks[body.step].folder!==body.choice) throw reject('SHIFT_WRONG_FOLDER');
  if(body.step+1<companyShiftRules.tasks.length) {
    await client.query(
      "UPDATE company_shifts SET completed_steps=completed_steps+1,ready_at=clock_timestamp()+$2 * interval '1 second' WHERE id=$1",
      [shift.id,seconds]);
    return;
  }
  const {rows:[wage]}=await client.query<{id:string}>(
    `INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status)
     VALUES ($1,$2,$3,$4,$5,'unpaid') RETURNING id`,[staff.id,company.id,characterId,shift.day,staff.wage]);
  await client.query('UPDATE company_shifts SET completed_steps=completed_steps+1,payroll_id=$2 WHERE id=$1',[shift.id,wage.id]);
  await settlePayroll(client,company);
  await lockState(client,characterId);
  await workEffects(client,characterId,needRules.companyShift);
  await gainSkills(client,characterId,skillGains(weights,skillRules.companyShiftXp));

}

async function tradeState(client:PoolClient,companyId:string,day:number) {
  const {rows:[row]}=await client.query<{stock:number;sold:number}>(
    `SELECT coalesce((SELECT quantity FROM company_inventory WHERE company_id=$1),0) AS stock,
            coalesce((SELECT quantity FROM company_daily_sales WHERE company_id=$1 AND day=$2),0) AS sold`,
    [companyId,day]);
  return {stock:row.stock,demandRemaining:companyTradeRules.dailyDemand-row.sold};
}

async function tradeGoods(client:PoolClient,characterId:string,kind:'produce_goods'|'sell_goods',now:number) {
  const company=await lockManagedCompany(client,characterId,'operations');
  const day=gameDayIndex(now);
  const {stock,demandRemaining}=await tradeState(client,company.id,day);
  const {batchSize,batchCostMinor,stockLimit,unitPriceMinor}=companyTradeRules;
  if(kind==='produce_goods') {
    if(stock+batchSize>stockLimit) throw reject('COMPANY_STOCK_FULL');
    const funds=await money(client,company);
    if(funds.withdrawableMinor<batchCostMinor) throw reject('PRODUCTION_FUNDS_LOW');
    await transfer(client,'market',company.accountId,batchCostMinor,'company_production');
    await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,batchCostMinor]);
    await client.query(
      `INSERT INTO company_inventory(company_id,quantity) VALUES($1,$2)
       ON CONFLICT(company_id) DO UPDATE SET quantity=company_inventory.quantity+excluded.quantity`,[company.id,batchSize]);
    return;
  }
  const quantity=Math.min(stock,demandRemaining);
  if(!stock) throw reject('COMPANY_STOCK_EMPTY');
  if(!quantity) throw reject('COMPANY_DEMAND_FILLED');
  const revenue=quantity*unitPriceMinor;
  if(company.balanceMinor+revenue>2_000_000_000) throw reject('COMPANY_BALANCE_LIMIT');
  await transfer(client,company.accountId,'market',revenue,'company_sale');
  await client.query('UPDATE company_inventory SET quantity=quantity-$2 WHERE company_id=$1',[company.id,quantity]);
  await client.query(
    `INSERT INTO company_daily_sales(company_id,day,quantity) VALUES($1,$2,$3)
     ON CONFLICT(company_id,day) DO UPDATE SET quantity=company_daily_sales.quantity+excluded.quantity`,
    [company.id,day,quantity]);
  await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[company.id,revenue]);
  company.balanceMinor+=revenue;
  await settlePayroll(client,company);
}

async function refuseRetired(client:PoolClient,id:string) {
  const {rowCount}=await client.query('SELECT 1 FROM characters WHERE id=$1 AND retired_at IS NOT NULL',[id]);
  if(rowCount) throw reject('RETIRED');
}

async function perform(client:PoolClient,character:{id:string;name:string;age:number},body:CompanyAction,now:number):Promise<void> {
  const id=character.id;
  switch(body.kind) {
    case 'produce_goods': case 'sell_goods':
      await tradeGoods(client,id,body.kind,now);
      return gainExperience(client,id,body.kind==='produce_goods'?'produce':'sell');
    case 'start_shift': case 'work_shift':
      return workShift(client,id,body,now);
    case 'found': {
      const name=clean(body.name);
      if(!validName(name)) throw reject('INVALID_NAME',400);
      if(character.age<companyRules.minAge) throw reject('TOO_YOUNG');
      const capital=companyRules.kinds[body.companyKind].capitalMinor;
      const state=await lockState(client,id);
      if(await lockCompany(client,'owner',id)) throw reject('COMPANY_EXISTS');
      if((await client.query('SELECT 1 FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[id])).rowCount) throw reject('EMPLOYED');
      if(state.balanceMinor<capital) throw reject('INSUFFICIENT_FUNDS');
      const companyId=randomUUID(), account='company:'+companyId;
      await client.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
      const {rowCount}=await client.query(
        `INSERT INTO companies(id,owner_id,name,kind,sector,account_id,balance_minor) VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT DO NOTHING`,[companyId,id,name,body.companyKind,body.sector,account,capital]);
      if(!rowCount) throw reject('NAME_TAKEN');
      await transfer(client,account,'wallet:'+id,capital,'company_capital');
      await client.query('UPDATE life_state SET balance_minor=balance_minor-$2 WHERE character_id=$1',[id,capital]);
      await gainExperience(client,id,'found');
      return;
    }
    case 'fund': case 'withdraw': {
      const company=await lockCompany(client,'owner',id);
      if(!company) throw reject('COMPANY_REQUIRED');
      const state=await lockState(client,id);
      if(body.kind==='fund') {
        if(state.balanceMinor<body.amountMinor) throw reject('INSUFFICIENT_FUNDS');
        await transfer(client,company.accountId,'wallet:'+id,body.amountMinor,'company_funding');
        await client.query('UPDATE life_state SET balance_minor=balance_minor-$2 WHERE character_id=$1',[id,body.amountMinor]);
        await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[company.id,body.amountMinor]);
        await settlePayroll(client,{...company,balanceMinor:company.balanceMinor+body.amountMinor});   // arrears first
        return;
      }
      await settlePayroll(client,company);
      const funds=await money(client,company);
      if(body.amountMinor>funds.withdrawableMinor) throw reject('RESERVE_REQUIRED');
      await transfer(client,'wallet:'+id,company.accountId,body.amountMinor,'company_withdrawal');
      await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[id,body.amountMinor]);
      await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,body.amountMinor]);
      return;
    }
    case 'post_listing': {
      const company=await lockManagedCompany(client,id,'hr');
      const title=clean(body.title);
      if(!validName(title)) throw reject('INVALID_TITLE',400);
      const {rows:[open]}=await client.query<{count:string}>("SELECT count(*) FROM job_listings WHERE company_id=$1 AND status='open'",[company.id]);
      if(Number(open.count)>=companyRules.maxListings) throw reject('LISTING_LIMIT');
      await client.query('INSERT INTO job_listings(company_id,title,wage_minor,slots,min_age) VALUES ($1,$2,$3,$4,$5)',
        [company.id,title,body.wageMinor,body.slots,companyRules.adultSectors.includes(company.sector)?ageRequirements.adultWork:companyRules.listingMinAge]);
      await gainExperience(client,id,'post_listing');
      return;
    }
    case 'close_listing': {
      const company=await lockManagedCompany(client,id,'hr');
      const {rowCount}=await client.query("UPDATE job_listings SET status='closed' WHERE id=$1 AND company_id=$2 AND status='open'",[body.listingId,company.id]);
      if(!rowCount) throw reject('LISTING_MISSING');
      await client.query("UPDATE job_applications SET status='rejected',decided_at=clock_timestamp() WHERE listing_id=$1 AND status='pending'",[body.listingId]);
      return;
    }
    case 'apply': {
      const {rows:[listing]}=await client.query<{companyId:string;owner:string;minAge:number;sector:string}>(
        `SELECT l.company_id AS "companyId",c.owner_id AS owner,c.sector,l.min_age AS "minAge" FROM job_listings l JOIN companies c ON c.id=l.company_id
         WHERE l.id=$1 AND l.status='open' AND l.filled<l.slots AND c.closed_at IS NULL`,[body.listingId]);
      if(!listing) throw reject('LISTING_MISSING');
      if(listing.owner===id) throw reject('OWN_COMPANY');
      if(character.age<Math.max(listing.minAge,companyRules.adultSectors.includes(listing.sector)?ageRequirements.adultWork:0)) throw reject('TOO_YOUNG');
      await refuseRetired(client,id);
      const {rows:[pending]}=await client.query<{count:string}>("SELECT count(*) FROM job_applications WHERE character_id=$1 AND status='pending'",[id]);
      if(Number(pending.count)>=companyRules.maxPendingApplications) throw reject('APPLICATION_LIMIT');
      const {rowCount}=await client.query('INSERT INTO job_applications(listing_id,character_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[body.listingId,id]);
      if(!rowCount) throw reject('ALREADY_APPLIED');
      return;
    }
    case 'withdraw_application': {
      const {rowCount}=await client.query(
        "UPDATE job_applications SET status='withdrawn',decided_at=clock_timestamp() WHERE id=$1 AND character_id=$2 AND status='pending'",[body.applicationId,id]);
      if(!rowCount) throw reject('APPLICATION_MISSING');
      return;
    }
    case 'decide': {
      const company=await lockManagedCompany(client,id,'hr');
      const {rows:[application]}=await client.query<{characterId:string;listingId:string;title:string;wage:number;slots:number;filled:number;status:string}>(
        `SELECT a.character_id AS "characterId",l.id AS "listingId",l.title,l.wage_minor AS wage,l.slots,l.filled,l.status
         FROM job_applications a JOIN job_listings l ON l.id=a.listing_id
         WHERE a.id=$1 AND l.company_id=$2 AND a.status='pending' FOR UPDATE OF a,l`,[body.applicationId,company.id]);
      if(!application) throw reject('APPLICATION_MISSING');
      if(body.decision==='reject') {
        await client.query("UPDATE job_applications SET status='rejected',decided_at=clock_timestamp() WHERE id=$1",[body.applicationId]);
        return;
      }
      if(application.status!=='open'||application.filled>=application.slots) throw reject('LISTING_FULL');
      if((await client.query('SELECT 1 FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[application.characterId])).rowCount) throw reject('ALREADY_EMPLOYED');
      await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[application.characterId]);
      await refuseRetired(client,application.characterId);
      if((await client.query('SELECT 1 FROM companies WHERE owner_id=$1 AND closed_at IS NULL',[application.characterId])).rowCount) throw reject('APPLICANT_IS_OWNER');
      const {rows:[count]}=await client.query<{count:string}>('SELECT count(*) FROM company_staff WHERE company_id=$1 AND ended_at IS NULL',[company.id]);
      if(Number(count.count)>=companyRules.maxStaff) throw reject('STAFF_LIMIT');
      await settlePayroll(client,company);
      const funds=await money(client,company);
      // Guarantee: wages for the first days must already be in the company account.
      if(company.balanceMinor<funds.reserveMinor+companyRules.reserveDays*application.wage) throw reject('RESERVE_LOW');
      await client.query(
        'INSERT INTO company_staff(company_id,character_id,listing_id,position,wage_minor,last_paid_day) VALUES ($1,$2,$3,$4,$5,$6)',
        [company.id,application.characterId,application.listingId,application.title,application.wage,gameDayIndex(now)]);
      await client.query('UPDATE job_listings SET filled=filled+1,status=CASE WHEN filled+1>=slots THEN $2 ELSE status END WHERE id=$1',[application.listingId,'closed']);
      await client.query("UPDATE job_applications SET status='hired',decided_at=clock_timestamp() WHERE id=$1",[body.applicationId]);
      await gainExperience(client,id,'decide');
      return;
    }
    case 'assign_staff': {
      const company=await lockCompany(client,'owner',id);
      if(!company) throw reject('COMPANY_REQUIRED');
      if(body.department==='general'&&body.role!=='member') throw reject('INVALID_COMPANY_ROLE');
      const {rows:[person]}=await client.query<{age:number;character:string;role:string;department:string}>(
        `SELECT ${ageOf('ch.')} AS age,ch.id AS character,s.role,s.department FROM company_staff s JOIN characters ch ON ch.id=s.character_id WHERE s.id=$1 AND s.company_id=$2 AND s.ended_at IS NULL`,
        [body.staffId,company.id]);
      if(!person) throw reject('STAFF_MISSING');
      if(body.role==='lead'&&person.age<ageRequirements.adultWork) throw reject('STAFF_TOO_YOUNG');
      if(body.role==='director'&&person.age<ageRequirements.seniorManagement) throw reject('STAFF_TOO_YOUNG');
      const needed=body.role==='director'?roleSkills.director:body.role==='lead'?roleSkills[body.department+'_lead']:{};
      const level=levelsOf(await skillXp(client,person.character));
      if(Object.entries(needed??{}).some(([skill,min])=>level(skill as SkillId)<min)) throw reject('STAFF_SKILL');
      if(body.role==='director'&&missing(directorGate,await documentsOf(client,person.character),{}).length) throw reject('STAFF_DOCUMENT');
      const {rowCount}=await client.query(
        'UPDATE company_staff SET department=$3,role=$4 WHERE id=$1 AND company_id=$2 AND ended_at IS NULL',
        [body.staffId,company.id,body.department,body.role]);
      if(!rowCount) throw reject('STAFF_MISSING');
      if(person.role!==body.role||person.department!==body.department) await gainExperience(client,id,'assign');
      return;
    }
    case 'fire': {
      const company=await lockCompany(client,'owner',id);
      if(!company) throw reject('COMPANY_REQUIRED');
      await settlePayroll(client,company);                // what was earned up to now is paid or recorded as arrears
      const {rowCount}=await client.query('UPDATE company_staff SET ended_at=clock_timestamp() WHERE id=$1 AND company_id=$2 AND ended_at IS NULL',[body.staffId,company.id]);
      if(!rowCount) throw reject('STAFF_MISSING');
      return;
    }
    case 'quit': {
      const {rows:[staff]}=await client.query<{id:string;companyId:string}>('SELECT id,company_id AS "companyId" FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[id]);
      if(!staff) throw reject('NOT_EMPLOYED');
      const company=await lockCompany(client,'id',staff.companyId);
      if(company) await settlePayroll(client,company);
      const {rowCount}=await client.query('UPDATE company_staff SET ended_at=clock_timestamp() WHERE id=$1 AND ended_at IS NULL',[staff.id]);
      if(!rowCount) throw reject('NOT_EMPLOYED');
      return;
    }
  }
}

export function registerCompany(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/company',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const state=await transaction(db,async client=>{
      const character=await characterOf(client,user.id);
      if(!character) return undefined;
      const now=Date.now();
      // Wages are settled when someone looks, as well as by the background pass.
      const own=await lockCompany(client,'owner',character.id);
      if(own) await settlePayroll(client,own);
      const {rows:[job]}=await client.query<{companyId:string}>('SELECT company_id AS "companyId" FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[character.id]);
      const employer=job?await lockCompany(client,'id',job.companyId):undefined;
      if(employer&&employer.id!==own?.id) await settlePayroll(client,employer);
      return companyState(client,character.id,now);
    });
    if(!state) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    return state;
  });

  api.post<{Body:CompanyAction}>('/company/action',{schema:{body:actionSchema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const body=request.body;
    try {
      const state=await transaction(db,async client=>{
        const character=await characterOf(client,user.id);
        if(!character) throw reject('CHARACTER_REQUIRED',404);
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[character.id+':'+body.requestId]);
        const sum=digest(body as unknown as Record<string,unknown>);
        const {rows:[seen]}=await client.query<{kind:string;digest:string}>(
          'SELECT kind,digest FROM company_actions WHERE character_id=$1 AND request_id=$2',[character.id,body.requestId]);
        if(seen) {
          if(seen.kind!==body.kind||seen.digest!==sum) throw reject('ACTION_CONFLICT');
          return companyState(client,character.id,Date.now());
        }
        const now=Date.now();
        await perform(client,character,body,now);
        await client.query('INSERT INTO company_actions(character_id,request_id,kind,digest) VALUES ($1,$2,$3,$4)',[character.id,body.requestId,body.kind,sum]);
        return companyState(client,character.id,now);
      });
      return state;
    } catch(error) {
      if(error instanceof Rejected) return reply.code(error.status).send({code:error.code});
      // A race on one of the uniqueness rules (same name, second company, second job) is an ordinary refusal.
      const violation=error as {code?:string;constraint?:string};
      if(violation.code==='23505') {
        const code=violation.constraint==='companies_name_open'?'NAME_TAKEN':violation.constraint==='companies_one_per_owner'?'COMPANY_EXISTS'
          :violation.constraint==='company_staff_one_job'?'ALREADY_EMPLOYED':'ACTION_CONFLICT';
        return reply.code(409).send({code});
      }
      throw error;
    }
  });

  const timer=setInterval(()=>{void payrollSweep(db).catch(error=>api.log.error(error,'Payroll pass failed'));},companyRules.sweepSeconds*1000);
  timer.unref();
  api.addHook('onClose',async()=>{clearInterval(timer);});
}
