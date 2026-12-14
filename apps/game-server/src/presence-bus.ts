import {EventEmitter} from 'node:events';

/** Vehicles standing or driving in the streets, by id (the room's own objects), for what the HTTP API must know about them. */
export const streets=new Map<string,{zone:string;x:number;z:number;fuel:number;service:number}>();

/** In-process signals between the HTTP API and the city room. */
export const presenceBus = new EventEmitter<{
  /** A life action changed this character's state (riding, carrying...): re-read it before the next move. */
  life:[characterId:string];
  /** Needs changed on their own (time, chat): the client should read them again. */
  needs:[characterId:string];
  /** The character changed clothes. */
  outfit:[characterId:string,outfit:string];
  /** A need activity began or ended; empty means it ended. */
  activity:[characterId:string,kind:string];
  /** A personal vehicle was sold: it leaves the street. */
  vehicleSold:[vehicleId:string];
  /** One of these two blocked or unblocked the other. */
  blocks:[characterId:string,otherId:string];
  /** The panel suspended or renamed this character: its connection ends. */
  kick:[characterId:string];
}>();
