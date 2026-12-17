import {randomUUID} from 'node:crypto';
import {CloseCode,matchMaker,Room,Server,ServerError,type Client} from '@colyseus/core';
import {WebSocketTransport} from '@colyseus/ws-transport';
import {Encoder,schema,StateView,t,type SchemaType} from '@colyseus/schema';
import {besideVehicle,initPhysics,vehicleDistance,vehicleFits,type Body} from '@life/game-engine';
import {calendar,driveModels,driveRules,fuelTanks,serviceRules,handlingOf,passengerSeats,gestures,props,cityChatRules,chatProblem,tidyChat,movementRules,needRules,presenceRules,roomRules} from '@life/game-config';
import type {DriveModelId,OwnableModel} from '@life/game-config';
import type {CityChatMessage,HoodZone,Passage,Zone} from '@life/shared';
import {distance,garagesOf,hops,isOutdoor,nearestWalkable,passage,portals,walkable} from '@life/world-system';
import type {Pool} from 'pg';
import {Mover,type Mode,type Tick} from './movement.ts';
import {ageSql,touchActivity} from './age.ts';
import {chatted,openActivity,passTime} from './needs.ts';
import {passiveWork} from './professions.ts';
import {recordChat} from './chat-log.ts';
import {channelMembers} from './groups.ts';
import {cutOff,mutedUntil} from './social.ts';
import {hoodOpen} from './hoods.ts';
import {recordVisit} from './character.ts';
import {presenceBus,streets} from './presence-bus.ts';
import {lockPosition,movementMode,payFare,zones as allZones} from './presence.ts';
import {uniformOf} from './professions.ts';
import {seats} from './seats.ts';
import {homeAccess} from './property.ts';
import {consumeTicket,type Ticket} from './tickets.ts';
import {mayUse,takeVehicle} from './vehicles.ts';
import {detainedUntil} from './police.ts';
import {transaction} from './transaction.ts';

export const Player=schema({
  id:t.string(),name:t.string(),outfit:t.string(),appearance:t.string(),activity:t.string(),gesture:t.string(),vehicle:t.string(),zone:t.string(),place:t.string(),x:t.number(),z:t.number(),
},'Player');
export type Player=SchemaType<typeof Player>;
// `.view()`: a character reaches a client only when the room adds it to that client's StateView.
/** Vehicles are few and large, so everybody sees all of them. `owner` is a character or a company. */
export const Vehicle=schema({
  id:t.string(),model:t.string(),owner:t.string(),label:t.string(),driver:t.string(),zone:t.string(),x:t.number(),z:t.number(),h:t.number(),v:t.number(),
  /** §32: metres left in the tank of a personal vehicle; -1 for one that never runs out. */
  fuel:t.number(),
  /** Metres until a service is due, likewise. */
  service:t.number(),
  /** §32: the driver lets others in; `riders` are their ids, joined by commas. */
  open:t.boolean(),riders:t.string(),
},'Vehicle');
export type Vehicle=SchemaType<typeof Vehicle>;
export const CityState=schema({players:t.map(Player).view(),vehicles:t.map(Vehicle).view()},'CityState');
export type CityState=SchemaType<typeof CityState>;

// A full room of walking characters changes in every patch and a new joiner receives all of them at once.
Encoder.BUFFER_SIZE=64*1024;

const round=(value:number)=>Math.round(value*100)/100;
const zones=new Set<string>(allZones);

type InputMessage = {seq:number; zone:Zone; sprint:boolean; riding:boolean; drive:boolean; ticks:Tick[]};
type VehicleMessage = {seq:number; action:'take'|'enter'|'leave'|'ride'|'open'|'close'; model?:DriveModelId; vehicleId?:string; garage?:string};
type PortalMessage = {seq:number; zone:Zone; way:Passage};
const isSeq=(value:unknown):value is number=>Number.isSafeInteger(value)&&(value as number)>0;

/** Structural checks only; the movement rules decide what the numbers mean. */
export function parseInput(message:unknown):InputMessage|undefined {
  const m=message as Partial<Record<string,unknown>>|null;
  if(!m||typeof m!=='object'||!isSeq(m.seq)||typeof m.zone!=='string'||!zones.has(m.zone)) return undefined;
  if(typeof m.sprint!=='boolean'||typeof m.riding!=='boolean') return undefined;
  if(m.drive!==undefined&&typeof m.drive!=='boolean') return undefined;
  const raw=m.ticks;
  if(!Array.isArray(raw)||raw.length>movementRules.maxTicksPerMessage) return undefined;
  const ticks:Tick[]=[];
  for(const entry of raw) {
    if(!Array.isArray(entry)||entry.length!==2) return undefined;
    const [x,z]=entry;
    if(typeof x!=='number'||typeof z!=='number'||!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>1.5||Math.abs(z)>1.5) return undefined;
    ticks.push({x,z});
  }
  return {seq:m.seq,zone:m.zone as Zone,sprint:m.sprint,riding:m.riding,drive:m.drive===true,ticks};
}
export function parseVehicle(message:unknown):VehicleMessage|undefined {
  const m=message as Partial<Record<string,unknown>>|null;
  if(!m||typeof m!=='object'||!isSeq(m.seq)||!['take','enter','leave','ride','open','close'].includes(m.action as string)) return undefined;
  if(m.model!==undefined&&(typeof m.model!=='string'||!Object.hasOwn(driveModels,m.model))) return undefined;
  if(m.vehicleId!==undefined&&(typeof m.vehicleId!=='string'||!/^[0-9a-f-]{36}$/.test(m.vehicleId))) return undefined;
  if(m.garage!==undefined&&typeof m.garage!=='string') return undefined;
  return m as VehicleMessage;
}
export function parsePortal(message:unknown):PortalMessage|undefined {
  const m=message as Partial<Record<string,unknown>>|null;
  if(!m||typeof m!=='object'||!isSeq(m.seq)||typeof m.zone!=='string'||!zones.has(m.zone)) return undefined;
  const way=m.way as Record<string,unknown>|null|undefined;
  if(!way||typeof way!=='object') return undefined;
  if(way.kind==='enter'||way.kind==='exit') {
    if(typeof way.room!=='string'||!Object.hasOwn(portals,way.room)) return undefined;
    if(way.place!==undefined&&(way.kind!=='enter'||typeof way.place!=='string'||way.place.length<5||way.place.length>60)) return undefined;
  } else if(way.kind!=='gate'&&way.kind!=='metro'&&way.kind!=='taxi'||typeof way.to!=='string'||!isOutdoor(way.to)) return undefined;
  return {seq:m.seq,zone:m.zone as Zone,way:way as Passage};
}

/**
 * §38: vehicles of one's own neighbourhood and the ones next to it (the border shows them), and wherever it is, the
 * vehicle one owns, drives or sits in.
 */
export function seesVehicle(viewer:{id:string;hood:HoodZone},car:{zone:string;owner:string;driver:string;riders:string}) {
  return car.owner===viewer.id||car.driver===viewer.id||car.riders.split(',').includes(viewer.id)||hops(viewer.hood,car.zone as HoodZone)<=1;
}
/** True when `from` should see `other`. Hysteresis: already-visible characters stay until `interestLeave`. */
export function canSee(from:Pick<Player,'zone'|'x'|'z'>&{place?:string},other:Pick<Player,'zone'|'x'|'z'>&{place?:string},alreadyVisible:boolean) {
  if(from.zone!==other.zone) return false;
  if((from.place??'')!==(other.place??'')) return false;   // §31: one flat is not the flat next door
  if(!isOutdoor(from.zone)) return true;     // inside one building everybody is close
  return Math.hypot(from.x-other.x,from.z-other.z)<=(alreadyVisible?roomRules.interestLeave:roomRules.interestEnter);
}

type Seat = Client<{auth:Ticket}>;
type Pilot = {
  client:Seat; mover:Mover; seen:Set<string>; cars:Set<string>; lastSeq:number; strikes:number; dirty:boolean;
  lastChatAt?:number;
  cut:Set<string>;               // §33: characters this one exchanges no messages with
  mode:{riding:boolean;carrying:boolean};
  vehicle?:string;               // the vehicle this character is driving
  passengerOf?:string;           // the vehicle this character sits in as a passenger
  place:string;                  // §31: the property whose home this character is in, '' elsewhere
  stale:boolean;                 // a life action may have changed riding/carrying: read it again before the next step
  chain:Promise<void>;           // messages of one connection are handled strictly in order
  since:number;                  // when this session began (V2: a session counts as play after a few minutes)
};

/**
 * The one shared city. The room simulates every connected character from the inputs it receives
 * (60 Hz steps with the same Rapier controller the client predicts with) and is the only writer of their
 * position while they are connected. Each client only receives the characters near it (StateView).
 */
export function createCityRoom(db:Pool,reconnectSeconds=roomRules.reconnectSeconds) {
  return class CityRoom extends Room<{state:CityState;client:Seat}> {
    maxClients=300;
    autoDispose=false;
    maxMessagesPerSecond=45;
    state=new CityState();
    #chatSequence=0;
    #pilots=new Map<string,Pilot>();                 // character id -> simulation
    #held=new Map<string,Body&{zone:HoodZone}>();                   // bays promised to someone who is just paying
    #idle=new Map<string,number>();                  // vehicle id -> since when nobody drives it
    #invalidate=(id:string)=>{const pilot=this.#pilots.get(id);if(pilot) pilot.stale=true;};
    #blocks=(a:string,b:string)=>{for(const id of [a,b]) {const pilot=this.#pilots.get(id);if(pilot) void cutOff(db,id).then(cut=>{pilot.cut=cut;}).catch(error=>console.error('Reading blocks failed:',error));}};
    #needs=(id:string)=>{this.#pilots.get(id)?.client.send('needs',{});};
    #dress=(id:string,outfit:string)=>{const player=this.state.players.get(id);if(player) player.outfit=outfit;};
    #act=(id:string,kind:string)=>{const player=this.state.players.get(id);if(player) player.activity=kind;};
    /** §32: a sold vehicle leaves the street unless somebody is sitting in it (it then cannot be entered again). */
    #sold=(vehicleId:string)=>{if(!this.state.vehicles.get(vehicleId)?.driver) this.#drop(vehicleId);};

    onUncaughtException(error:Error,method:string) {console.error(`CityRoom.${method} failed:`,error);}

    onCreate() {
      this.setPatchRate(100);
      // §32: personal vehicles left in the streets are still there after a restart.
      void db.query<{id:string;model:string;owner:string;plate:string;fuel:number|null;service:number|null;zone:string;x:number;z:number;h:number}>(
        `SELECT id,model,character_id AS owner,plate,fuel_m AS fuel,service_m AS service,park_zone AS zone,park_x AS x,park_z AS z,park_h AS h
         FROM owned_vehicles WHERE sold_at IS NULL AND park_zone IS NOT NULL ORDER BY bought_at DESC LIMIT 40`).then(({rows})=>{
        for(const row of rows) {
          if(this.state.vehicles.has(row.id)||!zones.has(row.zone)||!Object.hasOwn(driveModels,row.model)) continue;
          const car=new Vehicle();
          car.id=row.id;car.model=row.model;car.owner=row.owner;car.label=row.plate;car.driver='';car.zone=row.zone;car.x=row.x;car.z=row.z;car.h=row.h;car.v=0;
          car.fuel=row.fuel??fuelTanks[row.model as OwnableModel]?.range??-1;car.service=row.service??serviceRules[row.model as OwnableModel]?.interval??-1;car.open=false;car.riders='';
          this.state.vehicles.set(car.id,car);streets.set(car.id,car);
        }
      },error=>console.error('parked vehicles not restored',error));
      this.onMessage('chat',(client:Seat,message:unknown)=>this.#chat(client,message));
      this.onMessage('input',(client:Seat,message:unknown)=>this.#input(client,message));
      this.onMessage('gesture',(client:Seat,message:unknown)=>{
        // Only shown to others; nothing is earned by it.
        const player=this.state.players.get(client.auth?.characterId??'');
        if(!player||this.#pilots.get(player.id)?.client!==client||typeof message!=='string') return;
        const [pose,prop='']=message.split(':');
        if(!message) player.gesture='';
        else if((gestures as readonly string[]).includes(pose)&&(!prop||(props as readonly string[]).includes(prop))) player.gesture=prop?`${pose}:${prop}`:pose;
      });
      this.onMessage('vehicle',(client:Seat,message:unknown)=>this.#vehicle(client,message));
      this.clock.setInterval(()=>this.#tow(),15_000);
      // V2: a character that has really been playing for a few minutes is "active": its ageing clock starts again.
      this.clock.setInterval(()=>{
        for(const [id,pilot] of this.#pilots) if(Date.now()-pilot.since>=calendar.activeSessionSeconds*1000) void touchActivity(db,id).catch(error=>console.error('activity not saved',error));
      },60_000);
      // A vehicle driving in or out of somebody's surroundings.
      this.clock.setInterval(()=>{for(const id of this.#pilots.keys()) this.#sight(id);},500);
      this.onMessage('portal',(client:Seat,message:unknown)=>this.#portal(client,message));
      this.clock.setInterval(()=>void this.#persist(),movementRules.persistSeconds*1000);
      this.clock.setInterval(()=>void passiveWork(db,[...this.#pilots.keys()]).catch(error=>console.error('Passive work failed:',error)),60_000);
      this.clock.setInterval(()=>void passTime(db,[...this.#pilots.keys()]).catch(error=>console.error('Needs over time failed:',error)),needRules.time.everySeconds*1000);
      presenceBus.on('needs',this.#needs);
      presenceBus.on('life',this.#invalidate);
      presenceBus.on('outfit',this.#dress);
      presenceBus.on('activity',this.#act);
      presenceBus.on('vehicleSold',this.#sold);
      presenceBus.on('blocks',this.#blocks);
      presenceBus.on('kick',this.#kick);
    }
    onDispose() {for(const car of this.state.vehicles.values()) {void this.#saveFuel(car);streets.delete(car.id);}presenceBus.off('needs',this.#needs);presenceBus.off('life',this.#invalidate);presenceBus.off('outfit',this.#dress);presenceBus.off('activity',this.#act);presenceBus.off('vehicleSold',this.#sold);presenceBus.off('blocks',this.#blocks);presenceBus.off('kick',this.#kick);}

    #kick=(id:string)=>{this.#pilots.get(id)?.client.leave(CloseCode.WITH_ERROR);};

    onAuth(_client:Client,options:{ticket?:unknown}) {
      const ticket=consumeTicket(options?.ticket);
      if(!ticket) throw new ServerError(401,'TICKET_INVALID');
      return ticket;
    }

    async onJoin(client:Seat) {
      const ticket=client.auth as Ticket;
      const id=ticket.characterId;
      // A second window of the same character replaces the first one. The first is told why, so it does not come back
      // and throw this one out in turn.
      const previous=this.#pilots.get(id)?.client;
      previous?.send('replaced',{});
      previous?.leave();
      const replaced=this.#pilots.get(id);
      if(replaced) {await replaced.chain;this.#unride(id,replaced);this.#unseat(id,replaced);}
      const [cut,stored,mode,doing,uniform]=await Promise.all([
        cutOff(db,id),
        transaction(db,async connection=>lockPosition(connection,id)),
        movementMode(db,id),
        openActivity(db,id),
        uniformOf(db,id),
      ]);
      // A reload can arrive before the old connection has saved: the live position is the newer one.
      const saved=seats.get(id)??stored;
      // Something may have been built where this character was left (§41).
      const position=walkable(saved.zone,saved)?saved:{...saved,...nearestWalkable(saved.zone,saved)};
      const mover=new Mover(position.zone,position,Date.now(),position.origin);
      const player=new Player();
      player.id=id;player.name=ticket.name;player.outfit=uniform??ticket.outfit;player.appearance=JSON.stringify(ticket.customization??{});
      player.activity=doing;player.gesture='';player.vehicle='';player.zone=position.zone;player.place=position.place??'';player.x=round(position.x);player.z=round(position.z);
      this.state.players.set(id,player);
      client.view=new StateView();
      client.view.add(player);
      this.#pilots.set(id,{client,mover,seen:new Set(),cars:new Set(),lastSeq:0,strikes:0,dirty:false,mode:mode,stale:false,chain:Promise.resolve(),place:position.place??'',cut,since:Date.now()});
      seats.set(id,{zone:position.zone,origin:mover.origin,x:position.x,z:position.z,place:position.place??''});
      this.#refresh(id);
      for(const otherId of this.#pilots.keys()) this.#pair(otherId,id);
    }

    /** A dropped connection keeps its character in the city for a while; the client resumes with its reconnection token. */
    async onDrop(client:Seat,code?:number) {
      // A connection the room itself threw out for misbehaving gets no second chance.
      if(code===CloseCode.WITH_ERROR) return;
      try {await this.allowReconnection(client,reconnectSeconds);}
      catch {/* window over: onLeave runs */}
    }
    onReconnect(client:Seat) {
      const id=(client.auth as Ticket|undefined)?.characterId;
      const pilot=id?this.#pilots.get(id):undefined;
      if(!id||!pilot) return;
      pilot.client=client;pilot.seen=new Set();pilot.cars=new Set();
      const player=this.state.players.get(id);
      client.view=new StateView();
      if(player) client.view.add(player);
      this.#refresh(id);
    }

    async onLeave(client:Seat) {
      const id=client.auth?.characterId;
      const pilot=id?this.#pilots.get(id):undefined;
      if(!id||!pilot||pilot.client!==client) return;
      client.view?.dispose?.();
      await pilot.chain;                                    // finish the steps already received
      this.#unride(id,pilot);
      this.#unseat(id,pilot);
      this.#pilots.delete(id);
      this.state.players.delete(id);
      for(const other of this.#pilots.values()) other.seen.delete(id);
      await this.#save(id,pilot);
      if(Date.now()-pilot.since>=calendar.activeSessionSeconds*1000) await touchActivity(db,id).catch(error=>console.error('activity not saved',error));
      if(!this.#pilots.has(id)) seats.delete(id);          // the character may already be back through a new connection
      pilot.mover.dispose();
    }

    async #chat(client:Seat,message:unknown) {
      const {id,pilot}=this.#pilotOf(client);
      const sender=id?this.state.players.get(id):undefined;
      if(!sender||pilot?.client!==client) return;
      const now=performance.now();
      if(now-(pilot.lastChatAt??-Infinity)<cityChatRules.cooldownMs) {
        client.send('chat_error','Biraz bekleyip tekrar gönder.');
        return;
      }
      pilot.lastChatAt=now;
      if(!message||typeof message!=='object') return;
      const {channel,phrase,text:written}=message as Record<string,unknown>;
      if(typeof channel!=='string'||!/^(general|nearby|(company|party|trade|group):[\w-]{1,64})$/.test(channel)) return;
      const free=typeof written==='string';
      if(!free&&(typeof phrase!=='number'||!Number.isInteger(phrase))) return;
      const text:string|undefined=free?tidyChat(written):cityChatRules.phrases[phrase as number];
      if(text===undefined) return;
      const problem=free?chatProblem(text):undefined;
      if(problem) {
        client.send('chat_error',problem);
        return;
      }
      if(await mutedUntil(db,id!)) {
        client.send('chat_error','Hakkındaki şikâyetler nedeniyle bir süre mesaj gönderemezsin.');
        return;
      }
      // Free text travels between adults only, so their ages are read along with the sender's.
      const {rows:ages}=await db.query<{id:string;age:number}>(`SELECT id,${ageSql} AS age FROM characters WHERE id=ANY($1::uuid[])`,
        [free?[id,...this.#pilots.keys()]:[id]]);
      const adults=new Set(ages.filter(row=>row.age>=cityChatRules.generalMinAge).map(row=>row.id));
      if(free&&!adults.has(id!)) {
        client.send('chat_error','18 yaşından küçük karakterler yalnızca hazır mesaj gönderebilir.');
        return;
      }
      if(channel==='general'&&!adults.has(id!)) {
        client.send('chat_error','18 yaşından küçük karakterler yalnızca yakınlık kanalında yazabilir.');
        return;
      }
      // A company, party, job or group channel reaches its members wherever they are, and only they may write to it.
      const members=channel==='general'||channel==='nearby'?undefined:await channelMembers(db,channel);
      if(members&&!members.has(id!)) {
        client.send('chat_error','Bu kanalın üyesi değilsin.');
        return;
      }
      const event:CityChatMessage={id:++this.#chatSequence,channel:channel as CityChatMessage['channel'],from:id!,name:sender.name,text};
      let heard=0;const heardBy:string[]=[];
      for(const recipient of this.clients) {
        const otherId=recipient.auth?.characterId;
        const other=otherId?this.state.players.get(otherId):undefined;
        if(!other||this.#pilots.get(otherId!)?.client!==recipient||pilot.cut.has(otherId!)||(free&&!adults.has(otherId!))) continue;
        if(members?members.has(otherId!):channel==='general'||(sender.zone===other.zone&&distance(sender,other)<=cityChatRules.radius)) {
          recipient.send('chat',event);
          if(otherId!==id) {heard++;heardBy.push(otherId!);}
        }
      }
      recordChat(id!,heardBy,text);
      if(heard) await chatted(db,id!).catch(error=>console.error('Chat effect failed:',error));
    }

    // ---- input ---------------------------------------------------------------------------------------------

    #pilotOf(client:Seat) {
      const id=client.auth?.characterId;
      return id?{id,pilot:this.#pilots.get(id)}:{id:undefined,pilot:undefined};
    }
    #strike(client:Seat,pilot:Pilot) {
      if(++pilot.strikes>=movementRules.strikeLimit) client.leave(CloseCode.WITH_ERROR);
    }
    #ack(client:Seat,seq:number,pilot:Pilot,dropped=0) {
      client.send('ack',{seq,zone:pilot.mover.zone,origin:pilot.mover.origin,place:pilot.place,x:round3(pilot.mover.position.x),z:round3(pilot.mover.position.z),dropped,...this.#driving(pilot)});
    }
    #publish(id:string,pilot:Pilot) {
      const {zone,position}=pilot.mover;
      const player=this.state.players.get(id);
      if(!player) return;
      player.zone=zone;player.place=pilot.place;player.x=round(position.x);player.z=round(position.z);
      seats.set(id,{zone,origin:pilot.mover.origin,x:position.x,z:position.z,place:pilot.place});
      pilot.dirty=true;
      this.#refresh(id);
    }
    /** Runs one message after the previous one of the same connection has finished. */
    #enqueue(pilot:Pilot,job:()=>Promise<void>|void) {
      pilot.chain=pilot.chain.then(job).catch(error=>console.error('CityRoom message failed:',error));
    }
    async #currentMode(id:string,pilot:Pilot) {
      if(pilot.stale) {pilot.stale=false;pilot.mode=await movementMode(db,id);}
      return pilot.mode;
    }

    #input(client:Seat,message:unknown) {
      const {id,pilot}=this.#pilotOf(client);
      if(!id||!pilot) return;
      const input=parseInput(message);
      if(!input) return this.#strike(client,pilot);
      this.#enqueue(pilot,async()=>{
        if(input.seq<=pilot.lastSeq) return;                 // replayed or reordered: ignore, never apply twice
        pilot.lastSeq=input.seq;
        if(input.zone!==pilot.mover.zone||pilot.passengerOf) return this.#ack(client,input.seq,pilot,input.ticks.length);   // passengers are carried
        const car=pilot.vehicle?this.state.vehicles.get(pilot.vehicle):undefined;
        // Steps of a drive never move a person on foot, and the other way round.
        if(Boolean(car)!==input.drive) return this.#ack(client,input.seq,pilot,input.ticks.length);
        if(car) {
          const {state,dropped}=pilot.mover.drive(input.ticks,{x:car.x,z:car.z,h:car.h,v:car.v},handlingOf(car.model as DriveModelId,car.fuel,car.service),this.#bodies(car.zone as HoodZone,car.id),Date.now());
          const driven=Math.hypot(state.x-car.x,state.z-car.z);
          if(car.fuel>0) car.fuel=Math.max(0,car.fuel-driven);
          if(car.service>0) car.service=Math.max(0,car.service-driven);
          car.x=state.x;car.z=state.z;car.h=state.h;car.v=state.v;
          this.#publish(id,pilot);
          for(const [riderId,rider] of this.#ridersOf(car)) {rider.mover.position={x:car.x,z:car.z};this.#publish(riderId,rider);}
          return this.#ack(client,input.seq,pilot,dropped);
        }
        const {riding,carrying}=await this.#currentMode(id,pilot);
        const mode:Mode={sprint:input.sprint,carrying,riding:input.riding&&riding&&isOutdoor(pilot.mover.zone)};
        const {dropped}=pilot.mover.apply(input.ticks,mode,Date.now());
        this.#publish(id,pilot);
        this.#ack(client,input.seq,pilot,dropped);
      });
    }

    #portal(client:Seat,message:unknown) {
      const {id,pilot}=this.#pilotOf(client);
      if(!id||!pilot) return;
      const request=parsePortal(message);
      if(!request) return this.#strike(client,pilot);
      this.#enqueue(pilot,async()=>{
        if(request.seq<=pilot.lastSeq) return;
        pilot.lastSeq=request.seq;
        let problem='WAY_CLOSED';
        try {problem=await this.#travel(id,pilot,request.way);}
        finally {
          this.#ack(client,request.seq,pilot);
          client.send('travel',{seq:request.seq,problem});
        }
      });
    }
    async #travel(id:string,pilot:Pilot,way:Passage):Promise<string> {
      if(pilot.passengerOf) return 'WAY_CLOSED';
      const here=pilot.mover, car=pilot.vehicle?this.state.vehicles.get(pilot.vehicle):undefined;
      const passed=passage({zone:here.zone,origin:here.origin,place:pilot.place,...here.position},way,presenceRules.actionSlack,Boolean(car));
      if('reason' in passed) return passed.reason;
      if(isOutdoor(passed.zone)&&way.kind!=='exit'&&!await hoodOpen(db,id,passed.zone)) return 'LOCKED';
      if(way.kind==='metro'||way.kind==='taxi') {
        const {carrying}=await this.#currentMode(id,pilot);
        if(carrying) return 'HANDS_FULL';
      }
      const from=car?.zone as HoodZone, fromAt={x:car?.x??0,z:car?.z??0,h:car?.h??0};
      if(car&&isOutdoor(passed.zone)) {
        // The vehicle comes along when there is room behind the border.
        const body={...this.#body(car),x:passed.x,z:passed.z,h:passed.h??car.h};
        if(!vehicleFits(passed.zone,body,this.#bodies(passed.zone))) return 'ROAD_BLOCKED';
        car.zone=passed.zone;car.x=passed.x;car.z=passed.z;car.h=body.h;
      }
      const place=way.kind==='enter'&&way.place?way.place:'';
      if(place&&await homeAccess(db,id,here.zone,place)!==passed.zone) return 'HOME_CLOSED';
      if(passed.fareMinor&&!await transaction(db,connection=>payFare(connection,id,passed.fareMinor))) return 'INSUFFICIENT_FUNDS';
      here.enter(passed.zone,passed);here.origin=passed.origin;pilot.place=place;
      if(car&&isOutdoor(passed.zone)) for(const [riderId,rider] of this.#ridersOf(car)) {
        // A passenger for whom the neighbourhood is still closed is set down on this side of the border.
        if(!await hoodOpen(db,riderId,passed.zone)) {this.#unride(riderId,rider,{zone:from,...fromAt});continue;}
        rider.mover.enter(passed.zone,passed);
        void recordVisit(db,riderId,passed.zone).catch(error=>console.error('Saving a visit failed:',error));
        this.#publish(riderId,rider);this.#carried(rider);
      }
      void recordVisit(db,id,passed.zone).catch(error=>console.error('Saving a visit failed:',error));
      this.#publish(id,pilot);
      return '';
    }

    // ---- vehicles -------------------------------------------------------------------------------------------

    #driving(pilot:Pilot) {
      const car=pilot.vehicle?this.state.vehicles.get(pilot.vehicle):undefined;
      return car?{drive:{id:car.id,h:car.h,v:car.v}}:{};
    }
    #body(car:Vehicle):Body {const {length,width}=driveModels[car.model as DriveModelId];return {x:car.x,z:car.z,h:car.h,length,width};}
    #bodies(zone:HoodZone,except?:string) {return [...this.state.vehicles.values()].filter(car=>car.zone===zone&&car.id!==except).map(car=>this.#body(car));}
    #ridersOf(car:Vehicle) {
      return car.riders.split(',').filter(Boolean).flatMap(id=>{const pilot=this.#pilots.get(id);return pilot?[[id,pilot] as const]:[];});
    }
    /** A passenger sends no steps: the place the vehicle took them to is told to them. */
    #carried(pilot:Pilot) {
      pilot.client.send('carried',{zone:pilot.mover.zone,origin:pilot.mover.origin,x:round3(pilot.mover.position.x),z:round3(pilot.mover.position.z)});
    }
    /** Lets a passenger out beside the vehicle (or beside where it just was). */
    #unride(id:string,pilot:Pilot,at?:{zone:HoodZone;x:number;z:number;h:number},must=true) {
      const car=pilot.passengerOf?this.state.vehicles.get(pilot.passengerOf):undefined;
      if(!car) {pilot.passengerOf=undefined;return true;}
      const zone=at?.zone??car.zone as HoodZone, others=this.#bodies(zone,car.id), body={...this.#body(car),...at&&{x:at.x,z:at.z,h:at.h}};
      const beside=besideVehicle(body,p=>walkable(zone,p)&&others.every(other=>vehicleDistance(other,p)>.3));
      if(!beside&&!must) return false;
      pilot.passengerOf=undefined;car.riders=car.riders.split(',').filter(rider=>rider&&rider!==id).join(',');
      pilot.mover.enter(zone,beside??body);
      const player=this.state.players.get(id);
      if(player) player.vehicle='';
      this.#publish(id,pilot);this.#carried(pilot);
      return true;
    }
    /** Puts the driver down beside the vehicle; the vehicle stays where it is. */
    #unseat(id:string,pilot:Pilot,must=true) {
      const car=pilot.vehicle?this.state.vehicles.get(pilot.vehicle):undefined;
      if(!car) return true;
      const zone=car.zone as HoodZone, others=this.#bodies(zone,car.id);
      const beside=besideVehicle(this.#body(car),p=>walkable(zone,p)&&others.every(body=>vehicleDistance(body,p)>.3));
      if(!beside&&!must) return false;
      // Nobody stays behind in a vehicle without its driver.
      for(const [riderId,rider] of this.#ridersOf(car)) this.#unride(riderId,rider);
      car.open=false;car.riders='';
      pilot.vehicle=undefined;car.driver='';car.v=0;this.#idle.set(car.id,Date.now());void this.#saveFuel(car);
      if(beside) pilot.mover.enter(zone,beside);
      const player=this.state.players.get(id);
      if(player) player.vehicle='';
      this.#publish(id,pilot);
      return true;
    }
    #seat(id:string,pilot:Pilot,car:Vehicle) {
      car.driver=id;pilot.vehicle=car.id;this.#idle.delete(car.id);
      pilot.mover.position={x:car.x,z:car.z};
      this.state.players.get(id)!.vehicle=car.id;
      this.#publish(id,pilot);
    }
    #tow() {
      // A personal vehicle (it has a tank) stays where it was left; rentals and company vehicles go back to the garage.
      for(const [vehicle,since] of this.#idle) if(Date.now()-since>driveRules.towSeconds*1000&&(this.state.vehicles.get(vehicle)?.fuel??-1)<0) this.#drop(vehicle);
      for(const car of this.state.vehicles.values()) void this.#saveFuel(car);
    }
    #saveFuel(car:Vehicle) {
      if(car.fuel<0) return Promise.resolve();
      // Parked: where it stands and which way it faces is kept as well (§32).
      const parked=!car.driver;
      return db.query(`UPDATE owned_vehicles SET fuel_m=$2,service_m=$3${parked?',park_zone=$4,park_x=$5,park_z=$6,park_h=$7':''} WHERE id=$1`,
        parked?[car.id,Math.round(car.fuel),Math.round(car.service),car.zone,car.x,car.z,car.h]:[car.id,Math.round(car.fuel),Math.round(car.service)])
        .then(()=>undefined,error=>console.error('vehicle wear not saved',error));
    }
    /** Takes a vehicle off the street. */
    #drop(vehicleId:string) {
      const car=this.state.vehicles.get(vehicleId);
      if(car) void this.#saveFuel(car);
      // Back in the garage: no parking place any more.
      void db.query('UPDATE owned_vehicles SET park_zone=NULL WHERE id=$1',[vehicleId]).catch(()=>undefined);
      this.state.vehicles.delete(vehicleId);this.#idle.delete(vehicleId);streets.delete(vehicleId);
    }
    #vehicle(client:Seat,message:unknown) {
      const {id,pilot}=this.#pilotOf(client);
      if(!id||!pilot) return;
      const request=parseVehicle(message);
      if(!request) return this.#strike(client,pilot);
      this.#enqueue(pilot,async()=>{
        if(request.seq<=pilot.lastSeq) return;
        pilot.lastSeq=request.seq;
        let problem='VEHICLE_FAILED';
        try {problem=await this.#handleVehicle(id,pilot,request);}
        finally {
          this.#ack(client,request.seq,pilot);
          client.send('vehicle',{seq:request.seq,problem});
        }
      });
    }
    async #handleVehicle(id:string,pilot:Pilot,request:VehicleMessage):Promise<string> {
      const vehicles=this.state.vehicles, here=pilot.mover;
      if(request.action==='leave') {
        const seat=pilot.passengerOf?vehicles.get(pilot.passengerOf):undefined;
        if(seat) {
          if(Math.abs(seat.v)>driveRules.leaveSpeed) return 'VEHICLE_MOVING';
          return this.#unride(id,pilot,undefined,false)?'':'NO_ROOM';
        }
        const car=pilot.vehicle?vehicles.get(pilot.vehicle):undefined;
        if(!car) return '';
        if(Math.abs(car.v)>driveRules.leaveSpeed) return 'VEHICLE_MOVING';
        return this.#unseat(id,pilot,false)?'':'NO_ROOM';
      }
      if(request.action==='open'||request.action==='close') {
        const car=pilot.vehicle?vehicles.get(pilot.vehicle):undefined;
        if(!car||!passengerSeats[car.model as DriveModelId]) return 'NOT_DRIVING';
        car.open=request.action==='open';
        return '';
      }
      if(pilot.vehicle||pilot.passengerOf) return 'ALREADY_DRIVING';
      if(!isOutdoor(here.zone)) return 'WRONG_PLACE';
      const zone=here.zone;
      const {carrying}=await this.#currentMode(id,pilot);
      if(carrying) return 'HANDS_FULL';
      if(await openActivity(db,id)) return 'BUSY';
      if(request.action==='ride') {
        const car=vehicles.get(request.vehicleId??'');
        if(!car||car.zone!==zone) return 'VEHICLE_GONE';
        if(await detainedUntil(db,id)) return 'DETAINED';
        if(!car.open||!car.driver||car.driver===id) return 'CAR_CLOSED';
        if(Math.abs(car.v)>driveRules.leaveSpeed) return 'VEHICLE_MOVING';
        if(vehicleDistance(this.#body(car),here.position)>driveRules.boardReach+.4) return 'FAR';
        const riders=car.riders.split(',').filter(Boolean);
        if(riders.length>=passengerSeats[car.model as DriveModelId]) return 'SEATS_FULL';
        car.riders=[...riders,id].join(',');pilot.passengerOf=car.id;
        pilot.mover.position={x:car.x,z:car.z};
        this.state.players.get(id)!.vehicle=car.id;
        this.#publish(id,pilot);
        return '';
      }
      if(request.action==='enter') {
        const car=vehicles.get(request.vehicleId??'');
        if(!car||car.zone!==zone) return 'VEHICLE_GONE';
        if(car.driver) return 'VEHICLE_TAKEN';
        if(vehicleDistance(this.#body(car),here.position)>driveRules.boardReach+.4) return 'FAR';
        const problem=await mayUse(db,id,{id:car.id,owner:car.owner,model:car.model as DriveModelId});
        if(problem) return problem;
        if(car.driver||!vehicles.has(car.id)) return 'VEHICLE_TAKEN';
        this.#seat(id,pilot,car);
        return '';
      }
      const garage=garagesOf(zone).find(item=>item.id===request.garage);
      if(!garage||distance(here.position,garage.stand)>driveRules.garageReach) return 'FAR';
      if(vehicles.size>=driveRules.maxOut) return 'GARAGE_FULL';
      const key=request.vehicleId??randomUUID();
      if(vehicles.has(key)) return 'VEHICLE_OUT';
      const model=request.vehicleId?undefined:request.model;
      const free=(size:{length:number;width:number})=>garage.bays.find(bay=>vehicleFits(zone,{...bay,...size},[...this.#bodies(zone),...[...this.#held.values()].filter(body=>body.zone===zone)]));
      // Checked before anything is paid; company vehicles are measured as the largest one.
      const size=model?driveModels[model]:driveModels.truck, bay=free(size);
      if(!bay) return 'GARAGE_FULL';
      // The bay is kept while the database answers.
      this.#held.set(id,{...bay,zone,length:size.length,width:size.width});
      const taken=await takeVehicle(db,id,request).finally(()=>this.#held.delete(id));
      if(typeof taken==='string') return taken;
      if(vehicles.has(key)) return 'VEHICLE_OUT';
      // One rental each: an earlier one goes back when nobody sits in it.
      for(const old of [...vehicles.values()]) if(old.owner===id&&!old.driver&&old.fuel<0) this.#drop(old.id);
      const car=new Vehicle();
      car.id=key;car.model=taken.model;car.owner=taken.owner;car.label=taken.label;car.driver='';car.zone=zone;car.x=bay.x;car.z=bay.z;car.h=bay.h;car.v=0;car.fuel=taken.fuel??-1;car.service=taken.service??-1;car.open=false;car.riders='';
      vehicles.set(key,car);streets.set(key,car);
      for(const viewer of this.#pilots.keys()) this.#sight(viewer);
      this.#seat(id,pilot,car);
      return '';
    }

    // ---- persistence ---------------------------------------------------------------------------------------

    async #save(id:string,pilot:Pilot) {
      const {zone,position}=pilot.mover;
      pilot.dirty=false;
      await db.query('UPDATE character_positions SET zone=$2,x=$3,z=$4,origin=$5,place=$6,moved_at=clock_timestamp() WHERE character_id=$1',
        [id,zone,position.x,position.z,pilot.mover.origin,pilot.place]).catch(error=>console.error('Saving a position failed:',error));
    }
    async #persist() {
      for(const [id,pilot] of this.#pilots) if(pilot.dirty) await this.#save(id,pilot);
    }

    // ---- interest management -------------------------------------------------------------------------------

    /** Re-evaluate who sees whom after `id` moved. */
    #refresh(id:string) {
      if(!this.state.players.has(id)) return;
      this.#sight(id);
      for(const otherId of this.#pilots.keys()) {
        if(otherId===id) {for(const other of this.state.players.keys()) this.#pair(id,other);}
        else this.#pair(otherId,id);
      }
    }
    #sight(id:string) {
      const pilot=this.#pilots.get(id), view=pilot?.client.view;
      if(!pilot||!view) return;
      for(const carId of pilot.cars) if(!this.state.vehicles.has(carId)) pilot.cars.delete(carId);
      for(const car of this.state.vehicles.values()) {
        const should=seesVehicle({id,hood:pilot.mover.origin},car), seen=pilot.cars.has(car.id);
        if(should&&!seen) {view.add(car);pilot.cars.add(car.id);}
        else if(!should&&seen) {view.remove(car);pilot.cars.delete(car.id);}
      }
    }
    #pair(viewerId:string,otherId:string) {
      if(viewerId===otherId) return;
      const pilot=this.#pilots.get(viewerId), viewer=this.state.players.get(viewerId), other=this.state.players.get(otherId);
      const view=pilot?.client.view;
      if(!pilot||!view||!viewer||!other) return;
      const should=canSee(viewer,other,pilot.seen.has(otherId));
      if(should&&!pilot.seen.has(otherId)) {view.add(other);pilot.seen.add(otherId);}
      else if(!should&&pilot.seen.has(otherId)) {view.remove(other);pilot.seen.delete(otherId);}
    }
  };
}

const round3=(value:number)=>Math.round(value*1000)/1000;

export type Rooms = {server:Server; close:()=>Promise<void>};
/** Starts the Colyseus endpoint next to the HTTP API. Matchmaking and sockets share one port. */
export async function startRooms(db:Pool,port:number,host='127.0.0.1',reconnectSeconds=Number(process.env.ROOM_RECONNECT_SECONDS)||roomRules.reconnectSeconds):Promise<Rooms> {
  await initPhysics();
  const server=new Server({transport:new WebSocketTransport(),gracefullyShutdown:false,greet:false});
  server.define('city',createCityRoom(db,reconnectSeconds));
  await server.listen(port,host);
  // Create the city up front: joining clients must never race each other into creating several rooms.
  await matchMaker.createRoom('city',{});
  return {server,close:()=>server.gracefullyShutdown(false)};
}
