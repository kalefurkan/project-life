import {incomeTax} from './fiscal.ts';
import {randomInt} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {passiveWork as passiveWorkRules,careerCriteria,careerRules,performanceOf,ratingOf,type CareerFacts,type ShiftRecord,shiftRules,shiftOf,shiftsOf,miniOf,employerOf,ageRequirements,competence,dayPay,lacking,militaryRetirement,onTrack,tracksOpen,needRules,pensionRules,switchedOff,presenceRules,professionRules,professions,skillGains,skillRules,skills,workHours,type Profession,type SkillId} from '@life/game-config';
import type {ShiftState,WorkCommand,WorkState,Zone} from '@life/shared';
import {distance,isOutdoor,spotOf,workplaces} from '@life/world-system';
import {ageSql} from './age.ts';
import {documentsOf} from './documents.ts';
import {hoodsForWork,hoodsOf} from './hoods.ts';
import {originOf} from './location.ts';
import {afterWage} from './finance.ts';
import {transfer} from './ledger.ts';
import {makeMini,solves,type MiniTask} from './minis.ts';
import {lockState} from './life.ts';
import {motivatedXp,unfitForWork,workEffects} from './needs.ts';
import {boostedXp} from './premium.ts';
import {presenceBus} from './presence-bus.ts';
import {seats} from './seats.ts';
import {gainSkills,levelsOf,skillXp} from './skills.ts';
import {transaction} from './transaction.ts';
import {detainedUntil} from './police.ts';
import {arenaBusy} from './arena.ts';

class Refused extends Error {
  code:string;
  constructor(code:string) {super(code);this.code=code;}
}
const id={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
const shift={type:'string',maxLength:12};
const only=(kind:string[],extra:Record<string,unknown>,optional:string[]=[])=>({type:'object',additionalProperties:false,required:['kind',...Object.keys(extra).filter(key=>!optional.includes(key))],properties:{kind:{enum:kind},...extra}});
const schema={oneOf:[
  only(['apply'],{profession:{enum:Object.keys(professions)},shift},['shift']),
  only(['set_shift'],{shift}),
  only(['switch_track'],{track:{enum:['officer','nco','enlisted']}}),
  only(['resign','start_shift','end_shift','take_leave','start_duty','promote','withdraw_promotion'],{}),
  only(['do_step'],{id,step:{type:'integer',minimum:0,maximum:20},answer:{type:'array',maxItems:40,items:{type:'integer',minimum:0,maximum:1000}}},['answer']),
  only(['cancel_duty','open_mini'],{id}),
]};
type Db=Pick<PoolClient,'query'>;
type Job={id:string;profession:string;hiredAt:string;salaryMinor:number|null;shift:string|null;bonusPercent:number;leaveDays:number};
type Open={id:string;employmentId:string;startDay:number;endDay:number;markDay:number;worked:number;duties:number;failed:number;flags:number;passive:number};
type Progress={xp:number;tasks:number;rank:number;track:string|null};
type Duty={id:string;profession:string;task:number;step:number;readyAt:string;ready:boolean;shiftId:string|null;mini:MiniTask|null;miniMs:number|null;tries:number};
const skillName=(skill:SkillId)=>skills[skill].name;

async function progressOf(client:Db,character:string):Promise<Record<string,Progress>> {
  const {rows}=await client.query<Progress&{profession:string}>('SELECT profession,xp,tasks,rank,track FROM profession_progress WHERE character_id=$1',[character]);
  return Object.fromEntries(rows.map(({profession,...row})=>[profession,row]));
}
async function profile(client:Db,character:string) {
  const {rows:[me]}=await client.query<{age:number;retired:boolean;veteran:boolean;hour:number;day:number;now:number;year:number;name:string}>(
    `SELECT ${ageSql} AS age,retired_at IS NOT NULL AS retired,officer_retired_at IS NOT NULL AS veteran,(game_days_now()-floor(game_days_now()))*24 AS hour,floor(game_days_now())::float8 AS day,game_days_now() AS now,floor(game_years_now())::float8 AS year,name FROM characters WHERE id=$1`,[character]);
  const progress=await progressOf(client,character), level=levelsOf(await skillXp(client,character));
  return {...me,progress,level,documents:await documentsOf(client,character),xp:Object.fromEntries(Object.entries(progress).map(([key,row])=>[key,row.xp]))};
}
type Profile=Awaited<ReturnType<typeof profile>>;
/** A retired officer enters a security profession without its papers (§26). */
const gateFor=(p:Profession,veteran:boolean):Profession=>veteran&&militaryRetirement.civilian.includes(p.id)?{...p,education:[],certificates:[]}:p;
export async function employmentOf(client:Db,character:string) {
  const {rows:[row]}=await client.query<Job>('SELECT id,profession,hired_at AS "hiredAt",salary_minor AS "salaryMinor",shift,bonus_percent AS "bonusPercent",leave_days AS "leaveDays" FROM profession_employments WHERE character_id=$1 AND ended_at IS NULL',[character]);
  return row&&professions[row.profession]?row:undefined;
}
async function dutyOf(client:Db,character:string) {
  const {rows:[row]}=await client.query<Duty>(
    `SELECT id,profession,task,step,ready_at AS "readyAt",ready_at<=clock_timestamp() AS ready,shift_id AS "shiftId",mini,tries,extract(epoch FROM clock_timestamp()-mini_at)::float8*1000 AS "miniMs" FROM profession_duties
     WHERE character_id=$1 AND completed_at IS NULL AND cancelled_at IS NULL`,[character]);
  return row;
}
export async function openShift(client:Db,character:string) {
  const {rows:[row]}=await client.query<Open>(`SELECT id,employment_id AS "employmentId",start_day AS "startDay",end_day AS "endDay",mark_day AS "markDay",worked_hours AS worked,duties,failed,flags,passive_hours::float8 AS passive
    FROM work_shifts WHERE character_id=$1 AND ended_at IS NULL`,[character]);
  return row;
}
/** A duty done outside the duty board (a barracks duty, a police incident) counts for the open shift like any other: hours, pay and bonus. */
export async function creditShift(client:Db,character:string) {
  const open=await openShift(client,character);
  if(!open) return;
  const {rows:[{now}]}=await client.query<{now:number}>('SELECT game_days_now()::float8 AS now');
  await client.query('UPDATE work_shifts SET duties=duties+1,worked_hours=worked_hours+$2,mark_day=$3 WHERE id=$1',[open.id,credit(open,now),now]);
}
/** Nobody works two jobs at the same moment: an open shift keeps the other work closed. */
export async function hasOpenDuty(client:Db,character:string) {
  const open=await openShift(client,character);
  if(!open) return Boolean(await dutyOf(client,character));
  const {rows:[{now}]}=await client.query<{now:number}>('SELECT game_days_now() AS now');
  return now<open.endDay;
}
/** Work since the last mark counts only while the player keeps taking duties. */
const credit=(open:Open,now:number)=>Math.max(0,Math.min(shiftRules.hours-open.worked,shiftRules.windowHours,(Math.min(now,open.endDay)-open.markDay)*24));
/** Closes the shift and pays for the hours worked, as the contract says. */
async function settle(client:PoolClient,character:string,open:Open,job:Job,state:{balanceMinor:number;bankBalanceMinor:number;motivation:number},now:number,reason:'done'|'left'|'review') {
  const p=professions[job.profession], worked=reason!=='review'&&open.duties?Math.min(shiftRules.hours,open.worked+credit(open,now)):open.worked;
  const passive=reason==='review'?0:Math.min(shiftRules.hours-worked,open.passive);
  const pay=Math.round((job.salaryMinor??p.salary.start)*(worked+passive)/shiftRules.hours);
  const bonus=reason!=='review'&&worked>=shiftRules.bonusHours&&open.duties>=shiftRules.bonusDuties&&!open.failed&&!open.flags&&state.motivation>=professionRules.lowMotivation?Math.round(pay*job.bonusPercent/100):0;
  if(state.balanceMinor+state.bankBalanceMinor+pay+bonus>2_000_000_000) throw new Refused('WALLET_LIMIT');
  const paid=pay+bonus>0?await transfer(client,'wallet:'+character,'treasury',pay+bonus,'profession_work'):null;
  const tax=await incomeTax(client,character,pay+bonus);
  if(paid) await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[character,pay+bonus-tax]);
  if(paid) await afterWage(client,character,pay+bonus-tax);
  await client.query('UPDATE profession_duties SET cancelled_at=clock_timestamp() WHERE shift_id=$1 AND completed_at IS NULL AND cancelled_at IS NULL',[open.id]);
  await client.query('UPDATE work_shifts SET ended_at=clock_timestamp(),end_reason=$2,worked_hours=$3,pay_minor=$4,bonus_minor=$5,transfer_id=$6 WHERE id=$1',[open.id,reason,worked,pay,bonus,paid]);
  await client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[character]);
}
/**
 * Passive work: called every minute for the characters that are online. Whoever stands at the workplace of an open shift earns a share of the
 * hourly pay for the time, without duties. Offline time never counts, and one step is short so that a reconnect cannot add a long gap.
 */
export async function passiveWork(db:Pick<Pool,'query'>,characters:string[]) {
  if(!characters.length) return;
  const {rows}=await db.query<{id:string;character:string;profession:string;mark:number|null;now:number;worked:number;passive:number;endDay:number}>(
    `SELECT s.id,s.character_id AS character,e.profession,s.passive_mark_day AS mark,game_days_now()::float8 AS now,s.worked_hours::float8 AS worked,s.passive_hours::float8 AS passive,s.end_day AS "endDay"
     FROM work_shifts s JOIN profession_employments e ON e.id=s.employment_id WHERE s.ended_at IS NULL AND s.character_id=ANY($1::uuid[])`,[characters]);
  for(const row of rows) {
    const p=professions[row.profession];
    if(!p||row.now>=row.endDay) continue;
    const here=await hereOf(db,row.character);
    if(!atWork(p,here)) {await db.query('UPDATE work_shifts SET passive_mark_day=NULL WHERE id=$1',[row.id]);continue;}
    if(row.mark===null) {await db.query('UPDATE work_shifts SET passive_mark_day=$2 WHERE id=$1',[row.id,row.now]);continue;}
    const hours=Math.min(passiveWorkRules.stepHours,Math.max(0,(row.now-row.mark)*24))*passiveWorkRules.factor, room=Math.max(0,shiftRules.hours-row.worked-row.passive);
    await db.query('UPDATE work_shifts SET passive_hours=passive_hours+$2,passive_mark_day=$3 WHERE id=$1',[row.id,Math.min(hours,room),row.now]);
  }
}
/** A shift whose time is over closes by itself the next time anything about work is asked. */
async function settleDue(client:PoolClient,character:string) {
  const open=await openShift(client,character);
  if(!open) return;
  const state=await lockState(client,character);
  const current=await openShift(client,character), {rows:[{now}]}=await client.query<{now:number}>('SELECT game_days_now() AS now');
  if(!current||now<current.endDay) return;
  const job=await employmentOf(client,character);
  if(job) await settle(client,character,current,job,state,now,'done').catch(error=>{if(!(error instanceof Refused)) throw error;});
}
const doneToday=async(client:Db,character:string,day:number)=>(await client.query<{n:number}>(
  'SELECT count(*)::int AS n FROM profession_duties WHERE character_id=$1 AND day=$2 AND completed_at IS NOT NULL',[character,day])).rows[0].n;

/** Whether the character holds a post that carries this power. Retired people hold none. */
export async function hasAuthority(client:Db,character:string,authority:string) {
  const job=await employmentOf(client,character);
  if(!job) return false;
  const {rows:[row]}=await client.query<{rank:number;track:string|null}>('SELECT rank,track FROM profession_progress WHERE character_id=$1 AND profession=$2',[character,job.profession]);
  const p=onTrack(professions[job.profession],row?.track);
  if(!p.authorities.includes(authority)) return false;
  const need=p.authorityRanks[authority]??0;
  return !need||(row?.rank??0)>=need;
}
/** The uniform shown to others while a duty is open. */
export async function uniformOf(client:Db,character:string) {
  const [open,job]=[await openShift(client,character),await employmentOf(client,character)];
  return open&&job?'uniform:'+professions[job.profession].uniform:undefined;
}
/** Retirement terms come from the professions served long enough: an earlier age and a better pension. */
export async function retirementTerms(client:Db,character:string) {
  const all=await progressOf(client,character), served=Object.entries(all).filter(([key,row])=>professions[key]&&row.tasks>=professions[key].retirement.tasks).map(([key])=>professions[key].retirement);
  // A colonel who served long enough may leave at any age, with a better pension (§26).
  const army=all.soldier, colonel=Boolean(army&&army.track==='officer'&&army.rank>=militaryRetirement.colonelRank&&army.tasks>=militaryRetirement.colonelTasks);
  if(colonel) served.push({age:0,tasks:0,dailyMinor:professions.soldier.retirement.dailyMinor*militaryRetirement.pensionFactor});
  return {age:Math.min(ageRequirements.retirement,...served.map(item=>item.age)),dailyMinor:Math.max(pensionRules.dailyMinor,...served.map(item=>item.dailyMinor)),colonel};
}
/** Being without work, employed, self-employed, a founder or an employer. */
async function statusesOf(client:Db,character:string,retired:boolean,job:string|undefined) {
  const {rows:[row]}=await client.query<{owner:boolean;employer:boolean;staff:boolean}>(
    `SELECT EXISTS(SELECT 1 FROM companies WHERE owner_id=$1 AND closed_at IS NULL) AS owner,
     EXISTS(SELECT 1 FROM companies c JOIN company_staff s ON s.company_id=c.id WHERE c.owner_id=$1 AND c.closed_at IS NULL AND s.ended_at IS NULL) AS employer,
     EXISTS(SELECT 1 FROM company_staff WHERE character_id=$1 AND ended_at IS NULL) AS staff`,[character]);
  const list=[...(retired?['retired']:[]),...(row.owner?['founder']:[]),...(row.employer?['employer']:[]),
    ...(job&&professions[job].selfEmployed?['selfEmployed']:[]),...(job&&!professions[job].selfEmployed||row.staff?['employee']:[])];
  return list.length?list:['unemployed'];
}
/** What the career of one profession looks like right now. The last shifts are the record the employer judges by. */
async function careerFacts(client:Db,character:string,p:Profession,row:Progress,points:number,me:Profile):Promise<CareerFacts> {
  const {rows:all}=await client.query<ShiftRecord>(
    `SELECT s.worked_hours AS worked,s.duties,s.failed,s.flags,s.end_reason AS reason FROM work_shifts s JOIN profession_employments e ON e.id=s.employment_id
     WHERE s.character_id=$1 AND e.profession=$2 AND s.kind='work' AND s.ended_at IS NOT NULL ORDER BY s.ended_at DESC`,[character,p.id]);
  const recent=all.slice(0,careerRules.shifts);
  const {rows:[seat]}=await client.query<{workers:number;n:number}>(
    `SELECT count(*)::int AS workers,(count(*) FILTER (WHERE g.rank=$3))::int AS n FROM profession_employments e JOIN profession_progress g ON g.character_id=e.character_id AND g.profession=e.profession
     WHERE e.profession=$1 AND e.ended_at IS NULL AND e.character_id<>$2 AND EXISTS(SELECT 1 FROM work_shifts s WHERE s.employment_id=e.id AND s.day>$4)`,[p.id,character,row.rank+1,me.day-careerRules.idleDays]);
  const {rows:[company]}=await client.query<{sector:string;kind:string;staff:number}>(
    `SELECT sector,kind,(SELECT count(*)::int FROM company_staff WHERE company_id=c.id AND ended_at IS NULL) AS staff FROM companies c WHERE owner_id=$1 AND closed_at IS NULL AND active`,[character]);
  return {xp:row.xp,tasks:row.tasks,competence:points,performance:performanceOf(recent),rating:ratingOf(recent),shifts:all.length,seatsTaken:seat.n,workers:seat.workers,documents:me.documents,level:me.level,xpOf:me.xp,
    company:company?{sector:company.sector,limited:company.kind!=='sole',staff:company.staff}:null};
}
const unmet=(p:Profession,rank:number,facts:CareerFacts)=>careerCriteria(p,rank,facts,skillName).filter(item=>!item.ok);
async function raise(client:Db,character:string,job:Job,p:Profession,rank:number,points:number) {
  await client.query('UPDATE profession_progress SET rank=$3 WHERE character_id=$1 AND profession=$2',[character,p.id,rank]);
  // A promotion renews the contract with the pay of the new position.
  await client.query('UPDATE profession_employments SET salary_minor=greatest(coalesce(salary_minor,0),$2) WHERE id=$1',[job.id,dayPay(p,rank,points,100)]);
  await client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[character]);
}
/** The employer's answers that are due, and the titles that come by themselves. Runs before anything about work is read. */
async function settleCareer(client:PoolClient,character:string) {
  const first=await employmentOf(client,character);
  if(!first) return;
  await lockState(client,character);
  const job=await employmentOf(client,character);
  if(!job) return;
  let me=await profile(client,character), row=me.progress[job.profession]??none;
  const p=onTrack(professions[job.profession],row.track);
  if(me.retired) return;
  const points=competence(p.weights,me.level);
  const {rows:[ask]}=await client.query<{id:string;rank:number}>("SELECT id,to_rank AS rank FROM profession_promotions WHERE character_id=$1 AND status='pending' AND employment_id=$2 AND answer_day<=game_days_now()",[character,job.id]);
  if(ask) {
    // One answer at a time per profession, so the last seat is never given twice.
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['career:'+p.id]);
    const facts=await careerFacts(client,character,p,row,points,me), gaps=ask.rank===row.rank+1?unmet(p,row.rank,facts).map(item=>item.name):['Unvan değişti'];
    await client.query("UPDATE profession_promotions SET status=$2,reason=$3,performance=$4,rating=$5,decided_at=clock_timestamp() WHERE id=$1",
      [ask.id,gaps.length?'refused':'approved',gaps.join(', ')||null,facts.performance,facts.rating]);
    if(!gaps.length) await raise(client,character,job,p,ask.rank,points);
  }
  if(await openShift(client,character)) return;
  for(;;) {
    me=await profile(client,character);row=me.progress[p.id]??none;
    const next=p.career[row.rank+1];
    if(!next||next.mode==='employer') return;
    const facts=await careerFacts(client,character,p,row,points,me);
    if(unmet(p,row.rank,facts).length) return;
    await client.query(`INSERT INTO profession_promotions(character_id,employment_id,profession,to_rank,mode,status,performance,rating,decided_at) VALUES ($1,$2,$3,$4,$5,'approved',$6,$7,clock_timestamp())`,
      [character,job.id,p.id,row.rank+1,next.mode,facts.performance,facts.rating]);
    await raise(client,character,job,p,row.rank+1,points);
  }
}
const none:Progress={xp:0,tasks:0,rank:0,track:null};

async function dutyView(client:Db,character:string,duty:Duty) {
  const p=professions[duty.profession], task=p.duties[duty.task], step=task.steps[duty.step];
  const {zone,spot}=spotOf(p.workplace,step.spot,await originOf(client,character));
  return {id:duty.id,profession:duty.profession,task:duty.task,step:duty.step,readyAt:duty.readyAt,mini:duty.mini?.view??null,tries:duty.tries,
    name:task.name,label:step.label,stepCount:task.steps.length,ready:duty.ready,hasMini:Boolean(miniFor(p,duty.task,duty.step)),zone:zone as string,x:spot.stand.x,z:spot.stand.z};
}
async function workState(client:PoolClient,character:string):Promise<WorkState> {
  const me=await profile(client,character), job=await employmentOf(client,character), duty=await dutyOf(client,character), open=await openShift(client,character);
  const {rows:[receipt]}=await client.query<NonNullable<WorkState['receipt']>>(
    `SELECT s.id,e.profession,s.worked_hours AS hours,s.duties,s.pay_minor AS "payMinor",s.bonus_minor AS "bonusMinor",s.end_reason AS reason,s.ended_at AS "endedAt"
     FROM work_shifts s JOIN profession_employments e ON e.id=s.employment_id WHERE s.character_id=$1 AND s.ended_at IS NOT NULL ORDER BY s.ended_at DESC LIMIT 1`,[character]);
  const {rows:[lastDuty]}=await client.query<NonNullable<WorkState['lastDuty']>>(
    'SELECT id,xp_awarded AS xp,completed_at IS NOT NULL AS passed FROM profession_duties WHERE character_id=$1 AND (completed_at IS NOT NULL OR cancelled_at IS NOT NULL) ORDER BY greatest(completed_at,cancelled_at) DESC LIMIT 1',[character]);
  const {rows:[today]}=await client.query<{kind:string}>('SELECT kind FROM work_shifts WHERE character_id=$1 AND day=$2',[character,me.day]);
  const {rows:[calendar]}=await client.query<{minutes:number}>('SELECT real_minutes_per_day AS minutes FROM game_calendar');
  const row=job?me.progress[job.profession]??none:none, p=job&&onTrack(professions[job.profession],row.track), points=p?competence(p.weights,me.level):0;
  const {rows:[{used,worked}]}=job?await client.query<{used:number;worked:number}>(
    "SELECT count(*) FILTER (WHERE kind='leave' AND year=$2)::int AS used,count(*) FILTER (WHERE kind='work' AND worked_hours>=$3)::int AS worked FROM work_shifts WHERE employment_id=$1",[job.id,me.year,shiftRules.hours/2]):{rows:[{used:0,worked:0}]};
  const facts=p?await careerFacts(client,character,p,row,points,me):null, criteria=p&&facts?careerCriteria(p,row.rank,facts,skillName):[];
  const real=(day:number)=>new Date(Date.now()+(day-me.now)*calendar.minutes*60_000).toISOString();
  const shift:ShiftState|null=open?{id:open.id,startHour:open.startDay%1*24,endHour:(open.endDay-Math.floor(open.startDay))*24,worked:open.worked,duties:open.duties,failed:open.failed,flags:open.flags,passiveHours:open.passive,
    nextDutyAt:open.duties+open.failed?real(open.markDay+shiftRules.gapHours/24):null,attendUntil:real(Math.min(open.endDay,open.markDay+shiftRules.windowHours/24))}:null;
  const {rows:[ask]}=job?await client.query<{id:string;rank:number;day:number}>("SELECT id,to_rank AS rank,answer_day AS day FROM profession_promotions WHERE employment_id=$1 AND status='pending'",[job.id]):{rows:[]};
  const {rows:[last]}=job?await client.query<{id:string;rank:number;status:'approved'|'refused';mode:string;reason:string|null;at:string}>(
    "SELECT id,to_rank AS rank,status,mode,reason,decided_at AS at FROM profession_promotions WHERE character_id=$1 AND profession=$2 AND status IN ('approved','refused') ORDER BY decided_at DESC LIMIT 1",[character,job.profession]):{rows:[]};
  const career=p&&facts?{rank:row.rank,mode:p.career[row.rank+1]?.mode??null,criteria,performance:facts.performance,rating:facts.rating,shifts:facts.shifts,
    pending:ask?{id:ask.id,name:p.career[ask.rank].name,answerAt:real(ask.day)}:null,last:last?{id:last.id,name:p.career[last.rank].name,status:last.status,mode:last.mode,reason:last.reason,at:last.at}:null}:null;
  return {career,employment:job?{profession:job.profession,hiredAt:job.hiredAt}:null,
    contract:p&&job?{employer:employerOf(p,workplaces[p.workplace].name),employee:me.name,position:p.career[row.rank].name,salaryMinor:job.salaryMinor??p.salary.start,shiftHours:shiftRules.hours,shift:shiftOf(p,job.shift).id,
      bonusPercent:job.bonusPercent,bonusDuties:shiftRules.bonusDuties,hiredAt:job.hiredAt,leaveDays:job.leaveDays,leaveUsed:used,leaveReady:worked>=shiftRules.leaveAfter&&used<job.leaveDays&&!today,status:today?.kind==='leave'?'on_leave':'active'}:null,
    shift,shiftToday:Boolean(today),lastDuty:lastDuty??null,
    duty:duty?await dutyView(client,character,duty):null,progress:me.progress,
    today:await doneToday(client,character,me.day),statuses:await statusesOf(client,character,me.retired,job?.profession),hour:me.hour,competence:points,
    payMinor:p&&job?job.salaryMinor??p.salary.start:0,promotion:p&&!p.career[row.rank+1]?['En yüksek unvan']:criteria.filter(item=>!item.ok).map(item=>`${item.name}: ${item.need}`),receipt:receipt??null,
    applicable:Object.values(professions).filter(item=>item.entry==='open'&&me.age>=item.minAge&&!lacking(gateFor(item,me.veteran),me,skillName).length).map(item=>item.id),
    tracksOpen:job?tracksOpen(professions[job.profession],me.documents):[],
    lacking:Object.fromEntries(Object.values(professions).map(item=>[item.id,lacking(gateFor(item,me.veteran),me,skillName)] as const).filter(([,list])=>list.length))};
}

async function hereOf(client:Db,character:string) {
  const {rows:[stored]}=await client.query<{zone:Zone;x:number;z:number}>('SELECT zone,x,z FROM character_positions WHERE character_id=$1',[character]);
  return seats.get(character)??stored;
}
/** Street work starts anywhere in the streets, everything else in its own room. */
const atWork=(p:Profession,here:{zone:Zone}|undefined)=>p.workplace==='street'?Boolean(here&&isOutdoor(here.zone)):here?.zone===workplaces[p.workplace].zone;
async function requireSpot(client:Db,character:string,p:Profession,task:number,step:number) {
  const here=await hereOf(client,character), place=spotOf(p.workplace,p.duties[task].steps[step].spot,await originOf(client,character));
  if(here?.zone!==place.zone||distance(here,place.spot.stand)>professionRules.reach+presenceRules.actionSlack) throw new Refused('WRONG_PLACE');
}
const miniFor=(p:Profession,task:number,step:number)=>miniOf(p,task,step,key=>spotOf(p.workplace,key).spot.kind);
const flag=(client:Db,character:string,shift:string|null,kind:string,detail:string)=>client.query('INSERT INTO work_flags(character_id,shift_id,kind,detail) VALUES ($1,$2,$3,$4)',[character,shift,kind,detail]);
async function busyWith(client:Db,character:string) {
  const {rows:[busy]}=await client.query<Record<string,boolean>>(
    `SELECT EXISTS(SELECT 1 FROM market_shifts WHERE character_id=$1 AND completed_at IS NULL) AS "WORK_ACTIVE",
     EXISTS(SELECT 1 FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL) AS "DELIVERY_ACTIVE",
     EXISTS(SELECT 1 FROM barber_services WHERE character_id=$1 AND completed_at IS NULL) AS "BARBER_ACTIVE",
     EXISTS(SELECT 1 FROM construction_jobs WHERE character_id=$1 AND completed_at IS NULL) AS "CONSTRUCTION_ACTIVE",
     EXISTS(SELECT 1 FROM office_shifts WHERE character_id=$1 AND completed_at IS NULL) AS "OFFICE_ACTIVE",
     EXISTS(SELECT 1 FROM need_activities WHERE character_id=$1 AND ended_at IS NULL) AS "ACTIVITY_ACTIVE",
     EXISTS(SELECT 1 FROM study_sessions WHERE character_id=$1 AND ended_at IS NULL) AS "STUDY_ACTIVE",
     EXISTS(SELECT 1 FROM course_lessons WHERE character_id=$1 AND ended_at IS NULL) AS "LESSON_ACTIVE"`,[character]);
  return Object.keys(busy).find(code=>busy[code])??(await detainedUntil(client,character)?'DETAINED':undefined)??await arenaBusy(client,character);
}

async function perform(client:PoolClient,character:string,body:WorkCommand) {
  // The wallet row lock keeps every command of one character in a row, together with all other work.
  const state=await lockState(client,character);
  const me=await profile(client,character), job=await employmentOf(client,character), duty=await dutyOf(client,character), open=await openShift(client,character);
  const touch=()=>client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[character]);
  if(body.kind==='apply') {
    const p=professions[body.profession];
    if(job?.profession===p.id) return;
    if(switchedOff(`profession:${p.id}`)) throw new Refused('SWITCHED_OFF');
    if(p.entry!=='open') throw new Refused(p.entry==='election'?'ELECTION_REQUIRED':'APPOINTMENT_REQUIRED');
    const needed=hoodsForWork(p);
    if((await hereOf(client,character))?.zone!=='jobs') throw new Refused('WRONG_PLACE');
    if(me.retired) throw new Refused('RETIRED');
    if(job) throw new Refused('JOB_EXISTS');
    if(me.age<p.minAge) throw new Refused('TOO_YOUNG');
    if(needed.length) {const {open}=await hoodsOf(client,character);if(needed.some(hood=>!open.includes(hood))) throw new Refused('HOOD_LOCKED');}
    if(lacking(gateFor(p,me.veteran),me,skillName).length) throw new Refused('JOB_NEEDS');
    // A profession with ladders starts on the one kept from before, or the best the documents open.
    const kept=me.progress[p.id], track=p.tracks?kept?.track??tracksOpen(p,me.documents)[0]??null:null;
    if(p.tracks&&!track) throw new Refused('JOB_NEEDS');
    if(body.shift&&!shiftsOf(p).some(item=>item.id===body.shift)) throw new Refused('SHIFT_UNKNOWN');
    await client.query('INSERT INTO profession_employments(character_id,profession,salary_minor,shift,bonus_percent,leave_days) VALUES ($1,$2,$3,$4,$5,$6)',
      [character,p.id,dayPay(onTrack(p,track),Math.max(kept?.rank??0,me.veteran&&militaryRetirement.civilian.includes(p.id)?militaryRetirement.startRank:0),competence(p.weights,me.level),100),shiftOf(p,body.shift).id,shiftRules.bonusPercent,shiftRules.leaveDays]);
    // ...and starts it with experience: one title up.
    const start=me.veteran&&militaryRetirement.civilian.includes(p.id)?militaryRetirement.startRank:0;
    await client.query(`INSERT INTO profession_progress(character_id,profession,track,rank) VALUES ($1,$2,$3,$4)
      ON CONFLICT (character_id,profession) DO UPDATE SET track=coalesce(profession_progress.track,excluded.track),rank=greatest(profession_progress.rank,excluded.rank)`,[character,p.id,track,start]);
    await touch();
    return;
  }
  if(body.kind==='cancel_duty') {
    // Dropping a duty spends the pause too, so a nicer one cannot be fished for.
    if(duty?.id===body.id&&duty.shiftId) await client.query('UPDATE work_shifts SET failed=failed+1,worked_hours=$2,mark_day=$3 WHERE id=$1',[duty.shiftId,...(open?[open.worked,me.now]:[0,me.now])]);
    await client.query('UPDATE profession_duties SET cancelled_at=clock_timestamp() WHERE id=$1 AND character_id=$2 AND completed_at IS NULL AND cancelled_at IS NULL',[body.id,character]);
    return;
  }
  if((body.kind==='do_step'||body.kind==='open_mini')&&duty?.id!==body.id) {
    // The last step of a finished duty may be asked for again; it never pays twice.
    if((await client.query('SELECT 1 FROM profession_duties WHERE id=$1 AND character_id=$2 AND completed_at IS NOT NULL',[body.id,character])).rowCount) return;
    throw new Refused('DUTY_MISSING');
  }
  if(!job) throw new Refused('JOB_MISSING');
  const row=me.progress[job.profession]??none, p=onTrack(professions[job.profession],row.track), points=competence(p.weights,me.level);
  if(body.kind==='switch_track') {
    // Moving to a higher ladder (an NCO who finished the academy) starts it from its first title; going down is not offered.
    const order=['officer','nco','enlisted'];
    if(!p.tracks?.[body.track]||!tracksOpen(p,me.documents).includes(body.track)) throw new Refused('TRACK_LOCKED');
    if(row.track&&order.indexOf(body.track)>=order.indexOf(row.track)) throw new Refused('TRACK_LOWER');
    if(duty||open) throw new Refused('DUTY_ACTIVE');
    await client.query("UPDATE profession_promotions SET status='withdrawn',decided_at=clock_timestamp() WHERE character_id=$1 AND status='pending'",[character]);
    await client.query('UPDATE profession_progress SET track=$3,rank=0 WHERE character_id=$1 AND profession=$2',[character,p.id,body.track]);
    await client.query('UPDATE profession_employments SET salary_minor=$2 WHERE id=$1',[job.id,dayPay(onTrack(p,body.track),0,points,100)]);
    await touch();
    return;
  }
  if(body.kind==='resign') {
    if(duty) throw new Refused('DUTY_ACTIVE');
    if(open) await settle(client,character,open,job,state,me.now,'left');
    await client.query("UPDATE profession_promotions SET status='withdrawn',decided_at=clock_timestamp() WHERE character_id=$1 AND status='pending'",[character]);
    await client.query('UPDATE profession_employments SET ended_at=clock_timestamp() WHERE character_id=$1 AND ended_at IS NULL',[character]);
    await touch();
    return;
  }
  if(me.retired) throw new Refused('RETIRED');
  if(body.kind==='promote') {
    if(!atWork(p,await hereOf(client,character))) throw new Refused('WRONG_PLACE');
    if(!p.career[row.rank+1]) throw new Refused('PROMOTION_TOP');
    if(p.career[row.rank+1].mode!=='employer') throw new Refused('PROMOTION_AUTO');
    if((await client.query("SELECT 1 FROM profession_promotions WHERE character_id=$1 AND status='pending'",[character])).rowCount) throw new Refused('PROMOTION_PENDING');
    const facts=await careerFacts(client,character,p,row,points,me);
    if(unmet(p,row.rank,facts).length) throw new Refused('PROMOTION_UNQUALIFIED');
    await client.query(`INSERT INTO profession_promotions(character_id,employment_id,profession,to_rank,mode,status,performance,rating,answer_day) VALUES ($1,$2,$3,$4,'employer','pending',$5,$6,$7)`,
      [character,job.id,p.id,row.rank+1,facts.performance,facts.rating,me.now+careerRules.answerHours/24]);
    return;
  }
  if(body.kind==='withdraw_promotion') {
    await client.query("UPDATE profession_promotions SET status='withdrawn',decided_at=clock_timestamp() WHERE character_id=$1 AND status='pending'",[character]);
    return;
  }
  const seconds=professionRules.stepSeconds*(1-(Math.floor(points)-1)*skillRules.timePerLevel);
  const cost={fullness:Math.round(3*p.effort),hydration:Math.round(4*p.effort),energy:Math.round(4*p.effort)};
  const times=shiftOf(p,job.shift);
  if(body.kind==='set_shift') {
    if(!shiftsOf(p).some(item=>item.id===body.shift)) throw new Refused('SHIFT_UNKNOWN');
    if(open) throw new Refused('SHIFT_OPEN');
    await client.query('UPDATE profession_employments SET shift=$2 WHERE id=$1',[job.id,body.shift]);
    return;
  }
  if(body.kind==='take_leave') {
    const {contract}=await workState(client,character);
    if(!contract?.leaveReady) throw new Refused('LEAVE_NOT_READY');
    if(state.balanceMinor+state.bankBalanceMinor+contract.salaryMinor>2_000_000_000) throw new Refused('WALLET_LIMIT');
    const paid=await transfer(client,'wallet:'+character,'treasury',contract.salaryMinor,'paid_leave');
    const net=contract.salaryMinor-await incomeTax(client,character,contract.salaryMinor);
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[character,net]);
    await afterWage(client,character,net);
    await client.query(`INSERT INTO work_shifts(character_id,employment_id,kind,day,year,start_day,end_day,mark_day,pay_minor,transfer_id,ended_at,end_reason) VALUES ($1,$2,'leave',$3,$4,$5,$5,$5,$6,$7,clock_timestamp(),'leave')`,
      [character,job.id,me.day,me.year,me.now,contract.salaryMinor,paid]);
    await touch();
    return;
  }
  if(body.kind==='start_shift') {
    if(open) return;
    const busy=await busyWith(client,character);
    if(busy) throw new Refused(busy);
    if((await client.query('SELECT 1 FROM work_shifts WHERE character_id=$1 AND day=$2',[character,me.day])).rowCount) throw new Refused('SHIFT_DONE');
    if(me.hour<times.from||me.hour>times.to-shiftRules.lastStart) throw new Refused('OFF_HOURS');
    const unfit=unfitForWork(state);
    if(unfit) throw new Refused(unfit);
    if(!atWork(p,await hereOf(client,character))) throw new Refused('WRONG_PLACE');
    await client.query('INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day) VALUES ($1,$2,$3,$4,$5,least($6::float8,$5::float8+$7::float8),$5)',
      [character,job.id,me.day,me.year,me.now,me.day+times.to/24,shiftRules.hours/24]);
    await touch();
    return;
  }
  if(!open) throw new Refused('SHIFT_CLOSED');
  if(body.kind==='end_shift') {
    if(duty) throw new Refused('DUTY_ACTIVE');
    await settle(client,character,open,job,state,me.now,'left');
    return;
  }
  if(body.kind==='start_duty') {
    if(duty) return;
    const busy=await busyWith(client,character);
    if(busy) throw new Refused(busy);
    if(open.duties+open.failed>=professionRules.dutiesPerDay) throw new Refused('DUTY_DAY_FULL');
    if(open.duties+open.failed&&(me.now-open.markDay)*24<shiftRules.gapHours) throw new Refused('DUTY_PAUSE');
    const unfit=unfitForWork(state);
    if(unfit) throw new Refused(unfit);
    if(state.fullness<cost.fullness||state.hydration<cost.hydration||state.energy<cost.energy) throw new Refused('NEEDS_LOW');
    if(!atWork(p,await hereOf(client,character))) throw new Refused('WRONG_PLACE');
    await client.query("INSERT INTO profession_duties(character_id,profession,task,day,ready_at,shift_id) VALUES ($1,$2,$3,$4,clock_timestamp()+$5*interval '1 second',$6)",
      [character,p.id,randomInt(p.duties.length),me.day,seconds,open.id]);
    return;
  }
  if(body.kind!=='do_step'&&body.kind!=='open_mini') return;
  const now=duty!, steps=p.duties[now.task].steps, mini=miniFor(p,now.task,now.step);
  if(body.kind==='do_step') {
    if(body.step<now.step) return;
    if(body.step!==now.step) throw new Refused('DUTY_ORDER');
  }
  if(!now.ready) throw new Refused('DUTY_EARLY');
  await requireSpot(client,character,p,now.task,now.step);
  const ask=()=>client.query('UPDATE profession_duties SET mini=$2,mini_at=clock_timestamp() WHERE id=$1',[now.id,JSON.stringify(makeMini(mini!))]);
  if(body.kind==='open_mini') {
    if(mini&&!now.mini) await ask();
    return;
  }
  if(mini) {
    const task=now.mini, ms=Math.round(now.miniMs??0);
    if(!task) throw new Refused('MINI_MISSING');
    const fast=ms<task.minMs, right=!fast&&solves(task,body.answer??[]);
    let odd=fast;
    if(fast) await flag(client,character,open.id,'too_fast',`${task.kind} ${ms} ms`);
    if(right) {
      await client.query('INSERT INTO mini_times(character_id,kind,ms) VALUES ($1,$2,$3)',[character,task.kind,ms]);
      const {rows}=await client.query<{ms:number}>('SELECT ms FROM mini_times WHERE character_id=$1 ORDER BY id DESC LIMIT $2',[character,shiftRules.regularCount]);
      const list=rows.map(item=>item.ms);
      if(list.length===shiftRules.regularCount&&Math.max(...list)-Math.min(...list)<shiftRules.regularSpreadMs) {odd=true;await flag(client,character,open.id,'too_regular',list.join(','));}
    }
    if(odd) {
      await client.query('UPDATE work_shifts SET flags=flags+1 WHERE id=$1',[open.id]);
      // Answers no person could give end the shift: hours already earned are paid, nothing more.
      if(open.flags+1>=shiftRules.maxFlags) {await settle(client,character,open,job,state,me.now,'review');return;}
    }
    if(!right) {
      if(now.tries+1<shiftRules.tries) {
        await client.query('UPDATE profession_duties SET tries=tries+1 WHERE id=$1',[now.id]);
        await ask();
        return;
      }
      await flag(client,character,open.id,'wrong_answers',task.kind);
      await client.query('UPDATE profession_duties SET tries=tries+1,cancelled_at=clock_timestamp() WHERE id=$1',[now.id]);
      await client.query('UPDATE work_shifts SET failed=failed+1,mark_day=$2 WHERE id=$1',[open.id,me.now]);
      return;
    }
  }
  if(duty!.step+1<steps.length) {
    await client.query("UPDATE profession_duties SET step=step+1,mini=NULL,mini_at=NULL,tries=0,ready_at=clock_timestamp()+$2*interval '1 second' WHERE id=$1",[duty!.id,seconds]);
    return;
  }
  // §36: police and army ranks cannot be bought, so their work earns no member's share.
  const earned=motivatedXp(professionRules.xpPerDuty,state.motivation), xp=p.id==='police'||p.id==='soldier'?earned:await boostedXp(client,character,earned);
  await client.query('UPDATE profession_duties SET completed_at=clock_timestamp(),xp_awarded=$2 WHERE id=$1',[duty!.id,xp]);
  await client.query('UPDATE work_shifts SET duties=duties+1,worked_hours=worked_hours+$2,mark_day=$3 WHERE id=$1',[open.id,credit(open,me.now),me.now]);
  await client.query(
    `INSERT INTO profession_progress(character_id,profession,xp,tasks) VALUES ($1,$2,$3,1)
     ON CONFLICT (character_id,profession) DO UPDATE SET xp=profession_progress.xp+excluded.xp,tasks=profession_progress.tasks+1`,[character,p.id,xp]);
  await workEffects(client,character,{fullness:-cost.fullness,hydration:-cost.hydration,energy:-cost.energy});
  await gainSkills(client,character,skillGains(p.weights,Math.round(skillRules.workXp*(state.motivation>=needRules.work.motivatedFrom?needRules.work.motivatedFactor:1))));
}

export function registerProfessions(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const handle=async(request:FastifyRequest,body?:WorkCommand)=>{
    const user=await identity(request);
    if(!user) return {status:401,body:{code:'SIGN_IN'}};
    try {
      const result=await transaction(db,async client=>{
        const {rows:[character]}=await client.query<{id:string;outfit:string}>('SELECT id,outfit FROM characters WHERE user_id=$1',[user.id]);
        if(!character) throw new Refused('CHARACTER_REQUIRED');
        await settleDue(client,character.id);
        await settleCareer(client,character.id);
        if(body) await perform(client,character.id,body);
        return {...character,state:await workState(client,character.id),uniform:await uniformOf(client,character.id)};
      });
      if(body) {presenceBus.emit('outfit',result.id,result.uniform??result.outfit);presenceBus.emit('needs',result.id);}
      return {status:200,body:result.state};
    } catch(error) {
      if(!(error instanceof Refused)) throw error;
      return {status:error.code==='CHARACTER_REQUIRED'?404:409,body:{code:error.code}};
    }
  };
  api.get('/work',async(request,reply)=>{const result=await handle(request);return reply.code(result.status).send(result.body);});
  api.post<{Body:WorkCommand}>('/work/action',{schema:{body:schema}},async(request,reply)=>{
    const result=await handle(request,request.body);return reply.code(result.status).send(result.body);
  });
}
