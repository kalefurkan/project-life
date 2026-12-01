import type {Point, Rect, Zone} from '@life/shared';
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
export const edges: Record<Zone,Point> = {district:{x:23,z:19},market:{x:5.7,z:4.7},barber:{x:4.45,z:3.7},office:{x:5.5,z:5.6}};
export const solid: Record<Zone,Rect[]> = {
  district:[...buildings,...trees.map(tree=>({...tree,w:.65,d:.65})),fountain],
  market:shelves,barber:barberFurniture,office:officeFurniture,
};
export const spawn = {x:-4,z:1};
export const doors = {district:{x:-11,z:-6.5},market:{x:0,z:4.15},barberDistrict:{x:0,z:-7.9},barber:{x:0,z:3.17}};
export const marketSpawn = {x:0,z:3.3};
export const portals = {
  market:{outside:doors.district,inside:doors.market,spawn:marketSpawn},
  barber:{outside:doors.barberDistrict,inside:doors.barber,spawn:{x:0,z:2.4}},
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
  {id:'home',name:'Apartman önü',point:{x:-15,z:17.8}},
] as const;
export const courierArrivalRadius = 1.35;

export const constructionPoints = {
  depot:{x:10.25,z:11.5},
  staging:{x:15,z:17.5},
  reach:1.5,
};
