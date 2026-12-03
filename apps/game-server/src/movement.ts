import {createPhysics,driveStep,type Body,type Drive,type Handling} from '@life/game-engine';
import {isOutdoor} from '@life/world-system';
import {movementRules,strideSpeed} from '@life/game-config';
import type {HoodZone,Point,Zone} from '@life/shared';

export type Tick = {x:number; z:number};          // fraction of a full stride, length <= 1
export type Mode = {sprint:boolean; riding:boolean; carrying:boolean};

/**
 * One character's simulation: the same Rapier character controller and 60 Hz step as the client's prediction.
 * A leaky bucket limits how many steps a connection may use per real second, so a client cannot
 * move faster than the clock allows by sending its steps in bursts.
 */
export class Mover {
  zone:Zone;
  origin:HoodZone;
  position:Point;
  #physics;
  #credit:number=movementRules.tickBurst;
  #at:number;

  constructor(zone:Zone,position:Point,now:number,origin:HoodZone='district') {
    this.origin=isOutdoor(zone)?zone:origin;
    this.zone=zone;
    this.position={...position};
    this.#physics=createPhysics(zone,position);
    this.#at=now;
  }

  enter(zone:Zone,position:Point) {
    if(isOutdoor(zone)) this.origin=zone;
    this.#physics.dispose();
    this.zone=zone;
    this.position={...position};
    this.#physics=createPhysics(zone,position);
  }

  apply(ticks:readonly Tick[],mode:Mode,now:number) {
    this.#refill(now);
    const reach=strideSpeed(mode)*movementRules.tickSeconds;
    let applied=0, dropped=0;
    for(const tick of ticks) {
      if(this.#credit<1) {dropped++;continue;}
      this.#credit--;
      const length=Math.hypot(tick.x,tick.z), scale=length>1?1/length:1;
      if(length>0) this.position=this.#physics.move({x:tick.x*scale*reach,z:tick.z*scale*reach});
      applied++;
    }
    return {applied,dropped};
  }

  /** The same clock budget, but the steps are gas and steering of a vehicle: `tick.x` is the gas, `tick.z` the steering. */
  drive(ticks:readonly Tick[],state:Drive,model:Handling,others:readonly Body[],now:number) {
    this.#refill(now);
    let next=state,dropped=0;
    for(const tick of ticks) {
      if(this.#credit<1) {dropped++;continue;}
      this.#credit--;
      next=driveStep(this.zone as HoodZone,next,Math.max(-1,Math.min(1,tick.x)),Math.max(-1,Math.min(1,tick.z)),model,others,movementRules.tickSeconds);
    }
    this.position={x:next.x,z:next.z};
    return {state:next,dropped};
  }
  #refill(now:number) {
    const elapsed=Math.max(0,(now-this.#at)/1000);
    this.#at=now;
    this.#credit=Math.min(movementRules.tickBurst,this.#credit+elapsed*movementRules.tickSlack/movementRules.tickSeconds);
  }

  dispose() {this.#physics.dispose();}
}
