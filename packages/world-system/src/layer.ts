/**
 * §41: what the map editor lays over a neighbourhood. The generated (or, for Çınar, hand-made) map stays as it is in
 * the code; a layer adds to it, hides from it and moves its points. The same code runs on the server and the client.
 */
import type {HoodZone,Point,Rect,RoomZone} from '@life/shared';
import {buildingKinds,hood,specOf,type Face,type Item,type Road} from './hoods.ts';
import {workplaces} from './workplaces.ts';
import {activityAt,activitySpots,arrivalOf,buildings,constructionPoints,courierDestinations,doorsOf,edges,forgetZone,garagesOf,gatesOf,homeZones,lotsOf,npcSpots,portals,
  roads,solid,spawn,stationOf,trees,walkable,type Building} from './index.ts';

export type MapItem={kind:string;x:number;z:number;w:number;d:number;h:number;face:Face;name?:string;room?:string};
export const mapPointKinds={spawn:'Oyuncu doğma noktası',npc:'NPC durağı',sport:'Etkileşim: spor',social:'Etkileşim: sohbet',rest:'Etkileşim: dinlenme',
  job:'Meslek alanı',depot:'İnşaat: malzeme deposu',staging:'İnşaat: indirme yeri',courier:'Teslimat noktası'} as const;
export type MapPointKind=keyof typeof mapPointKinds;
export const jobSpots={square:'Meydan',park:'Park',garden:'Bahçe',jobs:'İş kurumu önü',booth:'Kulübe'} as const;
export type MapPoint={kind:MapPointKind;x:number;z:number;spot?:keyof typeof jobSpots;name?:string};
export type MapLayer={add:MapItem[];hide:string[];roads:Road[];points:MapPoint[]};
export const emptyLayer=():MapLayer=>({add:[],hide:[],roads:[],points:[]});
export const mapLimits={add:200,hide:300,roads:40,points:60};
/** `block` is a closed area nobody can walk on; `lot` is a building plot (growth areas only). */
export const placeableKinds=()=>[...Object.keys(buildingKinds),'block','lot'];

const rectOf=(r:Rect)=>({x:r.x,z:r.z,w:r.w,d:r.d});
const same=(a:Rect,b:Rect)=>a.x===b.x&&a.z===b.z&&a.w===b.w&&a.d===b.d;
const overlaps=(a:Rect,b:Rect,margin=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+margin&&Math.abs(a.z-b.z)<(a.d+b.d)/2+margin;
const roadRect=(r:Road):Rect=>({x:r.x,z:r.z,w:r.along==='x'?r.length:r.width,d:r.along==='x'?r.width:r.length});
/** The step in front of a building's face, where its door is. */
export const frontOf=(b:MapItem):Point=>[{x:b.x,z:b.z+b.d/2+1},{x:b.x+b.w/2+1,z:b.z},{x:b.x,z:b.z-b.d/2-1},{x:b.x-b.w/2-1,z:b.z}][b.face]!;
export const itemId=(item:{kind:string;x:number;z:number})=>`${item.kind}@${item.x},${item.z}`;
const set=<T>(list:T[],next:readonly T[])=>{list.length=0;list.push(...next);};
const moveTo=(target:Point,to:Point)=>{target.x=to.x;target.z=to.z;};

/** What the code ships with, kept from the first time a neighbourhood is touched. */
type Base={buildings:Building[];items:Item[];roads:Road[];solids:Rect[];trees:Point[];doors:{room:string;at:Point}[];walkSpots:Record<string,{at:Point;stand:Point}>;
  places:Record<string,Point>;courier:{id:string;name:string;point:Point}[];depot:Point;staging:Point;spawn:Point;shared:Record<string,Point>};
const bases=new Map<HoodZone,Base>();
const applied=new Map<HoodZone,MapLayer>();
const spawns=new Map<HoodZone,Point>();
const districtSpotKeys=Object.keys(jobSpots) as (keyof typeof jobSpots)[];

function baseOf(zone:HoodZone):Base {
  let base=bases.get(zone);
  if(base) return base;
  const h=zone==='district'?undefined:hood(zone), point=(p:Point)=>({x:p.x,z:p.z});
  base=h?{buildings:[],items:[...h.items],roads:[...h.roads],solids:[...solid[zone]],trees:[...h.trees],doors:[...h.doors],
      walkSpots:Object.fromEntries(districtSpotKeys.map(key=>[key,{at:point(h.street[key]!.at),stand:point(h.street[key]!.stand)}])),
      places:Object.fromEntries(Object.entries(h.places).map(([k,p])=>[k,point(p)])),courier:[...h.courier],depot:point(h.site.depot),staging:point(h.site.staging),spawn:point(h.station),shared:{}}
    :{buildings:[...buildings],items:[],roads:[...roads],solids:[...solid.district],trees:[...trees],doors:[],
      walkSpots:Object.fromEntries(districtSpotKeys.map(key=>[key,{at:point(workplaces.street!.spots[key]!.at),stand:point(workplaces.street!.spots[key]!.stand)}])),
      places:Object.fromEntries((['sport','social','rest'] as const).map(k=>[k,point(activitySpots[k])])),courier:[...courierDestinations],
      depot:point(constructionPoints.depot),staging:point(constructionPoints.staging),spawn:point(spawn),shared:{}};
  bases.set(zone,base);
  return base;
}

/** The solid rectangles that come with what a layer adds. */
const addedSolids=(layer:MapLayer)=>layer.add.filter(item=>item.kind!=='lot').map(rectOf);

/** Puts a neighbourhood back to the code's map and lays the layer over it. */
export function applyLayer(zone:HoodZone,layer:MapLayer) {
  const base=baseOf(zone), hidden=new Set(layer.hide), added=layer.add.filter(item=>item.kind!=='block');
  const clear=[...addedSolids(layer),...layer.roads.map(roadRect)];
  const trees2=base.trees.filter(tree=>!clear.some(r=>overlaps(r,{...tree,w:.65,d:.65})));
  const gone=base.trees.filter(tree=>!trees2.includes(tree));
  const doorsAdded=added.filter(item=>item.room).map(item=>({room:item.room as RoomZone,at:frontOf(item)}));
  const hiddenRects=zone==='district'?base.buildings.filter(b=>hidden.has(b.id)):base.items.filter(item=>hidden.has(itemId(item)));
  const solids=[...base.solids.filter(r=>!hiddenRects.some(h=>same(r,h))&&!gone.some(tree=>same(r,{...tree,w:.65,d:.65}))),...addedSolids(layer)];
  set(solid[zone],solids);
  const points=(kind:MapPointKind)=>layer.points.filter(p=>p.kind===kind);
  const one=(kind:'spawn'|'sport'|'social'|'rest'|'depot'|'staging')=>points(kind)[0];
  const arrive=one('spawn');
  if(arrive) spawns.set(zone,{x:arrive.x,z:arrive.z});else spawns.delete(zone);
  npcSpots.set(zone,points('npc').map(p=>({x:p.x,z:p.z})));
  const courier=[...base.courier,...points('courier').map((p,i)=>({id:`editor-${i+1}`,name:p.name??'Teslimat noktası',point:{x:p.x,z:p.z}}))];
  const spots=(target:(key:keyof typeof jobSpots)=>{at:Point;stand:Point})=>{
    for(const key of districtSpotKeys) {
      const moved=points('job').find(p=>p.spot===key), from=base.walkSpots[key]!;
      moveTo(target(key).at,moved??from.at);moveTo(target(key).stand,moved??from.stand);
    }
  };
  if(zone==='district') {
    set(buildings,[...base.buildings.filter(b=>!hidden.has(b.id)),...added.map(item=>({id:itemId(item),name:item.name??'',x:item.x,z:item.z,w:item.w,d:item.d,h:item.h,face:item.face,kind:item.kind,room:item.room}))]);
    set(roads,[...base.roads,...layer.roads]);set(trees,trees2);
    spots(key=>workplaces.street!.spots[key]!);
    for(const k of ['sport','social','rest'] as const) moveTo(activitySpots[k],one(k)??base.places[k]!);
    moveTo(constructionPoints.depot,one('depot')??base.depot);moveTo(constructionPoints.staging,one('staging')??base.staging);
    moveTo(spawn,arrive??base.spawn);
    set(courierDestinations as unknown as typeof courier,courier);
    forgetZone(zone);
    const list=doorsOf(zone);
    list.push(...doorsAdded);
  } else {
    const h=hood(zone);
    set(h.items,[...base.items.filter(item=>!hidden.has(itemId(item))),...added.map((item,i):Item=>({...item,flat:item.kind==='lot'||undefined,seed:Math.abs(Math.round(item.x*31+item.z*977))+i+1}))]);
    set(h.roads,[...base.roads,...layer.roads]);set(h.trees,trees2);set(h.doors,[...base.doors,...doorsAdded]);
    spots(key=>h.street[key]!);
    for(const k of ['sport','social','rest'] as const) moveTo(h.places[k],one(k)??base.places[k]!);
    moveTo(h.site.depot,one('depot')??base.depot);moveTo(h.site.staging,one('staging')??base.staging);
    set(h.courier,courier);
    forgetZone(zone);
  }
  applied.set(zone,layer);
}
/** Every neighbourhood with a layer gets it; one that lost its layer goes back to the code's map. */
export function applyLayers(layers:Partial<Record<HoodZone,MapLayer>>) {
  for(const zone of new Set([...applied.keys(),...Object.keys(layers) as HoodZone[]])) {
    if(!specOf[zone]) continue;
    const next=layers[zone]??emptyLayer();
    if(JSON.stringify(next)!==JSON.stringify(applied.get(zone)??emptyLayer())) applyLayer(zone,next);
  }
}
/** Where newcomers stand, when the editor moved it. */
export const spawnOverride=(zone:HoodZone)=>spawns.get(zone);

/** Every place that must stay reachable: what the game already sends people to. */
function anchors(zone:HoodZone,base:Base):{name:string;at:Point}[] {
  const doors=zone==='district'?doorsOf(zone).filter(d=>!(homeZones as readonly string[]).includes(d.room)).map(d=>({name:'bir kapı',at:portals[d.room].outside}))
    :base.doors.map(d=>({name:'bir kapı',at:d.at}));
  return [...doors,{name:'durak',at:stationOf(zone)},{name:'doğma noktası',at:zone==='district'?base.spawn:{x:base.spawn.x+2.6,z:base.spawn.z-.3}},...gatesOf(zone).map(g=>({name:'mahalle geçişi',at:g.at})),
    ...garagesOf(zone).map(g=>({name:'otopark',at:g.stand})),...Object.values(base.walkSpots).map(s=>({name:'meslek alanı',at:s.stand})),
    ...Object.values(base.places).map(at=>({name:'etkileşim noktası',at})),{name:'malzeme deposu',at:base.depot},{name:'indirme yeri',at:base.staging}];
}
/** Which places can be walked to from where newcomers stand, on a half metre grid. */
function reach(zone:HoodZone) {
  const step=.5, edge=edges[zone], key=(x:number,z:number)=>x*10000+z, seen=new Set<number>(), queue:[number,number][]=[];
  const push=(x:number,z:number)=>{if(!seen.has(key(x,z))&&walkable(zone,{x:x*step,z:z*step},.3)) {seen.add(key(x,z));queue.push([x,z]);}};
  const start=spawnOverride(zone)??arrivalOf(zone);
  for(let dx=-3;dx<=3;dx++) for(let dz=-3;dz<=3;dz++) if(Math.abs(start.x)<edge.x) push(Math.round(start.x/step)+dx,Math.round(start.z/step)+dz);
  for(let i=0;i<queue.length;i++) {const [x,z]=queue[i]!;push(x+1,z);push(x-1,z);push(x,z+1);push(x,z-1);}
  return (p:Point,near=2)=>{
    const r=Math.ceil(near/step), cx=Math.round(p.x/step), cz=Math.round(p.z/step);
    for(let dx=-r;dx<=r;dx++) for(let dz=-r;dz<=r;dz++) if(seen.has(key(cx+dx,cz+dz))) return true;
    return false;
  };
}
/** What stops a layer from being published. The candidate is laid down, looked at and taken up again. */
export function layerProblems(zone:HoodZone,layer:MapLayer):string[] {
  if(!specOf[zone]) return ['Böyle bir mahalle yok.'];
  const problems:string[]=[], edge=edges[zone], base=baseOf(zone);
  const inside=(r:Rect)=>Math.abs(r.x)+r.w/2<=edge.x-1&&Math.abs(r.z)+r.d/2<=edge.z-1;
  if(layer.add.length>mapLimits.add||layer.hide.length>mapLimits.hide||layer.roads.length>mapLimits.roads||layer.points.length>mapLimits.points) return ['Katman çok büyük.'];
  for(const item of layer.add) {
    if(!placeableKinds().includes(item.kind)) problems.push(`Bilinmeyen tür: ${item.kind}`);
    if(!inside(item)) problems.push(`${item.name??item.kind} haritanın dışında.`);
    if(item.room&&(!Object.hasOwn(portals,item.room)||(homeZones as readonly string[]).includes(item.room))) problems.push(`Bilinmeyen iç mekân: ${item.room}`);
    if(item.kind==='lot'&&!specOf[zone].growth) problems.push('Arsa yalnız gelişim bölgelerine eklenebilir.');
    if(item.kind==='block'&&item.room) problems.push('Kapalı alanın kapısı olmaz.');
  }
  for(const road of layer.roads) if(!inside(roadRect(road))) problems.push('Bir yol haritanın dışında.');
  // Nothing stands on a road, neither a new house on an old one nor a new road through a house.
  const streets=[...base.roads,...layer.roads].map(roadRect), standing=zone==='district'?base.buildings.filter(b=>!layer.hide.includes(b.id)):base.items.filter(i=>!i.flat&&!layer.hide.includes(itemId(i)));
  for(const item of layer.add) if(streets.some(r=>overlaps(r,item))) problems.push(`${item.name??item.kind} bir yolun üstünde.`);
  if(layer.roads.map(roadRect).some(r=>standing.some(b=>overlaps(r,b)))) problems.push('Yeni yol bir binanın içinden geçiyor.');
  if(zone!=='district') {
    const known=new Map(base.items.map(item=>[itemId(item),item]));
    for(const id of layer.hide) if(known.get(id)?.kind==='lot') problems.push('Koddaki arsalar gizlenemez.');
  } else if(layer.hide.includes('site')) problems.push('Şantiye binası gizlenemez.');
  const keep=anchors(zone,base), hidden=zone==='district'?base.buildings.filter(b=>layer.hide.includes(b.id)):base.items.filter(item=>layer.hide.includes(itemId(item)));
  for(const item of hidden) if(keep.some(a=>overlaps({...a.at,w:0,d:0},item,1.4))) problems.push('Kapısı ya da kullanım noktası olan bir bina gizlenemez.');
  for(const r of addedSolids(layer)) for(const a of keep) if(overlaps(r,{...a.at,w:0,d:0},.8)) problems.push(`Eklenen bir yapı ${a.name} üstüne geliyor.`);
  if(problems.length) return [...new Set(problems)];
  const before=applied.get(zone)??emptyLayer();
  applyLayer(zone,layer);
  try {
    const can=reach(zone);
    for(const item of layer.add.filter(i=>i.room)) if(!walkable(zone,frontOf(item))||!can(frontOf(item),.5)) problems.push(`${item.name??item.kind}: kapının önü açık değil.`);
    for(const p of layer.points) if(!walkable(zone,p)||!can(p,.5)) problems.push(`${mapPointKinds[p.kind]} yürünebilir bir yerde değil.`);
    for(const a of keep) if(!can(a.at)) problems.push(`Yeni yapılar ${a.name} yolunu kapatıyor.`);
  } finally {applyLayer(zone,before);}
  return [...new Set(problems)];
}
/** For the editor's plan: the code's map of a neighbourhood, whatever is laid over it now. */
export function baseMap(zone:HoodZone) {
  const base=baseOf(zone);
  return {edge:edges[zone],roads:base.roads,trees:base.trees,
    items:zone==='district'?base.buildings.map(b=>({id:b.id,name:b.name,x:b.x,z:b.z,w:b.w,d:b.d,h:b.h})):base.items.map(i=>({id:itemId(i),name:i.name??i.kind,x:i.x,z:i.z,w:i.w,d:i.d,h:i.h,lot:i.kind==='lot'})),
    anchors:anchors(zone,base),lots:lotsOf(zone),activity:activityAt('rest',zone)};
}
