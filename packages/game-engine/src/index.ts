import RAPIER from '@dimforge/rapier3d-compat';
import {distance,edges,radius,solid,walkable} from '@life/world-system';
import type {Point, Rect, Zone} from '@life/shared';

export {distance,radius,walkable};
export * from './drive.ts';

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
  const previous=new Map<string,Point>();
  const scores=new Map([[key(seed),0]]);
  // Binary heap ordered by the estimated total length.
  const heap:{p:Point;f:number}[]=[];
  const guess=(p:Point)=>scores.get(key(p))!+(Math.abs(p.x-end.x)+Math.abs(p.z-end.z))*1.0001;
  function add(p:Point) {
    let i=heap.push({p,f:guess(p)})-1;
    while(i>0&&heap[(i-1)>>1].f>heap[i].f) {const up=(i-1)>>1;[heap[i],heap[up]]=[heap[up],heap[i]];i=up;}
  }
  function take() {
    const top=heap[0], last=heap.pop()!;
    if(heap.length) {
      heap[0]=last;
      for(let i=0;;) {
        const l=2*i+1,r=l+1;let m=i;
        if(l<heap.length&&heap[l].f<heap[m].f) m=l;
        if(r<heap.length&&heap[r].f<heap[m].f) m=r;
        if(m===i) break;
        [heap[i],heap[m]]=[heap[m],heap[i]];i=m;
      }
    }
    return top.p;
  }
  const closed=new Set<string>();
  add(seed);
  while(heap.length) {
    const current=take();
    if(closed.has(key(current))) continue;
    closed.add(key(current));
    if(key(current)===key(end)) {
      const route=[goal,current];
      for(let step=previous.get(key(current));step;step=previous.get(key(step))) route.push(step);
      return route.reverse();
    }
    for(const [dx,dz] of offsets) {
      const next={x:current.x+dx,z:current.z+dz};
      const id=key(next), cost=scores.get(key(current))!+.5;
      if(cost>=(scores.get(id)??Infinity) || !clear(current,next)) continue;
      previous.set(id,current);
      scores.set(id,cost);
      add(next);
    }
  }
  return [];
}

/** The closest place to stand next to a point that may lie in a house or on water. */
export function nearestFree(zone:Zone,p:Point):Point {
  if(walkable(zone,p)) return p;
  const {x,z}=edges[zone];
  for(let r=.5;r<14;r+=.5) for(let a=0;a<16;a++) {
    const q={x:Math.max(-x,Math.min(x,p.x+Math.cos(a*Math.PI/8)*r)),z:Math.max(-z,Math.min(z,p.z+Math.sin(a*Math.PI/8)*r))};
    if(walkable(zone,q)) return q;
  }
  return p;
}

let ready:Promise<void>|undefined;
export function initPhysics() { return ready ??= RAPIER.init(); }
/** `extra` adds solids that come and go with the game state, such as buildings rising on a plot. */
export function createPhysics(zone:Zone,start:Point,extra:Rect[]=[]) {
  const world=new RAPIER.World({x:0,y:0,z:0});
  const {x,z}=edges[zone];
  const walls=[{x:-x-.5,z:0,w:1,d:2*z+2},{x:x+.5,z:0,w:1,d:2*z+2},
    {x:0,z:-z-.5,w:2*x+2,d:1},{x:0,z:z+.5,w:2*x+2,d:1}];
  for(const b of [...solid[zone],...walls,...extra]) {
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
