import {randomInt} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {arenaRules} from '@life/game-config';
import type {ArenaCommand,ArenaMatchView,ArenaState} from '@life/shared';
import {ageSql} from './age.ts';
import {Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {detainedUntil} from './police.ts';
import {transaction} from './transaction.ts';

/**
 * V2.1 PvP test arena. Only adults, only by choice (one opens a match, another accepts it), every strike judged here: the damage is rolled by the
 * server, never sent by a client, and a strike waits for its cooldown. A match is its own record, separate from the city. Money is never taken
 * from anybody: the winner is paid from the treasury, the loser has a short recovery during which work and the arena stay closed.
 */
type Db=Pick<PoolClient,'query'>;
type Match={id:string;a:string;b:string|null;aName:string;bName:string|null;status:string;aHp:number;bHp:number;aLast:string|null;bLast:string|null};
const matchSql=`SELECT m.id,m.a_id AS a,m.b_id AS b,ca.name AS "aName",cb.name AS "bName",m.status,m.a_hp AS "aHp",m.b_hp AS "bHp",m.a_last AS "aLast",m.b_last AS "bLast"
  FROM arena_matches m JOIN characters ca ON ca.id=m.a_id LEFT JOIN characters cb ON cb.id=m.b_id`;

/** Work and other duties are closed to somebody inside a match or still recovering from one. */
export async function arenaBusy(client:Db,character:string) {
  const {rows:[row]}=await client.query<{inside:boolean;recovering:boolean}>(
    `SELECT EXISTS(SELECT 1 FROM arena_matches WHERE status='active' AND $1 IN (a_id,b_id)) AS inside,
     EXISTS(SELECT 1 FROM arena_recovery WHERE character_id=$1 AND until>clock_timestamp()) AS recovering`,[character]);
  return row.inside?'ARENA_ACTIVE':row.recovering?'RECOVERING':undefined;
}
async function sweep(client:Db) {
  await client.query(`UPDATE arena_matches SET status='cancelled',done_at=clock_timestamp() WHERE status='waiting' AND updated_at<clock_timestamp()-$1*interval '1 second'`,[arenaRules.waitingExpireSeconds]);
  await client.query(`UPDATE arena_matches SET status='cancelled',done_at=clock_timestamp() WHERE status='active' AND updated_at<clock_timestamp()-$1*interval '1 second'`,[arenaRules.idleExpireSeconds]);
}
async function mineOf(client:Db,character:string) {
  const {rows:[row]}=await client.query<Match>(`${matchSql} WHERE m.status IN ('waiting','active') AND $1 IN (m.a_id,m.b_id)`,[character]);
  return row;
}
const viewOf=(m:Match,me:string):ArenaMatchView=>{
  const first=m.a===me, last=first?m.aLast:m.bLast;
  return {id:m.id,status:m.status as 'waiting'|'active',opponent:first?m.bName:m.aName,myHp:first?m.aHp:m.bHp,theirHp:first?m.bHp:m.aHp,
    strikeAt:last&&Date.parse(last)+arenaRules.strikeCooldownSeconds*1000>Date.now()?new Date(Date.parse(last)+arenaRules.strikeCooldownSeconds*1000).toISOString():null};
};
export async function arenaState(client:Db,character:string):Promise<ArenaState> {
  await sweep(client);
  const {rows:[me]}=await client.query<{age:number;until:string|null}>(
    `SELECT ${ageSql} AS age,(SELECT until FROM arena_recovery WHERE character_id=c.id AND until>clock_timestamp()) AS until FROM characters c WHERE c.id=$1`,[character]);
  const busy=await detainedUntil(client,character)?'DETAINED':null;
  const reason=me.age<arenaRules.minAge?'ARENA_ADULTS_ONLY':me.until?'RECOVERING':busy;
  const mine=await mineOf(client,character);
  const {rows:open}=await client.query<{id:string;name:string}>(
    `SELECT m.id,c.name FROM arena_matches m JOIN characters c ON c.id=m.a_id WHERE m.status='waiting' AND m.a_id<>$1 ORDER BY m.created_at LIMIT 10`,[character]);
  const {rows:[last]}=await client.query<{won:boolean;opponent:string;at:string}>(
    `SELECT m.winner_id=$1 AS won,CASE WHEN m.a_id=$1 THEN cb.name ELSE ca.name END AS opponent,m.done_at AS at
     FROM arena_matches m JOIN characters ca ON ca.id=m.a_id JOIN characters cb ON cb.id=m.b_id WHERE m.status='done' AND $1 IN (m.a_id,m.b_id) ORDER BY m.done_at DESC LIMIT 1`,[character]);
  return {eligible:!reason&&!mine,reason,recoveringUntil:me.until,mine:mine?viewOf(mine,character):null,open:mine?[]:open,last:last??null,
    rewardMinor:arenaRules.rewardMinor,recoverySeconds:arenaRules.recoverySeconds,hp:arenaRules.hp};
}
export async function arenaAct(client:PoolClient,character:string,body:ArenaCommand):Promise<ArenaState> {
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[character]);
  await sweep(client);
  const state=await arenaState(client,character), mine=await mineOf(client,character);
  if(body.kind==='open'||body.kind==='accept') {
    if(state.reason) throw new Refused(state.reason);
    if(mine) throw new Refused('ARENA_IN_MATCH');
    if(await arenaBusyElsewhere(client,character)) throw new Refused('BUSY');
    if(body.kind==='open') await client.query('INSERT INTO arena_matches(a_id) VALUES ($1)',[character]);
    else if(body.kind==='accept') {
      // The opponent is locked too, so that a match cannot be accepted twice or by someone who just left.
      const {rows:[other]}=await client.query<Match>(`${matchSql} WHERE m.id=$1 AND m.status='waiting' FOR UPDATE OF m`,[body.id]);
      if(!other) throw new Refused('ARENA_MATCH_GONE');
      if(other.a===character) throw new Refused('ARENA_OWN_MATCH');
      if(await arenaBusy(client,other.a)) throw new Refused('ARENA_MATCH_GONE');
      await client.query("UPDATE arena_matches SET b_id=$2,status='active',updated_at=clock_timestamp() WHERE id=$1",[body.id,character]);
    }
    return arenaState(client,character);
  }
  if(!mine) throw new Refused('ARENA_NO_MATCH');
  if(body.kind==='cancel') {
    if(mine.status!=='waiting') throw new Refused('ARENA_ACTIVE');
    await client.query("UPDATE arena_matches SET status='cancelled',done_at=clock_timestamp() WHERE id=$1",[mine.id]);
    return arenaState(client,character);
  }
  if(mine.status!=='active') throw new Refused('ARENA_WAITING');
  const iAmA=mine.a===character, rival=iAmA?mine.b!:mine.a;
  if(body.kind==='yield') {await finish(client,mine,rival,character);return arenaState(client,character);}
  // strike: the cooldown and the damage are the server's
  const {rowCount}=await client.query(
    `UPDATE arena_matches SET ${iAmA?'a_last':'b_last'}=clock_timestamp(),updated_at=clock_timestamp() WHERE id=$1 AND status='active'
     AND (${iAmA?'a_last':'b_last'} IS NULL OR ${iAmA?'a_last':'b_last'}<=clock_timestamp()-$2*interval '1 second')`,[mine.id,arenaRules.strikeCooldownSeconds]);
  if(!rowCount) throw new Refused('ARENA_WAIT');
  const damage=randomInt(arenaRules.minDamage,arenaRules.maxDamage+1);
  const {rows:[after]}=await client.query<{hp:number}>(
    `UPDATE arena_matches SET ${iAmA?'b_hp':'a_hp'}=greatest(0,${iAmA?'b_hp':'a_hp'}-$2) WHERE id=$1 RETURNING ${iAmA?'b_hp':'a_hp'} AS hp`,[mine.id,damage]);
  if(after.hp<=0) await finish(client,mine,character,rival);
  return arenaState(client,character);
}
const arenaBusyElsewhere=async(client:Db,character:string)=>Boolean((await client.query(
  `SELECT 1 FROM work_shifts WHERE character_id=$1 AND ended_at IS NULL AND end_day>game_days_now()
   UNION ALL SELECT 1 FROM profession_duties WHERE character_id=$1 AND completed_at IS NULL AND cancelled_at IS NULL`,[character])).rowCount);

/** One winner, one loser, the reward from the treasury once; the loser rests for a while. Nobody's money is touched. */
async function finish(client:PoolClient,match:Match,winner:string,loser:string) {
  const {rowCount}=await client.query("UPDATE arena_matches SET status='done',winner_id=$2,done_at=clock_timestamp() WHERE id=$1 AND status='active'",[match.id,winner]);
  if(!rowCount) return;
  const life=await lockState(client,winner);
  if(life.balanceMinor+life.bankBalanceMinor+arenaRules.rewardMinor<=2_000_000_000) {
    const id=await transfer(client,'wallet:'+winner,'treasury',arenaRules.rewardMinor,'arena_reward');
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2,revision=revision+1 WHERE character_id=$1',[winner,arenaRules.rewardMinor]);
    await client.query('UPDATE arena_matches SET reward_transfer=$2 WHERE id=$1',[match.id,id]);
  }
  await client.query(
    `INSERT INTO arena_recovery(character_id,until) VALUES ($1,clock_timestamp()+$2*interval '1 second')
     ON CONFLICT (character_id) DO UPDATE SET until=excluded.until`,[loser,arenaRules.recoverySeconds]);
}

export function registerArena(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    return character?{status:200,code:'',id:character.id}:{status:404,code:'CHARACTER_REQUIRED',id:null};
  }
  api.get('/arena',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,client=>arenaState(client,id));
  });
  api.post<{Body:ArenaCommand}>('/arena/action',{schema:{body:{oneOf:[
    {type:'object',additionalProperties:false,required:['kind'],properties:{kind:{enum:['open','cancel','strike','yield']}}},
    {type:'object',additionalProperties:false,required:['kind','id'],properties:{kind:{const:'accept'},id:{type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'}}},
  ]}}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    try {return await transaction(db,client=>arenaAct(client,id,request.body));}
    catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });
}
