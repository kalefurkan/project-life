import {EventEmitter} from 'node:events';

/** In-process signals between the HTTP API and the city room. */
export const presenceBus = new EventEmitter<{
  /** A life action changed this character's state (riding, carrying...): re-read it before the next move. */
  life:[characterId:string];
  /** Needs changed on their own (time, chat): the client should read them again. */
  needs:[characterId:string];
  /** The character changed clothes. */
  outfit:[characterId:string,outfit:string];
}>();
