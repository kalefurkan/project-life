import {EventEmitter} from 'node:events';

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
}>();
