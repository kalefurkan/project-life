import {createHash} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {dailyGoals,goalRules,weeklyGoals} from '@life/game-config';
import type {GoalMetric,GoalSpec} from '@life/game-config';
import type {GoalState,GoalView} from '@life/shared';
import {Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {transaction} from './transaction.ts';

/** §45: three goals a day and three a week. Missing one costs nothing: it just closes. */
const workReasons=['market_work','courier_delivery','barber_service','construction_work','office_work','payroll','profession_work','construction_wage'];

/** UTC day and ISO week: the periods every player shares. */
export async function periods(client:PoolClient) {
  const {rows:[row]}=await client.query<{day:Date;week:Date}>(`SELECT date_trunc('day',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AS day,
    date_trunc('week',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AS week`);
  return {day:row.day,week:row.week};
}
const key=(prefix:string,from:Date)=>prefix+from.toISOString().slice(0,10);

/** Same character and period, same three goals; different characters get different mixes. */
export function pick(pool:GoalSpec[],character:string,period:string,count=goalRules.perPeriod):GoalSpec[] {
  const rank=(goal:GoalSpec)=>createHash('sha256').update(character+period+goal.id).digest('hex');
  const chosen:GoalSpec[]=[];
  for(const goal of [...pool].sort((a,b)=>rank(a).localeCompare(rank(b)))) {
    // One goal per kind of deed, so a day is not three versions of "work".
    if(!chosen.some(item=>item.metric===goal.metric)&&chosen.length<count) chosen.push(goal);
  }
  return chosen;
}

async function counted(client:PoolClient,id:string,metric:GoalMetric,from:Date):Promise<number> {
  const wallet='wallet:'+id;
  const run=async(sql:string,values:unknown[])=>Number((await client.query<{n:number}>(sql,values)).rows[0].n);
  switch(metric) {
    case 'work': return run(`SELECT count(*)::int AS n FROM ledger_transfers WHERE debit_account=$1 AND reason=ANY($2) AND created_at>=$3`,[wallet,workReasons,from]);
    case 'shop': return run(`SELECT count(*)::int AS n FROM ledger_transfers WHERE credit_account=$1 AND reason='market_buy' AND created_at>=$2`,[wallet,from]);
    case 'deposit': return run(`SELECT count(*)::int AS n FROM ledger_transfers WHERE reason='bank_deposit' AND (debit_account=$1 OR credit_account=$1) AND created_at>=$2`,[wallet,from]);
    case 'consume': return run(`SELECT count(*)::int AS n FROM life_actions WHERE character_id=$1 AND kind='consume' AND created_at>=$2`,[id,from]);
    case 'event': return run(`SELECT count(*)::int AS n FROM event_attendees WHERE character_id=$1 AND present_at>=$2`,[id,from]);
  }
}

export async function goalState(client:PoolClient,id:string):Promise<GoalState> {
  const {day,week}=await periods(client);
  const {rows:claims}=await client.query<{goal:string;period:string}>('SELECT goal,period FROM character_goal_claims WHERE character_id=$1 AND period=ANY($2)',[id,[key('d:',day),key('w:',week)]]);
  const view=async(spec:GoalSpec,period:'day'|'week'):Promise<GoalView>=>{
    const from=period==='day'?day:week, label=key(period==='day'?'d:':'w:',from);
    return {id:spec.id,title:spec.title,target:spec.target,period,claimed:claims.some(claim=>claim.goal===spec.id&&claim.period===label),
      rewardMinor:period==='day'?goalRules.dailyRewardMinor:goalRules.weeklyRewardMinor,
      progress:Math.min(spec.target,await counted(client,id,spec.metric,from))};
  };
  const goals:GoalView[]=[];
  for(const spec of pick(dailyGoals,id,key('d:',day))) goals.push(await view(spec,'day'));
  for(const spec of pick(weeklyGoals,id,key('w:',week))) goals.push(await view(spec,'week'));
  return {goals,endsDay:new Date(day.getTime()+86_400_000).toISOString(),endsWeek:new Date(week.getTime()+7*86_400_000).toISOString()};
}

export async function claimGoal(client:PoolClient,id:string,goal:string) {
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[id]);
  const state=await goalState(client,id), found=state.goals.find(item=>item.id===goal);
  if(!found) throw new Refused('GOAL_UNKNOWN');
  if(found.claimed) throw new Refused('GOAL_CLAIMED');
  if(found.progress<found.target) throw new Refused('GOAL_OPEN');
  const {day,week}=await periods(client);
  const period=found.period==='day'?key('d:',day):key('w:',week);
  const life=await lockState(client,id);
  if(life.balanceMinor+life.bankBalanceMinor+found.rewardMinor>2_000_000_000) throw new Refused('WALLET_LIMIT');
  const transferId=await transfer(client,'wallet:'+id,'treasury',found.rewardMinor,'goal_reward');
  await client.query('UPDATE life_state SET balance_minor=balance_minor+$2,revision=revision+1 WHERE character_id=$1',[id,found.rewardMinor]);
  await client.query('INSERT INTO character_goal_claims(character_id,goal,period,transfer_id) VALUES ($1,$2,$3,$4)',[id,goal,period,transferId]);
  return goalState(client,id);
}

export function registerGoals(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    return character?{status:200,code:'',id:character.id}:{status:404,code:'CHARACTER_REQUIRED',id:null};
  }
  api.get('/goals',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,client=>goalState(client,id));
  });
  api.post<{Body:{goal:string}}>('/goals/claim',{schema:{body:{type:'object',additionalProperties:false,required:['goal'],properties:{goal:{type:'string',maxLength:40}}}}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    try {return await transaction(db,client=>claimGoal(client,id,request.body.goal));}
    catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });
}
