import type {Gesture,Prop} from '@life/game-config';
import type {ActivityKind,HomeInside,HoodZone,MunicipalImprovement,Passage,PlotStage,Point,RoomZone,Zone} from '@life/shared';
import type {Remote,RoomVehicle} from './city';
import type {Drive} from '@life/game-engine';
import {spawn} from '@life/world-system';

export type SceneState = {zone:Zone; origin:HoodZone; place:string; position:Point; nearby:boolean; nearbyPortal:RoomZone|null; visited:boolean; ready:boolean; fps:number; clock:string; others:number; speed:number; far:boolean};
export const initial:SceneState = {zone:'district',origin:'district',place:'',position:spawn,nearby:false,nearbyPortal:null,visited:false,ready:false,fps:0,clock:'09:00',others:0,speed:0,far:false};
export type Controls = {direction:Point; sprint:boolean; interact:boolean; zoom:number; rotate:boolean; navigate?:Point; courierTarget?:Point; riding?:boolean; carrying?:boolean;
  /** The need activity the character is busy with, and whether a job shift is open. */
  activity?:ActivityKind;
  /** A short job being done right now: how it looks, what is in the hand and where the character looks. */
  step?:{pose:Gesture;prop?:Prop;face?:Point};
  /** The uniform worn while a duty is open. */
  uniform?:string;
  /** What is carried between two steps of a job. */
  holding?:Prop;
  /** Buttons that stand over things in the world. */
  hotspots?:Map<string,{element:HTMLElement;zone:Zone;x?:number;z?:number;y:number;guide?:boolean}>;
  /** E was pressed: true when a button in the world answered it. */
  onAct?:()=>boolean;
  /** The player steered by hand or pointed somewhere else. */
  onManual?:()=>void;
  /** Forgets a place the character was walking to in order to use it. */
  dropErrand?:()=>void;
  /** The element shown above a place; without x and z it follows the character. */
  anchor?:{element:HTMLElement;zone:Zone;x?:number;z?:number;y:number;follow?:boolean};
  /** The seat of an open lesson. */
  lesson?:Point;
  /** A life action is being answered: the character waits, because the answer may change the walking speed. */
  hold?:boolean;
  /** The city room is not ready yet, or another window has taken the character over: the character stands still. */
  waiting?:boolean;
  /** Receives a small picture of the player's own face once the scene is ready. */
  onPortrait?:(url:string)=>void;
  /** Minute of the shared game day; the scene falls back to its own clock without it. */
  minutes?:number;
  /** Installed by the scene: the character's current simulated pose. */
  pose?:()=>{zone:Zone; origin:HoodZone; position:Point};
  /** Set by the server reconciliation: snap the character to this authoritative position, then replay the steps the server has not seen yet. */
  correction?:Correction;
  /** Called after every simulated 1/60 s step that moved the character (input stream for the server). */
  onTick?:(tick:StepRecord)=>void;
  /** The vehicle the character drives; the server decides when someone gets in or out. */
  driving?:{id:string}&Drive;
  /** The character's own id, to find the seat they were given in somebody's vehicle. */
  me?:string;
  /** Gas (1) or brake (-1) held on the touch pedals. */
  pedal?:number;
  /** Every vehicle in the streets, filled by the room connection. */
  vehicles?:Map<string,RoomVehicle>;
  /** Other characters in the city room, filled by the room connection. */
  remotes?:Map<string,Remote>;
  /** §18: what stands on the building plots of the neighbourhood in view, as the server last said. */
  improvements?:{hood:HoodZone;list:MunicipalImprovement[]};
  plots?:{hood:HoodZone;list:PlotStage[]};
  /** §31: the inside of the home the character is in (its furniture, wall and floor) and the piece being moved. */
  home?:HomeInside&{selected?:string};
  /** Installed by the scene: a screen arrow (x right, z down) as one grid step in the room. */
  screenStep?:(dx:number,dz:number)=>Point;
  /** Shows the whole city, or goes back to the character. */
  overview?:boolean;
  /** Which neighbourhoods are open, and what to write on the closed ones. */
  hoods?:{open:(id:HoodZone)=>boolean;note:(id:HoodZone)=>string};
  /** A place in another neighbourhood was pointed at. */
  onHood?:(id:HoodZone,point:Point)=>void;
  /** The character or its vehicle reached the border. */
  onBorder?:(to:HoodZone)=>void;
  onPortal?:(way:Passage,before:{zone:Zone; position:Point},after:{zone:Zone; position:Point})=>void};

export type Correction = {zone:Zone; origin?:HoodZone; place?:string; x:number; z:number; replay?:{dx:number; dz:number}[]; drive?:{id:string; h:number; v:number}};
/** One simulated step: the displacement applied (gas and steering in a vehicle), the mode it was applied in and where it ended. */
export type StepRecord = {dx:number; dz:number; reach:number; sprint:boolean; riding:boolean; zone:Zone; x:number; z:number; drive?:boolean; h?:number; v?:number};
