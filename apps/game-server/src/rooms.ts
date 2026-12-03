import {CloseCode,matchMaker,Room,Server,ServerError,type Client} from '@colyseus/core';
import {WebSocketTransport} from '@colyseus/ws-transport';
import {Encoder,schema,StateView,t,type SchemaType} from '@colyseus/schema';
import {initPhysics} from '@life/game-engine';
import {gestures,props,cityChatRules,movementRules,needRules,presenceRules,roomRules} from '@life/game-config';
import type {CityChatMessage,PortalName,Zone} from '@life/shared';
import {distance,portals} from '@life/world-system';
import type {Pool} from 'pg';
import {Mover,type Mode,type Tick} from './movement.ts';
import {ageSql} from './age.ts';
import {chatted,openActivity,passTime} from './needs.ts';
import {recordVisit} from './character.ts';
import {presenceBus} from './presence-bus.ts';
import {lockPosition,movementMode} from './presence.ts';
import {uniformOf} from './professions.ts';
import {seats} from './seats.ts';
import {consumeTicket,type Ticket} from './tickets.ts';
import {transaction} from './transaction.ts';

export const Player=schema({
  id:t.string(),name:t.string(),outfit:t.string(),appearance:t.string(),activity:t.string(),gesture:t.string(),zone:t.string(),x:t.number(),z:t.number(),
},'Player');
export type Player=SchemaType<typeof Player>;
// `.view()`: a character reaches a client only when the room adds it to that client's StateView.
export const CityState=schema({players:t.map(Player).view()},'CityState');
export type CityState=SchemaType<typeof CityState>;

// A full room of walking characters changes in every patch and a new joiner receives all of them at once.
Encoder.BUFFER_SIZE=64*1024;

const round=(value:number)=>Math.round(value*100)/100;
const zones=new Set<string>(['district',...Object.keys(portals)]);
const portalNames=new Set<string>(Object.keys(portals));

type InputMessage = {seq:number; zone:Zone; sprint:boolean; riding:boolean; ticks:Tick[]};
type PortalMessage = {seq:number; zone:Zone; portal:PortalName; direction:'enter'|'exit'};
const isSeq=(value:unknown):value is number=>Number.isSafeInteger(value)&&(value as number)>0;

/** Structural checks only; the movement rules decide what the numbers mean. */
export function parseInput(message:unknown):InputMessage|undefined {
  const m=message as Partial<Record<string,unknown>>|null;
  if(!m||typeof m!=='object'||!isSeq(m.seq)||typeof m.zone!=='string'||!zones.has(m.zone)) return undefined;
  if(typeof m.sprint!=='boolean'||typeof m.riding!=='boolean') return undefined;
  const raw=m.ticks;
  if(!Array.isArray(raw)||raw.length>movementRules.maxTicksPerMessage) return undefined;
  const ticks:Tick[]=[];
  for(const entry of raw) {
    if(!Array.isArray(entry)||entry.length!==2) return undefined;
    const [x,z]=entry;
    if(typeof x!=='number'||typeof z!=='number'||!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>1.5||Math.abs(z)>1.5) return undefined;
    ticks.push({x,z});
  }
  return {seq:m.seq,zone:m.zone as Zone,sprint:m.sprint,riding:m.riding,ticks};
}
export function parsePortal(message:unknown):PortalMessage|undefined {
  const m=message as Partial<Record<string,unknown>>|null;
  if(!m||typeof m!=='object'||!isSeq(m.seq)||typeof m.zone!=='string'||!zones.has(m.zone)) return undefined;
  if(typeof m.portal!=='string'||!portalNames.has(m.portal)||(m.direction!=='enter'&&m.direction!=='exit')) return undefined;
  return {seq:m.seq,zone:m.zone as Zone,portal:m.portal as PortalName,direction:m.direction};
}

/** True when `from` should see `other`. Hysteresis: already-visible characters stay until `interestLeave`. */
export function canSee(from:Pick<Player,'zone'|'x'|'z'>,other:Pick<Player,'zone'|'x'|'z'>,alreadyVisible:boolean) {
  if(from.zone!==other.zone) return false;
  if(from.zone!=='district') return true;     // inside one building everybody is close
  return Math.hypot(from.x-other.x,from.z-other.z)<=(alreadyVisible?roomRules.interestLeave:roomRules.interestEnter);
}

type Seat = Client<{auth:Ticket}>;
type Pilot = {
  client:Seat; mover:Mover; seen:Set<string>; lastSeq:number; strikes:number; dirty:boolean;
  lastChatAt?:number;
  mode:{riding:boolean;carrying:boolean};
  stale:boolean;                 // a life action may have changed riding/carrying: read it again before the next step
  chain:Promise<void>;           // messages of one connection are handled strictly in order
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
    #invalidate=(id:string)=>{const pilot=this.#pilots.get(id);if(pilot) pilot.stale=true;};
    #needs=(id:string)=>{this.#pilots.get(id)?.client.send('needs',{});};
    #dress=(id:string,outfit:string)=>{const player=this.state.players.get(id);if(player) player.outfit=outfit;};
    #act=(id:string,kind:string)=>{const player=this.state.players.get(id);if(player) player.activity=kind;};

    onUncaughtException(error:Error,method:string) {console.error(`CityRoom.${method} failed:`,error);}

    onCreate() {
      this.setPatchRate(100);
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
      this.onMessage('portal',(client:Seat,message:unknown)=>this.#portal(client,message));
      this.clock.setInterval(()=>void this.#persist(),movementRules.persistSeconds*1000);
      this.clock.setInterval(()=>void passTime(db,[...this.#pilots.keys()]).catch(error=>console.error('Needs over time failed:',error)),needRules.time.everySeconds*1000);
      presenceBus.on('needs',this.#needs);
      presenceBus.on('life',this.#invalidate);
      presenceBus.on('outfit',this.#dress);
      presenceBus.on('activity',this.#act);
    }
    onDispose() {presenceBus.off('needs',this.#needs);presenceBus.off('life',this.#invalidate);presenceBus.off('outfit',this.#dress);presenceBus.off('activity',this.#act);}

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
      const [stored,mode,doing,uniform]=await Promise.all([
        transaction(db,async connection=>lockPosition(connection,id)),
        movementMode(db,id),
        openActivity(db,id),
        uniformOf(db,id),
      ]);
      // A reload can arrive before the old connection has saved: the live position is the newer one.
      const position=seats.get(id)??stored;
      const mover=new Mover(position.zone,position,Date.now());
      const player=new Player();
      player.id=id;player.name=ticket.name;player.outfit=uniform??ticket.outfit;player.appearance=JSON.stringify(ticket.customization??{});
      player.activity=doing;player.gesture='';player.zone=position.zone;player.x=round(position.x);player.z=round(position.z);
      this.state.players.set(id,player);
      client.view=new StateView();
      client.view.add(player);
      this.#pilots.set(id,{client,mover,seen:new Set(),lastSeq:0,strikes:0,dirty:false,mode:mode,stale:false,chain:Promise.resolve()});
      seats.set(id,{zone:position.zone,x:position.x,z:position.z});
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
      pilot.client=client;pilot.seen=new Set();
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
      this.#pilots.delete(id);
      this.state.players.delete(id);
      for(const other of this.#pilots.values()) other.seen.delete(id);
      await this.#save(id,pilot);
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
      const {channel,phrase}=message as Record<string,unknown>;
      if((channel!=='general'&&channel!=='nearby')||typeof phrase!=='number'||!Number.isInteger(phrase)) return;
      const text=cityChatRules.phrases[phrase];
      if(!text) return;
      if(channel==='general') {
        const {rows:[profile]}=await db.query<{age:number}>(`SELECT ${ageSql} AS age FROM characters WHERE id=$1`,[id]);
        if(!profile||profile.age<cityChatRules.generalMinAge) {
          client.send('chat_error','18 yaşından küçük karakterler yalnızca yakınlık kanalında yazabilir.');
          return;
        }
      }
      const event:CityChatMessage={id:++this.#chatSequence,channel,name:sender.name,text};
      let heard=0;
      for(const recipient of this.clients) {
        const otherId=recipient.auth?.characterId;
        const other=otherId?this.state.players.get(otherId):undefined;
        if(!other||this.#pilots.get(otherId!)?.client!==recipient) continue;
        if(channel==='general'||(sender.zone===other.zone&&distance(sender,other)<=cityChatRules.radius)) {
          recipient.send('chat',event);
          if(otherId!==id) heard++;
        }
      }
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
      client.send('ack',{seq,zone:pilot.mover.zone,x:round3(pilot.mover.position.x),z:round3(pilot.mover.position.z),dropped});
    }
    #publish(id:string,pilot:Pilot) {
      const {zone,position}=pilot.mover;
      const player=this.state.players.get(id);
      if(!player) return;
      player.zone=zone;player.x=round(position.x);player.z=round(position.z);
      seats.set(id,{zone,x:position.x,z:position.z});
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
        if(input.zone!==pilot.mover.zone) return this.#ack(client,input.seq,pilot,input.ticks.length);
        const {riding,carrying}=await this.#currentMode(id,pilot);
        const mode:Mode={sprint:input.sprint,carrying,riding:input.riding&&riding&&pilot.mover.zone==='district'};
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
      this.#enqueue(pilot,()=>{
        if(request.seq<=pilot.lastSeq) return;
        pilot.lastSeq=request.seq;
        const door=portals[request.portal], entering=request.direction==='enter';
        const here=pilot.mover;
        const legal=entering?here.zone==='district':here.zone===request.portal;
        if(legal&&distance(here.position,entering?door.outside:door.inside)<=presenceRules.portalReach) {
          here.enter(entering?request.portal:'district',entering?door.spawn:door.outside);
          if(entering) void recordVisit(db,id,request.portal).catch(error=>console.error('Saving a visit failed:',error));
          this.#publish(id,pilot);
        }
        this.#ack(client,request.seq,pilot);
      });
    }

    // ---- persistence ---------------------------------------------------------------------------------------

    async #save(id:string,pilot:Pilot) {
      const {zone,position}=pilot.mover;
      pilot.dirty=false;
      await db.query('UPDATE character_positions SET zone=$2,x=$3,z=$4,moved_at=clock_timestamp() WHERE character_id=$1',
        [id,zone,position.x,position.z]).catch(error=>console.error('Saving a position failed:',error));
    }
    async #persist() {
      for(const [id,pilot] of this.#pilots) if(pilot.dirty) await this.#save(id,pilot);
    }

    // ---- interest management -------------------------------------------------------------------------------

    /** Re-evaluate who sees whom after `id` moved. */
    #refresh(id:string) {
      if(!this.state.players.has(id)) return;
      for(const otherId of this.#pilots.keys()) {
        if(otherId===id) {for(const other of this.state.players.keys()) this.#pair(id,other);}
        else this.#pair(otherId,id);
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
