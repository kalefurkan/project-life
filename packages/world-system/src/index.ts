import type {Point, Rect, Zone} from '@life/shared';

export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);
export const radius = .32;
export type Building = Rect & {id:string; name:string; h:number; color:number};
export const buildings: Building[] = [
  {id:'market',name:'Çınar Market',x:-11,z:-11,w:9,d:7,h:4,color:0xd8b28a},
  {id:'barber',name:'Berber',x:0,z:-12,w:7,d:6,h:3.8,color:0xd39983},
  {id:'bank',name:'Banka',x:11,z:-12,w:9,d:7,h:5.5,color:0xe4d5ae},
  {id:'hall',name:'Belediye',x:-16,z:1,w:8,d:9,h:6,color:0xecc79c},
  {id:'home',name:'Apartman',x:-15,z:13,w:8,d:8,h:8.2,color:0xc68d73},
  {id:'office',name:'Ofis',x:16,z:1,w:7,d:8,h:8,color:0x97ada8},
  {id:'site',name:'Şantiye',x:15,z:13,w:8,d:7,h:4,color:0xbe995f},
];
export const park = {x:-3,z:12,w:12,d:9};
export const trees: Point[] = [{x:-8,z:8},{x:-8,z:15},{x:2,z:8},{x:2,z:15},{x:-4,z:15},{x:-21,z:-14},{x:20,z:-10},{x:-21,z:8},{x:21,z:9},{x:8,z:17},{x:9,z:-17},{x:-4,z:-17}];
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
export const edges: Record<Zone,Point> = {district:{x:23,z:19},market:{x:5.7,z:4.7},barber:{x:4.45,z:3.7},office:{x:5.5,z:5.6},lodging:{x:3.6,z:3.4},ihlamur:{x:7,z:6}};
export const shower:Rect={x:2.7,z:.4,w:1.1,d:1.1};
export const solid: Record<Zone,Rect[]> = {
  district:[...buildings,...trees.map(tree=>({...tree,w:.65,d:.65})),fountain],
  ihlamur:[{x:0,z:-4,w:10,d:2},{x:-4,z:-.5,w:1.5,d:1.5}],
  market:shelves,barber:barberFurniture,office:officeFurniture,lodging:[{x:-1.9,z:-1.8,w:1.4,d:2.2},{x:2,z:-2,w:1.5,d:.8},shower,],
};
export const starterLodging = {x:-15,z:17.8};
export const spawn = {x:-4,z:1};
export const doors = {district:{x:-11,z:-6.5},market:{x:0,z:4.15},barberDistrict:{x:0,z:-7.9},barber:{x:0,z:3.17}};
export const marketSpawn = {x:0,z:3.3};
export const portals = {
  market:{outside:doors.district,inside:doors.market,spawn:marketSpawn},
  barber:{outside:doors.barberDistrict,inside:doors.barber,spawn:{x:0,z:2.4}},
  ihlamur:{outside:{x:4,z:17.3},inside:{x:0,z:5},spawn:{x:0,z:4}},
  lodging:{outside:starterLodging,inside:{x:0,z:2.9},spawn:{x:0,z:2.4}},
  office:{outside:{x:16,z:5.45},inside:{x:0,z:4.9},spawn:{x:0,z:4.1}},
};
export const patrols: Point[][] = [
  [{x:-11,z:-5},{x:7,z:-5},{x:7,z:4},{x:-11,z:4}],
  [{x:9,z:-7},{x:9,z:17},{x:6,z:17},{x:6,z:-7}],
  [{x:-10,z:16},{x:-10,z:6},{x:-2,z:6},{x:-2,z:12}],
  [{x:20,z:6},{x:11,z:6},{x:11,z:8.5},{x:20,z:8.5}],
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

export function walkable(zone:Zone,p:Point,margin=radius+.06) {
  const {x,z} = edges[zone];
  return Math.abs(p.x)<=x-margin && Math.abs(p.z)<=z-margin &&
    solid[zone].every(b=>Math.abs(p.x-b.x)>=b.w/2+margin || Math.abs(p.z-b.z)>=b.d/2+margin);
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
