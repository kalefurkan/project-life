import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {coopRules} from '@life/game-config';
import type {CoopCommand,CoopState} from '@life/shared';
import {Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {transaction} from './transaction.ts';

/**
 * V2.1 multiplayer co-op task. One shared task per UTC day. Every player adds units of work (one per cooldown, at most their share); the task
 * is ready once at least `partners` different characters have each finished their share, and only those players claim the reward, once each.
 * A single player can never finish it alone.
 */
async function today(client:PoolClient) {
  const {rows:[task]}=await client.query<{id:string}>(
    `INSERT INTO coop_tasks(day,need_each,partners,reward_minor) VALUES ((now() AT TIME ZONE 'UTC')::date,$1,$2,$3)
     ON CONFLICT (day) DO UPDATE SET day=coop_tasks.day RETURNING id`,[coopRules.needEach,coopRules.partners,coopRules.rewardMinor]);
  return task.id;
}
export async function coopState(client:PoolClient,character:string):Promise<CoopState> {
  const task=await today(client);
  const {rows:[row]}=await client.query<{need:number;partners:number;reward:number;mine:number;finished:number;claimed:boolean;last:string|null}>(
    `SELECT t.need_each AS need,t.partners,t.reward_minor::float8 AS reward,
       coalesce((SELECT units FROM coop_progress WHERE task_id=t.id AND character_id=$2),0)::int AS mine,
       (SELECT count(*) FROM coop_progress WHERE task_id=t.id AND units>=t.need_each)::int AS finished,
       coalesce((SELECT claimed_transfer IS NOT NULL FROM coop_progress WHERE task_id=t.id AND character_id=$2),false) AS claimed,
       (SELECT last_at FROM coop_progress WHERE task_id=t.id AND character_id=$2) AS last
     FROM coop_tasks t WHERE t.id=$1`,[task,character]);
  const next=row.last?new Date(Date.parse(row.last)+coopRules.cooldownSeconds*1000):null;
  return {title:coopRules.title,hint:coopRules.hint,needEach:row.need,partners:row.partners,rewardMinor:row.reward,mine:row.mine,finished:row.finished,
    ready:row.finished>=row.partners,claimed:row.claimed,readyAt:next&&next.getTime()>Date.now()?next.toISOString():null};
}
export async function coopAct(client:PoolClient,character:string,body:CoopCommand):Promise<CoopState> {
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[character]);
  const task=await today(client), state=await coopState(client,character);
  if(body.kind==='work') {
    if(state.mine>=state.needEach) throw new Refused('COOP_SHARE_DONE');
    const {rowCount}=await client.query(
      `INSERT INTO coop_progress(task_id,character_id,units,last_at) VALUES ($1,$2,1,clock_timestamp())
       ON CONFLICT (task_id,character_id) DO UPDATE SET units=coop_progress.units+1,last_at=clock_timestamp()
       WHERE coop_progress.last_at IS NULL OR coop_progress.last_at<=clock_timestamp()-$3*interval '1 second'`,[task,character,coopRules.cooldownSeconds]);
    if(!rowCount) throw new Refused('COOP_WAIT');
  } else {
    if(state.mine<state.needEach) throw new Refused('COOP_SHARE_OPEN');
    if(!state.ready) throw new Refused('COOP_PARTNER_MISSING');
    if(state.claimed) throw new Refused('COOP_CLAIMED');
    const life=await lockState(client,character);
    if(life.balanceMinor+life.bankBalanceMinor+state.rewardMinor>2_000_000_000) throw new Refused('WALLET_LIMIT');
    const id=await transfer(client,'wallet:'+character,'treasury',state.rewardMinor,'coop_reward');
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2,revision=revision+1 WHERE character_id=$1',[character,state.rewardMinor]);
    await client.query('UPDATE coop_progress SET claimed_transfer=$3 WHERE task_id=$1 AND character_id=$2',[task,character,id]);
  }
  return coopState(client,character);
}

export function registerCoop(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    return character?{status:200,code:'',id:character.id}:{status:404,code:'CHARACTER_REQUIRED',id:null};
  }
  api.get('/coop',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,client=>coopState(client,id));
  });
  api.post<{Body:CoopCommand}>('/coop/action',{schema:{body:{type:'object',additionalProperties:false,required:['kind'],properties:{kind:{enum:['work','claim']}}}}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    try {return await transaction(db,client=>coopAct(client,id,request.body));}
    catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });
}
