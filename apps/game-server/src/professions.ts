import {randomInt} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {ageRequirements,competence,dayPay,lacking,needRules,pensionRules,presenceRules,professionRules,professions,skillGains,skillRules,skills,workHours,type Profession,type SkillId} from '@life/game-config';
import type {WorkCommand,WorkState,Zone} from '@life/shared';
import {distance,workplaces} from '@life/world-system';
import {ageSql} from './age.ts';
import {documentsOf} from './documents.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {motivatedXp,unfitForWork,workEffects} from './needs.ts';
import {presenceBus} from './presence-bus.ts';
import {seats} from './seats.ts';
import {gainSkills,levelsOf,skillXp} from './skills.ts';
import {transaction} from './transaction.ts';

class Refused extends Error {
  code:string;
  constructor(code:string) {super(code);this.code=code;}
}
const id={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
const only=(kind:string[],extra:Record<string,unknown>)=>({type:'object',additionalProperties:false,required:['kind',...Object.keys(extra)],properties:{kind:{enum:kind},...extra}});
const schema={oneOf:[
  only(['apply'],{profession:{enum:Object.keys(professions)}}),
  only(['resign','start_duty','promote'],{}),
  only(['do_step'],{id,step:{type:'integer',minimum:0,maximum:20}}),
  only(['cancel_duty'],{id}),
]};
type Db=Pick<PoolClient,'query'>;
type Progress={xp:number;tasks:number;rank:number};
type Duty={id:string;profession:string;task:number;step:number;readyAt:string;ready:boolean};
const skillName=(skill:SkillId)=>skills[skill].name;

async function progressOf(client:Db,character:string):Promise<Record<string,Progress>> {
  const {rows}=await client.query<Progress&{profession:string}>('SELECT profession,xp,tasks,rank FROM profession_progress WHERE character_id=$1',[character]);
  return Object.fromEntries(rows.map(({profession,...row})=>[profession,row]));
}
async function profile(client:Db,character:string) {
  const {rows:[me]}=await client.query<{age:number;retired:boolean;hour:number;day:number}>(
    `SELECT ${ageSql} AS age,retired_at IS NOT NULL AS retired,(game_days_now()-floor(game_days_now()))*24 AS hour,floor(game_days_now())::float8 AS day FROM characters WHERE id=$1`,[character]);
  const progress=await progressOf(client,character), level=levelsOf(await skillXp(client,character));
  return {...me,progress,level,documents:await documentsOf(client,character),xp:Object.fromEntries(Object.entries(progress).map(([key,row])=>[key,row.xp]))};
}
type Profile=Awaited<ReturnType<typeof profile>>;
async function employmentOf(client:Db,character:string) {
  const {rows:[row]}=await client.query<{profession:string;hiredAt:string}>('SELECT profession,hired_at AS "hiredAt" FROM profession_employments WHERE character_id=$1 AND ended_at IS NULL',[character]);
  return row&&professions[row.profession]?row:undefined;
}
async function dutyOf(client:Db,character:string) {
  const {rows:[row]}=await client.query<Duty>(
    `SELECT id,profession,task,step,ready_at AS "readyAt",ready_at<=clock_timestamp() AS ready FROM profession_duties
     WHERE character_id=$1 AND completed_at IS NULL AND cancelled_at IS NULL`,[character]);
  return row;
}
export async function hasOpenDuty(client:Db,character:string) {return Boolean(await dutyOf(client,character));}
const doneToday=async(client:Db,character:string,day:number)=>(await client.query<{n:number}>(
  'SELECT count(*)::int AS n FROM profession_duties WHERE character_id=$1 AND day=$2 AND completed_at IS NOT NULL',[character,day])).rows[0].n;

/** Whether the character holds a post that carries this power. Retired people hold none. */
export async function hasAuthority(client:Db,character:string,authority:string) {
  const job=await employmentOf(client,character);
  return Boolean(job&&professions[job.profession].authorities.includes(authority));
}
/** The uniform shown to others while a duty is open. */
export async function uniformOf(client:Db,character:string) {
  const duty=await dutyOf(client,character);
  return duty&&professions[duty.profession]?'uniform:'+professions[duty.profession].uniform:undefined;
}
/** Retirement terms come from the professions served long enough: an earlier age and a better pension. */
export async function retirementTerms(client:Db,character:string) {
  const served=Object.entries(await progressOf(client,character)).filter(([key,row])=>professions[key]&&row.tasks>=professions[key].retirement.tasks).map(([key])=>professions[key].retirement);
  return {age:Math.min(ageRequirements.retirement,...served.map(item=>item.age)),dailyMinor:Math.max(pensionRules.dailyMinor,...served.map(item=>item.dailyMinor))};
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
function promotionLacking(p:Profession,row:Progress,points:number,me:Profile) {
  const next=p.career[row.rank+1];
  if(!next) return ['En yüksek unvan'];
  return [...(row.xp<next.minXp?[`${next.minXp} XP`]:[]),...(row.tasks<next.tasks?[`${next.tasks} görev`]:[]),...(points<next.competence?[`Yeterlilik ${next.competence}`]:[]),
    ...lacking(p,{...me,age:999},skillName)];
}
const none:Progress={xp:0,tasks:0,rank:0};

async function workState(client:PoolClient,character:string):Promise<WorkState> {
  const me=await profile(client,character), job=await employmentOf(client,character), duty=await dutyOf(client,character);
  const {rows:[state]}=await client.query<{motivation:number}>('SELECT motivation FROM life_state WHERE character_id=$1',[character]);
  const {rows:[receipt]}=await client.query<NonNullable<WorkState['receipt']>>(
    `SELECT d.id,d.profession,d.task,d.xp_awarded AS xp,t.amount_minor AS "payMinor",d.completed_at AS "completedAt" FROM profession_duties d
     JOIN ledger_transfers t ON t.id=d.transfer_id WHERE d.character_id=$1 ORDER BY d.completed_at DESC LIMIT 1`,[character]);
  const p=job&&professions[job.profession], row=job?me.progress[job.profession]??none:none, points=p?competence(p.weights,me.level):0;
  return {employment:job??null,duty:duty?{id:duty.id,profession:duty.profession,task:duty.task,step:duty.step,readyAt:duty.readyAt}:null,progress:me.progress,
    today:await doneToday(client,character,me.day),statuses:await statusesOf(client,character,me.retired,job?.profession),hour:me.hour,competence:points,
    payMinor:p?dayPay(p,row.rank,points,state?.motivation??100):0,promotion:p?promotionLacking(p,row,points,me):[],receipt:receipt??null,
    lacking:Object.fromEntries(Object.values(professions).map(item=>[item.id,lacking(item,me,skillName)] as const).filter(([,list])=>list.length))};
}

async function hereOf(client:Db,character:string) {
  const {rows:[stored]}=await client.query<{zone:Zone;x:number;z:number}>('SELECT zone,x,z FROM character_positions WHERE character_id=$1',[character]);
  return seats.get(character)??stored;
}
async function requireSpot(client:Db,character:string,p:Profession,task:number,step:number) {
  const here=await hereOf(client,character), place=workplaces[p.workplace], spot=place.spots[p.duties[task].steps[step].spot];
  if(here?.zone!==place.zone||distance(here,spot.stand)>professionRules.reach+presenceRules.actionSlack) throw new Refused('WRONG_PLACE');
}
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
  return Object.keys(busy).find(code=>busy[code]);
}

async function perform(client:PoolClient,character:string,body:WorkCommand) {
  // The wallet row lock keeps every command of one character in a row, together with all other work.
  const state=await lockState(client,character);
  const me=await profile(client,character), job=await employmentOf(client,character), duty=await dutyOf(client,character);
  const touch=()=>client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[character]);
  if(body.kind==='apply') {
    const p=professions[body.profession];
    if(job?.profession===p.id) return;
    if(p.entry!=='open') throw new Refused(p.entry==='election'?'ELECTION_REQUIRED':'APPOINTMENT_REQUIRED');
    if((await hereOf(client,character))?.zone!=='jobs') throw new Refused('WRONG_PLACE');
    if(me.retired) throw new Refused('RETIRED');
    if(job) throw new Refused('JOB_EXISTS');
    if(me.age<p.minAge) throw new Refused('TOO_YOUNG');
    if(lacking(p,me,skillName).length) throw new Refused('JOB_NEEDS');
    await client.query('INSERT INTO profession_employments(character_id,profession) VALUES ($1,$2)',[character,p.id]);
    await client.query('INSERT INTO profession_progress(character_id,profession) VALUES ($1,$2) ON CONFLICT DO NOTHING',[character,p.id]);
    await touch();
    return;
  }
  if(body.kind==='cancel_duty') {
    await client.query('UPDATE profession_duties SET cancelled_at=clock_timestamp() WHERE id=$1 AND character_id=$2 AND completed_at IS NULL AND cancelled_at IS NULL',[body.id,character]);
    return;
  }
  if(body.kind==='do_step'&&duty?.id!==body.id) {
    // The last step of a finished duty may be asked for again; it never pays twice.
    if((await client.query('SELECT 1 FROM profession_duties WHERE id=$1 AND character_id=$2 AND completed_at IS NOT NULL',[body.id,character])).rowCount) return;
    throw new Refused('DUTY_MISSING');
  }
  if(!job) throw new Refused('JOB_MISSING');
  const p=professions[job.profession], row=me.progress[p.id]??none, points=competence(p.weights,me.level);
  if(body.kind==='resign') {
    if(duty) throw new Refused('DUTY_ACTIVE');
    await client.query('UPDATE profession_employments SET ended_at=clock_timestamp() WHERE character_id=$1 AND ended_at IS NULL',[character]);
    await touch();
    return;
  }
  if(me.retired) throw new Refused('RETIRED');
  if(body.kind==='promote') {
    if((await hereOf(client,character))?.zone!==workplaces[p.workplace].zone) throw new Refused('WRONG_PLACE');
    if(!p.career[row.rank+1]) throw new Refused('PROMOTION_TOP');
    if(promotionLacking(p,row,points,me).length) throw new Refused('PROMOTION_UNQUALIFIED');
    await client.query('UPDATE profession_progress SET rank=rank+1 WHERE character_id=$1 AND profession=$2',[character,p.id]);
    await touch();
    return;
  }
  const seconds=professionRules.stepSeconds*(1-(Math.floor(points)-1)*skillRules.timePerLevel);
  const cost={fullness:Math.round(3*p.effort),hydration:Math.round(4*p.effort),energy:Math.round(4*p.effort)};
  if(body.kind==='start_duty') {
    if(duty) return;
    const busy=await busyWith(client,character);
    if(busy) throw new Refused(busy);
    const hours=workHours[p.hours];
    if(me.hour<hours.from||me.hour>=hours.to) throw new Refused('OFF_HOURS');
    if(await doneToday(client,character,me.day)>=professionRules.dutiesPerDay) throw new Refused('DUTY_DAY_FULL');
    const unfit=unfitForWork(state);
    if(unfit) throw new Refused(unfit);
    if(state.fullness<cost.fullness||state.hydration<cost.hydration||state.energy<cost.energy) throw new Refused('NEEDS_LOW');
    if((await hereOf(client,character))?.zone!==workplaces[p.workplace].zone) throw new Refused('WRONG_PLACE');
    await client.query("INSERT INTO profession_duties(character_id,profession,task,day,ready_at) VALUES ($1,$2,$3,$4,clock_timestamp()+$5*interval '1 second')",
      [character,p.id,randomInt(p.duties.length),me.day,seconds]);
    return;
  }
  if(body.kind!=='do_step') return;
  if(body.step<duty!.step) return;
  const steps=professions[duty!.profession].duties[duty!.task].steps;
  if(body.step!==duty!.step) throw new Refused('DUTY_ORDER');
  if(!duty!.ready) throw new Refused('DUTY_EARLY');
  await requireSpot(client,character,p,duty!.task,duty!.step);
  if(duty!.step+1<steps.length) {
    await client.query("UPDATE profession_duties SET step=step+1,ready_at=clock_timestamp()+$2*interval '1 second' WHERE id=$1",[duty!.id,seconds]);
    return;
  }
  const payMinor=Math.round(dayPay(p,row.rank,points,state.motivation)/professionRules.dutiesPerDay), xp=motivatedXp(professionRules.xpPerDuty,state.motivation);
  if(state.balanceMinor+state.bankBalanceMinor+payMinor>2_000_000_000) throw new Refused('WALLET_LIMIT');
  const paid=await transfer(client,'wallet:'+character,'treasury',payMinor,'profession_work');
  await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[character,payMinor]);
  await client.query('UPDATE profession_duties SET completed_at=clock_timestamp(),transfer_id=$2,xp_awarded=$3 WHERE id=$1',[duty!.id,paid,xp]);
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
