import * as T from 'three';
import type {Point} from '@life/shared';
import {Kit} from './kit';
import {signalAt,trafficSim,type Hood,type Junction} from '@life/world-system';
import {vehicle} from './city/machines';

/** Draws the street traffic; the cars themselves are moved by world-system (`trafficSim`). */
export function traffic(h?:Hood) {
  const {streets,junctions,cars,prev,cur,runTo}=trafficSim(h);
  const group=new T.Group(), models=new Map<string,T.Group>();
  const drawn=cars.map(({kind,color,half})=>{
    const key=kind+color;
    // Set models arrive later, so every car builds its own (the loaded parts are shared).
    let model=models.get(key);
    if(!model) {const k=new Kit(99);vehicle(k,color,kind);model=k.build();}
    // Built meshes keep their own matrices, so the wrapper moves them.
    const holder=new T.Group();holder.add(model);group.add(holder);
    return {holder,half,heading:0};
  });
  const lights=signalHeads(junctions);group.add(lights.group);
  return {group,places:()=>drawn.map(c=>({x:c.holder.position.x,z:c.holder.position.z,half:c.half})),tick(dt:number,_people:Point[]) {
    const t=Date.now()/1000;
    lights.show(t);
    const alpha=runTo(t);
    drawn.forEach((c,i)=>{
      const x=prev[i].x+(cur[i].x-prev[i].x)*alpha, z=prev[i].z+(cur[i].z-prev[i].z)*alpha;
      const now=streets[cars[i].road], dir=cars[i].dir, want=Math.atan2(-(now.along==='z'?dir:0),now.along==='x'?dir:0);
      let d=want-c.heading;d=Math.atan2(Math.sin(d),Math.cos(d));
      c.heading+=Math.abs(d)>2.5?d:d*Math.min(1,dt*6);
      c.holder.rotation.y=c.heading;c.holder.position.set(x,.06,z);
    });
  }};
}

/** A pole at the corner of every junction with one head for each street; the lamps light up as the cycle runs. */
function signalHeads(junctions:Junction[]) {
  const group=new T.Group(), pole=new T.MeshStandardMaterial({color:0x3a4146,roughness:.6}), box=new T.MeshStandardMaterial({color:0x22292d,roughness:.7});
  const colours={red:0xe2483c,yellow:0xeab23c,green:0x4cc26b}, off=0x2b2f31;
  const lamp=new T.SphereGeometry(.1,10,8), poleGeo=new T.CylinderGeometry(.08,.08,3.3,8), boxGeo=new T.BoxGeometry(.32,.95,.22);
  const heads=junctions.map(j=>{
    const g=new T.Group();g.position.set(j.x+j.halfZ+1,0,j.z+j.halfX+1);group.add(g);
    const p=new T.Mesh(poleGeo,pole);p.position.y=1.65;g.add(p);
    const make=(ry:number)=>{
      const h=new T.Group();h.rotation.y=ry;h.position.y=2.5;g.add(h);
      const b=new T.Mesh(boxGeo,box);b.position.set(0,.3,.14);h.add(b);
      return (['red','yellow','green'] as const).map((c,i)=>{const m=new T.MeshBasicMaterial({color:off});const s=new T.Mesh(lamp,m);s.position.set(0,.6-i*.3,.26);h.add(s);return {c,m};});
    };
    // Facing east–west drivers and north–south drivers.
    return {j,x:make(Math.PI/2),z:make(0)};
  });
  return {group,show(t:number) {
    for(const h of heads) for(const along of ['x','z'] as const) {
      const s=signalAt(along,t,h.j.offset);
      for(const l of h[along]) l.m.color.setHex(l.c===s?colours[l.c]:off);
    }
  }};
}
