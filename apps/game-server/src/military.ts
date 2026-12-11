import {createHash} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {militaryRules,militaryTaskKinds,onTrack,professions,seniority,type MilitaryTaskKind} from '@life/game-config';
import type {Zone} from '@life/shared';
import {workplaces} from '@life/world-system';
import {makeMini,solves,type MiniTask} from './minis.ts';
import {creditShift,employmentOf,hasAuthority,openShift} from './professions.ts';
import {seats} from './seats.ts';
import {transaction} from './transaction.ts';

/**
 * §26 barracks duties: a board of system-made duties per time slot. A superior with `assign` hands one to a soldier on
 * duty below them; after `freeAfterMinutes` an unassigned duty may be taken by anyone on duty. Duties are solved with a
 * mini task inside the barracks and pay experience in the soldier profession; the superior who assigned it gets a little too.
 */
type Db=Pick<PoolClient,'query'>;
export type MilitaryCommand=
  |{kind:'assign';task:string;target:string}
  |{kind:'take';task:string}
  |{kind:'solve';task:string;answer:number[]};
class Refused extends Error {}
const kinds=Object.keys(militaryTaskKinds) as MilitaryTaskKind[];
const slotNow=()=>Math.floor(Date.now()/60000/militaryRules.slotMinutes);
const slotStart=(slot:number)=>slot*militaryRules.slotMinutes*60000;
const hash=(text:string)=>createHash('sha256').update(text).digest().readUInt32BE(0);
const barracks=()=>workplaces.barracks.zone as Zone;

/** The board of one slot. Same slot, same duties, on every server; no kind twice in a row. */
export function boardOf(slot:number) {
  const start=hash('military:'+slot)%kinds.length;
  return Array.from({length:militaryRules.perSlot},(_,i)=>{const kind=kinds[(start+i*3)%kinds.length];return {id:`${slot}:${i}`,kind};});
}
const parse=(id:string)=>{
  const slot=Number(id.split(':')[0]);
  return slot>=slotNow()-1&&slot<=slotNow()?boardOf(slot).find(item=>item.id===id):undefined;
};
type Soldier={id:string;name:string;track:string|null;rank:number;title:string;seniority:number};
/** Soldiers with an open shift right now, with their ladder and title. */
async function onDutySoldiers(client:Db):Promise<Soldier[]> {
  const {rows}=await client.query<{id:string;name:string;track:string|null;rank:number}>(
    `SELECT c.id,c.name,g.track,coalesce(g.rank,0)::int AS rank FROM profession_employments e JOIN characters c ON c.id=e.character_id
     LEFT JOIN profession_progress g ON g.character_id=e.character_id AND g.profession='soldier'
     WHERE e.profession='soldier' AND e.ended_at IS NULL AND c.retired_at IS NULL
       AND EXISTS(SELECT 1 FROM work_shifts s WHERE s.employment_id=e.id AND s.ended_at IS NULL)`);
  return rows.map(row=>({...row,title:onTrack(professions.soldier,row.track).career[row.rank]?.name??'',seniority:seniority(row.track,row.rank)}));
}
async function onDuty(client:Db,character:string) {
  const job=await employmentOf(client,character);
  return Boolean(job&&job.profession==='soldier'&&await openShift(client,character));
}
async function zoneOf(client:Db,character:string) {
  const {rows:[stored]}=await client.query<{zone:Zone}>('SELECT zone FROM character_positions WHERE character_id=$1',[character]);
  return seats.get(character)?.zone??stored?.zone;
}
/** Duties left open from a slot that is over are dropped, so nobody is stuck with one. */
const expire=(client:Db)=>client.query("DELETE FROM military_tasks WHERE done_at IS NULL AND split_part(id,':',1)::bigint<$1",[slotNow()-1]);

export async function militaryState(client:Db,character:string) {
  const slot=slotNow(), duty=await onDuty(client,character), canAssign=await hasAuthority(client,character,'assign');
  const soldiers=duty?await onDutySoldiers(client):[], me=soldiers.find(item=>item.id===character);
  const {rows:taken}=await client.query<{id:string;soldier:string;by:string|null;done:boolean}>(
    `SELECT t.id,c.name AS soldier,b.name AS by,t.done_at IS NOT NULL AS done FROM military_tasks t JOIN characters c ON c.id=t.soldier_id
     LEFT JOIN characters b ON b.id=t.assigned_by WHERE t.id LIKE $1`,[slot+':%']);
  const {rows:[mine]}=await client.query<{id:string;task:MiniTask;by:string|null}>(
    'SELECT t.id,t.task,b.name AS by FROM military_tasks t LEFT JOIN characters b ON b.id=t.assigned_by WHERE t.soldier_id=$1 AND t.done_at IS NULL',[character]);
  const {rows:history}=await client.query<{id:string;kind:MilitaryTaskKind;by:string|null;xp:number}>(
    `SELECT t.id,t.kind,b.name AS by,t.xp_awarded AS xp FROM military_tasks t LEFT JOIN characters b ON b.id=t.assigned_by
     WHERE t.soldier_id=$1 AND t.done_at IS NOT NULL ORDER BY t.done_at DESC LIMIT 5`,[character]);
  const busy=new Set((await client.query<{id:string}>('SELECT soldier_id AS id FROM military_tasks WHERE done_at IS NULL')).rows.map(row=>row.id));
  const open=mine&&parse(mine.id);
  return {
    onDuty:duty,canAssign,atBarracks:await zoneOf(client,character)===barracks(),
    me:me?{title:me.title,seniority:me.seniority}:null,
    freeAt:new Date(slotStart(slot)+militaryRules.freeAfterMinutes*60000).toISOString(),
    nextSlotAt:new Date(slotStart(slot+1)).toISOString(),
    board:duty?boardOf(slot).map(item=>{const row=taken.find(entry=>entry.id===item.id);
      return {...item,name:militaryTaskKinds[item.kind].name,how:militaryTaskKinds[item.kind].how,soldier:row?.soldier??null,by:row?.by??null,done:row?.done??false};}):[],
    // Only those below the superior, on duty, with no duty in hand.
    subordinates:duty&&canAssign&&me?soldiers.filter(item=>item.seniority<me.seniority&&!busy.has(item.id)).map(({id,name,title})=>({id,name,title})):[],
    mine:open?{id:open.id,kind:open.kind,name:militaryTaskKinds[open.kind].name,how:militaryTaskKinds[open.kind].how,by:mine.by,mini:mine.task.view}:null,
    history:history.map(row=>({...row,name:militaryTaskKinds[row.kind].name})),
  };
}

async function addXp(client:Db,character:string,xp:number,task:boolean) {
  await client.query(`INSERT INTO profession_progress(character_id,profession,xp,tasks) VALUES ($1,'soldier',$2,$3)
    ON CONFLICT (character_id,profession) DO UPDATE SET xp=profession_progress.xp+$2,tasks=profession_progress.tasks+$3`,[character,xp,task?1:0]);
  await client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[character]);
}

export async function militaryAction(client:PoolClient,character:string,command:MilitaryCommand) {
  // One board: every command waits for the one before, so a duty is never handed out twice.
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['military']);
  if(!await onDuty(client,character)) throw new Refused('MILITARY_OFF_DUTY');
  const item=parse(command.task);
  if(!item) throw new Refused('MILITARY_TASK_MISSING');
  if(command.kind==='assign'||command.kind==='take') {
    if(Number(item.id.split(':')[0])!==slotNow()) throw new Refused('MILITARY_TASK_MISSING');
    let soldier=character, by:string|null=null;
    if(command.kind==='assign') {
      if(!await hasAuthority(client,character,'assign')) throw new Refused('MILITARY_RANK');
      const soldiers=await onDutySoldiers(client), me=soldiers.find(entry=>entry.id===character), them=soldiers.find(entry=>entry.id===command.target);
      if(!them) throw new Refused('MILITARY_TARGET_OFF_DUTY');
      if(!me||them.seniority>=me.seniority) throw new Refused('MILITARY_NOT_JUNIOR');
      soldier=them.id;by=character;
    } else if(Date.now()<slotStart(slotNow())+militaryRules.freeAfterMinutes*60000) throw new Refused('MILITARY_WAIT_ASSIGN');
    if((await client.query('SELECT 1 FROM military_tasks WHERE soldier_id=$1 AND done_at IS NULL',[soldier])).rowCount) throw new Refused('MILITARY_BUSY');
    const {rowCount}=await client.query('INSERT INTO military_tasks(id,kind,soldier_id,assigned_by,task) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING',
      [item.id,item.kind,soldier,by,makeMini(militaryTaskKinds[item.kind].mini)]);
    if(!rowCount) throw new Refused('MILITARY_TASK_TAKEN');
    return;
  }
  const {rows:[open]}=await client.query<{task:MiniTask;ms:number;by:string|null}>(
    'SELECT task,assigned_by AS by,extract(epoch FROM clock_timestamp()-taken_at)::float8*1000 AS ms FROM military_tasks WHERE id=$1 AND soldier_id=$2 AND done_at IS NULL',[item.id,character]);
  if(!open) throw new Refused('MILITARY_TASK_MISSING');
  if(await zoneOf(client,character)!==barracks()) throw new Refused('WRONG_PLACE');
  if(open.ms<open.task.minMs||!solves(open.task,command.answer)) throw new Refused('MINI_WRONG');
  await client.query('UPDATE military_tasks SET done_at=clock_timestamp(),xp_awarded=$2 WHERE id=$1',[item.id,militaryRules.xp]);
  await addXp(client,character,militaryRules.xp,true);
  await creditShift(client,character);
  if(open.by) await addXp(client,open.by,militaryRules.assignXp,false);
}

export function registerMilitary(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function handle(request:FastifyRequest,command?:MilitaryCommand) {
    const user=await identity(request);
    if(!user) return {status:401,body:{code:'SIGN_IN'}};
    return transaction(db,async client=>{
      const {rows:[character]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
      if(!character) return {status:404,body:{code:'CHARACTER_REQUIRED'}};
      await expire(client);
      if(command) {
        await client.query('SAVEPOINT military');
        try {await militaryAction(client,character.id,command);}
        catch(error) {
          if(!(error instanceof Refused)) throw error;
          await client.query('ROLLBACK TO SAVEPOINT military');
          return {status:409,body:{code:error.message,...await militaryState(client,character.id)}};
        }
      }
      return {status:200,body:await militaryState(client,character.id)};
    });
  }
  const schema={type:'object',required:['kind','task'],properties:{
    kind:{enum:['assign','take','solve']},task:{type:'string',maxLength:40,pattern:'^[0-9]+:[0-9]+$'},target:{type:'string',format:'uuid'},
    answer:{type:'array',maxItems:40,items:{type:'integer',minimum:-1,maximum:100}},
  },additionalProperties:false};
  api.get('/military',async(request,reply)=>{const result=await handle(request);return reply.code(result.status).send(result.body);});
  api.post<{Body:MilitaryCommand}>('/military/action',{schema:{body:schema}},async(request,reply)=>{const result=await handle(request,request.body);return reply.code(result.status).send(result.body);});
}
