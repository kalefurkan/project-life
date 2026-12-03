import {edges,solid} from '@life/world-system';
import type {HoodZone,Point,Rect} from '@life/shared';

/** `h` is the heading: 0 looks along +x, turning left (seen from above) grows it. `v` is the speed, negative backwards. */
export type Drive=Point&{h:number;v:number};
export type Handling={length:number;width:number;max:number;reverse:number;accel:number;brake:number;turn:number};
/** Another vehicle that stands or drives in the way. */
export type Body=Point&{h:number;length:number;width:number};

function boxesOverlap(a:Body,b:Body) {
  const dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(dx)+Math.abs(dz)>a.length+b.length+a.width+b.width) return false;
  const axes=[[Math.cos(a.h),-Math.sin(a.h)],[Math.sin(a.h),Math.cos(a.h)],[Math.cos(b.h),-Math.sin(b.h)],[Math.sin(b.h),Math.cos(b.h)]];
  const extent=(o:Body,x:number,z:number)=>Math.abs(x*Math.cos(o.h)-z*Math.sin(o.h))*o.length/2+Math.abs(x*Math.sin(o.h)+z*Math.cos(o.h))*o.width/2;
  return axes.every(([x,z])=>Math.abs(dx*x+dz*z)<extent(a,x,z)+extent(b,x,z));
}
// Only the objects around a vehicle can block it: looked up by 8 m square.
const size=8, reach=4;
const grids=new Map<HoodZone,Map<number,Rect[]>>();
function around(zone:HoodZone,p:Point) {
  let grid=grids.get(zone);
  if(!grid) {
    grids.set(zone,grid=new Map());
    for(const r of solid[zone])
      for(let x=Math.floor((r.x-r.w/2-reach)/size);x<=Math.floor((r.x+r.w/2+reach)/size);x++)
        for(let z=Math.floor((r.z-r.d/2-reach)/size);z<=Math.floor((r.z+r.d/2+reach)/size);z++) {
          const key=x*1000+z, list=grid.get(key);
          if(list) list.push(r); else grid.set(key,[r]);
        }
  }
  return grid.get(Math.floor(p.x/size)*1000+Math.floor(p.z/size))??[];
}
/** Whether a vehicle fits here without touching a building, a tree, the edge of the neighbourhood or another vehicle. */
export function vehicleFits(zone:HoodZone,body:Body,others:readonly Body[]=[]) {
  const edge=edges[zone];
  const c=Math.abs(Math.cos(body.h)),s=Math.abs(Math.sin(body.h));
  if(Math.abs(body.x)+c*body.length/2+s*body.width/2>edge.x||Math.abs(body.z)+s*body.length/2+c*body.width/2>edge.z) return false;
  return around(zone,body).every(r=>!boxesOverlap(body,{x:r.x,z:r.z,h:0,length:r.w,width:r.d}))&&others.every(o=>!boxesOverlap(body,o));
}
/** One step of a drive. Client and server run this same code; `gas` and `steer` are -1..1 (steer 1 = right). */
export function driveStep(zone:HoodZone,d:Drive,gas:number,steer:number,model:Handling,others:readonly Body[],dt:number):Drive {
  let v=d.v;
  if(gas>0) v=v<0?Math.min(0,v+model.brake*dt):Math.min(model.max,v+model.accel*gas*dt*(1.25-.75*v/model.max));
  else if(gas<0) v=v>0?Math.max(0,v+model.brake*gas*dt):Math.max(-model.reverse,v+model.accel*.7*gas*dt);
  else v=v>0?Math.max(0,v-2.6*dt):Math.min(0,v+2.6*dt);
  if(!v) return {...d,v:0};
  const grip=Math.min(1,Math.abs(v)/2.6)*(1-.3*Math.abs(v)/model.max);
  let h=d.h-steer*model.turn*grip*Math.sign(v)*dt;
  if(h>Math.PI) h-=2*Math.PI; else if(h<-Math.PI) h+=2*Math.PI;
  const fits=(x:number,z:number,angle:number)=>vehicleFits(zone,{x,z,h:angle,length:model.length,width:model.width},others);
  const mx=Math.cos(h)*v*dt,mz=-Math.sin(h)*v*dt;
  if(fits(d.x+mx,d.z+mz,h)) return {x:d.x+mx,z:d.z+mz,h,v};
  // Scraping along a wall: keep the part of the movement that is free and lose speed.
  const slow=v*(1-3*dt);
  for(const angle of [h,d.h]) {
    if(Math.abs(mx)>=Math.abs(mz)) {if(fits(d.x+mx,d.z,angle)) return {x:d.x+mx,z:d.z,h:angle,v:slow};}
    else if(fits(d.x,d.z+mz,angle)) return {x:d.x,z:d.z+mz,h:angle,v:slow};
  }
  return {...d,v:0};
}
/** Somewhere beside a vehicle where a person can stand. */
export function besideVehicle(body:Body,free:(p:Point)=>boolean):Point|undefined {
  const fx=Math.cos(body.h),fz=-Math.sin(body.h),side=body.width/2+.55,end=body.length/2+.55;
  // Left door first, then right, rear and front.
  const places=[[0,-side],[0,side],[-body.length*.3,-side],[-body.length*.3,side],[-end,0],[end,0]];
  return places.map(([along,out])=>({x:body.x+fx*along-fz*out,z:body.z+fz*along+fx*out})).find(free);
}
/** Distance from a point to the bodywork. */
export function vehicleDistance(body:Body,p:Point) {
  const dx=p.x-body.x,dz=p.z-body.z,along=dx*Math.cos(body.h)-dz*Math.sin(body.h),out=dx*Math.sin(body.h)+dz*Math.cos(body.h);
  return Math.hypot(Math.max(0,Math.abs(along)-body.length/2),Math.max(0,Math.abs(out)-body.width/2));
}
