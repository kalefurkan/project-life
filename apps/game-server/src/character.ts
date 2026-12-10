import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {ageRequirements,apprenticeshipRules,clothing,jobMinAge,militaryRetirement,pensionRules,skillGains,skillRules,starterClothing,starterQuests,tradeSkills} from '@life/game-config';
import type {CharacterCommand,CharacterProgress,GameCalendar} from '@life/shared';
import {ageSql} from './age.ts';
import {transfer} from './ledger.ts';
import {retirementTerms} from './professions.ts';
import {lockState} from './life.ts';
import {presenceBus} from './presence-bus.ts';
import {gainSkills} from './skills.ts';
import {transaction} from './transaction.ts';

type Trade = keyof typeof apprenticeshipRules.trades;
class Refused extends Error {
  code:string;
  constructor(code:string) {super(code);this.code=code;}
}
const trades=Object.keys(apprenticeshipRules.trades) as Trade[];
const only=(kind:string|string[],extra:Record<string,unknown>={})=>({
  type:'object',additionalProperties:false,required:['kind',...Object.keys(extra)],
  properties:{kind:Array.isArray(kind)?{enum:kind}:{const:kind},...extra},
});
const schema={oneOf:[
  only('equip',{itemId:{enum:clothing.map(item=>item.id)}}),
  only('claim_quest',{questId:{enum:starterQuests.map(quest=>quest.id)}}),
  only('start_apprenticeship',{trade:{enum:trades}}),
  only(['finish_apprenticeship','retire','return_to_work','claim_pension']),
]};

/** The starting conditions every new character owns: basic education, a full set of clothes and a place on the map. */
export async function grantStart(client:PoolClient,id:string,outfit:string,zone:string|null) {
  await client.query("INSERT INTO character_education(character_id,level) VALUES ($1,'basic')",[id]);
  await client.query('INSERT INTO character_wardrobe(character_id,item_id) SELECT $1,unnest($2::text[])',[id,[outfit,...starterClothing]]);
  if(zone) await recordVisit(client,id,zone);
}

export function recordVisit(db:Pick<PoolClient,'query'>|Pick<Pool,'query'>,id:string,zone:string) {
  return (db as Pick<PoolClient,'query'>).query('INSERT INTO character_visits(character_id,zone) VALUES ($1,$2) ON CONFLICT DO NOTHING',[id,zone]);
}

export async function readCalendar(client:Pick<PoolClient,'query'>|Pick<Pool,'query'>):Promise<GameCalendar> {
  const {rows:[row]}=await (client as Pick<PoolClient,'query'>).query<GameCalendar>(
    'SELECT game_days_now() AS day,game_years_now() AS year,real_minutes_per_day AS "minutesPerDay",paused FROM game_calendar');
  return row;
}

/** Finished tasks of one trade since a moment, counted from the job records themselves. */
async function tasksSince(client:PoolClient,id:string,trade:Trade,since:Date) {
  const table={market:'market_shifts',barber:'barber_services',office:'office_shifts'}[trade];
  const {rows:[row]}=await client.query<{count:number}>(
    `SELECT count(*)::int AS count FROM ${table} WHERE character_id=$1 AND completed_at>=$2`,[id,since]);
  return row.count;
}

async function progress(client:PoolClient,id:string):Promise<CharacterProgress> {
  const {rows:[me]}=await client.query<{age:number;outfit:string;retired:boolean;veteran:boolean}>(
    `SELECT ${ageSql} AS age,outfit,retired_at IS NOT NULL AS retired,officer_retired_at IS NOT NULL AS veteran FROM characters WHERE id=$1`,[id]);
  const list=async(sql:string)=>(await client.query<{v:string}>(sql,[id])).rows.map(row=>row.v);
  const education=await list('SELECT level AS v FROM character_education WHERE character_id=$1 ORDER BY earned_at');
  const certificates=await list('SELECT certificate AS v FROM character_certificates WHERE character_id=$1 ORDER BY earned_at');
  const wardrobe=await list('SELECT item_id AS v FROM character_wardrobe WHERE character_id=$1 ORDER BY item_id');
  const visits=await list('SELECT zone AS v FROM character_visits WHERE character_id=$1');
  const actions=await list('SELECT DISTINCT kind AS v FROM life_actions WHERE character_id=$1');
  const claimed=await list('SELECT quest_id AS v FROM character_quests WHERE character_id=$1');
  const {rows:[job]}=await client.query<{done:boolean}>(
    `SELECT EXISTS(SELECT 1 FROM market_shifts WHERE character_id=$1 AND completed_at IS NOT NULL)
     OR EXISTS(SELECT 1 FROM barber_services WHERE character_id=$1 AND completed_at IS NOT NULL)
     OR EXISTS(SELECT 1 FROM office_shifts WHERE character_id=$1 AND completed_at IS NOT NULL)
     OR EXISTS(SELECT 1 FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NOT NULL)
     OR EXISTS(SELECT 1 FROM construction_jobs WHERE character_id=$1 AND completed_at IS NOT NULL) AS done`,[id]);
  const facts:Record<typeof starterQuests[number]['id'],boolean>={settle:visits.includes('lodging'),explore:visits.includes('market'),
    shop:actions.includes('buy'),refresh:actions.includes('consume'),save:actions.includes('deposit'),work:job.done};
  const {rows:[training]}=await client.query<{trade:Trade;started:Date;completed:boolean}>(
    'SELECT trade,started_at AS started,completed_at IS NOT NULL AS completed FROM apprenticeships WHERE character_id=$1',[id]);
  const calendar=await readCalendar(client);
  const {rowCount:paidToday}=await client.query('SELECT 1 FROM pension_payments WHERE character_id=$1 AND day=$2',[id,Math.floor(calendar.day)]);
  const {veteran,...mine}=me;
  return {...mine,retiredAs:veteran?militaryRetirement.title:null,education,certificates,wardrobe,calendar,
    quests:starterQuests.map(quest=>({id:quest.id,done:facts[quest.id],claimed:claimed.includes(quest.id)})),
    apprenticeship:training?{trade:training.trade,completed:training.completed,progress:training.completed?apprenticeshipRules.tasks
      :Math.min(apprenticeshipRules.tasks,await tasksSince(client,id,training.trade,training.started))}:null,
    retirement:await retirementTerms(client,id),pensionReady:me.retired&&!paidToday};
}

async function pay(client:PoolClient,id:string,amount:number,reason:'starter_quest'|'apprenticeship'|'pension') {
  const state=await lockState(client,id);
  if(state.balanceMinor+state.bankBalanceMinor+amount>2_000_000_000) throw new Refused('WALLET_LIMIT');
  const transferId=await transfer(client,'wallet:'+id,'treasury',amount,reason);
  await client.query('UPDATE life_state SET balance_minor=balance_minor+$2,revision=revision+1 WHERE character_id=$1',[id,amount]);
  return transferId;
}

async function perform(client:PoolClient,id:string,body:CharacterCommand) {
  // Every command of one character runs alone: the row lock makes repeats and races see the finished result.
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[id]);
  const now=await progress(client,id);
  switch(body.kind) {
    case 'equip': {
      const item=clothing.find(entry=>entry.id===body.itemId);
      if(item?.slot!=='top'||!now.wardrobe.includes(item.id)) throw new Refused('CLOTHES_MISSING');
      await client.query('UPDATE characters SET outfit=$2 WHERE id=$1',[id,item.id]);
      return;
    }
    case 'claim_quest': {
      const quest=now.quests.find(entry=>entry.id===body.questId)!;
      if(quest.claimed) return;                                   // a repeat never pays twice
      if(!quest.done) throw new Refused('QUEST_OPEN');
      const transferId=await pay(client,id,starterQuests.find(entry=>entry.id===quest.id)!.rewardMinor,'starter_quest');
      await client.query('INSERT INTO character_quests(character_id,quest_id,transfer_id) VALUES ($1,$2,$3)',[id,quest.id,transferId]);
      await gainSkills(client,id,skillRules.quests[quest.id]??{});
      return;
    }
    case 'start_apprenticeship':
      if(now.apprenticeship) throw new Refused('APPRENTICESHIP_TAKEN');
      if(now.age>apprenticeshipRules.maxAge) throw new Refused('TOO_OLD');
      if(now.age<jobMinAge[body.trade]) throw new Refused('TOO_YOUNG');
      await client.query('INSERT INTO apprenticeships(character_id,trade) VALUES ($1,$2)',[id,body.trade]);
      return;
    case 'finish_apprenticeship': {
      const training=now.apprenticeship;
      if(!training) throw new Refused('APPRENTICESHIP_MISSING');
      if(training.completed) return;
      if(training.progress<apprenticeshipRules.tasks) throw new Refused('APPRENTICESHIP_OPEN');
      const transferId=await pay(client,id,apprenticeshipRules.rewardMinor,'apprenticeship');
      await client.query('UPDATE apprenticeships SET completed_at=clock_timestamp(),transfer_id=$2 WHERE character_id=$1',[id,transferId]);
      await client.query('INSERT INTO character_certificates(character_id,certificate) VALUES ($1,$2)',[id,'apprentice_'+training.trade]);
      await gainSkills(client,id,skillGains(tradeSkills[training.trade],skillRules.apprenticeshipXp));
      return;
    }
    case 'retire': {
      if(now.retired) return;
      if(now.age<now.retirement.age) throw new Refused('TOO_YOUNG');
      const {rows:[busy]}=await client.query<{busy:boolean}>(
        `SELECT EXISTS(SELECT 1 FROM company_staff WHERE character_id=$1 AND ended_at IS NULL)
         OR EXISTS(SELECT 1 FROM profession_duties WHERE character_id=$1 AND completed_at IS NULL AND cancelled_at IS NULL)
         OR EXISTS(SELECT 1 FROM work_shifts WHERE character_id=$1 AND ended_at IS NULL)
         OR EXISTS(SELECT 1 FROM market_shifts WHERE character_id=$1 AND completed_at IS NULL)
         OR EXISTS(SELECT 1 FROM barber_services WHERE character_id=$1 AND completed_at IS NULL)
         OR EXISTS(SELECT 1 FROM office_shifts WHERE character_id=$1 AND completed_at IS NULL)
         OR EXISTS(SELECT 1 FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL)
         OR EXISTS(SELECT 1 FROM construction_jobs WHERE character_id=$1 AND completed_at IS NULL) AS busy`,[id]);
      if(busy.busy) throw new Refused('RETIRE_BUSY');
      await client.query('UPDATE profession_employments SET ended_at=clock_timestamp() WHERE character_id=$1 AND ended_at IS NULL',[id]);
      // An officer (Teğmen and up) who retires becomes an "Emekli subay" for good.
      await client.query(`UPDATE characters SET retired_at=clock_timestamp(),officer_retired_at=coalesce(officer_retired_at,
        CASE WHEN EXISTS(SELECT 1 FROM profession_progress WHERE character_id=$1 AND profession='soldier' AND track='officer' AND rank>=1) THEN clock_timestamp() END) WHERE id=$1`,[id]);
      return;
    }
    case 'return_to_work':
      await client.query('UPDATE characters SET retired_at=NULL WHERE id=$1',[id]);
      return;
    case 'claim_pension': {
      if(!now.retired) throw new Refused('NOT_RETIRED');
      if(!now.pensionReady) return;
      const transferId=await pay(client,id,now.retirement.dailyMinor,'pension');
      await client.query('INSERT INTO pension_payments(character_id,day,transfer_id) VALUES ($1,$2,$3)',[id,Math.floor(now.calendar.day),transferId]);
    }
  }
}

export function registerCharacter(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/calendar',async()=>readCalendar(db as unknown as PoolClient));

  const handle=async(request:FastifyRequest,body?:CharacterCommand)=>{
    const user=await identity(request);
    if(!user) return {status:401,body:{code:'SIGN_IN'}};
    try {
      const result=await transaction(db,async client=>{
        const {rows:[character]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
        if(!character) throw new Refused('CHARACTER_REQUIRED');
        if(body) await perform(client,character.id,body);
        return {id:character.id,state:await progress(client,character.id)};
      });
      if(body?.kind==='equip') presenceBus.emit('outfit',result.id,result.state.outfit);
      return {status:200,body:result.state};
    } catch(error) {
      if(!(error instanceof Refused)) throw error;
      return {status:error.code==='CHARACTER_REQUIRED'?404:409,body:{code:error.code}};
    }
  };
  api.get('/character/progress',async(request,reply)=>{
    const result=await handle(request);
    return reply.code(result.status).send(result.body);
  });
  api.post<{Body:CharacterCommand}>('/character/action',{schema:{body:schema}},async(request,reply)=>{
    const result=await handle(request,request.body);
    return reply.code(result.status).send(result.body);
  });
}
