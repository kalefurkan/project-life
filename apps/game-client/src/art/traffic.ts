import * as T from 'three';
import type {Point} from '@life/shared';
import {Kit} from './kit';
import type {Hood} from '@life/world-system';
import {vehicle} from './city/machines';

/** Vehicles that keep to their lane, slow down for people and never leave the street grid. */
type Lane={kind:string;color:number;speed:number;path:Point[]};
const districtLanes:Lane[]=[
  {kind:'car',color:0x2f78b0,speed:5,path:[{x:-60,z:4},{x:60,z:4}]},
  {kind:'taxi',color:0xf0bd2f,speed:5.4,path:[{x:60,z:2.55},{x:-60,z:2.55}]},
  {kind:'bus',color:0x2f8f86,speed:4.2,path:[{x:-60,z:23.8},{x:60,z:23.8}]},
  {kind:'car',color:0xb8483c,speed:5.2,path:[{x:60,z:21.8},{x:-60,z:21.8}]},
  {kind:'truck',color:0xd98b34,speed:4.2,path:[{x:60,z:-22.5},{x:-60,z:-22.5}]},
  {kind:'police',color:0xf2f4f6,speed:5,path:[{x:-60,z:-20.5},{x:60,z:-20.5}]},
  {kind:'car',color:0xe9e4da,speed:5,path:[{x:-25,z:50},{x:-25,z:-50}]},
  {kind:'car',color:0x55685f,speed:5.6,path:[{x:-27,z:-50},{x:-27,z:50}]},
  {kind:'taxi',color:0xf0bd2f,speed:5,path:[{x:28,z:50},{x:28,z:-50}]},
  {kind:'car',color:0x7a4f8c,speed:5,path:[{x:26,z:-50},{x:26,z:50}]},
];
const fleets:Record<string,[string,number][]>={
  city:[['car',0x2f78b0],['taxi',0xf0bd2f],['bus',0x2f8f86],['suv',0x3a3f46],['electric',0xe9e4da],['sports',0xc93a3a],['minibus',0xf2efe6],['police',0xf2f4f6]],
  work:[['truck',0xd98b34],['van',0xf2efe6],['pickup',0x55685f],['tanker',0xd98b34],['garbage',0x3f7f4a],['car',0xb8483c],['truck',0x2f6f9f]],
  calm:[['car',0xe9e4da],['pickup',0x7a5a3a],['electric',0x7fb0b8],['suv',0x55685f],['minibus',0xf2efe6],['car',0x7a4f8c]],
  duty:[['jeep',0x5b6a42],['truck',0x5b6a42],['jeep',0x6d7a52],['fire',0xc93a2f]],
};
const fleetOf=(theme:string)=>['Sanayi','Lojistik','Liman','Tersane','Maden'].includes(theme)?'work':theme==='Askerî'?'duty':['Orman','Dağ','Bağ','Tarım','Enerji','Balıkçı','Burun','Banliyö'].includes(theme)?'calm':'city';
/** Both lanes of every street, with the vehicles that belong to such a place. */
export function lanesOf(h:Hood):Lane[] {
  const fleet=fleets[fleetOf(h.theme)];
  return h.roads.flatMap((r,i)=>[1,-1].map((s,j)=>{
    const [kind,color]=fleet[(i*2+j)%fleet.length],half=r.length/2+(r.along==='x'?12:h.sea||h.cutNorth?-2.5:12),x=r.along==='x';
    const a=x?{x:-s*half,z:r.z+s*1.05}:{x:r.x+s*1.05,z:r.z+s*half},b=x?{x:s*half,z:r.z+s*1.05}:{x:r.x+s*1.05,z:r.z-s*half};
    return {kind,color,speed:4.4+(i+j)%3*.5,path:[a,b]};
  }));
}
export function traffic(h?:Hood) {
  const lanes=h?lanesOf(h):districtLanes;
  const group=new T.Group(), models=new Map<string,T.Group>();
  const half=(kind:string)=>kind==='bus'?3.2:['truck','fire','tanker','garbage','minibus'].includes(kind)?2.35:1.8;
  const cars=lanes.map((lane,i)=>{
    const key=lane.kind+lane.color;
    let model=models.get(key);
    if(!model) {const k=new Kit(99);vehicle(k,lane.color,lane.kind);models.set(key,model=k.build());}
    const body=model.clone();
    // Built meshes keep their own matrices, so the wrapper moves them.
    const holder=new T.Group();holder.add(body);group.add(holder);
    const [a,b]=lane.path, dx=Math.sign(b.x-a.x), dz=Math.sign(b.z-a.z), length=Math.abs(b.x-a.x)+Math.abs(b.z-a.z);
    holder.rotation.y=Math.atan2(-dz,dx);
    return {holder,half:half(lane.kind),a,dx,dz,length,s:(i*37+20)%length,v:lane.speed,max:lane.speed};
  });
  return {group,places:()=>cars.map(c=>({x:c.holder.position.x,z:c.holder.position.z,half:c.half})),tick(dt:number,people:Point[]) {
    for(const c of cars) {
      const x=c.a.x+c.dx*c.s, z=c.a.z+c.dz*c.s;
      let clear=99;
      const look=(px:number,pz:number,wide:number)=>{
        const ahead=(px-x)*c.dx+(pz-z)*c.dz, side=Math.abs((px-x)*c.dz)+Math.abs((pz-z)*c.dx);
        if(ahead>0&&side<wide) clear=Math.min(clear,ahead);
      };
      for(const p of people) look(p.x,p.z,1.5);
      for(const o of cars) if(o!==c) {
        const ox=o.a.x+o.dx*o.s,oz=o.a.z+o.dz*o.s;
        // At a crossing the car that is further along goes first.
        if(o.dx===c.dx&&o.dz===c.dz) look(ox,oz,1);
        else if(o.dx*c.dx+o.dz*c.dz===0&&c.dx!==0) look(ox,oz,3);
      }
      const target=clear<4.2?0:clear<8?c.max*.45:c.max;
      c.v+=(target-c.v)*Math.min(1,dt*(target<c.v?7:1.6));
      c.s=(c.s+c.v*dt)%c.length;
      c.holder.position.set(c.a.x+c.dx*c.s,.06,c.a.z+c.dz*c.s);
    }
  }};
}
