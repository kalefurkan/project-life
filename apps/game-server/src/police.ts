import {createHash} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {incidentKinds,policeRules,type IncidentKind} from '@life/game-config';
import type {HoodZone,Zone} from '@life/shared';
import {courierOf,distance,hoodIds} from '@life/world-system';
import {makeMini,solves,type MiniTask} from './minis.ts';
import {employmentOf,hasAuthority,openShift} from './professions.ts';
import {seats} from './seats.ts';
import {transaction} from './transaction.ts';

/**
 * §25 police duties outside the station: NPC incidents appear in every neighbourhood slot by slot (the same for everyone,
 * derived from the clock), an officer on duty claims one, solves its mini task on the spot and files a report. A
 * superior with the `review` power approves or returns reports; lost property waits at the station until it is returned.
 */
type Db=Pick<PoolClient,'query'>;
export type PoliceCommand=
  |{kind:'claim';incident:string}
  |{kind:'solve';incident:string;answer:number[];report:string}
  |{kind:'review';incident:string;verdict:'approved'|'returned'}
  |{kind:'return_lost';item:number};
class Refused extends Error {}
const hoods=():HoodZone[]=>['district',...hoodIds] as HoodZone[];
const slotNow=()=>Math.floor(Date.now()/60000/policeRules.slotMinutes);
const hash=(text:string)=>createHash('sha256').update(text).digest().readUInt32BE(0);
const kinds=Object.keys(incidentKinds) as IncidentKind[];

/** The incidents of a neighbourhood in one slot. Same input, same incidents, on every server. */
export function incidentsOf(hood:HoodZone,slot:number) {
  const spots=courierOf(hood);
  return Array.from({length:policeRules.perHood},(_,i)=>{
    const id=`${hood}:${slot}:${i}`, h=hash(id), spot=spots[(h>>>4)%spots.length];
    return {id,hood,kind:kinds[h%kinds.length],spot:spot.id,place:spot.name,point:spot.point};
  }).filter((item,i,list)=>list.findIndex(other=>other.spot===item.spot)===i);
}
function parse(id:string) {
  const [hood,slot,index]=id.split(':');
  const item=hoods().includes(hood as HoodZone)?incidentsOf(hood as HoodZone,Number(slot)).find(entry=>entry.id===id):undefined;
  return item&&Number(slot)>=slotNow()-1&&Number(index)>=0?item:undefined;
}
async function positionOf(client:Db,character:string) {
  const {rows:[stored]}=await client.query<{zone:Zone;origin:HoodZone;x:number;z:number}>('SELECT zone,origin,x,z FROM character_positions WHERE character_id=$1',[character]);
  return seats.get(character)??stored??{zone:'district' as Zone,origin:'district' as HoodZone,x:-4,z:1};
}
async function onDuty(client:Db,character:string) {
  const job=await employmentOf(client,character);
  return Boolean(job&&job.profession==='police'&&await openShift(client,character));
}
const near=(here:{zone:Zone;x:number;z:number},item:{hood:HoodZone;point:{x:number;z:number}})=>here.zone===item.hood&&distance(here,item.point)<=policeRules.reach;

export async function policeState(client:Db,character:string) {
  const duty=await onDuty(client,character), slot=slotNow();
  const {rows:taken}=await client.query<{id:string}>('SELECT id FROM police_incidents WHERE id LIKE ANY($1)',[hoods().map(hood=>`${hood}:${slot}:%`)]);
  const busy=new Set(taken.map(row=>row.id));
  const {rows:[mine]}=await client.query<{id:string;task:MiniTask}>('SELECT id,task FROM police_incidents WHERE officer_id=$1 AND solved_at IS NULL',[character]);
  const open=mine&&parse(mine.id)?{...parse(mine.id)!,name:incidentKinds[parse(mine.id)!.kind].name,mini:mine.task.view}:null;
  const reviewer=await hasAuthority(client,character,'review');
  const {rows:reports}=reviewer?await client.query<{id:string;kind:IncidentKind;report:string;officer:string;solvedAt:string}>(
    `SELECT i.id,i.kind,i.report,c.name AS officer,i.solved_at AS "solvedAt" FROM police_incidents i JOIN characters c ON c.id=i.officer_id
     WHERE i.solved_at IS NOT NULL AND i.reviewed_at IS NULL AND i.officer_id<>$1 ORDER BY i.solved_at LIMIT 20`,[character]):{rows:[]};
  const {rows:lost}=await client.query<{id:number;item:string;owner:string}>('SELECT id::int AS id,item,owner FROM police_lost_items WHERE returned_at IS NULL ORDER BY id LIMIT 20');
  const {rows:mineDone}=await client.query<{id:string;kind:IncidentKind;review:string|null}>(
    'SELECT id,kind,review FROM police_incidents WHERE officer_id=$1 AND solved_at IS NOT NULL ORDER BY solved_at DESC LIMIT 5',[character]);
  return {
    onDuty:duty,reviewer,open,
    incidents:duty?hoods().flatMap(hood=>incidentsOf(hood,slot)).filter(item=>!busy.has(item.id)).map(item=>({...item,name:incidentKinds[item.kind].name,how:incidentKinds[item.kind].how})):[],
    reports:reports.map(row=>({...row,name:incidentKinds[row.kind].name})),lost,
    history:mineDone.map(row=>({...row,name:incidentKinds[row.kind].name})),
    nextSlotAt:new Date((slot+1)*policeRules.slotMinutes*60000).toISOString(),
  };
}

async function addXp(client:Db,character:string,xp:number) {
  await client.query(`INSERT INTO profession_progress(character_id,profession,xp,tasks) VALUES ($1,'police',$2,0)
    ON CONFLICT (character_id,profession) DO UPDATE SET xp=profession_progress.xp+$2`,[character,xp]);
}

export async function policeAction(client:PoolClient,character:string,command:PoliceCommand) {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['police:'+character]);
  if(command.kind==='review') {
    if(!await hasAuthority(client,character,'review')) throw new Refused('POLICE_RANK');
    const {rowCount}=await client.query(`UPDATE police_incidents SET reviewed_by=$2,reviewed_at=clock_timestamp(),review=$3
      WHERE id=$1 AND solved_at IS NOT NULL AND reviewed_at IS NULL AND officer_id<>$2`,[command.incident,character,command.verdict]);
    if(!rowCount) throw new Refused('REPORT_MISSING');
    await addXp(client,character,policeRules.reviewXp);
    return;
  }
  if(!await onDuty(client,character)) throw new Refused('POLICE_OFF_DUTY');
  const here=await positionOf(client,character);
  if(command.kind==='return_lost') {
    if(here.zone!=='w_station') throw new Refused('WRONG_PLACE');
    const {rowCount}=await client.query('UPDATE police_lost_items SET returned_by=$2,returned_at=clock_timestamp() WHERE id=$1 AND returned_at IS NULL',[command.item,character]);
    if(!rowCount) throw new Refused('LOST_MISSING');
    await addXp(client,character,Math.round(policeRules.xp/2));
    return;
  }
  const item=parse(command.incident);
  if(!item) throw new Refused('INCIDENT_MISSING');
  if(command.kind==='claim') {
    if(!near(here,item)) throw new Refused('WRONG_PLACE');
    const task=makeMini(incidentKinds[item.kind].mini);
    const {rowCount}=await client.query(`INSERT INTO police_incidents(id,kind,hood,spot,officer_id,task) SELECT $1,$2,$3,$4,$5,$6
      WHERE NOT EXISTS(SELECT 1 FROM police_incidents WHERE officer_id=$5 AND solved_at IS NULL) ON CONFLICT (id) DO NOTHING`,
      [item.id,item.kind,item.hood,item.spot,character,task]);
    if(!rowCount) throw new Refused('INCIDENT_TAKEN');
    return;
  }
  const report=command.report.trim();
  if(report.length<policeRules.report.min||report.length>policeRules.report.max) throw new Refused('REPORT_LENGTH');
  const {rows:[open]}=await client.query<{task:MiniTask;ms:number}>(
    'SELECT task,extract(epoch FROM clock_timestamp()-claimed_at)::float8*1000 AS ms FROM police_incidents WHERE id=$1 AND officer_id=$2 AND solved_at IS NULL',[item.id,character]);
  if(!open) throw new Refused('INCIDENT_MISSING');
  if(!near(here,item)) throw new Refused('WRONG_PLACE');
  if(open.ms<open.task.minMs||!solves(open.task,command.answer)) throw new Refused('MINI_WRONG');
  await client.query('UPDATE police_incidents SET solved_at=clock_timestamp(),report=$2,xp_awarded=$3 WHERE id=$1',[item.id,report,policeRules.xp]);
  if(item.kind==='lost') {
    const h=hash(item.id+':lost');
    await client.query('INSERT INTO police_lost_items(incident_id,item,owner) VALUES ($1,$2,$3)',
      [item.id,policeRules.lostItems[h%policeRules.lostItems.length],policeRules.owners[(h>>>8)%policeRules.owners.length]]);
  }
  await addXp(client,character,policeRules.xp);
}

export function registerPolice(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function handle(request:FastifyRequest,command?:PoliceCommand) {
    const user=await identity(request);
    if(!user) return {status:401,body:{code:'SIGN_IN'}};
    return transaction(db,async client=>{
      const {rows:[character]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
      if(!character) return {status:404,body:{code:'CHARACTER_REQUIRED'}};
      if(command) {
        await client.query('SAVEPOINT police');
        try {await policeAction(client,character.id,command);}
        catch(error) {
          if(!(error instanceof Refused)) throw error;
          await client.query('ROLLBACK TO SAVEPOINT police');
          return {status:409,body:{code:error.message,...await policeState(client,character.id)}};
        }
      }
      return {status:200,body:await policeState(client,character.id)};
    });
  }
  const schema={type:'object',required:['kind'],properties:{
    kind:{enum:['claim','solve','review','return_lost']},incident:{type:'string',maxLength:80},item:{type:'integer',minimum:1},
    answer:{type:'array',maxItems:40,items:{type:'integer',minimum:-1,maximum:100}},report:{type:'string',maxLength:policeRules.report.max+40},verdict:{enum:['approved','returned']},
  },additionalProperties:false};
  api.get('/police',async(request,reply)=>{const result=await handle(request);return reply.code(result.status).send(result.body);});
  api.post<{Body:PoliceCommand}>('/police/action',{schema:{body:schema}},async(request,reply)=>{const result=await handle(request,request.body);return reply.code(result.status).send(result.body);});
}
