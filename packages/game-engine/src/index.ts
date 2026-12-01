import RAPIER from '@dimforge/rapier3d-compat';
import {edges,solid} from '@life/world-system';
import type {Point, Zone} from '@life/shared';

export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);
export const radius = .32;
export function walkable(zone:Zone,p:Point) {
  const {x,z} = edges[zone];
  const margin = radius+.06;
  return Math.abs(p.x)<=x-margin && Math.abs(p.z)<=z-margin &&
    solid[zone].every(b=>Math.abs(p.x-b.x)>=b.w/2+margin || Math.abs(p.z-b.z)>=b.d/2+margin);
}

const offsets = [[0.5,0],[-0.5,0],[0,0.5],[0,-0.5]];
export function findPath(zone:Zone,start:Point,goal:Point): Point[] {
  if (!walkable(zone,goal)) return [];
  // Sampling uses the same clearance as the cardinal navigation grid.
  function clear(a:Point,b:Point) {
    const steps = Math.max(1,Math.ceil(distance(a,b)*16));
    for(let i=1;i<=steps;i++) {
      const t=i/steps;
      if(!walkable(zone,{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})) return false;
    }
    return true;
  }
  if(clear(start,goal)) return [goal];
  function anchor(p:Point) {
    const x=Math.floor(p.x*2)/2, z=Math.floor(p.z*2)/2;
    return [x,x+.5].flatMap(x=>[z,z+.5].map(z=>({x,z})))
      .sort((a,b)=>distance(a,p)-distance(b,p)).find(p2=>clear(p,p2));
  }
  const seed=anchor(start), end=anchor(goal);
  if(!seed || !end) return [];
  const key=(p:Point)=>`${p.x},${p.z}`;
  const open=new Map([[key(seed),seed]]);
  const previous=new Map<string,Point>();
  const scores=new Map([[key(seed),0]]);
  while(open.size) {
    let current=seed, best=Infinity;
    for(const p of open.values()) {
      const estimate=scores.get(key(p))!+Math.abs(p.x-end.x)+Math.abs(p.z-end.z);
      if(estimate<best) {current=p;best=estimate;}
    }
    if(key(current)===key(end)) {
      const route=[goal,current];
      while(previous.has(key(current))) {
        current=previous.get(key(current))!;
        route.push(current);
      }
      return route.reverse();
    }
    open.delete(key(current));
    for(const [dx,dz] of offsets) {
      const next={x:current.x+dx,z:current.z+dz};
      const id=key(next), cost=scores.get(key(current))!+.5;
      if(cost>=(scores.get(id)??Infinity) || !clear(current,next)) continue;
      previous.set(id,current);
      scores.set(id,cost);
      open.set(id,next);
    }
  }
  return [];
}

let ready:Promise<void>|undefined;
export function initPhysics() { return ready ??= RAPIER.init(); }
export function createPhysics(zone:Zone,start:Point) {
  const world=new RAPIER.World({x:0,y:0,z:0});
  const {x,z}=edges[zone];
  const walls=[{x:-x-.5,z:0,w:1,d:2*z+2},{x:x+.5,z:0,w:1,d:2*z+2},
    {x:0,z:-z-.5,w:2*x+2,d:1},{x:0,z:z+.5,w:2*x+2,d:1}];
  for(const b of [...solid[zone],...walls]) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(b.w/2,2,b.d/2).setTranslation(b.x,1,b.z));
  }
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(start.x,1,start.z));
  const shape=world.createCollider(RAPIER.ColliderDesc.capsule(.45,radius),body);
  const controller=world.createCharacterController(.025);
  world.step();
  return {
    move(delta:Point) {
      controller.computeColliderMovement(shape,{...delta,y:0});
      const movement=controller.computedMovement(), p=body.translation();
      body.setNextKinematicTranslation({x:p.x+movement.x,y:1,z:p.z+movement.z});
      world.step();
      const {x,z}=body.translation();
      return {x,z};
    },
    dispose() { world.removeCharacterController(controller); world.free(); },
  };
}
