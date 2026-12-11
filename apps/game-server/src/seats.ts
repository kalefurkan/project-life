import type {HoodZone,Zone} from '@life/shared';

/** `place` is the property whose home the character is in (§31), empty elsewhere. */
export type Seat = {zone:Zone; origin:HoodZone; x:number; z:number; place?:string};
/**
 * Where every character that is connected to the city room stands right now. While a seat exists the room is
 * the only writer of that character's position: HTTP reports are refused and task rules read from here.
 * (Single process. A multi-process deployment keeps this in Redis.)
 */
export const seats = new Map<string,Seat>();
