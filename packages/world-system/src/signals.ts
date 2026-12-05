import type {Road} from './hoods.ts';

/**
 * Traffic lights. Every junction runs the same cycle from the wall clock, shifted a little by where it stands, so the
 * client, the server and (later) the police all agree on what a light shows at any moment without sending anything.
 * East–west traffic has green while north–south waits, then a short all-red gap before they swap.
 */
export type Signal='green'|'yellow'|'red';
export const signalTiming={green:9,yellow:2,allRed:1};
export const signalPeriod=2*(signalTiming.green+signalTiming.yellow+signalTiming.allRed);
export type Junction={x:number;z:number;offset:number;
  /** Half the width of the street running along x (north–south extent of the box) and along z. */
  halfX:number;halfZ:number};

/** What the light facing traffic that runs `along` shows at time t (seconds). */
export function signalAt(along:'x'|'z',t:number,offset=0):Signal {
  const half=signalPeriod/2, p=(((t+offset)%signalPeriod)+signalPeriod)%signalPeriod, q=along==='x'?p:(p+half)%signalPeriod;
  return q<signalTiming.green?'green':q<signalTiming.green+signalTiming.yellow?'yellow':'red';
}
/** Every place a street along x meets one along z, ends included (T junctions). */
export function junctionsOf(roads:Road[]):Junction[] {
  const out:Junction[]=[];
  for(const a of roads) if(a.along==='x') for(const b of roads) if(b.along==='z') {
    if(Math.abs(b.x-a.x)<=a.length/2+.5&&Math.abs(a.z-b.z)<=b.length/2+.5)
      out.push({x:b.x,z:a.z,offset:Math.round(((b.x*.37+a.z*.23)%6+6)%6*10)/10,halfX:a.width/2,halfZ:b.width/2});
  }
  return out;
}
/** Where a vehicle must stop for this junction: the stop line just before the crossing street. */
export const stopLine=(j:Junction,along:'x'|'z',dir:1|-1)=>(along==='x'?j.x-dir*(j.halfZ+1.4):j.z-dir*(j.halfX+1.4));
/**
 * How far ahead a vehicle at `at` (its coordinate along the street) must stop, or Infinity when it may go on.
 * On yellow it carries on if it is already too close to stop.
 */
export function stopAhead(junctions:Junction[],along:'x'|'z',across:number,at:number,dir:1|-1,t:number,lane=1.6):number {
  let best=Infinity;
  for(const j of junctions) {
    if(Math.abs((along==='x'?j.z:j.x)-across)>lane) continue;
    const gap=(stopLine(j,along,dir)-at)*dir;
    if(gap<-.2||gap>=best) continue;
    const s=signalAt(along,t,j.offset);
    if(s==='red'||(s==='yellow'&&gap>1.5)) best=Math.max(0,gap);
  }
  return best;
}
