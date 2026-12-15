import * as T from 'three';
import type {Point} from '@life/shared';
import {Kit} from './kit';
import {junctionsOf,roads as districtRoads,signalAt,stopAhead,type Hood,type Junction,type Road} from '@life/world-system';
import {vehicle} from './city/machines';

/**
 * Street traffic: vehicles drive on the right-hand lane of the street grid, stop at red lights, queue behind each other,
 * slow down for people and turn at junctions. Light timing comes from world-system, so everyone sees the same lights.
 */
const fleets:Record<string,[string,number][]>={
  centre:[['car',0x2f78b0],['taxi',0xf0bd2f],['bus',0x2f8f86],['hatch',0xc93a3a],['police',0xf2f4f6],['scooter',0xe0a23a],['suv',0x3a3f46],['motorbike',0x2a2f36],
    ['van',0xf2efe6],['ambulance',0xffffff],['electric',0xe9e4da],['truck',0xd98b34],['cabrio',0x2f6f9f],['car',0x7a4f8c],['minibus',0xf2efe6],['taxi',0xf0bd2f]],
  city:[['car',0x2f78b0],['taxi',0xf0bd2f],['bus',0x2f8f86],['suv',0x3a3f46],['hatch',0xe9e4da],['motorbike',0x2a2f36],['electric',0xe9e4da],['sports',0xc93a3a],
    ['scooter',0xe0a23a],['minibus',0xf2efe6],['police',0xf2f4f6],['cabrio',0x2f6f9f],['ambulance',0xffffff],['van',0xf2efe6],['hatch',0x55685f]],
  rich:[['limo',0x1d2226],['sports',0xc93a3a],['suv',0x1d2226],['cabrio',0xe9e4da],['electric',0x7fb0b8],['taxi',0xf0bd2f],['limo',0xe9e4da],['motorbike',0x2a2f36],['bus',0x2f8f86],['sports',0xf0bd2f]],
  work:[['truck',0xd98b34],['van',0xf2efe6],['pickup',0x55685f],['tanker',0xd98b34],['mixer',0xe0a23a],['garbage',0x3f7f4a],['motorbike',0x2a2f36],['car',0xb8483c],['truck',0x2f6f9f],['hatch',0x7a5a3a]],
  calm:[['car',0xe9e4da],['pickup',0x7a5a3a],['tractor',0x3f8f4a],['electric',0x7fb0b8],['camper',0x2f6f9f],['motorbike',0x2a2f36],['suv',0x55685f],['minibus',0xf2efe6],['hatch',0x7a4f8c]],
  duty:[['jeep',0x5b6a42],['truck',0x5b6a42],['jeep',0x6d7a52],['fire',0xc93a2f],['ambulance',0xffffff]],
};
const fleetOf=(theme:string)=>theme==='Merkez mahalle'?'centre':['Metropol','Plaza','Villa'].includes(theme)?'rich':['OSB','Sanayi','Lojistik','Liman','Tersane','Maden'].includes(theme)?'work':theme==='Askerî'?'duty':
  ['Orman','Dağ','Bağ','Tarım','Enerji','Balıkçı','Burun','Banliyö'].includes(theme)?'calm':'city';
const halfOf=(kind:string)=>kind==='bus'?3.2:kind==='limo'?2.6:['truck','fire','tanker','garbage','minibus','mixer','camper','ambulance'].includes(kind)?2.35:
  ['motorbike','scooter'].includes(kind)?.8:kind==='hatch'||kind==='tractor'?1.5:1.8;
const lightsOn=(h?:Hood)=>!h||h.theme!=='Orman';

type Car={holder:T.Group;half:number;road:number;dir:1|-1;at:number;v:number;max:number;seed:number;heading:number;turned:number};
/** The street a car is on, as plain numbers: where it runs, how far its ends reach and which side it keeps to. */
type Street=Road&{from:number;to:number;lane:number;openFrom:boolean;openTo:boolean};

export function streetsOf(h?:Hood):Street[] {
  const list=h?h.roads:districtRoads, lane=h?1.05:.9;
  return list.map(r=>{
    // Only an end that reaches the edge of the map runs on past it (cars leave and come back there); an end inside the
    // town stops at the junction, so nobody drives off the asphalt.
    const mid=r.along==='x'?r.x:r.z, a=mid-r.length/2, b=mid+r.length/2, edge=r.along==='x'?40:34;
    const out=r.along==='x'?5:h&&(h.sea||h.cutNorth)?-2.5:5;
    return {...r,from:a<-edge?a-out:a,to:b>edge?b+out:b,lane,openFrom:a<-edge,openTo:b>edge};
  });
}
/** Where a car going `dir` along street s drives: its lane is to its right. */
const laneOf=(s:Street,dir:1|-1)=>(s.along==='x'?s.z+dir*s.lane:s.x-dir*s.lane);
const pos=(s:Street,c:{at:number;dir:1|-1})=>s.along==='x'?{x:c.at,z:laneOf(s,c.dir)}:{x:laneOf(s,c.dir),z:c.at};

export function traffic(h?:Hood) {
  const streets=streetsOf(h), junctions=lightsOn(h)?junctionsOf(streets):[], fleet=fleets[h?fleetOf(h.theme):'centre'];
  const group=new T.Group(), models=new Map<string,T.Group>();
  let n=0;
  const cars:Car[]=streets.flatMap((s,i)=>(s.length<30?[1]:[1,-1,1,-1]).map((d,j):Car=>{
    const dir=d as 1|-1, [kind,color]=fleet[(n++*7+i)%fleet.length], key=kind+color;
    // Set models arrive later, so every car builds its own (the loaded parts are shared).
    let model=models.get(key);
    if(!model) {const k=new Kit(99);vehicle(k,color,kind);model=k.build();}
    // Built meshes keep their own matrices, so the wrapper moves them.
    const holder=new T.Group();holder.add(model);group.add(holder);
    const span=s.to-s.from, at=s.from+((j*.47+i*.19)%1)*span;
    return {holder,half:halfOf(kind),road:i,dir,at,v:0,max:4.2+(i+j)%3*.5+(kind==='motorbike'?.8:0),seed:i*31+j*17,heading:0,turned:0};
  }));
  const lights=signalHeads(junctions);group.add(lights.group);
  const place=(c:Car)=>pos(streets[c.road],c);
  /** At a junction a car may carry on, or turn onto the crossing street where that street goes on. */
  function turn(c:Car,from:number,to:number) {
    const s=streets[c.road];
    for(const j of junctions.length?junctions:junctionsOf(streets)) {
      if(Math.abs((s.along==='x'?j.z:j.x)-(s.along==='x'?s.z:s.x))>.5) continue;
      const cross=streets.findIndex(o=>o.along!==s.along&&Math.abs((o.along==='x'?o.z:o.x)-(s.along==='x'?j.x:j.z))<.5&&(o.along==='x'?j.x:j.z)>o.from&&(o.along==='x'?j.x:j.z)<o.to);
      if(cross<0) continue;
      const o=streets[cross], here=o.along==='x'?j.x:j.z, mine=s.along==='x'?j.x:j.z;
      // A junction at the closed end of this street: the car has to turn.
      const end=c.dir>0?!s.openTo&&s.to-mine<2:!s.openFrom&&mine-s.from<2;
      const room=(d:number)=>d>0?o.to-here>=12:here-o.from>=12;
      let choice=(c.seed+c.turned*13+Math.round(j.x+j.z))%4;
      if(end&&choice<2) choice=room(1)?2:3;
      if(choice<2) continue;
      let dir:1|-1=choice===2?1:-1;
      if(!room(dir)) {if(!end||!room(-dir)) continue;dir=-dir as 1|-1;}
      const enter=laneOf(o,dir);
      if((enter-from)*c.dir>0&&(enter-to)*c.dir<=0) {
        const p=pos(s,c);c.road=cross;c.dir=dir;c.at=o.along==='x'?p.x:p.z;c.turned++;return true;
      }
    }
    return false;
  }
  // §32: the traffic runs on the shared clock in fixed steps, so every player sees the same car in the same place (the
  // lights use that clock as well). People do not slow it down: that would make it differ from screen to screen. The
  // simulation restarts every `window` seconds from the same starting grid; a late joiner catches up in one go.
  const step=.1, window=900, start=cars.map(c=>({road:c.road,dir:c.dir,at:c.at}));
  const prev=cars.map(()=>({x:0,z:0})), cur=cars.map(()=>({x:0,z:0}));
  let simT=-1, win=-1;
  const reset=(w:number)=>{
    win=w;simT=w*window;
    cars.forEach((c,i)=>{c.road=start[i].road;c.dir=start[i].dir;c.at=start[i].at;c.v=0;c.turned=0;const q=place(c);prev[i]={...q};cur[i]={...q};});
  };
  function advance() {
    const t=simT, where=cars.map(place);
    cars.forEach((c,i)=>{
      const s=streets[c.road], p=where[i], dx=s.along==='x'?c.dir:0, dz=s.along==='z'?c.dir:0;
      let clear=stopAhead(junctions,s.along,s.along==='x'?s.z:s.x,c.at+c.dir*c.half,c.dir,t);
      cars.forEach((o,k)=>{
        if(o===c) return;
        const ahead=(where[k].x-p.x)*dx+(where[k].z-p.z)*dz;
        if(ahead<=0) return;
        const side=Math.abs((where[k].x-p.x)*dz)+Math.abs((where[k].z-p.z)*dx);
        if(side<1) clear=Math.min(clear,ahead-(c.half+o.half-1.5));
      });
      const target=clear<1.2?0:clear<6?c.max*Math.min(1,clear/6):c.max;
      c.v+=(target-c.v)*Math.min(1,step*(target<c.v?7:1.6));
      const from=c.at;c.at+=c.dir*c.v*step;
      if(!turn(c,from,c.at)&&(c.at>s.to||c.at<s.from)) {
        if(c.dir>0?s.openTo:s.openFrom) c.at=c.dir>0?s.from:s.to;
        else {c.dir=-c.dir as 1|-1;c.at=c.dir>0?s.from:s.to;}
      }
      prev[i]=cur[i];cur[i]=place(c);
    });
    simT+=step;
  }
  return {group,places:()=>cars.map(c=>({x:c.holder.position.x,z:c.holder.position.z,half:c.half})),tick(dt:number,_people:Point[]) {
    const t=Date.now()/1000;
    lights.show(t);
    if(Math.floor(t/window)!==win) reset(Math.floor(t/window));
    while(simT<t) advance();
    const alpha=Math.min(1,Math.max(0,(t-(simT-step))/step));
    cars.forEach((c,i)=>{
      const x=prev[i].x+(cur[i].x-prev[i].x)*alpha, z=prev[i].z+(cur[i].z-prev[i].z)*alpha;
      const now=streets[c.road], want=Math.atan2(-(now.along==='z'?c.dir:0),now.along==='x'?c.dir:0);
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
