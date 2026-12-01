import {EventEmitter} from 'node:events';
import type {Zone} from '@life/shared';

export type Placed = {characterId:string; zone:Zone; x:number; z:number};
/** Validated positions leave the presence rules through here; rooms only ever read from it. */
export const presenceBus = new EventEmitter<{moved:[Placed]}>();
