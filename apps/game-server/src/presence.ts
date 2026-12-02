import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {constructionRules,courierRules,presenceRules,rules} from '@life/game-config';
import type {PortalName,PresenceReply,PresenceState,Zone} from '@life/shared';
import {distance,lineClear,portals,spawn,walkable} from '@life/world-system';
import {transaction} from './transaction.ts';
import {seats} from './seats.ts';
import {recordVisit} from './character.ts';
import {issueTicket} from './tickets.ts';

type Row = PresenceState & {budget:number; elapsed:number};
type Claim = {zone:Zone; x:number; z:number; sequence:number};
const zones:Zone[]=['district','market','barber','office','lodging','ihlamur'];
const portalNames=Object.keys(portals) as PortalName[];
const number={type:'number',minimum:-100,maximum:100};
const sequence={type:'integer',minimum:1,maximum:9_007_199_254_740_991};
// The client physics keeps the capsule centre about .38 from solids; the server accepts anything beyond .25.
const serverMargin=.25;

export async function lockPosition(client:PoolClient,id:string):Promise<Row> {
  await client.query(
    `INSERT INTO character_positions(character_id,zone,x,z) VALUES ($1,'district',$2,$3) ON CONFLICT DO NOTHING`,
    [id,spawn.x,spawn.z]
  );
  const {rows}=await client.query<Row>(
    `SELECT zone,x,z,sequence::float8 AS sequence,budget,extract(epoch FROM clock_timestamp()-moved_at)::float8 AS elapsed
     FROM character_positions WHERE character_id=$1 FOR UPDATE`,[id]
  );
  return rows[0];
}

/** Whether the character has an open delivery (may ride) or is carrying a load. */
export async function movementMode(db:Pick<Pool,'query'>,id:string) {
  const {rows:[mode]}=await db.query<{riding:boolean;carrying:boolean}>(
    `SELECT EXISTS(SELECT 1 FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL) AS riding,
     EXISTS(SELECT 1 FROM construction_jobs WHERE character_id=$1 AND completed_at IS NULL AND carry_ready_at IS NOT NULL) AS carrying`,[id]
  );
  return mode;
}

async function topSpeed(client:PoolClient,id:string,zone:Zone) {
  const mode=await movementMode(client,id);
  if(mode.carrying) return constructionRules.carrySpeed;
  return zone==='district'&&mode.riding?courierRules.rideSpeed:rules.runSpeed;
}

const view=(row:Row,accepted:boolean,reason?:string):PresenceReply=>
  ({zone:row.zone,x:row.x,z:row.z,sequence:row.sequence,accepted,...(reason?{reason}:{})});

/** Pure movement rules: returns a rejection reason or the distance moved. */
export function judgeMove(row:Row,claim:Claim,speed:number):{reason:string}|{moved:number;budget:number} {
  if(claim.sequence<=row.sequence) return {reason:'STALE'};
  if(claim.zone!==row.zone) return {reason:'ZONE'};
  if(!walkable(claim.zone,claim,serverMargin)) return {reason:'BLOCKED'};
  const budget=Math.min(presenceRules.burstUnits,
    row.budget+speed*presenceRules.startSpeedSlack*Math.min(Math.max(0,row.elapsed),presenceRules.maxMoveSeconds));
  const moved=distance(row,claim);
  if(moved>budget+1e-9) return {reason:'SPEED'};
  if(!lineClear(claim.zone,row,claim)) return {reason:'BLOCKED'};
  return {moved,budget:budget-moved};
}

async function writeMove(client:PoolClient,id:string,row:Row,next:Claim,budget:number) {
  await client.query(
    `UPDATE character_positions SET zone=$2,x=$3,z=$4,sequence=$5,budget=$6,moved_at=clock_timestamp() WHERE character_id=$1`,
    [id,next.zone,next.x,next.z,next.sequence,budget]
  );
  return view({...row,...next,budget},true);
}

export function registerPresence(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const windows=new Map<string,{start:number;count:number}>();
  function limited(user:string) {
    const now=Date.now();
    if(windows.size>2048) for(const [key,entry] of windows) if(now-entry.start>5000) windows.delete(key);
    const entry=windows.get(user);
    if(!entry||now-entry.start>=1000) {windows.set(user,{start:now,count:1});return false;}
    return ++entry.count>20;
  }
  async function characterOf(client:PoolClient,userId:string) {
    return (await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[userId])).rows[0]?.id;
  }

  api.get('/presence',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const row=await transaction(db,async client=>{
      const id=await characterOf(client,user.id);
      return id?{...await lockPosition(client,id),id}:undefined;
    });
    if(!row) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    const seat=seats.get(row.id);
    return seat?view({...row,...seat},true):view(row,true);
  });

  api.post('/presence/ticket',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    if(limited(user.id)) return reply.header('Retry-After','1').code(429).send({code:'TRY_LATER'});
    const {rows:[character]}=await db.query<{id:string;name:string;outfit:string;customization:Record<string,string>}>(
      'SELECT id,name,outfit,customization FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    const ticket=issueTicket({characterId:character.id,name:character.name,outfit:character.outfit,customization:Object.fromEntries(Object.entries(character.customization).filter(([key])=>key!=='background'&&key!=='hometown'))});
    if(!ticket) return reply.header('Retry-After','5').code(429).send({code:'TRY_LATER'});
    return {ticket};
  });

  api.post<{Body:Claim}>('/presence/move',{schema:{body:{
    type:'object',additionalProperties:false,required:['sequence','zone','x','z'],
    properties:{sequence,zone:{enum:zones},x:number,z:number},
  }}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    if(limited(user.id)) return reply.header('Retry-After','1').code(429).send({code:'TRY_LATER'});
    const result=await transaction(db,async client=>{
      const id=await characterOf(client,user.id);
      if(!id) return undefined;
      const row=await lockPosition(client,id);
      // While the character is connected to the city room, the room is the only writer of its position.
      if(seats.has(id)) return view({...row,...seats.get(id)!},false,'ROOM');
      const claim=request.body;
      const verdict=judgeMove(row,claim,await topSpeed(client,id,row.zone));
      if('reason' in verdict) return view(row,false,verdict.reason);
      return writeMove(client,id,row,claim,verdict.budget);
    });
    if(!result) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    return result;
  });

  api.post<{Body:Claim&{portal:PortalName;direction:'enter'|'exit'}}>('/presence/portal',{schema:{body:{
    type:'object',additionalProperties:false,required:['sequence','zone','x','z','portal','direction'],
    properties:{sequence,zone:{enum:zones},x:number,z:number,portal:{enum:portalNames},direction:{enum:['enter','exit']}},
  }}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    if(limited(user.id)) return reply.header('Retry-After','1').code(429).send({code:'TRY_LATER'});
    const result=await transaction(db,async client=>{
      const id=await characterOf(client,user.id);
      if(!id) return undefined;
      const row=await lockPosition(client,id);
      if(seats.has(id)) return view({...row,...seats.get(id)!},false,'ROOM');
      const {portal,direction,...claim}=request.body;
      // The player must first legitimately stand where the client says it stands.
      const verdict=judgeMove(row,claim,await topSpeed(client,id,row.zone));
      if('reason' in verdict) return view(row,false,verdict.reason);
      const door=portals[portal];
      const entering=direction==='enter';
      if(entering?row.zone!=='district':row.zone!==portal) return view(row,false,'ZONE');
      if(distance(claim,entering?door.outside:door.inside)>presenceRules.portalReach) return view(row,false,'FAR');
      const target=entering?door.spawn:door.outside;
      if(entering) await recordVisit(client,id,portal);
      return writeMove(client,id,row,{sequence:claim.sequence,zone:entering?portal:'district',...target},verdict.budget);
    });
    if(!result) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    return result;
  });
}
