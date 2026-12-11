import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {constructionRules,courierRules,presenceRules,rules} from '@life/game-config';
import type {HoodZone,Passage,PresenceReply,PresenceState,RoomZone,Zone} from '@life/shared';
import {arrivalOf,distance,zoneIds,isOutdoor,lineClear,passage,portals,walkable} from '@life/world-system';
import {transaction} from './transaction.ts';
import {seats} from './seats.ts';
import {recordVisit} from './character.ts';
import {hoodOpen} from './hoods.ts';
import {issueTicket} from './tickets.ts';
import {ageSql} from './age.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {homeAccess} from './property.ts';

type Row = PresenceState & {origin:HoodZone; place?:string; budget:number; elapsed:number};
type Claim = {zone:Zone; x:number; z:number; sequence:number};
const roomNames=Object.keys(portals) as RoomZone[];
export const zones:Zone[]=[...zoneIds,...roomNames];
const number={type:'number',minimum:-100,maximum:100};
const sequence={type:'integer',minimum:1,maximum:9_007_199_254_740_991};
// The client physics keeps the capsule centre about .38 from solids; the server accepts anything beyond .25.
const serverMargin=.25;

export async function lockPosition(client:PoolClient,id:string):Promise<Row> {
  const read=()=>client.query<Row>(
    `SELECT zone,origin,place,x,z,sequence::float8 AS sequence,budget,extract(epoch FROM clock_timestamp()-moved_at)::float8 AS elapsed
     FROM character_positions WHERE character_id=$1 FOR UPDATE`,[id]
  );
  const {rows:[row]}=await read();
  if(row) return row;
  const {rows:[me]}=await client.query<{home:HoodZone}>('SELECT home_hood AS home FROM characters WHERE id=$1',[id]), at=arrivalOf(me.home);
  await client.query('INSERT INTO character_positions(character_id,zone,origin,x,z) VALUES ($1,$2,$2,$3,$4) ON CONFLICT DO NOTHING',[id,me.home,at.x,at.z]);
  return (await read()).rows[0];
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
  return isOutdoor(zone)&&mode.riding?courierRules.rideSpeed:rules.runSpeed;
}

/** Metro and taxi rides go to the city; false when the wallet is too empty. */
export async function payFare(client:PoolClient,id:string,fareMinor:number) {
  const state=await lockState(client,id);
  if(state.balanceMinor<fareMinor) return false;
  await transfer(client,'treasury','wallet:'+id,fareMinor,'transit_fare');
  await client.query('UPDATE life_state SET balance_minor=balance_minor-$2,revision=revision+1 WHERE character_id=$1',[id,fareMinor]);
  return true;
}

const view=(row:Row,accepted:boolean,reason?:string):PresenceReply=>
  ({zone:row.zone,origin:row.origin,place:row.place??"",x:row.x,z:row.z,sequence:row.sequence,accepted,...(reason?{reason}:{})});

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

async function writeMove(client:PoolClient,id:string,row:Row,next:Claim&{origin?:HoodZone;place?:string},budget:number) {
  const origin=next.origin??row.origin, place=next.place??row.place??"";
  await client.query(
    `UPDATE character_positions SET zone=$2,x=$3,z=$4,sequence=$5,budget=$6,origin=$7,place=$8,moved_at=clock_timestamp() WHERE character_id=$1`,
    [id,next.zone,next.x,next.z,next.sequence,budget,origin,place]
  );
  return view({...row,...next,origin,place,budget},true);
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
    const {rows:[character]}=await db.query<{id:string;name:string;outfit:string;customization:Record<string,string>;age:number}>(
      `SELECT id,name,outfit,customization,${ageSql} AS age FROM characters WHERE user_id=$1`,[user.id]);
    if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    const ticket=issueTicket({characterId:character.id,name:character.name,outfit:character.outfit,customization:{...Object.fromEntries(Object.entries(character.customization).filter(([key])=>key!=='background'&&key!=='hometown')),age:String(character.age)}});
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

  api.post<{Body:Claim&{way:Passage}}>('/presence/portal',{schema:{body:{
    type:'object',additionalProperties:false,required:['sequence','zone','x','z','way'],
    properties:{sequence,zone:{enum:zones},x:number,z:number,way:{type:'object',additionalProperties:false,required:['kind'],
      properties:{kind:{enum:['enter','exit','gate','metro','taxi']},room:{enum:roomNames},to:{enum:zoneIds},place:{type:'string',minLength:5,maxLength:60}}}},
  }}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    if(limited(user.id)) return reply.header('Retry-After','1').code(429).send({code:'TRY_LATER'});
    const {way,...claim}=request.body;
    if(way.kind==='enter'||way.kind==='exit'?!way.room:!way.to) return reply.code(400).send({code:'INVALID_WAY'});
    const result=await transaction(db,async client=>{
      const id=await characterOf(client,user.id);
      if(!id) return undefined;
      const row=await lockPosition(client,id);
      if(seats.has(id)) return view({...row,...seats.get(id)!},false,'ROOM');
      // The player must first legitimately stand where the client says it stands.
      const verdict=judgeMove(row,claim,await topSpeed(client,id,row.zone));
      if('reason' in verdict) return view(row,false,verdict.reason);
      const passed=passage({...claim,origin:row.origin,place:row.place},way);
      if('reason' in passed) return view(row,false,passed.reason);
      if(isOutdoor(passed.zone)&&way.kind!=='exit'&&!await hoodOpen(client,id,passed.zone)) return view(row,false,'LOCKED');
      const place=way.kind==='enter'&&way.place?way.place:'';
      if(place&&await homeAccess(client,id,claim.zone,place)!==passed.zone) return view(row,false,'HOME_CLOSED');
      if(passed.fareMinor&&!await payFare(client,id,passed.fareMinor)) return view(row,false,'INSUFFICIENT_FUNDS');
      await recordVisit(client,id,passed.zone);
      return writeMove(client,id,row,{sequence:claim.sequence,zone:passed.zone,x:passed.x,z:passed.z,origin:passed.origin,place},verdict.budget);
    });
    if(!result) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    return result;
  });
}
