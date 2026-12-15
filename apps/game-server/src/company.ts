import {collectCorporateTax,reserveCorporateTax} from './corporate-tax.ts';
import {incomeTax,licenceRateFor,rateOf} from './fiscal.ts';
import {createHash,randomUUID} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {departmentPowers,documentNames,listingRules,powersOf,skillLevel,skills,directorGate,missing,ageRequirements,companyCareerRules,companyCriteria,companyPerformance,careerRules,companyDepartments,companyRoles,companyCampaigns,companyColors,companyForms,companyLogos,companyRules,companySites,companyShiftRules,companyVehicles,businessRules,competence,formOf,gameDayIndex,needRules,roleSkills,sectorSkills,skillGains,skillRules,type SkillId} from '@life/game-config';
import type {CompanyAction,CompanyApplicant,CompanyCareer,CompanyKind,CompanyManagement,CompanyOwnedListing,CompanyListing,CompanyState} from '@life/shared';
import {npcEconomy,professions,employerOf,workHours} from '@life/game-config';
import {workplaces} from '@life/world-system';
import {unfitForWork,workEffects} from './needs.ts';
import {ageOf,ageSql} from './age.ts';
import {afterWage} from './finance.ts';
import {transfer} from './ledger.ts';
import {businessOf,businessSweep,manage,marketOf,trade,tradeState} from './business.ts';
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
/** A wrong folder changes nothing but the mark of the shift. */
class WrongFolder extends Rejected {
  shift:string;
  constructor(shift:string) {super('SHIFT_WRONG_FOLDER');this.shift=shift;}
}
export const reject=(code:string,status=409)=>new Rejected(code,status);
export type Company = {id:string; ownerId:string; name:string; kind:CompanyKind; sector:string; accountId:string; balanceMinor:number};

const requestId={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'};
const amount={type:'integer',minimum:1,maximum:companyRules.maxTransferMinor};
const wageAmount={type:'integer',minimum:companyRules.wage.minMinor,maximum:companyRules.wage.maxMinor};
const text={type:'string',maxLength:60};
const action=(kind:string|string[],properties:Record<string,unknown>={},optional:Record<string,unknown>={})=>({
  type:'object',additionalProperties:false,required:['requestId','kind',...Object.keys(properties)],
  properties:{requestId,kind:Array.isArray(kind)?{enum:kind}:{const:kind},...properties,...optional},
});
const actionSchema={oneOf:[
  action('found',{name:text,companyKind:{enum:Object.keys(companyForms)},sector:{enum:Object.keys(companyRules.sectors)},logo:{enum:Object.keys(companyLogos)},color:{enum:Object.keys(companyColors)},
    site:{enum:Object.keys(companySites)},capitalMinor:{type:'integer',minimum:1,maximum:100_000_000}}),
  action('switch_company',{companyId:requestId}),
  action(['convert_company','close_company','cancel_sale']),
  action('set_wage',{staffId:requestId,wageMinor:wageAmount}),
  action('promote_staff',{staffId:requestId}),
  action('add_position',{title:text,wageMinor:wageAmount}),
  action('remove_position',{positionId:requestId}),
  action('set_position',{staffId:requestId,positionId:requestId}),
  action('add_unit',{name:text,area:{enum:Object.keys(companyDepartments)}}),
  action('remove_unit',{unitId:requestId}),
  action('set_unit',{staffId:requestId,unitId:requestId}),
  action('set_price',{priceMinor:amount}),
  action(['open_branch','close_branch','buy_property','sell_property'],{site:{enum:Object.keys(companySites)}}),
  action('buy_vehicle',{model:{enum:Object.keys(companyVehicles)}}),
  action('sell_vehicle',{vehicleId:requestId}),
  action('advertise',{campaign:{enum:Object.keys(companyCampaigns)}}),
  action('offer_deal',{partnerId:requestId,side:{enum:['sell','buy']},quantity:{type:'integer',minimum:1,maximum:businessRules.deal.maxQuantity},
    unitMinor:{type:'integer',minimum:businessRules.deal.minUnitMinor,maximum:businessRules.deal.maxUnitMinor}}),
  action('decide_deal',{dealId:requestId,decision:{enum:['accept','refuse','withdraw']}}),
  action('bid_tender',{tenderId:requestId,amountMinor:amount}),
  action('deliver_tender',{tenderId:requestId}),
  action('offer_company',{priceMinor:{type:'integer',minimum:businessRules.sale.minMinor,maximum:2_000_000_000}}),
  action('buy_company',{companyId:requestId,priceMinor:{type:'integer',minimum:1,maximum:2_000_000_000}}),
  action(['fund','withdraw'],{amountMinor:amount}),
  action('post_listing',{title:text,wageMinor:{type:'integer',minimum:companyRules.wage.minMinor,maximum:companyRules.wage.maxMinor},
    slots:{type:'integer',minimum:1,maximum:companyRules.maxSlotsPerListing}},{
    hours:{enum:Object.keys(listingRules.hours)},site:{enum:[null,...Object.keys(companySites)]},education:{enum:[null,...Object.keys(documentNames)]},
    skill:{enum:[null,...Object.keys(skills)]},skillLevel:{enum:[null,...Array.from({length:listingRules.maxSkillLevel-1},(_,i)=>i+2)]},
    benefits:{type:'array',uniqueItems:true,maxItems:5,items:{enum:Object.keys(listingRules.benefits)}}}),
  action('close_listing',{listingId:requestId}),
  action('apply',{listingId:requestId}),
  action('withdraw_application',{applicationId:requestId}),
  action('decide',{applicationId:requestId,decision:{enum:['hire','reject']}}),
  action('assign_staff',{staffId:requestId,department:{enum:Object.keys(companyDepartments)},role:{enum:Object.keys(companyRoles)}}),
  action('fire',{staffId:requestId}),
  action('review_staff',{staffId:requestId,score:{type:'integer',minimum:1,maximum:5}}),
  action(['request_promotion','withdraw_promotion']),
  action('decide_promotion',{promotionId:requestId,decision:{enum:['approve','refuse']}}),
  action('set_auto_promotions',{enabled:{type:'boolean'}}),
  action('quit'),
  action('start_shift'),
  action(['produce_goods','sell_goods']),
  action('work_shift',{shiftId:requestId,step:{type:'integer',minimum:0,maximum:companyShiftRules.tasks.length-1},
    choice:{enum:Object.keys(companyShiftRules.folders)}}),
]};

export const clean=(value:string)=>value.normalize('NFC').trim().replace(/ +/g,' ');
export const validName=(value:string)=>value.length>=3&&value.length<=40&&/^[\p{L}\p{N}][\p{L}\p{N} '&.-]*[\p{L}\p{N}.]$/u.test(value);
const digest=(body:Record<string,unknown>)=>{
  const {requestId:_ignored,...rest}=body;
  return createHash('sha256').update(JSON.stringify(Object.keys(rest).sort().map(key=>[key,rest[key]]))).digest('hex');
};

async function characterOf(client:PoolClient,userId:string) {
  const {rows:[row]}=await client.query<{id:string;name:string;age:number}>(`SELECT id,name,${ageSql} AS age FROM characters WHERE user_id=$1`,[userId]);
  return row;
}
/** §37: NPC employers advertise the open posts of the profession catalogue while the board is thin; the pick turns daily. */
export function npcAds(listed:number,age:number,day:number):CompanyState['npcListings'] {
  const room=Math.max(0,Math.round(npcEconomy.jobAds.fillTo)-listed);
  if(!room) return [];
  const open=Object.values(professions).filter(p=>p.entry==='open'&&!p.selfEmployed&&p.minAge<=age).sort((a,b)=>a.id.localeCompare(b.id));
  if(!open.length) return [];
  return Array.from({length:Math.min(room,open.length)},(_,i)=>open[(day*3+i)%open.length]).map(p=>({profession:p.id,title:p.career[0].name,
    employer:employerOf(p,workplaces[p.workplace].name),wageMinor:p.salary.start,hours:workHours[p.hours].name,site:workplaces[p.workplace].name,minAge:p.minAge}));
}

export async function lockCompany(client:PoolClient,where:'owner'|'id',value:string):Promise<Company|undefined> {
  const {rows:[row]}=await client.query<Company>(
    `SELECT id,owner_id AS "ownerId",name,kind,sector,account_id AS "accountId",balance_minor AS "balanceMinor"
     FROM companies WHERE ${where==='owner'?'owner_id':'id'}=$1 AND closed_at IS NULL${where==='owner'?' AND active':''} FOR UPDATE`,[value]);
  return row;
}

/** What the company has to keep: arrears first, then a few days of wages. Wages already earned are never spent on anything else. */
export async function money(client:PoolClient,company:Pick<Company,'id'|'balanceMinor'>) {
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
    // Income tax is withheld from the wage as it is paid.
    const tax=await incomeTax(client,record.characterId,record.amount);
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[record.characterId,record.amount-tax]);
    await afterWage(client,record.characterId,record.amount-tax);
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
      `SELECT id,title,wage_minor AS "wageMinor",slots,filled,status,hours,site,education,skill,skill_level AS "skillLevel",benefits FROM job_listings WHERE company_id=$1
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
  const {rows}=await client.query<Omit<CompanyApplicant,'competence'|'documents'|'skillLevel'>&{sector:string;characterId:string;skill:string|null}>(
      `SELECT c.sector,l.skill,a.character_id AS "characterId",a.id,a.listing_id AS "listingId",l.title,ch.name,${ageOf('ch.')} AS age,l.wage_minor AS "wageMinor",a.created_at AS "createdAt"
       FROM job_applications a JOIN job_listings l ON l.id=a.listing_id JOIN companies c ON c.id=l.company_id JOIN characters ch ON ch.id=a.character_id
       WHERE l.company_id=$1 AND a.status='pending' ORDER BY a.created_at LIMIT 50`,[companyId]);
  const points=await competences(client,rows.map(row=>row.characterId),rows[0]?.sector);
  const out:CompanyApplicant[]=[];
  for(const {sector:_sector,skill,characterId,...row} of rows) {
    const xp=skill?(await client.query<{xp:number}>('SELECT xp FROM character_skills WHERE character_id=$1 AND skill=$2',[characterId,skill])).rows[0]?.xp??0:0;
    out.push({...row,competence:points.get(characterId)!,documents:await documentsOf(client,characterId),skillLevel:skill?skillLevel(xp):null});
  }
  return out;
}

/** The company a character may run this action in: their own, or their employer's when their department holds the power. */
export async function lockManagedCompany(client:PoolClient,characterId:string,kind:string) {
  const own=await lockCompany(client,'owner',characterId);
  if(own) return own;
  const {rows:[membership]}=await client.query<{companyId:string}>(
    'SELECT company_id AS "companyId" FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[characterId]);
  if(!membership) throw reject('COMPANY_REQUIRED');
  const company=await lockCompany(client,'id',membership.companyId);
  if(!company) throw reject('COMPANY_REQUIRED');
  const {rows:[post]}=await client.query<{department:string;role:string}>(
    'SELECT department,role FROM company_staff WHERE character_id=$1 AND company_id=$2 AND ended_at IS NULL',[characterId,company.id]);
  if(!post||!powersOf(post.department,post.role).includes(kind)) throw reject('COMPANY_FORBIDDEN');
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

type Person={staffId:string;characterId:string;companyId:string;rank:number;role:string;wage:number;age:number;sector:string;auto:boolean;position:string};
async function personOf(client:PoolClient,staffId:string) {
  const {rows:[row]}=await client.query<Person>(
    `SELECT s.id AS "staffId",s.character_id AS "characterId",s.company_id AS "companyId",s.rank,s.role,s.wage_minor AS wage,s.position,${ageOf('ch.')} AS age,c.sector,c.auto_promotions AS auto
     FROM company_staff s JOIN characters ch ON ch.id=s.character_id JOIN companies c ON c.id=s.company_id WHERE s.id=$1`,[staffId]);
  return row;
}
/** The title ladder of one employee, with what the next title still asks for. */
async function careerOf(client:PoolClient,characterId:string,staffId:string|null,age:number,day:number,points?:number):Promise<CompanyCareer> {
  const completedShifts=(await completedCompanyShifts(client,[characterId])).get(characterId)??0, xp=completedShifts*companyCareerRules.xpPerShift, {ranks}=companyCareerRules;
  const person=staffId?await personOf(client,staffId):undefined;
  if(!person) {
    const {rows:[past]}=await client.query<{rank:number}>('SELECT rank FROM company_staff WHERE character_id=$1 ORDER BY hired_at DESC LIMIT 1',[characterId]);
    const level=past?.rank??0;
    return {xp,completedShifts,level,rank:ranks[level].name,badge:null,nextRank:null,criteria:[],performance:0,rating:null,pending:null,last:null,canRequest:false,reviewedToday:false};
  }
  const {rows:marks}=await client.query<{mistakes:number}>('SELECT mistakes FROM company_shifts WHERE staff_id=$1 AND payroll_id IS NOT NULL ORDER BY day DESC LIMIT $2',[staffId,careerRules.shifts]);
  const {rows:[own]}=await client.query<{records:number;rating:number|null;reviewed:boolean;seats:number}>(
    `SELECT (SELECT coalesce(sum(completed_steps),0)::int FROM company_shifts WHERE staff_id=$1) AS records,
       (SELECT avg(score)::float8 FROM (SELECT score FROM staff_reviews WHERE staff_id=$1 ORDER BY day DESC LIMIT 5) r) AS rating,
       EXISTS(SELECT 1 FROM staff_reviews WHERE staff_id=$1 AND day=$2) AS reviewed,
       (SELECT count(*)::int FROM company_staff WHERE company_id=$3 AND ended_at IS NULL AND id<>$1 AND rank=$4) AS seats`,[staffId,day,person.companyId,person.rank+1]);
  const performance=companyPerformance(marks.map(row=>row.mistakes)), rating=own.rating===null?null:Math.round(own.rating*10)/10;
  const criteria=companyCriteria(person.rank,{xp,records:own.records,performance,rating,age,role:person.role,seatsTaken:own.seats,documents:await documentsOf(client,characterId),
    competence:points??await competenceOf(client,characterId,sectorSkills[person.sector as keyof typeof sectorSkills])});
  const {rows:[pending]}=await client.query<{id:string;rank:number}>("SELECT id,to_rank AS rank FROM company_promotions WHERE staff_id=$1 AND status='pending'",[staffId]);
  const {rows:[last]}=await client.query<{rank:number;status:'approved'|'refused';automatic:boolean;day:string}>(
    "SELECT to_rank AS rank,status,automatic,day FROM company_promotions WHERE staff_id=$1 AND status IN ('approved','refused') ORDER BY decided_at DESC LIMIT 1",[staffId]);
  const next=ranks[person.rank+1];
  return {xp,completedShifts,level:person.rank,rank:ranks[person.rank].name,badge:person.role==='director'&&age>=ageRequirements.seniorSpecialist?'Deneyimli yönetici':null,
    nextRank:next?{name:next.name,minXp:next.minXp,mode:next.mode==='auto'&&person.auto?'auto':'employer'}:null,criteria,performance,rating,
    pending:pending?{id:pending.id,name:ranks[pending.rank].name}:null,last:last?{name:ranks[last.rank].name,status:last.status,automatic:last.automatic}:null,
    canRequest:Boolean(next&&!pending&&criteria.every(item=>item.ok)&&!(last?.status==='refused'&&Number(last.day)>=day)),reviewedToday:own.reviewed};
}
/** The title and the raise that comes with it, while the caller holds the company row. */
async function giveTitle(client:PoolClient,person:Person,rank:number) {
  const wage=raisedWage(person.wage);
  await client.query('UPDATE company_staff SET rank=$2,wage_minor=$3 WHERE id=$1',[person.staffId,rank,wage]);
  return wage;
}
const raisedWage=(wage:number)=>Math.max(wage,Math.min(companyRules.wage.maxMinor,Math.round(wage*(1+companyCareerRules.raisePercent/100))));
/** The wage reserve must also cover the raise. */
async function affords(client:PoolClient,company:Company,person:Person) {
  const funds=await money(client,company);
  return company.balanceMinor>=funds.reserveMinor+companyRules.reserveDays*(raisedWage(person.wage)-person.wage);
}
export async function affordsRaise(client:PoolClient,company:Company,more:number) {
  return company.balanceMinor>=(await money(client,company)).reserveMinor+companyRules.reserveDays*more;
}
/** The owner gives the next title without being asked; the criteria stay the same. */
export async function promoteStaff(client:PoolClient,company:Company,staffId:string,owner:string,day:number) {
  const person=(await personOf(client,staffId))!, career=await careerOf(client,person.characterId,staffId,person.age,day);
  if(!career.nextRank) throw reject('PROMOTION_TOP');
  if(career.pending) throw reject('PROMOTION_PENDING');
  if(career.criteria.some(item=>!item.ok)) throw reject('PROMOTION_UNQUALIFIED');
  await refuseRetired(client,person.characterId);
  if(!await affords(client,company,person)) throw reject('RESERVE_LOW');
  const wage=await giveTitle(client,person,person.rank+1);
  await client.query("INSERT INTO company_promotions(staff_id,to_rank,status,day,wage_minor,decided_by,decided_at) VALUES ($1,$2,'approved',$3,$4,$5,clock_timestamp())",[staffId,person.rank+1,day,wage,owner]);
}
/** After a finished shift: titles the company gives by itself, as long as it can pay for them. */
async function autoPromote(client:PoolClient,company:Company,staffId:string,day:number) {
  const person=(await personOf(client,staffId))!;
  if(!person.auto) return;
  const career=await careerOf(client,person.characterId,staffId,person.age,day);
  if(career.nextRank?.mode!=='auto'||career.pending||career.criteria.some(item=>!item.ok)) return;
  if(!await affords(client,company,person)) {
    await client.query("INSERT INTO company_promotions(staff_id,to_rank,status,day) VALUES ($1,$2,'pending',$3)",[staffId,person.rank+1,day]);
    return;
  }
  const wage=await giveTitle(client,person,person.rank+1);
  await client.query("INSERT INTO company_promotions(staff_id,to_rank,automatic,status,day,wage_minor,decided_at) VALUES ($1,$2,true,'approved',$3,$4,clock_timestamp())",[staffId,person.rank+1,day,wage]);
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
    `SELECT l.id,c.id AS "companyId",c.name AS "companyName",l.title,l.wage_minor AS "wageMinor",l.slots-l.filled AS "slotsLeft",l.min_age AS "minAge",
       l.hours,l.site,l.education,l.skill,l.skill_level AS "skillLevel",l.benefits,p.target IS NOT NULL AS featured
     FROM job_listings l JOIN companies c ON c.id=l.company_id LEFT JOIN premium_promotions p ON p.target=l.id AND p.until_at>clock_timestamp()
     WHERE l.status='open' AND l.filled<l.slots AND c.closed_at IS NULL AND c.owner_id<>$1 ORDER BY featured DESC,l.created_at DESC LIMIT 50`,[characterId]);
  const company=await lockCompany(client,'owner',characterId);
  const mine=company?await deskOf(client,company,now):null;
  let management:CompanyManagement|null=null, secondManagement:CompanyManagement|null=null, desk:CompanyState['desk']=null;
  if(employer&&employment) {
    const powers=powersOf(employment.department,employment.role);
    if(powers.length) desk={powers,company:await deskOf(client,employer,now)};
  }
  if(employer&&employment&&employment.role!=='member') {
    const view=async(department:'operations'|'hr'):Promise<CompanyManagement>=>department==='operations'
      ? {department,trade:await tradeState(client,employer.id,gameDayIndex(now)),
        canProduce:(await money(client,employer)).withdrawableMinor>=(await tradeState(client,employer.id,gameDayIndex(now))).batchCostMinor}
      : {department,applicants:await pendingApplicants(client,employer.id),listings:await ownedListings(client,employer.id)};
    // The production and hiring desks; the other departments work from the limited company view in `desk`.
    if(employment.department==='operations'||employment.department==='hr') management=await view(employment.department);
    if(employment.role==='director') {
      if(!management) management=await view('operations');
      secondManagement=await view(management.department==='hr'?'operations':'hr');
    }
  }
  const staffId=employment?.staffId??null;
  const shift=staffId?await openShift(client,staffId):undefined;
  const {rows:[wage]}=await client.query<NonNullable<CompanyState['lastWage']>>(
    `SELECT amount_minor AS "amountMinor",status FROM payroll_records
     WHERE character_id=$1 ORDER BY day DESC,created_at DESC,id DESC LIMIT 1`,[characterId]);
  return {...await marketOf(client,characterId,gameDayIndex(now),company?.id),licenceRateBps:await licenceRateFor(client,characterId,gameDayIndex(now)),
    vehicleTaxBps:await rateOf(client,'vehicle',gameDayIndex(now)),age:me.age,career:await careerOf(client,characterId,staffId,me.age,gameDayIndex(now)),management,secondManagement,desk,employment:employment??null,applications,listings,
    npcListings:npcAds(listings.length,me.age,gameDayIndex(now)),company:mine,
    shift:shift?{id:shift.id,completedSteps:shift.completedSteps,readyAt:shift.readyAt}:null,
    canStartShift:Boolean(staffId&&!shift&&await dayAvailable(client,staffId,gameDayIndex(now))),lastWage:wage??null};
}

/** A company's books, people and business as its owner — or, limited by powers, a manager — sees them. */
async function deskOf(client:PoolClient,company:Company,now:number):Promise<NonNullable<CompanyState['company']>> {
  const funds=await money(client,company);
  const own=await ownedListings(client,company.id);
  const applicants=await pendingApplicants(client,company.id);
  const {rows:staff}=await client.query<Omit<NonNullable<CompanyState['company']>['staff'][number],'career'|'competence'|'promotable'>&{characterId:string;age:number}>(
    `SELECT ${ageOf('ch.')} AS age,s.id,s.character_id AS "characterId",ch.name,s.position,s.department,s.role,s.wage_minor AS "wageMinor",s.hired_at AS "hiredAt",s.unit_id AS "unitId"
     FROM company_staff s JOIN characters ch ON ch.id=s.character_id WHERE s.company_id=$1 AND s.ended_at IS NULL ORDER BY s.hired_at`,[company.id]);
  const {rows:payroll}=await client.query<NonNullable<CompanyState['company']>['payroll'][number]>(
    `SELECT p.id,ch.name,p.day::int,p.amount_minor AS "amountMinor",p.status FROM payroll_records p
     JOIN characters ch ON ch.id=p.character_id WHERE p.company_id=$1 ORDER BY p.day DESC,p.created_at DESC LIMIT 12`,[company.id]);
  const trade=await tradeState(client,company.id,gameDayIndex(now));
  const {rows:[settings]}=await client.query<{auto:boolean}>('SELECT auto_promotions AS auto FROM companies WHERE id=$1',[company.id]);
  const points=await competences(client,staff.map(item=>item.characterId),company.sector);
  const people:NonNullable<CompanyState['company']>['staff']=[];
  for(const {characterId:person,age,...item} of staff) {
    const career=await careerOf(client,person,item.id,age,gameDayIndex(now),points.get(person));
    people.push({...item,competence:points.get(person)!,career,promotable:Boolean(career.nextRank&&!career.pending&&career.criteria.every(entry=>entry.ok))});
  }
  return {trade,business:await businessOf(client,company,gameDayIndex(now)),autoPromotions:settings.auto,id:company.id,name:company.name,kind:company.kind,sector:company.sector,balanceMinor:company.balanceMinor,...funds,
    listings:own,applicants,staff:people,payroll};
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
    // No unpaid work: what others have under way and this shift must be payable.
    const {rows:[open]}=await client.query<{wages:string}>('SELECT coalesce(sum(s.wage_minor),0) AS wages FROM company_shifts w JOIN company_staff s ON s.id=w.staff_id WHERE s.company_id=$1 AND s.ended_at IS NULL AND w.payroll_id IS NULL',[company.id]);
    if(company.balanceMinor<(await money(client,company)).arrearsMinor+Number(open.wages)+staff.wage) throw reject('COMPANY_CANNOT_PAY');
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
  if(companyShiftRules.tasks[body.step].folder!==body.choice) throw new WrongFolder(shift.id);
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
  await autoPromote(client,company,staff.id,gameDayIndex(now));
}

async function refuseRetired(client:PoolClient,id:string) {
  const {rowCount}=await client.query('SELECT 1 FROM characters WHERE id=$1 AND retired_at IS NOT NULL',[id]);
  if(rowCount) throw reject('RETIRED');
}

async function perform(client:PoolClient,character:{id:string;name:string;age:number},body:CompanyAction,now:number):Promise<void> {
  const id=character.id;
  if(await manage(client,character,body,now)) return;
  switch(body.kind) {
    case 'produce_goods': case 'sell_goods':
      await trade(client,await lockManagedCompany(client,id,body.kind),body.kind,gameDayIndex(now));
      return gainExperience(client,id,body.kind==='produce_goods'?'produce':'sell');
    case 'start_shift': case 'work_shift':
      return workShift(client,id,body,now);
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
      const day=gameDayIndex(now);
      await collectCorporateTax(client,company,day-1);
      const funds=await money(client,company);
      if(body.amountMinor>funds.withdrawableMinor-await reserveCorporateTax(client,company,day)) throw reject('RESERVE_REQUIRED');
      await transfer(client,'wallet:'+id,company.accountId,body.amountMinor,'company_withdrawal');
      await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[id,body.amountMinor]);
      await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,body.amountMinor]);
      return;
    }
    case 'post_listing': {
      const company=await lockManagedCompany(client,id,body.kind);
      const title=clean(body.title);
      if(!validName(title)) throw reject('INVALID_TITLE',400);
      const {rows:[open]}=await client.query<{count:string}>("SELECT count(*) FROM job_listings WHERE company_id=$1 AND status='open'",[company.id]);
      if(Number(open.count)>=companyRules.maxListings) throw reject('LISTING_LIMIT');
      const skill=body.skill??null, skillLevelNeeded=body.skillLevel??null;
      if((skill===null)!==(skillLevelNeeded===null)) throw reject('LISTING_SKILL',400);
      // The place of work is one the company has; without one the advert names the main site.
      const {rows:places}=await client.query<{site:string;main:boolean}>('SELECT site,main FROM company_sites WHERE company_id=$1',[company.id]);
      const site=body.site??places.find(item=>item.main)?.site??null;
      if(site!==null&&!places.some(item=>item.site===site)) throw reject('COMPANY_SITE');
      await client.query('INSERT INTO job_listings(company_id,title,wage_minor,slots,min_age,hours,site,education,skill,skill_level,benefits) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
        [company.id,title,body.wageMinor,body.slots,companyRules.adultSectors.includes(company.sector)?ageRequirements.adultWork:companyRules.listingMinAge,
          body.hours??'morning',site,body.education??null,skill,skillLevelNeeded,body.benefits??[]]);
      await gainExperience(client,id,'post_listing');
      return;
    }
    case 'close_listing': {
      const company=await lockManagedCompany(client,id,body.kind);
      const {rowCount}=await client.query("UPDATE job_listings SET status='closed' WHERE id=$1 AND company_id=$2 AND status='open'",[body.listingId,company.id]);
      if(!rowCount) throw reject('LISTING_MISSING');
      await client.query("UPDATE job_applications SET status='rejected',decided_at=clock_timestamp() WHERE listing_id=$1 AND status='pending'",[body.listingId]);
      return;
    }
    case 'apply': {
      const {rows:[listing]}=await client.query<{companyId:string;owner:string;minAge:number;sector:string;education:string|null;skill:string|null;skillLevel:number|null}>(
        `SELECT l.company_id AS "companyId",c.owner_id AS owner,c.sector,l.min_age AS "minAge",l.education,l.skill,l.skill_level AS "skillLevel" FROM job_listings l JOIN companies c ON c.id=l.company_id
         WHERE l.id=$1 AND l.status='open' AND l.filled<l.slots AND c.closed_at IS NULL`,[body.listingId]);
      if(!listing) throw reject('LISTING_MISSING');
      if(listing.owner===id) throw reject('OWN_COMPANY');
      if(character.age<Math.max(listing.minAge,companyRules.adultSectors.includes(listing.sector)?ageRequirements.adultWork:0)) throw reject('TOO_YOUNG');
      await refuseRetired(client,id);
      // The advert's paper and skill are checked here; the company still decides on everyone who meets them.
      if(listing.education&&!(await documentsOf(client,id)).includes(listing.education)) throw reject('LISTING_EDUCATION');
      if(listing.skill) {
        const {rows:[row]}=await client.query<{xp:number}>('SELECT xp FROM character_skills WHERE character_id=$1 AND skill=$2',[id,listing.skill]);
        if(skillLevel(row?.xp??0)<listing.skillLevel!) throw reject('LISTING_SKILL');
      }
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
      const company=await lockManagedCompany(client,id,body.kind);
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
      if(Number(count.count)>=formOf(company.kind).staff) throw reject('STAFF_LIMIT');
      await settlePayroll(client,company);
      const funds=await money(client,company);
      // Guarantee: wages for the first days must already be in the company account.
      if(company.balanceMinor<funds.reserveMinor+companyRules.reserveDays*application.wage) throw reject('RESERVE_LOW');
      await client.query(
        `INSERT INTO company_staff(company_id,character_id,listing_id,position,wage_minor,last_paid_day,rank)
         VALUES ($1,$2,$3,$4,$5,$6,coalesce((SELECT least(rank,$7) FROM company_staff WHERE character_id=$2 ORDER BY hired_at DESC LIMIT 1),0))`,
        [company.id,application.characterId,application.listingId,application.title,application.wage,gameDayIndex(now),companyCareerRules.carriedRank]);
      await client.query('UPDATE job_listings SET filled=filled+1,status=CASE WHEN filled+1>=slots THEN $2 ELSE status END WHERE id=$1',[application.listingId,'closed']);
      await client.query("UPDATE job_applications SET status='hired',decided_at=clock_timestamp() WHERE id=$1",[body.applicationId]);
      // §37: a player takes over from an NPC worker.
      await client.query('DELETE FROM npc_workers WHERE id=(SELECT id FROM npc_workers WHERE company_id=$1 ORDER BY paid_until LIMIT 1)',[company.id]);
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
        'UPDATE company_staff SET unit_id=CASE WHEN department=$3 THEN unit_id END,department=$3,role=$4 WHERE id=$1 AND company_id=$2 AND ended_at IS NULL',
        [body.staffId,company.id,body.department,body.role]);
      if(!rowCount) throw reject('STAFF_MISSING');
      // A title above the post does not outlive it.
      const top=body.role==='director'?8:body.role==='lead'?5:3;
      await client.query('UPDATE company_staff SET rank=least(rank,$2) WHERE id=$1',[body.staffId,top]);
      if(body.role!==person.role) await client.query("UPDATE company_promotions SET status='withdrawn',decided_at=clock_timestamp() WHERE staff_id=$1 AND status='pending'",[body.staffId]);
      if(person.role!==body.role||person.department!==body.department) await gainExperience(client,id,'assign');
      return;
    }
    case 'set_auto_promotions': {
      const company=await lockCompany(client,'owner',id);
      if(!company) throw reject('COMPANY_REQUIRED');
      await client.query('UPDATE companies SET auto_promotions=$2 WHERE id=$1',[company.id,body.enabled]);
      return;
    }
    case 'review_staff': {
      const company=await lockCompany(client,'owner',id);
      if(!company) throw reject('COMPANY_REQUIRED');
      const {rowCount}=await client.query('SELECT 1 FROM company_staff WHERE id=$1 AND company_id=$2 AND ended_at IS NULL',[body.staffId,company.id]);
      if(!rowCount) throw reject('STAFF_MISSING');
      // A mark needs work to judge.
      if(!(await client.query('SELECT 1 FROM company_shifts WHERE staff_id=$1 AND payroll_id IS NOT NULL',[body.staffId])).rowCount) throw reject('REVIEW_NO_WORK');
      await client.query('INSERT INTO staff_reviews(staff_id,reviewer_id,day,score) VALUES ($1,$2,$3,$4)',[body.staffId,id,gameDayIndex(now),body.score]);
      return;
    }
    case 'request_promotion': case 'withdraw_promotion': {
      const {rows:[job]}=await client.query<{id:string;companyId:string}>('SELECT id,company_id AS "companyId" FROM company_staff WHERE character_id=$1 AND ended_at IS NULL',[id]);
      if(!job||!await lockCompany(client,'id',job.companyId)) throw reject('NOT_EMPLOYED');
      if(body.kind==='withdraw_promotion') {
        await client.query("UPDATE company_promotions SET status='withdrawn',decided_at=clock_timestamp() WHERE staff_id=$1 AND status='pending'",[job.id]);
        return;
      }
      await refuseRetired(client,id);
      const day=gameDayIndex(now), career=await careerOf(client,id,job.id,character.age,day);
      if(!career.nextRank) throw reject('PROMOTION_TOP');
      if(career.pending) throw reject('PROMOTION_PENDING');
      if(career.criteria.some(item=>!item.ok)) throw reject('PROMOTION_UNQUALIFIED');
      if(!career.canRequest) throw reject('PROMOTION_TOMORROW');
      await client.query("INSERT INTO company_promotions(staff_id,to_rank,status,day) VALUES ($1,$2,'pending',$3)",[job.id,career.level+1,day]);
      return;
    }
    case 'decide_promotion': {
      const company=await lockCompany(client,'owner',id);
      if(!company) throw reject('COMPANY_REQUIRED');
      const {rows:[ask]}=await client.query<{staffId:string;rank:number}>(
        `SELECT p.staff_id AS "staffId",p.to_rank AS rank FROM company_promotions p JOIN company_staff s ON s.id=p.staff_id
         WHERE p.id=$1 AND s.company_id=$2 AND s.ended_at IS NULL AND p.status='pending' FOR UPDATE OF p`,[body.promotionId,company.id]);
      if(!ask) throw reject('PROMOTION_MISSING');
      const day=gameDayIndex(now), person=(await personOf(client,ask.staffId))!;
      let wage:number|null=null;
      if(body.decision==='approve') {
        const career=await careerOf(client,person.characterId,ask.staffId,person.age,day);
        if(career.level+1!==ask.rank||career.criteria.some(item=>!item.ok)) throw reject('PROMOTION_UNQUALIFIED');
        await settlePayroll(client,company);
        if(!await affords(client,company,person)) throw reject('RESERVE_LOW');
        wage=await giveTitle(client,person,ask.rank);
      }
      await client.query('UPDATE company_promotions SET status=$2,day=$3,wage_minor=$4,decided_by=$5,decided_at=clock_timestamp() WHERE id=$1',
        [body.promotionId,body.decision==='approve'?'approved':'refused',day,wage,id]);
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
      if(error instanceof WrongFolder) await db.query('UPDATE company_shifts SET mistakes=mistakes+1 WHERE id=$1 AND payroll_id IS NULL',[error.shift]);
      if(error instanceof Rejected) return reply.code(error.status).send({code:error.code});
      // A race on one of the uniqueness rules (same name, second company, second job) is an ordinary refusal.
      const violation=error as {code?:string;constraint?:string};
      if(violation.code==='23505') {
        if(violation.constraint==='staff_reviews_staff_id_day_key') return reply.code(409).send({code:'REVIEW_DONE'});
        const code=violation.constraint==='companies_name_open'?'NAME_TAKEN':violation.constraint==='companies_one_per_owner'?'COMPANY_EXISTS'
          :violation.constraint==='company_staff_one_job'?'ALREADY_EMPLOYED':'ACTION_CONFLICT';
        return reply.code(409).send({code});
      }
      throw error;
    }
  });

  const timer=setInterval(()=>{void payrollSweep(db).then(()=>businessSweep(db)).catch(error=>api.log.error(error,'Payroll pass failed'));},companyRules.sweepSeconds*1000);
  timer.unref();
  api.addHook('onClose',async()=>{clearInterval(timer);});
}
