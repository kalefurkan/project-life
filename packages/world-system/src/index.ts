import type {HomeZone,HoodZone,Passage,Point,Rect,RoomZone,WorkZone,Zone} from '@life/shared';
import {borderSolids,bordersOf,builtHoods,hood,hoodEdge,isOutdoor,offsetOf,plotEdge,roomHosts,specOf,specs,type Garage,type Gate} from './hoods.ts';
import {roomSolid,workRooms} from './workplaces.ts';
import {forgetSites} from './municipal-sites.ts';
import {spawnOverride} from './layer.ts';

export * from './workplaces.ts';
export * from './hoods.ts';
export * from './locks.ts';
export * from './signals.ts';
export * from './traffic.ts';
export * from './layer.ts';
const workZones=Object.keys(workRooms) as WorkZone[];
const perHood=<T>(make:(h:(typeof builtHoods)[number])=>T)=>Object.fromEntries(builtHoods.map(h=>[h.id,make(h)])) as Record<Exclude<HoodZone,'district'>,T>;
const perRoom=<T>(make:(zone:WorkZone)=>T)=>Object.fromEntries(workZones.map(zone=>[zone,make(zone)])) as Record<WorkZone,T>;

export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);
export const radius = .32;
/** `face` is the side the entrance looks to: 0 south, 1 east, 2 north, 3 west. */
export type Building = Rect & {id:string; name:string; h:number; face:0|1|2|3; /** Set on buildings put up with the map editor (§41). */ kind?:string};
export const buildings: Building[] = [
  // Old centre: shops, public offices and the first homes.
  {id:'market',name:'Çınar Market',x:-11,z:-11,w:9,d:7,h:4,face:0},
  {id:'barber',name:'Berber',x:0,z:-12,w:7,d:6,h:3.8,face:0},
  {id:'bank',name:'Banka',x:11,z:-12,w:9,d:7,h:5.5,face:0},
  {id:'hall',name:'Belediye',x:-16.8,z:-4,w:8,d:6,h:6,face:0},
  {id:'home',name:'Apartman',x:-15,z:13,w:8,d:8,h:8.2,face:0},
  {id:'office',name:'Ofis',x:17,z:-4.2,w:7,d:6.4,h:8,face:0},
  {id:'site',name:'Şantiye',x:15,z:13,w:8,d:7,h:4,face:0},
  // North avenue: health, education and eating out.
  {id:'hospital',name:'Hastane',x:-38,z:-30.5,w:13,d:10,h:8,face:0},
  {id:'school',name:'Okul',x:-16,z:-30,w:13,d:9,h:5.6,face:0},
  {id:'cafe',name:'Kafe',x:-4,z:-28.6,w:8,d:6.6,h:3.8,face:0},
  {id:'restaurant',name:'Restoran',x:8,z:-29,w:9,d:7.4,h:4.4,face:0},
  {id:'residence',name:'Otel ve Konutlar',x:19,z:-29.6,w:7,d:8,h:10.5,face:0},
  {id:'university',name:'Üniversite',x:38,z:-30.5,w:14,d:10,h:7.4,face:0},
  // West avenue: police and homes.
  {id:'police',name:'Polis Merkezi',x:-36,z:-9,w:10,d:9,h:5.2,face:1},
  {id:'terrace',name:'Sıra Evler',x:-34.5,z:10,w:7,d:7,h:6,face:1},
  {id:'villa',name:'Bahçeli Ev',x:-35,z:17,w:6.6,d:4.6,h:5,face:1},
  // East avenue: cars and government.
  {id:'gallery',name:'Araç Galerisi',x:36.5,z:-9,w:12,d:9,h:4.6,face:3},
  {id:'government',name:'Kamu Yönetimi',x:37,z:13,w:11,d:11,h:7,face:3},
  // South: work, property and industry.
  {id:'jobs',name:'İş Bulma Merkezi',x:14.2,z:30,w:6.6,d:7,h:4.6,face:2},
  {id:'estate',name:'Emlak Ofisi',x:20.6,z:29.6,w:4.6,d:6,h:4,face:2},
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
  {x:31.2,z:-14.8,ry:0,color:0xc4453c},{x:31.2,z:-3.3,ry:0,color:0x2f6f9f},
  {x:-31.5,z:-15.5,ry:0,color:0xf2f4f6,kind:'police'},{x:-46.2,z:-29,ry:Math.PI/2,color:0xf4f4f2,kind:'ambulance'},
  {x:23.9,z:35.4,ry:Math.PI/2,color:0xdd9a35,kind:'truck'},{x:-41,z:10,ry:Math.PI/2,color:0x6a7f52},{x:44.5,z:-14,ry:0,color:0xe9e4da},
].map(car=>({kind:'car',...car}));
const carSize=(car:{kind:string})=>car.kind==='truck'||car.kind==='ambulance'?[4.6,1.9]:[3.3,1.6];
export const shelves: Rect[] = [{x:-3.6,z:-1,w:1.2,d:5},{x:0,z:-2,w:1.2,d:3.6},{x:3.5,z:-2,w:1.2,d:3.6},{x:4,z:3,w:2,d:1}];
export const fountain = {x:2,z:-2.2,w:3.5,d:3.5};
export const barberFurniture: Rect[] = [
  {x:-2.35,z:-2.9,w:2.2,d:.72},{x:1.4,z:-2.9,w:2.3,d:.72},
  {x:-2.35,z:-1.25,w:1.25,d:1.28},{x:1.4,z:-1.25,w:1.25,d:1.28},
  {x:-3.65,z:1.5,w:1,d:2},
];
export const officeFurniture:Rect[]=[
  ...[-3,0,3].map(x=>({x,z:-1.4,w:1.85,d:1.15})),
  ...[-3,0,3].map(x=>({x,z:1.5,w:2,d:.92})),
];
// ---- homes (§31) ---------------------------------------------------------------------------------------------------
/**
 * The inside of a flat, a house and a villa. One plan per type; each property dresses it in its own style. They are
 * entered through the housing door of the property's neighbourhood (the same door as the starter lodging).
 */
export const homeZones=['apartment','house','villa'] as const satisfies readonly HomeZone[];
export const isHome=(zone:string):zone is HomeZone=>(homeZones as readonly string[]).includes(zone);
type HomePlan={size:{w:number;d:number};edge:Point;walls:Rect[];kitchen:Rect;bath:Rect;rooms:{name:string;x:number;z:number}[]};
const wall=.16;
export const homePlans:Record<HomeZone,HomePlan>={
  // One open room: a kitchen corner and a bathroom box.
  apartment:{size:{w:9,d:7.4},edge:{x:4.45,z:3.65},walls:[{x:2,z:-2.3,w:wall,d:2.8}],
    kitchen:{x:-3.75,z:-2.9,w:1.8,d:.7},bath:{x:3.4,z:-2.5,w:1.1,d:1.1},rooms:[{name:'Salon',x:-1,z:.5},{name:'Banyo',x:3.2,z:-1.5}]},
  // A bedroom behind a wall with a doorway.
  house:{size:{w:11,d:8.6},edge:{x:5.45,z:4.25},walls:[{x:1.2,z:-2.6,w:wall,d:3.3},{x:4.025,z:-.95,w:2.85,d:wall}],
    kitchen:{x:-4.55,z:-3.5,w:1.8,d:.7},bath:{x:-4.8,z:1.9,w:1.1,d:1.1},rooms:[{name:'Salon',x:-2,z:.5},{name:'Yatak odası',x:3.4,z:-2.6}]},
  // Two bedrooms and a wide hall.
  villa:{size:{w:13.4,d:10},edge:{x:6.65,z:4.95},walls:[{x:-2,z:-3.3,w:wall,d:3.2},{x:2.4,z:-3.3,w:wall,d:3.2},{x:-4.975,z:-1.65,w:3.35,d:wall},{x:5.175,z:-1.65,w:2.95,d:wall}],
    kitchen:{x:0,z:-4.55,w:2.6,d:.7},bath:{x:6,z:2.6,w:1.1,d:1.1},rooms:[{name:'Salon',x:0,z:1.5},{name:'Yatak odası',x:-4.4,z:-3.4},{name:'Çalışma odası',x:4.5,z:-3.4}]},
};
const homeSolid=(zone:HomeZone):Rect[]=>{const p=homePlans[zone];return [...p.walls,p.kitchen,p.bath];};
const perHome=<T>(make:(zone:HomeZone)=>T)=>Object.fromEntries(homeZones.map(zone=>[zone,make(zone)])) as Record<HomeZone,T>;

/** Çınar's own streets end here; the rest of its plot is the border strip. */
export const districtEdge={x:50,z:42};
const districtBorders=bordersOf(specOf.district);
export const edges: Record<Zone,Point> = {district:plotEdge,market:{x:5.7,z:4.7},barber:{x:4.45,z:3.7},office:{x:5.5,z:5.6},lodging:{x:3.6,z:3.4},school:{x:5.6,z:5},university:{x:5.6,z:5},police:{x:5.6,z:5},jobs:{x:5.6,z:5},...perRoom(zone=>workRooms[zone].edge),...perHome(zone=>homePlans[zone].edge),...perHood(()=>plotEdge)};
export const shower:Rect={x:2.7,z:.4,w:1.1,d:1.1};
/** Furniture that only fills the rooms; it blocks walking like everything else. */
export const decor: Record<'market'|'barber'|'office'|'lodging',Rect[]> = {
  // §29 food: deli counter and drink crates on the east wall, bread rack by the produce.
  market:[{x:0,z:-4.25,w:10.6,d:.8},{x:-5.25,z:-1,w:.8,d:5},{x:5.25,z:-1.6,w:.8,d:1.6},{x:5.25,z:.6,w:.8,d:1},{x:-5.35,z:3.5,w:.6,d:1.2}],
  barber:[{x:3.9,z:1.6,w:.8,d:2.2},{x:3.2,z:-3.3,w:1.3,d:.6}],
  office:[{x:-4.95,z:-4.6,w:.9,d:1},{x:4.9,z:-3.6,w:1,d:2.6},{x:-4.9,z:3.6,w:1,d:2.2}],
  lodging:[{x:-3.05,z:1.2,w:.9,d:1.6},{x:.35,z:-3,w:1.2,d:.6}],
};
/** One classroom plan: the teacher's desk, two rows of three desks and shelves. Seats are behind the desks. */
export const classDesks:Rect[]=[-.9,1.9].flatMap(z=>[-3,0,3].map(x=>({x,z,w:1.5,d:.7})));
export const classSeats:Point[]=classDesks.map(desk=>({x:desk.x,z:desk.z+.8}));
export const classDecor:Rect[]=[{x:0,z:-3.5,w:2.2,d:.8},{x:-5,z:-3.4,w:.9,d:2.2},{x:5,z:-3.6,w:.9,d:1.8}];
const classroom=[...classDesks,...classDecor];
export const solid: Record<Zone,Rect[]> = {
  district:[...borderSolids(districtBorders.openings,districtEdge),...buildings,...trees.map(tree=>({...tree,w:.65,d:.65})),fountain,{x:lake.x,z:lake.z,w:lake.w-1.6,d:lake.d-1.4},
    ...parkedCars.map(car=>{const [l,w]=carSize(car);return car.ry?{x:car.x,z:car.z,w,d:l}:{x:car.x,z:car.z,w:l,d:w};})],
  market:[...shelves,...decor.market],barber:[...barberFurniture,...decor.barber],office:[...officeFurniture,...decor.office],
  lodging:[{x:-1.9,z:-1.8,w:1.4,d:2.2},{x:2,z:-2,w:1.5,d:.8},shower,...decor.lodging],
  school:classroom,university:classroom,police:classroom,jobs:classroom,
  ...perRoom(roomSolid),...perHome(homeSolid),...perHood(h=>h.solids),
};
export const starterLodging = {x:-15,z:17.8};
export const spawn = {x:-4,z:1};
export const doors = {district:{x:-11,z:-6.5},market:{x:0,z:4.15},barberDistrict:{x:0,z:-7.9},barber:{x:0,z:3.17}};
export const marketSpawn = {x:0,z:3.3};
// The host is only the neighbourhood a room belongs to on paper: everyday rooms have a door everywhere.
export const portals: Record<RoomZone,{host:HoodZone;outside:Point;inside:Point;spawn:Point}> = {
  market:{host:'district',outside:doors.district,inside:doors.market,spawn:marketSpawn},
  barber:{host:'district',outside:doors.barberDistrict,inside:doors.barber,spawn:{x:0,z:2.4}},
  lodging:{host:'district',outside:starterLodging,inside:{x:0,z:2.9},spawn:{x:0,z:2.4}},
  office:{host:'district',outside:{x:17,z:-.5},inside:{x:0,z:4.9},spawn:{x:0,z:4.1}},
  school:{host:'district',outside:{x:-16,z:-24.5},inside:{x:0,z:4.4},spawn:{x:0,z:3.8}},
  university:{host:'district',outside:{x:38,z:-24.5},inside:{x:0,z:4.4},spawn:{x:0,z:3.8}},
  police:{host:'district',outside:{x:-30,z:-9},inside:{x:0,z:4.4},spawn:{x:0,z:3.8}},
  jobs:{host:'district',outside:{x:14.2,z:25.5},inside:{x:0,z:4.4},spawn:{x:0,z:3.8}},
  ...perRoom(zone=>({host:roomHosts[zone]??'district' as const,outside:roomHosts[zone]?hood(roomHosts[zone]!).doors.find(d=>d.room===zone)!.at:workRooms[zone].outside,inside:{x:0,z:workRooms[zone].edge.z-.6},spawn:{x:0,z:workRooms[zone].edge.z-1}})),
  ...perHome(zone=>({host:'district' as const,outside:starterLodging,inside:{x:0,z:homePlans[zone].edge.z-.6},spawn:{x:0,z:homePlans[zone].edge.z-1}})),
};
/**
 * §31: where a home is entered from. In the old city that is the housing door; a flat in a block built on a growth-area
 * plot (`g_x:unit:<plot>-<flat>`) opens from the front of its plot.
 */
export function homeDoorOf(zone:HoodZone,place:string|undefined):Point|undefined {
  const unit=place?.match(/^([a-z_]+):unit:(\d+)-\d+$/);
  if(unit) {
    const lot=unit[1]===zone?lotsOf(zone)[Number(unit[2])-1]:undefined;
    return lot&&nearestWalkable(zone,{x:lot.x,z:lot.z+lot.d/2+.4});
  }
  return doorsOf(zone).find(d=>d.room==='lodging')?.at;
}
export const patrols: Point[][] = [
  [{x:-11,z:-5},{x:7,z:-5},{x:7,z:.4},{x:-11,z:.4}],
  [{x:10.3,z:-7},{x:10.3,z:8.6},{x:5.6,z:8.6},{x:5.6,z:-7}],
  [{x:-10,z:16},{x:-10,z:6},{x:-2,z:6},{x:-2,z:12},{x:-10,z:12}],
  [{x:21,z:5.6},{x:11,z:5.6}],
  [{x:-30,z:-18.9},{x:22,z:-18.9}],[{x:20,z:-23.65},{x:-30,z:-23.65}],
  [{x:-28.6,z:-13},{x:-28.6,z:4},{x:-28.6,z:20}],[{x:28.9,z:18},{x:28.9,z:-16}],
  [{x:-20,z:27.2},{x:0,z:27.2},{x:1.2,z:38.8},{x:-20.4,z:38.8}],
  [{x:22,z:20.1},{x:-22,z:20.1}],
];
export const courierDestinations = [
  {id:'park',name:'Çınar Parkı girişi',point:{x:-3,z:7}},
  {id:'office',name:'Ofis teslimat noktası',point:{x:17,z:0}},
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

/** Car parks: where vehicles are taken out and the bays they appear in. `h` is the heading. */
const districtGarages:Garage[]=[
  {id:'west',name:'Çınar Otopark',stand:{x:-36,z:.2},sign:{x:-36,z:-2.4},bays:[{x:-39,z:-1.7,h:0},{x:-33,z:-1.7,h:0}]},
  {id:'east',name:'Ofis Otoparkı',stand:{x:16.2,z:6.2},sign:{x:16.2,z:8.6},bays:[{x:13.4,z:7.4,h:Math.PI},{x:19,z:7.4,h:Math.PI}]},
  {id:'south',name:'Göl Otoparkı',stand:{x:-6.4,z:25},sign:{x:-6.4,z:27.2},bays:[{x:-9.7,z:26.1,h:0},{x:-3.1,z:26.1,h:0}]},
];
export const garages=districtGarages;
export const garagesOf=(zone:HoodZone):Garage[]=>zone==='district'?districtGarages:[hood(zone).garage];

// ---- the city as a whole ------------------------------------------------------------------------------------------
/** Every door of a neighbourhood. Shops and lodgings have branches everywhere and lead to the same room. */
const doorLists=new Map<HoodZone,{room:RoomZone;at:Point}[]>();
export function doorsOf(zone:HoodZone) {
  let list=doorLists.get(zone);
  if(!list) doorLists.set(zone,list=zone==='district'?(Object.keys(portals) as RoomZone[]).filter(name=>portals[name].host==='district'&&!isHome(name)).map(room=>({room,at:portals[room].outside})):hood(zone).doors as {room:RoomZone;at:Point}[]);
  return list;
}
export const gatesOf=(zone:HoodZone):Gate[]=>zone==='district'?districtBorders.gates:hood(zone).gates;
export const openingsOf=(zone:HoodZone)=>zone==='district'?districtBorders.openings:hood(zone).openings;
export const stationOf=(zone:HoodZone):Point=>zone==='district'?{x:4,z:17.3}:hood(zone).station;
/** Where somebody new to the city, or coming by taxi, stands. */
export const arrivalOf=(zone:HoodZone):Point=>zone==='district'?spawn:spawnOverride(zone)??{x:hood(zone).station.x+2.6,z:hood(zone).station.z-.3};
/** How many neighbourhoods lie between two of them. */
export const hops=(a:HoodZone,b:HoodZone)=>Math.abs(specOf[a].col-specOf[b].col)+Math.abs(specOf[a].row-specOf[b].row);
export const travelRules={portalReach:1.8,gateReach:2.4,stationReach:2,metroMinor:300,taxiBaseMinor:1000,taxiStepMinor:400};
export const fareOf=(kind:'metro'|'taxi',from:HoodZone,to:HoodZone)=>kind==='metro'?travelRules.metroMinor:travelRules.taxiBaseMinor+travelRules.taxiStepMinor*hops(from,to);
const clampTo=(value:number,middle:number,half:number)=>Math.max(middle-half,Math.min(middle+half,value));
export type Passed={zone:Zone;origin:HoodZone;x:number;z:number;h?:number;fareMinor:number};
/** The one rule for every change of place. Client, HTTP and room all ask it. */
export function passage(from:{zone:Zone;origin:HoodZone;x:number;z:number;place?:string},way:Passage,slack=0,driving=false):Passed|{reason:'ZONE'|'FAR'} {
  const {zone,origin}=from;
  if(way.kind==='exit') {
    if(zone!==way.room||driving) return {reason:'ZONE'};
    if(distance(from,portals[way.room].inside)>travelRules.portalReach+slack) return {reason:'FAR'};
    const at=isHome(way.room)?homeDoorOf(origin,from.place):doorsOf(origin).find(d=>d.room===way.room)?.at;
    const home=at?origin:portals[way.room].host, out=at??portals[way.room].outside;
    return {zone:home,origin:home,...out,fareMinor:0};
  }
  if(!isOutdoor(zone)) return {reason:'ZONE'};
  if(way.kind==='enter') {
    // Which home may be entered is the server's question (property.ts); here only the door counts.
    if(isHome(way.room)!==Boolean(way.place)) return {reason:'ZONE'};
    // A room may have more than one door (§41): the one the walker stands at counts.
    const door=isHome(way.room)?homeDoorOf(zone,way.place):doorsOf(zone).filter(d=>d.room===way.room).map(d=>d.at).sort((p,q)=>distance(from,p)-distance(from,q))[0];
    if(!door||driving) return {reason:'ZONE'};
    if(distance(from,door)>travelRules.portalReach+slack) return {reason:'FAR'};
    return {zone:way.room,origin:zone,...portals[way.room].spawn,fareMinor:0};
  }
  if(!isOutdoor(way.to)||way.to===zone) return {reason:'ZONE'};
  if(way.kind==='gate') {
    // With two crossings to a neighbour, the one nearest the walker is used; the other side has the same pair.
    const gate=gatesOf(zone).filter(g=>g.to===way.to).sort((p,q)=>distance(from,p.at)-distance(from,q.at))[0], other=gate&&gatesOf(way.to).find(g=>g.to===zone&&g.pair===gate.pair);
    if(!gate||!other) return {reason:'ZONE'};
    if(distance(from,gate.at)>travelRules.gateReach+slack+(driving?3:0)) return {reason:'FAR'};
    // The plots touch: whoever walks over the border goes on at the same spot of the one map.
    const a=offsetOf(zone),b=offsetOf(way.to), along=gate.side%2===0?{x:clampTo(from.x+a.x-b.x,other.spawn.x,driving?.6:1.9),z:other.spawn.z}:{x:other.spawn.x,z:clampTo(from.z+a.z-b.z,other.spawn.z,driving?.6:1.9)};
    const inward=driving?2.2:0, d=[{x:0,z:-inward},{x:-inward,z:0},{x:0,z:inward},{x:inward,z:0}][other.side];
    return {zone:way.to,origin:way.to,x:along.x+d.x,z:along.z+d.z,h:other.h,fareMinor:0};
  }
  if(driving) return {reason:'ZONE'};
  if(way.kind==='metro'&&distance(from,stationOf(zone))>travelRules.stationReach+slack) return {reason:'FAR'};
  return {zone:way.to,origin:way.to,...way.kind==='metro'?stationOf(way.to):arrivalOf(way.to),fareMinor:fareOf(way.kind,zone,way.to)};
}
/** The neighbourhoods to walk through, the first step first. Only open ones are entered. */
export function walkRoute(from:HoodZone,to:HoodZone,open:(id:HoodZone)=>boolean=()=>true):HoodZone[]|undefined {
  const before=new Map<HoodZone,HoodZone|undefined>([[from,undefined]]), queue=[from];
  for(const at of queue) {
    if(at===to) {const list:HoodZone[]=[];for(let step:HoodZone|undefined=at;step&&step!==from;step=before.get(step)) list.unshift(step);return list;}
    for(const gate of gatesOf(at)) if(!before.has(gate.to)&&open(gate.to)) {before.set(gate.to,at);queue.push(gate.to);}
  }
  return undefined;
}
/** The neighbourhood a room is used in: here when it has a door here, otherwise its own one. */
export const hostOf=(room:RoomZone,here:HoodZone):HoodZone=>doorsOf(here).some(d=>d.room===room)?here:portals[room].host;
/** Where to walk now in order to get to another zone; nothing when it is already here. */
export function wayTo(from:{zone:Zone;origin:HoodZone},to:Zone):{point:Point;label:string;hood?:HoodZone}|undefined {
  if(from.zone===to) return undefined;
  if(!isOutdoor(from.zone)) return {point:portals[from.zone as RoomZone].inside,label:'Dışarı çık'};
  const here=from.zone, door=doorsOf(here).find(d=>d.room===to);
  if(door) return {point:door.at,label:'İçeri gir'};
  const target=isOutdoor(to)?to:portals[to as RoomZone].host;
  return {point:stationOf(here),label:`${specOf[target].name} mahallesine git`,hood:target};
}
export const hoodOf=(zone:Zone,origin:HoodZone):HoodZone=>isOutdoor(zone)?zone:origin;
/** Delivery addresses and the building site of a neighbourhood. */
export const courierOf=(zone:HoodZone):readonly {id:string;name:string;point:Point}[]=>zone==='district'?courierDestinations:hood(zone).courier;
export const siteOf=(zone:HoodZone)=>zone==='district'?constructionPoints:{...hood(zone).site,reach:constructionPoints.reach};
/** The sport, rest and social corner of a neighbourhood. */
export function activityAt(kind:'sleep'|'shower'|'sport'|'social'|'rest',zone:Zone):(Point&{zone:Zone;reach:number})|undefined {
  const base=activitySpots[kind];
  if(base.zone===zone) return base;
  if(base.zone==='district'&&isOutdoor(zone)) return {...hood(zone).places[kind as 'sport'],zone,reach:base.reach};
  return undefined;
}

// ---- building plots (§17, §18) -------------------------------------------------------------------------------------
export type Lot={id:string;n:number;x:number;z:number;w:number;d:number};
const lotCache=new Map<HoodZone,Lot[]>();
/**
 * Building plots lie outside the old city, in the growth areas on the green land to the north. Neighbourhoods have none,
 * so every neighbourhood stays as it is and every player reaches the same land; who builds there grows the city.
 */
export function lotsOf(zone:HoodZone):Lot[] {
  const known=lotCache.get(zone);
  if(known) return known;
  const lots=specOf[zone]?.growth?hood(zone).items.filter(item=>item.kind==='lot').map((item,index)=>({id:`${zone}:land:${index+1}`,n:index+1,x:item.x,z:item.z,w:item.w,d:item.d})):[];
  lotCache.set(zone,lots);
  return lots;
}

// ---- NPC errands (city overhaul 3) -----------------------------------------------------------------------------------
/** Somewhere an NPC goes: into a building through its door, or to a spot outside to spend a while (bench, square, stop). */
export type Errand={kind:'door';room:RoomZone;at:Point}|{kind:'stay';pose:'rest'|'talk'|'none';at:Point};
export const npcRules={insideSeconds:[10,26] as const,staySeconds:[5,13] as const,
  /** Share of errands that go into a building. */
  doorShare:.6};
const errandCache=new Map<HoodZone,Errand[]>();
/** §41: places added by the map editor where NPCs stop. */
export const npcSpots=new Map<HoodZone,Point[]>();
/** Every errand an NPC of this neighbourhood can pick; only walkable places, so a path always ends where it should. */
export function errandsOf(zone:HoodZone):Errand[] {
  let list=errandCache.get(zone);
  if(list) return list;
  const doors:Errand[]=doorsOf(zone).map(d=>({kind:'door' as const,room:d.room as RoomZone,at:nearestWalkable(zone,d.at)}));
  const stays:Errand[]=[
    ...(npcSpots.get(zone)??[]).map(p=>({kind:'stay' as const,pose:'talk' as const,at:nearestWalkable(zone,p)})),
    ...(['social','rest','sport'] as const).map(kind=>activityAt(kind,zone)).filter(Boolean).map((p,i)=>({kind:'stay' as const,pose:(['talk','rest','none'] as const)[i],at:nearestWalkable(zone,p!)})),
    {kind:'stay',pose:'none',at:nearestWalkable(zone,arrivalOf(zone))},
  ];
  errandCache.set(zone,list=[...doors,...stays].filter(e=>walkable(zone,e.at)));
  return list;
}
/** The closest point to p a person can stand on (doors sit on a wall, so the step in front of it). */
export function nearestWalkable(zone:Zone,p:Point):Point {
  if(walkable(zone,p)) return p;
  for(let r=.25;r<4;r+=.25) for(let a=0;a<16;a++) {
    const q={x:p.x+Math.cos(a/16*Math.PI*2)*r,z:p.z+Math.sin(a/16*Math.PI*2)*r};
    if(walkable(zone,q)) return q;
  }
  return p;
}
/** A deterministic pick: the n-th errand of NPC `seed`, never the place it is standing at. */
export function pickErrand(list:Errand[],seed:number,n:number,from?:Point):Errand|undefined {
  if(!list.length) return undefined;
  const doors=list.filter(e=>e.kind==='door'), stays=list.filter(e=>e.kind==='stay');
  const roll=((seed*9301+n*49297)%233280)/233280, pool=(roll<npcRules.doorShare&&doors.length)||!stays.length?doors:stays;
  const ok=pool.filter(e=>!from||distance(e.at,from)>2);
  const from2=ok.length?ok:pool;
  return from2[(seed*7+n*13)%from2.length];
}
/** A few points across a room people walk between when they are inside. */
export function wanderPoints(zone:Zone):Point[] {
  const {x,z}=edges[zone], out:Point[]=[];
  for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {const p={x:i*x/3,z:j*z/3};if(walkable(zone,p,.5)) out.push(p);}
  return out;
}

const publicFacilityRooms:Partial<Record<string,readonly RoomZone[]>>={
  hospital:['w_hospital'],school:['school','university'],police_station:['police','w_station'],military_facility:['w_barracks'],
};
export const isPublicFacility=(kind:string)=>Object.hasOwn(publicFacilityRooms,kind);
export const publicFacilitySite=(zone:HoodZone,kind:string)=>doorsOf(zone).find(door=>publicFacilityRooms[kind]?.includes(door.room))?.at;

export {municipalSite,reservesMunicipalGround} from './municipal-sites.ts';

// ---- furnishing a home (§31) ---------------------------------------------------------------------------------------
/**
 * The pieces a home can hold: their footprint (w along x, d along z, before turning) and the model that draws them.
 * One piece per furniture slot, as bought in the land registry. The owner moves them on a .25 m grid and turns them
 * a quarter at a time; the server and the client check a layout with the same rule.
 */
export const homePieces:Record<string,{w:number;d:number;model:string;scale?:[number,number,number];room:number}>={
  sofa:{w:1,d:2.2,model:'sofa_a',room:0},
  royal_sofa:{w:1,d:2.2,model:'sofa_a',room:0},
  royal_bed:{w:1.45,d:2.2,model:'bed_a',room:1},
  tv_unit:{w:1.6,d:.5,model:'low_cab_a',scale:[.8,1,.54],room:0},
  bed:{w:1.45,d:2.2,model:'bed_a',room:1},
  wardrobe:{w:1.5,d:.8,model:'wardrobe_a',room:1},
  kitchen_set:{w:.9,d:1.6,model:'kitchen_a',room:0},
  dining:{w:1.2,d:1.2,model:'coffee_table',scale:[1.2,1,1.2],room:0},
  shower:{w:1.1,d:1.1,model:'',room:0},
  vanity:{w:1,d:.6,model:'wash',scale:[1/1.3,1,1],room:0},
};
export const homeGrid=.25;
export type HomePiece={slot:string;item:string;x:number;z:number;rot:number};
/** The rectangle a piece covers once turned. */
export const pieceRect=(piece:{item:string;x:number;z:number;rot:number}):Rect=>{
  const size=homePieces[piece.item]!, turned=piece.rot%2===1;
  return {x:piece.x,z:piece.z,w:turned?size.d:size.w,d:turned?size.w:size.d};
};
const overlaps=(a:Rect,b:Rect,gap=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+gap&&Math.abs(a.z-b.z)<(a.d+b.d)/2+gap;
/** Why a piece cannot stand there, or undefined when it can. Others are the pieces already in the home. */
export function pieceProblem(zone:HomeZone,piece:{item:string;x:number;z:number;rot:number},others:{item:string;x:number;z:number;rot:number}[]):'OUTSIDE'|'BLOCKED'|'DOORWAY'|undefined {
  if(!homePieces[piece.item]) return 'BLOCKED';
  const rect=pieceRect(piece), edge=homePlans[zone].edge;
  if(Math.abs(rect.x)+rect.w/2>edge.x-.05||Math.abs(rect.z)+rect.d/2>edge.z-.05) return 'OUTSIDE';
  // The door and a step in front of it stay free, and so does every doorway between the rooms.
  const door=portals[zone].inside;
  if(overlaps(rect,{x:door.x,z:door.z,w:1.6,d:2})) return 'DOORWAY';
  if(solid[zone].some(block=>overlaps(rect,block,.02))) return 'BLOCKED';
  if(doorwaysOf(zone).some(gap=>overlaps(rect,gap))) return 'DOORWAY';
  if(others.some(other=>overlaps(rect,pieceRect(other),.02))) return 'BLOCKED';
  return undefined;
}
/** The openings in a plan's inner walls, as rectangles a person must be able to walk through. */
const doorwayCache=new Map<HomeZone,Rect[]>();
function doorwaysOf(zone:HomeZone):Rect[] {
  const known=doorwayCache.get(zone);
  if(known) return known;
  const {walls,edge}=homePlans[zone], gaps:Rect[]=[];
  doorwayCache.set(zone,gaps);
  for(const w of walls) {
    const vertical=w.d>w.w, start=vertical?w.z-w.d/2:w.x-w.w/2, end=vertical?w.z+w.d/2:w.x+w.w/2;
    // Every wall ends either at the outer wall or at an opening: the openings are the free spans next to an end.
    for(const [from,to] of [[start-1.3,start],[end,end+1.3]] as const) {
      const lo=Math.max(from,vertical?-edge.z:-edge.x), hi=Math.min(to,vertical?edge.z:edge.x);
      if(hi-lo<.3) continue;
      const gap=vertical?{x:w.x,z:(lo+hi)/2,w:1.2,d:hi-lo}:{x:(lo+hi)/2,z:w.z,w:hi-lo,d:1.2};
      if(!walls.some(other=>other!==w&&overlaps(gap,other,-.01))) gaps.push(gap);
    }
  }
  return gaps;
}
const snap=(value:number)=>Math.round(value/homeGrid)*homeGrid;
/**
 * The home's furniture where it stands: pieces the owner has not placed yet get the first free spot near the room
 * their slot belongs to. Deterministic, so the server and every visitor see the same room.
 */
export function homeLayout(zone:HomeZone,pieces:{slot:string;item:string;x:number|null;z:number|null;rot:number|null}[]):HomePiece[] {
  const placed:HomePiece[]=[];
  for(const piece of pieces) if(piece.x!==null&&piece.z!==null&&homePieces[piece.item]) placed.push({slot:piece.slot,item:piece.item,x:piece.x,z:piece.z,rot:piece.rot??0});
  for(const piece of pieces) {
    if(piece.x!==null&&piece.z!==null||!homePieces[piece.item]) continue;
    const plan=homePlans[zone], want=plan.rooms[Math.min(homePieces[piece.item].room,plan.rooms.length-1)];
    let best:HomePiece|undefined, least=Infinity;
    for(let x=-plan.edge.x;x<=plan.edge.x;x+=homeGrid) for(let z=-plan.edge.z;z<=plan.edge.z;z+=homeGrid) for(const rot of [0,1]) {
      const at={slot:piece.slot,item:piece.item,x:snap(x),z:snap(z),rot};
      // Pieces like to stand against a wall: the distance to the nearest outer wall counts as well.
      const r=pieceRect(at), wall=Math.min(plan.edge.x-Math.abs(r.x)-r.w/2,plan.edge.z-Math.abs(r.z)-r.d/2);
      const score=Math.hypot(at.x-want.x,at.z-want.z)+wall*2;
      if(score<least&&!pieceProblem(zone,at,placed)) {least=score;best=at;}
    }
    if(best) placed.push(best);
  }
  return placed;
}
/** Wall colours and floors the owner can choose from; index 0 means "as built". */
export const homeFinishes={
  walls:[null,0xe9e1d0,0xc9d6c4,0xd7e3ea,0xf0d9c4,0xb8c4d6,0xd9b99a,0x9fb8a0,0x6d2236,0x2b3550] as const,
  floors:[null,'parquet','planks','tiles','carpet','check','slabs'] as const,
  wallNames:['Yapıldığı gibi','Krem','Adaçayı','Buz mavisi','Şeftali','Lavanta','Kum','Yosun','Bordo (premium)','Gece mavisi (premium)'],
  floorNames:['Yapıldığı gibi','Parke','Ahşap tahta','Fayans','Halı','Damalı','Mermer (premium)'],
  /** §36: from these positions on, a choice needs the decoration pack. */
  premiumWall:8,premiumFloor:6,
};

// ---- seats (§31) ---------------------------------------------------------------------------------------------------
/**
 * Where a character can sit down for a moment: office desks, café and restaurant tables, the lodging desk and, at home,
 * the sofa and the dining table. `stand` is where the character walks to (walkable), `at` where the body sits and
 * `ry` the way it faces. Sitting is the `sit` need activity; the server takes the seat nearest to the character.
 */
export type Seat={id:string;stand:Point;at:Point;ry:number};
export const seatReach=.9;
const facing=(ry:number)=>({x:Math.sin(ry),z:Math.cos(ry)});
const seatCache=new Map<string,Seat[]>();
export function seatsOf(zone:Zone,pieces:HomePiece[]=[]):Seat[] {
  if(isHome(zone)) return homeSeats(zone,pieces);
  const known=seatCache.get(zone);
  if(known) return known;
  const list:Seat[]=[];
  if(zone==='office') for(const x of [0,3]) list.push({id:`office-${x}`,stand:{x,z:-.35},at:{x,z:-.45},ry:Math.PI});
  if(zone==='lodging') list.push({id:'lodging-desk',stand:{x:.35,z:-2.2},at:{x:.35,z:-2.3},ry:Math.PI});
  if(zone==='w_cafe'||zone==='w_restaurant') for(const [key,spot] of Object.entries(workRooms[zone].spots)) if(spot.kind==='table') {
    const half=1.6/2+.5;
    // Both short ends of a table; the long side is where the staff serve.
    for(const side of [-1,1]) list.push({id:`${key}-${side}`,stand:{x:spot.at.x+side*half,z:spot.at.z},at:{x:spot.at.x+side*(half-.1),z:spot.at.z},ry:side<0?Math.PI/2:-Math.PI/2});
  }
  const ok=list.filter(seat=>walkable(zone,seat.stand,.3));
  seatCache.set(zone,ok);
  return ok;
}
function homeSeats(zone:HomeZone,pieces:HomePiece[]):Seat[] {
  const list:Seat[]=[], blocks=pieces.map(pieceRect);
  for(const piece of pieces) {
    const r=pieceRect(piece);
    if(piece.item.endsWith('sofa')) {
      // The sofa faces +x before it is turned; two places side by side on it.
      const ry=Math.PI/2+piece.rot*Math.PI/2, front=facing(ry), along={x:-front.z,z:front.x};
      for(const k of [-.5,.5]) list.push({id:`${piece.slot}-${k}`,at:{x:piece.x+front.x*.1+along.x*k,z:piece.z+front.z*.1+along.z*k},
        stand:{x:piece.x+front.x*(Math.min(r.w,r.d)/2+.5)+along.x*k,z:piece.z+front.z*(Math.min(r.w,r.d)/2+.5)+along.z*k},ry});
    }
    if(piece.item==='dining') for(const [dx,dz,ry] of [[0,1.05,Math.PI],[0,-1.05,0],[1.05,0,-Math.PI/2],[-1.05,0,Math.PI/2]] as const)
      list.push({id:`${piece.slot}-${ry}`,stand:{x:piece.x+dx,z:piece.z+dz},at:{x:piece.x+dx*.8,z:piece.z+dz*.8},ry});
  }
  return list.filter(seat=>walkable(zone,seat.stand,.3)&&!blocks.some(b=>Math.abs(seat.stand.x-b.x)<b.w/2+.25&&Math.abs(seat.stand.z-b.z)<b.d/2+.25));
}
/** The seat a character standing at `p` would sit on, if any is close enough. */
export function seatNear(zone:Zone,p:Point,pieces:HomePiece[]=[]):Seat|undefined {
  let best:Seat|undefined, least=seatReach;
  for(const seat of seatsOf(zone,pieces)) {const d=distance(p,seat.stand);if(d<=least) {least=d;best=seat;}}
  return best;
}

/** §33: where an event is held. The café and restaurant are rooms; a park is a neighbourhood's own green corner. */
export type EventVenue='cafe'|'restaurant'|'park';
export function eventPlace(venue:EventVenue,area:string):{zone:Zone;at?:Point;name:string}|undefined {
  if(venue==='cafe') return {zone:'w_cafe',name:'Kafe'};
  if(venue==='restaurant') return {zone:'w_restaurant',name:'Restoran'};
  if(area==='district') return {zone:'district',at:{x:-3,z:7},name:'Çınar Parkı'};
  const spec=specOf[area as keyof typeof specOf];
  return spec&&isOutdoor(area as Zone)?{zone:area as Zone,at:hood(area as HoodZone).places.social,name:`${spec.name} parkı`}:undefined;
}

/** §41: forgets everything worked out from a neighbourhood's geometry, after the map editor changed it. */
export function forgetZone(zone:HoodZone) {
  near.delete(zone);doorLists.delete(zone);lotCache.delete(zone);errandCache.delete(zone);
  forgetSites(zone);
}
