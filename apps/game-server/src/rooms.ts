import {Room,Server,ServerError,type Client} from '@colyseus/core';
import {WebSocketTransport} from '@colyseus/ws-transport';
import {schema,t,type SchemaType} from '@colyseus/schema';
import type {Pool} from 'pg';
import {transaction} from './transaction.ts';
import {lockPosition} from './presence.ts';
import {presenceBus,type Placed} from './presence-bus.ts';
import {consumeTicket,type Ticket} from './tickets.ts';

export const Player=schema({
  id:t.string(),name:t.string(),outfit:t.string(),zone:t.string(),x:t.number(),z:t.number(),
},'Player');
export type Player=SchemaType<typeof Player>;
export const CityState=schema({players:t.map(Player)},'CityState');
export type CityState=SchemaType<typeof CityState>;

const round=(value:number)=>Math.round(value*100)/100;

/**
 * The one shared city. Clients cannot write to it: positions arrive only from the validated
 * presence rules (see presence.ts) through the bus, and the room just distributes them.
 */
export function createCityRoom(db:Pool) {
  return class CityRoom extends Room<{state:CityState;client:Client<{auth:Ticket}>}> {
    maxClients=300;
    autoDispose=false;
    state=new CityState();
    #listener=(placed:Placed)=>{
      const player=this.state.players.get(placed.characterId);
      if(!player) return;
      player.zone=placed.zone;
      player.x=round(placed.x);
      player.z=round(placed.z);
    };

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

    async onJoin(client:Client<{auth:Ticket}>) {
      const ticket=client.auth as Ticket;
      // A second window of the same character replaces the first one.
      for(const other of this.clients) if(other!==client&&other.auth?.characterId===ticket.characterId) other.leave();
      const position=await transaction(db,async connection=>lockPosition(connection,ticket.characterId));
      const player=new Player();
      player.id=ticket.characterId;player.name=ticket.name;player.outfit=ticket.outfit;
      player.zone=position.zone;player.x=round(position.x);player.z=round(position.z);
      this.state.players.set(ticket.characterId,player);
    }

    onLeave(client:Client<{auth:Ticket}>) {
      const id=client.auth?.characterId;
      if(!id||this.clients.some(other=>other!==client&&other.auth?.characterId===id)) return;
      this.state.players.delete(id);
    }
  };
}

export type Rooms = {server:Server; close:()=>Promise<void>};
/** Starts the Colyseus endpoint next to the HTTP API. Matchmaking and sockets share one port. */
export async function startRooms(db:Pool,port:number,host='127.0.0.1'):Promise<Rooms> {
  const server=new Server({transport:new WebSocketTransport(),gracefullyShutdown:false,greet:false});
  server.define('city',createCityRoom(db));
  await server.listen(port,host);
  return {server,close:()=>server.gracefullyShutdown(false)};
}
