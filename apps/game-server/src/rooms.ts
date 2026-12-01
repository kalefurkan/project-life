import {CloseCode,matchMaker,Room,Server,ServerError,type Client} from '@colyseus/core';
import {WebSocketTransport} from '@colyseus/ws-transport';
import {schema,StateView,t,type SchemaType} from '@colyseus/schema';
import {roomRules} from '@life/game-config';
import type {Pool} from 'pg';
import {transaction} from './transaction.ts';
import {lockPosition} from './presence.ts';
import {presenceBus,type Placed} from './presence-bus.ts';
import {consumeTicket,type Ticket} from './tickets.ts';

export const Player=schema({
  id:t.string(),name:t.string(),outfit:t.string(),zone:t.string(),x:t.number(),z:t.number(),
},'Player');
export type Player=SchemaType<typeof Player>;
// `.view()`: a character reaches a client only when the room adds it to that client's StateView.
export const CityState=schema({players:t.map(Player).view()},'CityState');
export type CityState=SchemaType<typeof CityState>;

const round=(value:number)=>Math.round(value*100)/100;

/** True when `from` should see `other`. Hysteresis: already-visible characters stay until `interestLeave`. */
export function canSee(from:Pick<Player,'zone'|'x'|'z'>,other:Pick<Player,'zone'|'x'|'z'>,alreadyVisible:boolean) {
  if(from.zone!==other.zone) return false;
  if(from.zone!=='district') return true;     // inside one building everybody is close
  return Math.hypot(from.x-other.x,from.z-other.z)<=(alreadyVisible?roomRules.interestLeave:roomRules.interestEnter);
}

/**
 * The one shared city. Clients cannot write to it: positions arrive only from the validated
 * presence rules (see presence.ts) through the bus, and the room just distributes them.
 * Each client only receives the characters near it (interest management through StateView).
 */
export function createCityRoom(db:Pool,reconnectSeconds=roomRules.reconnectSeconds) {
  type Seat=Client<{auth:Ticket}>;
  return class CityRoom extends Room<{state:CityState;client:Seat}> {
    maxClients=300;
    autoDispose=false;
    state=new CityState();
    #seats=new Map<string,Seat>();                 // character id -> connection
    #seen=new Map<string,Set<string>>();           // character id -> ids that connection can see
    #listener=(placed:Placed)=>{
      const player=this.state.players.get(placed.characterId);
      if(!player) return;
      player.zone=placed.zone;
      player.x=round(placed.x);
      player.z=round(placed.z);
      this.#refresh(placed.characterId);
    };

    /** Re-evaluate who sees whom after `id` moved. */
    #refresh(id:string) {
      const mover=this.state.players.get(id);
      if(!mover) return;
      for(const otherId of this.#seats.keys()) {
        if(otherId===id) {for(const other of this.state.players.keys()) this.#pair(id,other);}
        else this.#pair(otherId,id);
      }
    }
    #pair(viewerId:string,otherId:string) {
      if(viewerId===otherId) return;
      const seat=this.#seats.get(viewerId), viewer=this.state.players.get(viewerId), other=this.state.players.get(otherId);
      const seen=this.#seen.get(viewerId);
      if(!seat?.view||!viewer||!other||!seen) return;
      const should=canSee(viewer,other,seen.has(otherId));
      if(should&&!seen.has(otherId)) {seat.view.add(other);seen.add(otherId);}
      else if(!should&&seen.has(otherId)) {seat.view.remove(other);seen.delete(otherId);}
    }

    onUncaughtException(error:Error,method:string) {console.error(`CityRoom.${method} failed:`,error);}

    onCreate() {
      this.setPatchRate(100);
      presenceBus.on('moved',this.#listener);
    }
    onDispose() {presenceBus.off('moved',this.#listener);}

    onAuth(_client:Client,options:{ticket?:unknown}) {
      const ticket=consumeTicket(options?.ticket);
      if(!ticket) throw new ServerError(401,'TICKET_INVALID');
      return ticket;
    }

    async onJoin(client:Seat) {
      const ticket=client.auth as Ticket;
      // A second window of the same character replaces the first one.
      this.#seats.get(ticket.characterId)?.leave();
      const position=await transaction(db,async connection=>lockPosition(connection,ticket.characterId));
      const player=new Player();
      player.id=ticket.characterId;player.name=ticket.name;player.outfit=ticket.outfit;
      player.zone=position.zone;player.x=round(position.x);player.z=round(position.z);
      this.state.players.set(ticket.characterId,player);
      client.view=new StateView();
      client.view.add(player);
      this.#seats.set(ticket.characterId,client);
      this.#seen.set(ticket.characterId,new Set());
      this.#refresh(ticket.characterId);
      // Everybody else may now see the newcomer too.
      for(const otherId of this.#seats.keys()) this.#pair(otherId,ticket.characterId);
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
      if(!id) return;
      this.#seats.set(id,client);
      const player=this.state.players.get(id);
      client.view=new StateView();
      if(player) client.view.add(player);
      this.#seen.set(id,new Set());
      this.#refresh(id);
    }

    onLeave(client:Seat) {
      const id=client.auth?.characterId;
      if(!id||(this.#seats.get(id)&&this.#seats.get(id)!==client)) return;
      client.view?.dispose?.();
      this.#seats.delete(id);this.#seen.delete(id);
      this.state.players.delete(id);
      for(const seen of this.#seen.values()) seen.delete(id);
    }
  };
}

export type Rooms = {server:Server; close:()=>Promise<void>};
/** Starts the Colyseus endpoint next to the HTTP API. Matchmaking and sockets share one port. */
export async function startRooms(db:Pool,port:number,host='127.0.0.1',reconnectSeconds=Number(process.env.ROOM_RECONNECT_SECONDS)||roomRules.reconnectSeconds):Promise<Rooms> {
  const server=new Server({transport:new WebSocketTransport(),gracefullyShutdown:false,greet:false});
  server.define('city',createCityRoom(db,reconnectSeconds));
  await server.listen(port,host);
  // Create the city up front: joining clients must never race each other into creating several rooms.
  await matchMaker.createRoom('city',{});
  return {server,close:()=>server.gracefullyShutdown(false)};
}
