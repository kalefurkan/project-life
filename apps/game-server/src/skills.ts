import {premiumRules} from '@life/game-config';
import {isMember} from './premium.ts';
import {randomInt} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {competence,missing,needRules,studyLimit,titleGates,promotionChance,promotionRules,skillGains,skillLevel,skillLevelXp,skillRules,skills,tradeSkills,
  type SkillId,type SkillWeights,type Trade} from '@life/game-config';
import type {SkillCommand,SkillState,Zone} from '@life/shared';
import {presenceBus} from './presence-bus.ts';
import {seats} from './seats.ts';
import {transaction} from './transaction.ts';
import {documentsOf} from './documents.ts';
import {workPermit} from './permit.ts';

type Db=Pick<PoolClient,'query'>;
class Refused extends Error {
  code:string;
  constructor(code:string) {super(code);this.code=code;}
}
const trades=Object.keys(tradeSkills) as Trade[];
const id={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
const only=(kind:string|string[],extra:Record<string,unknown>)=>({type:'object',additionalProperties:false,required:['kind',...Object.keys(extra)],
  properties:{kind:Array.isArray(kind)?{enum:kind}:{const:kind},...extra}});
const schema={oneOf:[
  only('start_study',{skill:{enum:Object.keys(skills)}}),
  only(['finish_study','cancel_study'],{id}),
  only('promote',{trade:{enum:trades}}),
]};

/** Adds experience. One statement in a fixed order, so two gains at the same moment can neither be lost nor deadlock. */
export async function gainSkills(client:Db,character:string,gains:SkillWeights) {
  const entries=Object.entries(gains).filter(([skill,xp])=>skill in skills&&xp>0).sort(([a],[b])=>a<b?-1:1);
  if(!entries.length) return;
  const share=await isMember(client,character)?1+premiumRules.bonus.skill:1;
  await client.query(
    `INSERT INTO character_skills(character_id,skill,xp) SELECT $1,s,x FROM unnest($2::text[],$3::int[]) AS gain(s,x) ORDER BY s
     ON CONFLICT (character_id,skill) DO UPDATE SET xp=least(1000000,character_skills.xp+excluded.xp)`,
    [character,entries.map(([skill])=>skill),entries.map(([,xp])=>Math.round(xp*share))]);
}

/** A gain outside work. It counts only a few times per game day, so repeating a free action is worth nothing more. */
export async function gainExperience(client:Db,character:string,source:string) {
  const rule=skillRules.experience[source];
  const {rowCount}=await client.query(
    `INSERT INTO skill_source_days(character_id,source,day) VALUES ($1,$2,floor(game_days_now())::bigint)
     ON CONFLICT (character_id,source,day) DO UPDATE SET used=skill_source_days.used+1 WHERE skill_source_days.used<$3`,[character,source,rule.perDay]);
  if(rowCount) await gainSkills(client,character,rule.gains);
}

export async function skillXp(client:Db,character:string):Promise<Record<string,number>> {
  const {rows}=await client.query<{skill:string;xp:number}>('SELECT skill,xp FROM character_skills WHERE character_id=$1',[character]);
  return Object.fromEntries(rows.map(row=>[row.skill,row.xp]));
}
export const levelsOf=(xp:Record<string,number>)=>(skill:SkillId)=>skillLevel(xp[skill]??0);
export async function competenceOf(client:Db,character:string,weights:SkillWeights) {
  return competence(weights,levelsOf(await skillXp(client,character)));
}

/** How well the character does a job right now: skilled people finish sooner and earn more. */
export type Performance={pay:(minor:number)=>number;seconds:(seconds:number)=>number;level:(skill:SkillId)=>number};
export async function performance(client:Db,character:string,trade:Trade):Promise<Performance> {
  const level=levelsOf(await skillXp(client,character));
  const steps=Math.floor(competence(tradeSkills[trade],level))-1;
  const {rows:[career]}=await client.query<{rank:number}>('SELECT rank FROM character_careers WHERE character_id=$1 AND trade=$2',[character,trade]);
  const bonus=1+steps*skillRules.payPerLevel+(career?.rank??0)*skillRules.payPerRank;
  return {level,pay:minor=>Math.round(minor*bonus),seconds:seconds=>Math.round(seconds*(1-steps*skillRules.timePerLevel)*100)/100};
}

/** A finished job: its skills grow, and it counts toward the next promotion review. */
export async function learnFromWork(client:Db,character:string,trade:Trade,motivation:number) {
  const {motivatedFrom,motivatedFactor}=needRules.work;
  await gainSkills(client,character,skillGains(tradeSkills[trade],Math.round(skillRules.workXp*(motivation>=motivatedFrom?motivatedFactor:1))));
  await client.query(
    `INSERT INTO character_careers(character_id,trade,tasks) VALUES ($1,$2,1)
     ON CONFLICT (character_id,trade) DO UPDATE SET tasks=character_careers.tasks+1`,[character,trade]);
}

export async function lifeSkills(client:Db,character:string) {
  const level=levelsOf(await skillXp(client,character));
  const {rows}=await client.query<{trade:Trade;rank:number}>('SELECT trade,rank FROM character_careers WHERE character_id=$1',[character]);
  return {ranks:Object.fromEntries(trades.map(trade=>[trade,rows.find(row=>row.trade===trade)?.rank??0])) as Record<Trade,number>,
    taskLevels:{trade:level('trade'),computer:level('computer')}};
}

async function skillState(client:Db,character:string):Promise<SkillState> {
  const xp=await skillXp(client,character), level=levelsOf(xp);
  const {rows:[study]}=await client.query<NonNullable<SkillState['study']>>(
    'SELECT id,skill,ready_at AS "readyAt" FROM study_sessions WHERE character_id=$1 AND ended_at IS NULL',[character]);
  const {rows}=await client.query<{trade:Trade;rank:number;tasks:number;triedAt:number|null;lastResult:'promoted'|'refused'|null}>(
    'SELECT trade,rank,tasks,tried_at AS "triedAt",last_result AS "lastResult" FROM character_careers WHERE character_id=$1',[character]);
  const {rows:[work]}=await client.query<Record<Trade,number>>(
    'SELECT market_xp AS market,barber_xp AS barber,office_xp AS office,courier_xp AS courier,construction_xp AS construction FROM life_state WHERE character_id=$1',[character]);
  const documents=await documentsOf(client,character);
  return {skills:xp,documents,study:study??null,careers:Object.fromEntries(trades.map(trade=>{
    const row=rows.find(entry=>entry.trade===trade), rank=row?.rank??0, title=promotionRules.titles[trade][rank+1];
    const points=competence(tradeSkills[trade],level), earned=work?.[trade]??0;
    const wait=row?.lastResult==='refused'&&row.triedAt!==null?Math.max(0,row.triedAt+promotionRules.tasksBetween-row.tasks):0;
    const gate=titleGates[trade]?.[rank+1], lacking=gate?missing(gate,documents,work??{}):[];
    return [trade,{rank,xp:earned,missing:lacking,competence:points,tasksToWait:wait,lastResult:row?.lastResult??null,
      chance:title&&earned>=title.minXp&&!wait&&!lacking.length?promotionChance(title,points):0}];
  })) as SkillState['careers']};
}

/** Studying happens in the character's own room. */
async function requireRoom(client:Db,character:string) {
  const {rows:[stored]}=await client.query<{zone:Zone}>('SELECT zone FROM character_positions WHERE character_id=$1',[character]);
  if((seats.get(character)??stored)?.zone!=='lodging') throw new Refused('WRONG_PLACE');
}

async function perform(client:PoolClient,character:string,body:SkillCommand) {
  // The life_state lock keeps every command of one character in a row, together with work and activities.
  const {rows:[state]}=await client.query<{energy:number;motivation:number}>('SELECT energy,motivation FROM life_state WHERE character_id=$1 FOR UPDATE',[character]);
  if(!state) throw new Refused('CHARACTER_REQUIRED');
  if(body.kind==='promote') {
    const trade=body.trade, now=(await skillState(client,character)).careers[trade];
    const refused=await workPermit(client,character,trade);
    if(refused) throw new Refused(refused);
    const title=promotionRules.titles[trade][now.rank+1];
    if(!title) throw new Refused('PROMOTION_TOP');
    if(now.tasksToWait) throw new Refused('PROMOTION_WAIT');
    if(now.missing.length&&now.xp>=title.minXp&&promotionChance(title,now.competence)) throw new Refused('DOCUMENT_REQUIRED');
    if(!now.chance) throw new Refused('PROMOTION_UNQUALIFIED');
    const won=randomInt(100)<now.chance;
    await client.query(
      `INSERT INTO character_careers(character_id,trade,rank,tried_at,last_result) VALUES ($1,$2,$3,0,$4)
       ON CONFLICT (character_id,trade) DO UPDATE SET rank=excluded.rank,tried_at=character_careers.tasks,last_result=excluded.last_result`,
      [character,trade,now.rank+(won?1:0),won?'promoted':'refused']);
    await client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[character]);
    return;
  }
  const {rows:[open]}=await client.query<{id:string;skill:SkillId;ready:boolean}>(
    'SELECT id,skill,ready_at<=clock_timestamp() AS ready FROM study_sessions WHERE character_id=$1 AND ended_at IS NULL',[character]);
  const {seconds,energy,xp}=skillRules.study;
  const limit=async(skill:SkillId)=>studyLimit(skill,await documentsOf(client,character),skillRules.study.maxLevel);
  if(body.kind==='start_study') {
    if(open) throw new Refused('STUDY_ACTIVE');
    if((await client.query('SELECT 1 FROM need_activities WHERE character_id=$1 AND ended_at IS NULL',[character])).rowCount) throw new Refused('ACTIVITY_ACTIVE');
    if((await client.query('SELECT 1 FROM course_lessons WHERE character_id=$1 AND ended_at IS NULL',[character])).rowCount) throw new Refused('LESSON_ACTIVE');
    await requireRoom(client,character);
    if(levelsOf(await skillXp(client,character))(body.skill as SkillId)>=await limit(body.skill as SkillId)) throw new Refused('STUDY_LIMIT');
    if(state.energy<energy) throw new Refused('STUDY_TIRED');
    await client.query("INSERT INTO study_sessions(character_id,skill,ready_at) VALUES ($1,$2,clock_timestamp()+$3*interval '1 second')",[character,body.skill,seconds]);
    return;
  }
  if(!open||open.id!==body.id) {
    const {rowCount}=await client.query('SELECT 1 FROM study_sessions WHERE id=$1 AND character_id=$2 AND completed=$3',[body.id,character,body.kind==='finish_study']);
    if(rowCount) return;                                  // a repeated request never pays twice
    throw new Refused('STUDY_MISSING');
  }
  if(body.kind==='finish_study') {
    if(!open.ready) throw new Refused('STUDY_EARLY');
    await requireRoom(client,character);
    if(state.energy<energy) throw new Refused('STUDY_TIRED');
    const factor=state.motivation>=needRules.work.motivatedFrom?needRules.work.motivatedFactor:1;
    // Study alone never reaches past its own limit.
    const now=(await skillXp(client,character))[open.skill]??0;
    const gain=Math.min(Math.round(xp*factor),skillLevelXp(await limit(open.skill)+1)-1-now);
    await gainSkills(client,character,{[open.skill]:gain});
    await client.query('UPDATE life_state SET energy=energy-$2,revision=revision+1 WHERE character_id=$1',[character,energy]);
  }
  await client.query('UPDATE study_sessions SET ended_at=clock_timestamp(),completed=$2 WHERE id=$1',[open.id,body.kind==='finish_study']);
}

export function registerSkills(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const handle=async(request:FastifyRequest,body?:SkillCommand)=>{
    const user=await identity(request);
    if(!user) return {status:401,body:{code:'SIGN_IN'}};
    try {
      const result=await transaction(db,async client=>{
        const {rows:[character]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
        if(!character) throw new Refused('CHARACTER_REQUIRED');
        if(body) await perform(client,character.id,body);
        return {id:character.id,state:await skillState(client,character.id)};
      });
      if(body) presenceBus.emit('needs',result.id);
      return {status:200,body:result.state};
    } catch(error) {
      if(!(error instanceof Refused)) throw error;
      return {status:error.code==='CHARACTER_REQUIRED'?404:409,body:{code:error.code}};
    }
  };
  api.get('/skills',async(request,reply)=>{const result=await handle(request);return reply.code(result.status).send(result.body);});
  api.post<{Body:SkillCommand}>('/skills/action',{schema:{body:schema}},async(request,reply)=>{
    const result=await handle(request,request.body);return reply.code(result.status).send(result.body);
  });
}
