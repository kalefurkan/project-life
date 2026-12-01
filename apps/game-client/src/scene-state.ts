import type {Point, PortalName, PresenceState, Zone} from '@life/shared';
import {portals,spawn} from '@life/world-system';

export type SceneState = {zone:Zone; position:Point; nearby:boolean; nearbyPortal:keyof typeof portals | null; visited:boolean; ready:boolean; fps:number; clock:string};
export const initial:SceneState = {zone:'district',position:spawn,nearby:false,nearbyPortal:null,visited:false,ready:false,fps:0,clock:'09:00'};
export type Controls = {direction:Point; sprint:boolean; interact:boolean; zoom:number; rotate:boolean; navigate?:Point; courierTarget?:Point; riding?:boolean; carrying?:boolean;
  /** Installed by the scene: the character's current simulated pose. */
  pose?:()=>{zone:Zone; position:Point};
  /** Set by the server reconciliation: snap the character back to this authoritative position. */
  correction?:PresenceState;
  onPortal?:(portal:PortalName,direction:'enter'|'exit',before:{zone:Zone; position:Point})=>void};
