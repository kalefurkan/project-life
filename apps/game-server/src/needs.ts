import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {needActivities,needRules,needs,type NeedId} from '@life/game-config';
import type {ActivityCommand,ActivityKind,LifeState,Zone} from '@life/shared';
import {activityAt,distance,homeLayout,isHome,seatNear} from '@life/world-system';
import {piecesOf} from './property.ts';
import {lockState,snapshot} from './life.ts';
import {gainExperience} from './skills.ts';
import {presenceBus} from './presence-bus.ts';
import {seats} from './seats.ts';
import {transaction} from './transaction.ts';

const kinds=Object.keys(needActivities) as ActivityKind[];
const id={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
const schema={oneOf:[
  {type:'object',additionalProperties:false,required:['kind','activity'],properties:{kind:{const:'start'},activity:{enum:kinds}}},
  {type:'object',additionalProperties:false,required:['kind','id'],properties:{kind:{enum:['finish','cancel']},id}},
]};
class Refused extends Error {
  code:string;
  constructor(code:string) {super(code);this.code=code;}
}

/** Adds (or removes) points; every need stays between 0 and 100. Column names come from the fixed list in the config. */
export async function changeNeeds(client:Pick<PoolClient,'query'>,character:string,change:Partial<Record<NeedId,number>>) {
  const entries=Object.entries(change).filter(([need])=>need in needs);
  if(!entries.length) return;
  await client.query(
    `UPDATE life_state SET ${entries.map(([need],i)=>`${need}=greatest(0,least(100,${need}+$${i+2}::int))`).join(',')},revision=revision+1 WHERE character_id=$1`,
    [character,...entries.map(([,value])=>value)]);
}

/** Why the character is in no shape to start working. Every reason has a free way out (sleep, shower, rest). */
export function unfitForWork(state:Pick<LifeState,'health'|'hygiene'|'stress'>) {
  const {minHealth,minHygiene,maxStress}=needRules.work;
  return state.health<minHealth?'HEALTH_LOW':state.hygiene<minHygiene?'HYGIENE_LOW':state.stress>maxStress?'STRESS_HIGH':null;
}
export const motivatedXp=(xp:number,motivation:number)=>motivation>=needRules.work.motivatedFrom?Math.round(xp*needRules.work.motivatedFactor):xp;

/** What one finished piece of work does. Working again soon after the last piece raises stress more each time. */
export async function workEffects(client:PoolClient,character:string,extra:Partial<Record<NeedId,number>>={}) {
  const {rows:[row]}=await client.query<{streak:number;happiness:number}>(
    `UPDATE life_state SET work_streak=CASE WHEN last_worked_at>clock_timestamp()-$2*interval '1 second' THEN work_streak+1 ELSE 1 END,
     last_worked_at=clock_timestamp() WHERE character_id=$1 RETURNING work_streak AS streak,happiness`,[character,needRules.work.streakSeconds]);
  const {base,perStreak,maxStreak}=needRules.work.stress;
  const raw=base+perStreak*Math.min(maxStreak,row.streak-1);
  const stress=row.happiness>=needRules.work.calmFrom?Math.ceil(raw/2):raw;
  const effects:Partial<Record<NeedId,number>>={...needRules.work.effects,stress};
  for(const [need,value] of Object.entries(extra)) effects[need as NeedId]=(effects[need as NeedId]??0)+value;
  await changeNeeds(client,character,effects);
}

/**
 * Passing time, only for characters connected right now. Offline time changes nothing, and time alone never takes
 * a need below the floor, so being away or standing still can never leave a character unable to play.
 */
export async function passTime(db:Pick<Pool,'query'>,characters:string[]) {
  if(!characters.length) return;
  const {floor,perMinute,healthyFrom,weakBelow,calm,stressCeiling,motivationTarget}=needRules.time;
  const down=(need:NeedId,points:number)=>`${need}=CASE WHEN ${need}>${floor} THEN greatest(${floor},${need}-${points}) ELSE ${need} END`;
  await db.query(
    `UPDATE life_state SET ${Object.entries(perMinute).map(([need,points])=>down(need as NeedId,points)).join(',')},
     health=CASE WHEN least(fullness,hydration,energy)>=${healthyFrom} THEN least(100,health+1)
       WHEN least(fullness,hydration,energy)<${weakBelow} AND health>${floor} THEN health-1 ELSE health END,
     stress=CASE WHEN least(fullness,hydration,energy,hygiene)<${weakBelow} THEN greatest(stress,least(${stressCeiling},stress+1))
       ELSE greatest(0,stress-${calm}) END,
     motivation=motivation+sign((happiness+health+100-stress)/3.0*${motivationTarget}-motivation)::int,
     revision=revision+1
     WHERE character_id=ANY($1::uuid[])`,[characters]);
  for(const character of characters) presenceBus.emit('needs',character);
}

/** A delivered chat message is a small social event, at most once per cooldown. */
export async function chatted(db:Pick<Pool,'query'>,character:string) {
  const {rowCount}=await db.query(
    `UPDATE life_state SET social=least(100,social+$2),happiness=least(100,happiness+1),last_chat_at=now(),revision=revision+1
     WHERE character_id=$1 AND (last_chat_at IS NULL OR last_chat_at<now()-$3*interval '1 second')`,
    [character,needRules.chat.social,needRules.chat.cooldownSeconds]);
  if(!rowCount) return;
  await gainExperience(db as Pick<PoolClient,'query'>,character,'chat');
  presenceBus.emit('needs',character);
}

async function whereIs(client:PoolClient,character:string) {
  const {rows:[stored]}=await client.query<{zone:Zone;x:number;z:number;place:string}>('SELECT zone,x,z,place FROM character_positions WHERE character_id=$1',[character]);
  return seats.get(character)??stored;
}
async function requirePlace(client:PoolClient,character:string,kind:ActivityKind) {
  const here=await whereIs(client,character);
  if(kind==='sit') {
    // §31: any seat will do; at home the seats are the owner's sofa and dining table, wherever they stand.
    const zone=here?.zone??'district', pieces=isHome(zone)&&here?.place?homeLayout(zone,await piecesOf(client,here.place)):[];
    if(!here||!seatNear(zone,here,pieces)) throw new Refused('WRONG_PLACE');
    return here;
  }
  const spot=activityAt(kind,here?.zone??'district');
  if(!here||!spot||distance(here,spot)>spot.reach+needRules.placeSlack) throw new Refused('WRONG_PLACE');
  return here;
}

async function perform(client:PoolClient,character:string,body:ActivityCommand) {
  const state=await lockState(client,character);
  const {rows:[open]}=await client.query<{id:string;kind:ActivityKind;ready:boolean}>(
    'SELECT id,kind,ready_at<=clock_timestamp() AS ready FROM need_activities WHERE character_id=$1 AND ended_at IS NULL',[character]);
  if(body.kind==='start') {
    if(open) throw new Refused('ACTIVITY_ACTIVE');
    if((await client.query('SELECT 1 FROM study_sessions WHERE character_id=$1 AND ended_at IS NULL',[character])).rowCount) throw new Refused('STUDY_ACTIVE');
    if((await client.query('SELECT 1 FROM course_lessons WHERE character_id=$1 AND ended_at IS NULL',[character])).rowCount) throw new Refused('LESSON_ACTIVE');
    const rule=needActivities[body.activity];
    await requirePlace(client,character,body.activity);
    if(state[rule.main]===(rule.main==='stress'?0:100)) throw new Refused('NEEDS_FULL');
    if((Object.entries(rule.effects) as [NeedId,number][]).some(([need,value])=>need!=='stress'&&value<0&&state[need]<-value)) throw new Refused('NEEDS_LOW');
    await client.query("INSERT INTO need_activities(character_id,kind,ready_at) VALUES ($1,$2,clock_timestamp()+$3*interval '1 second')",
      [character,body.activity,rule.seconds]);
    return;
  }
  if(!open||open.id!==body.id) {
    // Repeating a request that already went through answers with the current state instead of paying out twice.
    const {rowCount}=await client.query('SELECT 1 FROM need_activities WHERE id=$1 AND character_id=$2 AND completed=$3',[body.id,character,body.kind==='finish']);
    if(rowCount) return;
    throw new Refused('ACTIVITY_MISSING');
  }
  if(body.kind==='finish') {
    if(!open.ready) throw new Refused('ACTIVITY_EARLY');
    const here=await requirePlace(client,character,open.kind);
    const effects:Partial<Record<NeedId,number>>={...needActivities[open.kind].effects};
    if(open.kind==='social') {
      // Company makes it better: real players standing close by count, up to a limit.
      const company=[...seats].filter(([other,seat])=>other!==character&&seat.zone===here.zone&&distance(seat,here)<=needRules.company.radius).length;
      const bonus=Math.min(needRules.company.max,company)*needRules.company.perPlayer;
      effects.social=(effects.social??0)+bonus;effects.happiness=(effects.happiness??0)+bonus;
    }
    await changeNeeds(client,character,effects);
    if(open.kind==='sport'||open.kind==='social') await gainExperience(client,character,open.kind);
  }
  await client.query('UPDATE need_activities SET ended_at=clock_timestamp(),completed=$2 WHERE id=$1',[open.id,body.kind==='finish']);
  await client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[character]);
}

/** What the character is busy with, shown to the people around. */
export async function openActivity(db:Pool,character:string) {
  const {rows:[open]}=await db.query<{kind:string}>("SELECT kind FROM need_activities WHERE character_id=$1 AND ended_at IS NULL UNION ALL SELECT 'lesson' FROM course_lessons WHERE character_id=$1 AND ended_at IS NULL",[character]);
  return open?.kind??'';
}

export function registerNeeds(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.post<{Body:ActivityCommand}>('/life/activity',{schema:{body:schema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    try {
      const {id,state}=await transaction(db,async client=>{
        const {rows:[character]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
        if(!character) throw new Refused('CHARACTER_REQUIRED');
        await perform(client,character.id,request.body);
        return {id:character.id,state:await snapshot(client,character.id)};
      });
      presenceBus.emit('activity',id,state.activity?.kind??'');
      return state;
    } catch(error) {
      if(!(error instanceof Refused)) throw error;
      return reply.code(error.code==='CHARACTER_REQUIRED'?404:409).send({code:error.code});
    }
  });
}
