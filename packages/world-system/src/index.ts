import type {Point, Rect, WorkZone, Zone} from '@life/shared';
import {roomSolid,workRooms} from './workplaces.ts';

export * from './workplaces.ts';
const workZones=Object.keys(workRooms) as WorkZone[];
const perRoom=<T>(make:(zone:WorkZone)=>T)=>Object.fromEntries(workZones.map(zone=>[zone,make(zone)])) as Record<WorkZone,T>;

export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);
export const radius = .32;
/** `face` is the side the entrance looks to: 0 south, 1 east, 2 north, 3 west. */
export type Building = Rect & {id:string; name:string; h:number; face:0|1|2|3};
export const buildings: Building[] = [
  // Old centre: shops, public offices and the first homes.
  {id:'market',name:'Çınar Market',x:-11,z:-11,w:9,d:7,h:4,face:0},
  {id:'barber',name:'Berber',x:0,z:-12,w:7,d:6,h:3.8,face:0},
  {id:'bank',name:'Banka',x:11,z:-12,w:9,d:7,h:5.5,face:0},
  {id:'hall',name:'Belediye',x:-16,z:1,w:8,d:9,h:6,face:0},
  {id:'home',name:'Apartman',x:-15,z:13,w:8,d:8,h:8.2,face:0},
  {id:'office',name:'Ofis',x:16,z:1,w:7,d:8,h:8,face:0},
  {id:'site',name:'Şantiye',x:15,z:13,w:8,d:7,h:4,face:0},
  // North avenue: health, education and eating out.
  {id:'hospital',name:'Hastane',x:-38,z:-30.5,w:13,d:10,h:8,face:0},
  {id:'school',name:'Okul',x:-18.5,z:-30,w:14,d:9,h:5.6,face:0},
  {id:'cafe',name:'Kafe',x:-4,z:-28.6,w:8,d:6.6,h:3.8,face:0},
  {id:'restaurant',name:'Restoran',x:8,z:-29,w:9,d:7.4,h:4.4,face:0},
  {id:'residence',name:'Otel ve Konutlar',x:19,z:-29.6,w:7,d:8,h:10.5,face:0},
  {id:'university',name:'Üniversite',x:38,z:-30.5,w:14,d:10,h:7.4,face:0},
  // West avenue: police and homes.
  {id:'police',name:'Polis Merkezi',x:-36,z:-9,w:10,d:9,h:5.2,face:1},
  {id:'terrace',name:'Sıra Evler',x:-34.5,z:8.5,w:7,d:8,h:6,face:1},
  {id:'villa',name:'Bahçeli Ev',x:-35,z:18,w:6.6,d:6,h:5,face:1},
  // East avenue: cars and government.
  {id:'gallery',name:'Araç Galerisi',x:36.5,z:-9,w:12,d:9,h:4.6,face:3},
  {id:'government',name:'Kamu Yönetimi',x:37,z:13,w:11,d:11,h:7,face:3},
  // South: work, property and industry.
  {id:'jobs',name:'İş Bulma Merkezi',x:14.2,z:30,w:6.6,d:7,h:4.6,face:2},
  {id:'estate',name:'Emlak Ofisi',x:20.8,z:29.6,w:4.6,d:6,h:4,face:2},
  {id:'factory',name:'Fabrika',x:38,z:33,w:16,d:11,h:6.4,face:2},
  {id:'barn',name:'Çiftlik',x:-45,z:29.6,w:6,d:5.4,h:4.6,face:1},
  {id:'greenhouse',name:'Sera',x:-45,z:37.4,w:6,d:4.6,h:2.6,face:1},
];
/** Streets: `along` x means the street runs east to west. */
export const roads: {x:number;z:number;length:number;width:number;along:'x'|'z'}[] = [
  {x:0,z:3,length:100,width:3.5,along:'x'},
  {x:0,z:-21.5,length:100,width:4,along:'x'},
  {x:0,z:22.8,length:100,width:4,along:'x'},
  {x:-26,z:0,length:84,width:4,along:'z'},
  {x:27,z:0,length:84,width:4,along:'z'},
  {x:8,z:12.9,length:19.8,width:3.4,along:'z'},
];
export const lake = {x:-11,z:33.5,w:17,d:8};
export const fields: Rect[] = [{x:-37,z:29.6,w:7,d:5.4},{x:-37,z:37.4,w:7,d:5.4}];
export const park = {x:-3,z:12,w:12,d:9};
const centreTrees: Point[] = [{x:-8,z:8},{x:-8,z:15},{x:2,z:8},{x:2,z:15},{x:-4,z:15},{x:-21,z:-14},{x:20,z:-10},{x:-21,z:8},{x:21,z:9},{x:8.4,z:-17},{x:-4,z:-17},{x:-17,z:-17},{x:16,z:-17},{x:-22,z:-5},{x:22,z:-4},{x:22,z:17},{x:-21.5,z:17}];
const inside=(p:Point,r:Rect,margin:number)=>Math.abs(p.x-r.x)<r.w/2+margin&&Math.abs(p.z-r.z)<r.d/2+margin;
const onRoad=(p:Point,margin:number)=>roads.some(r=>inside(p,{x:r.x,z:r.z,w:r.along==='x'?r.length:r.width,d:r.along==='x'?r.width:r.length},margin));
/** Avenue trees, orchard rows and the lake park; nothing is planted on streets, in buildings or in front of doors. */
const outerTrees: Point[] = [
  ...Array.from({length:15},(_,i)=>[{x:-46+i*6.6,z:-18.2},{x:-46+i*6.6,z:-24.3},{x:-46+i*6.6,z:19.5},{x:-46+i*6.6,z:25.9}]).flat(),
  ...Array.from({length:11},(_,i)=>[{x:-29.4,z:-35+i*7},{x:30.4,z:-35+i*7},{x:-48,z:-36+i*5.6},{x:48,z:-36+i*5.6}]).flat(),
  ...Array.from({length:12},(_,i)=>[{x:-45+i*8,z:-39.6},{x:-30+i*5.4,z:40}]).flat(),
  {x:-21,z:29},{x:-21.5,z:36},{x:-1,z:29},{x:0,z:37},{x:-14,z:28},{x:-5,z:28.2},{x:-44,z:3+8},{x:-43,z:18},{x:-46,z:-4},{x:45,z:4.5+2},{x:45,z:-2},{x:4,z:30},{x:4,z:36},{x:9,z:37},
].filter(p=>(Math.abs(p.x)>23.4||Math.abs(p.z)>18)&&Math.abs(p.x)<48.6&&Math.abs(p.z)<40.6&&!onRoad(p,.9)
  &&!inside(p,lake,1.6)&&fields.every(f=>!inside(p,f,.8))
  &&buildings.every(b=>!inside(p,b,1.5)&&!inside(p,entrance(b),1.2)));
function entrance(b:Building):Rect {
  const dx=[0,1,0,-1][b.face], dz=[1,0,-1,0][b.face], reach=b.face%2?b.w:b.d;
  return {x:b.x+dx*(reach/2+1.5),z:b.z+dz*(reach/2+1.5),w:3,d:3};
}
export const trees: Point[] = [...centreTrees,...outerTrees];
/** Cars standing at the kerb. `ry` 0 points along x. */
export const parkedCars = [
  {x:31,z:-14.8,ry:0,color:0xc4453c},{x:31,z:-4,ry:0,color:0x2f6f9f},
  {x:-31.5,z:-15.5,ry:0,color:0xf2f4f6,kind:'police'},{x:-33,z:-23.9,ry:0,color:0xf4f4f2,kind:'ambulance'},
  {x:24,z:34.5,ry:Math.PI/2,color:0xdd9a35,kind:'truck'},{x:-34,z:13.4+.2,ry:0,color:0x6a7f52},{x:44.5,z:-14,ry:0,color:0xe9e4da},
].map(car=>({kind:'car',...car}));
const carSize=(car:{kind:string})=>car.kind==='truck'||car.kind==='ambulance'?[4.6,1.9]:[3.3,1.6];
export const shelves: Rect[] = [{x:-3.6,z:-1,w:1.2,d:5},{x:0,z:-2,w:1.2,d:3.6},{x:3.5,z:-2,w:1.2,d:3.6},{x:4,z:3,w:2,d:1}];
export const fountain = {x:2,z:0,w:3.5,d:3.5};
export const barberFurniture: Rect[] = [
  {x:-2.35,z:-2.9,w:2.2,d:.72},{x:1.4,z:-2.9,w:2.3,d:.72},
  {x:-2.35,z:-1.25,w:1.25,d:1.28},{x:1.4,z:-1.25,w:1.25,d:1.28},
  {x:-3.65,z:1.5,w:1,d:2},
];
export const officeFurniture:Rect[]=[
  ...[-3,0,3].map(x=>({x,z:-1.4,w:1.85,d:1.15})),
  ...[-3,0,3].map(x=>({x,z:1.5,w:2,d:.92})),
];
export const edges: Record<Zone,Point> = {district:{x:50,z:42},market:{x:5.7,z:4.7},barber:{x:4.45,z:3.7},office:{x:5.5,z:5.6},lodging:{x:3.6,z:3.4},ihlamur:{x:7,z:6},school:{x:5.6,z:5},university:{x:5.6,z:5},police:{x:5.6,z:5},jobs:{x:5.6,z:5},...perRoom(zone=>workRooms[zone].edge)};
export const shower:Rect={x:2.7,z:.4,w:1.1,d:1.1};
/** Furniture that only fills the rooms; it blocks walking like everything else. */
export const decor: Record<'market'|'barber'|'office'|'lodging'|'ihlamur',Rect[]> = {
  market:[{x:0,z:-4.25,w:10.6,d:.8},{x:-5.25,z:-1,w:.8,d:5}],
  barber:[{x:3.9,z:1.6,w:.8,d:2.2},{x:3.2,z:-3.3,w:1.3,d:.6}],
  office:[{x:-4.95,z:-4.6,w:.9,d:1},{x:4.9,z:-3.6,w:1,d:2.6},{x:-4.9,z:3.6,w:1,d:2.2}],
  lodging:[{x:-3.05,z:1.2,w:.9,d:1.6},{x:.35,z:-3,w:1.2,d:.6}],
  ihlamur:[{x:4.6,z:-1.2,w:1.6,d:1.2}],
};
/** One classroom plan: the teacher's desk, two rows of three desks and shelves. Seats are behind the desks. */
export const classDesks:Rect[]=[-.9,1.9].flatMap(z=>[-3,0,3].map(x=>({x,z,w:1.5,d:.7})));
export const classSeats:Point[]=classDesks.map(desk=>({x:desk.x,z:desk.z+.8}));
export const classDecor:Rect[]=[{x:0,z:-3.5,w:2.2,d:.8},{x:-5,z:-3.4,w:.9,d:2.2},{x:5,z:-3.6,w:.9,d:1.8}];
const classroom=[...classDesks,...classDecor];
export const solid: Record<Zone,Rect[]> = {
  district:[...buildings,...trees.map(tree=>({...tree,w:.65,d:.65})),fountain,{x:lake.x,z:lake.z,w:lake.w-1.6,d:lake.d-1.4},
    ...parkedCars.map(car=>{const [l,w]=carSize(car);return car.ry?{x:car.x,z:car.z,w,d:l}:{x:car.x,z:car.z,w:l,d:w};})],
  ihlamur:[{x:0,z:-4,w:10,d:2},{x:-4,z:-.5,w:1.5,d:1.5},...decor.ihlamur],
  market:[...shelves,...decor.market],barber:[...barberFurniture,...decor.barber],office:[...officeFurniture,...decor.office],
  lodging:[{x:-1.9,z:-1.8,w:1.4,d:2.2},{x:2,z:-2,w:1.5,d:.8},shower,...decor.lodging],
  school:classroom,university:classroom,police:classroom,jobs:classroom,
  ...perRoom(roomSolid),
};
export const starterLodging = {x:-15,z:17.8};
export const spawn = {x:-4,z:1};
export const doors = {district:{x:-11,z:-6.5},market:{x:0,z:4.15},barberDistrict:{x:0,z:-7.9},barber:{x:0,z:3.17}};
export const marketSpawn = {x:0,z:3.3};
export const portals: Record<Exclude<Zone,'district'>,{outside:Point;inside:Point;spawn:Point}> = {
  market:{outside:doors.district,inside:doors.market,spawn:marketSpawn},
  barber:{outside:doors.barberDistrict,inside:doors.barber,spawn:{x:0,z:2.4}},
  ihlamur:{outside:{x:4,z:17.3},inside:{x:0,z:5},spawn:{x:0,z:4}},
  lodging:{outside:starterLodging,inside:{x:0,z:2.9},spawn:{x:0,z:2.4}},
  office:{outside:{x:16,z:5.45},inside:{x:0,z:4.9},spawn:{x:0,z:4.1}},
  school:{outside:{x:-18.5,z:-24.5},inside:{x:0,z:4.4},spawn:{x:0,z:3.8}},
  university:{outside:{x:38,z:-24.5},inside:{x:0,z:4.4},spawn:{x:0,z:3.8}},
  police:{outside:{x:-30,z:-9},inside:{x:0,z:4.4},spawn:{x:0,z:3.8}},
  jobs:{outside:{x:14.2,z:25.5},inside:{x:0,z:4.4},spawn:{x:0,z:3.8}},
  ...perRoom(zone=>({outside:workRooms[zone].outside,inside:{x:0,z:workRooms[zone].edge.z-.6},spawn:{x:0,z:workRooms[zone].edge.z-1}})),
};
export const patrols: Point[][] = [
  [{x:-11,z:-5},{x:7,z:-5},{x:7,z:4},{x:-11,z:4}],
  [{x:9,z:-7},{x:9,z:17},{x:6,z:17},{x:6,z:-7}],
  [{x:-10,z:16},{x:-10,z:6},{x:-2,z:6},{x:-2,z:12},{x:-10,z:12}],
  [{x:20,z:6},{x:11,z:6},{x:11,z:8.5},{x:20,z:8.5}],
  [{x:-30,z:-18.9},{x:22,z:-18.9}],[{x:20,z:-23.65},{x:-30,z:-23.65}],
  [{x:-28.6,z:-13},{x:-28.6,z:4},{x:-28.6,z:20}],[{x:28.9,z:18},{x:28.9,z:-16}],
  [{x:-20,z:27.2},{x:0,z:27.2},{x:1.2,z:38.8},{x:-20.4,z:38.8}],
  [{x:22,z:20.1},{x:-22,z:20.1}],
];
export const courierDestinations = [
  {id:'park',name:'Çınar Parkı girişi',point:{x:-3,z:7}},
  {id:'office',name:'Ofis teslimat noktası',point:{x:16,z:6}},
  {id:'home',name:'Apartman önü',point:starterLodging},
] as const;
export const courierArrivalRadius = 1.35;

export const constructionPoints = {
  depot:{x:10.25,z:11.5},
  staging:{x:15,z:17.5},
  reach:1.5,
};

// Only the objects around a point can block it, so they are looked up by 4 m square.
const near=new Map<Zone,Map<number,Rect[]>>();
const square=(x:number,z:number)=>Math.floor(x/4)*1000+Math.floor(z/4);
function around(zone:Zone,p:Point) {
  let grid=near.get(zone);
  if(!grid) {
    near.set(zone,grid=new Map());
    for(const b of solid[zone]) for(let x=Math.floor((b.x-b.w/2-1)/4);x<=Math.floor((b.x+b.w/2+1)/4);x++)
      for(let z=Math.floor((b.z-b.d/2-1)/4);z<=Math.floor((b.z+b.d/2+1)/4);z++) {
        const key=x*1000+z, list=grid.get(key);
        if(list) list.push(b); else grid.set(key,[b]);
      }
  }
  return grid.get(square(p.x,p.z))??[];
}
export function walkable(zone:Zone,p:Point,margin=radius+.06) {
  const {x,z} = edges[zone];
  return Math.abs(p.x)<=x-margin && Math.abs(p.z)<=z-margin &&
    around(zone,p).every(b=>Math.abs(p.x-b.x)>=b.w/2+margin || Math.abs(p.z-b.z)>=b.d/2+margin);
}
/** True when the straight line between two points never enters a solid object (zero clearance). */
export function lineClear(zone:Zone,a:Point,b:Point) {
  const steps=Math.max(1,Math.ceil(distance(a,b)*8));
  for(let i=1;i<=steps;i++) {
    const t=i/steps;
    if(!walkable(zone,{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},0)) return false;
  }
  return true;
}

/** Where each need activity happens. */
export const activitySpots:Record<'sleep'|'shower'|'sport'|'social'|'rest',Point&{zone:Zone;reach:number}>={
  sleep:{zone:'lodging',x:-.7,z:-1.6,reach:1.1},
  shower:{zone:'lodging',x:1.6,z:.4,reach:1.1},
  sport:{zone:'district',x:0,z:10,reach:1.5},
  rest:{zone:'district',x:-6.2,z:11,reach:1.5},
  social:{zone:'district',x:-2.4,z:-2.6,reach:1.6},
};
