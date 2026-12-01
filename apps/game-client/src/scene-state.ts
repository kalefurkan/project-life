import type {Point, PortalName, Zone} from '@life/shared';
import type {Remote} from './city';
import {portals,spawn} from '@life/world-system';

export type SceneState = {zone:Zone; position:Point; nearby:boolean; nearbyPortal:keyof typeof portals | null; visited:boolean; ready:boolean; fps:number; clock:string; others:number};
export const initial:SceneState = {zone:'district',position:spawn,nearby:false,nearbyPortal:null,visited:false,ready:false,fps:0,clock:'09:00',others:0};
export type Controls = {direction:Point; sprint:boolean; interact:boolean; zoom:number; rotate:boolean; navigate?:Point; courierTarget?:Point; riding?:boolean; carrying?:boolean;
  /** Installed by the scene: the character's current simulated pose. */
  pose?:()=>{zone:Zone; position:Point};
  /** Set by the server reconciliation: snap the character to this authoritative position, then replay the steps the server has not seen yet. */
  correction?:Correction;
  /** Called after every simulated 1/60 s step that moved the character (input stream for the server). */
  onTick?:(tick:StepRecord)=>void;
  /** Other characters in the city room, filled by the room connection. */
  remotes?:Map<string,Remote>;
  onPortal?:(portal:PortalName,direction:'enter'|'exit',before:{zone:Zone; position:Point},after:{zone:Zone; position:Point})=>void};

export type Correction = {zone:Zone; x:number; z:number; replay?:{dx:number; dz:number}[]};
/** One simulated step: the displacement applied, the mode it was applied in and where it ended. */
export type StepRecord = {dx:number; dz:number; reach:number; sprint:boolean; riding:boolean; zone:Zone; x:number; z:number};
