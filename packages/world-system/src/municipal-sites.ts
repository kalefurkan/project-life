import type {HoodZone,Point,Rect} from '@life/shared';
import {activitySpots,buildings,doorsOf,fields,lake,lotsOf,park,roads,solid,stationOf} from './index.ts';
import {hood,hoodEdge,type Road} from './hoods.ts';

type Sites={new_road?:Road;new_park?:Rect};
const sites=new Map<HoodZone,Sites>();
const overlaps=(a:Rect,b:Rect,margin=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+margin&&Math.abs(a.z-b.z)<(a.d+b.d)/2+margin;
const footprint=(road:Road):Rect=>({x:road.x,z:road.z,w:road.along==='x'?road.length:road.width,d:road.along==='x'?road.width:road.length});
const pointRect=(point:Point):Rect=>({...point,w:.4,d:.4});

function survey(id:HoodZone):Sites {
  const plan=id==='district'?undefined:hood(id), network=plan?.roads??roads;
  const occupied=[...solid[id],...lotsOf(id),...(plan?plan.items:[...buildings,...fields,park,lake,{x:-1,z:-2,w:14.5,d:6.6}]),
    ...doorsOf(id).map(door=>pointRect(door.at)),pointRect(stationOf(id)),
    ...Object.values(plan?.places??activitySpots).map(pointRect),
    ...(plan?.lamps??[]).map(([x,z])=>pointRect({x,z}))];
  const fits=(rect:Rect)=>Math.abs(rect.x)+rect.w/2<hoodEdge.x-1&&Math.abs(rect.z)+rect.d/2<hoodEdge.z-1
    &&occupied.every(item=>!overlaps(rect,item,.65));
  const hub=stationOf(id);
  const near=(a:Point,b:Point)=>Math.hypot(a.x-hub.x,a.z-hub.z)-Math.hypot(b.x-hub.x,b.z-hub.z);
  const links:Road[]=[];
  for(const along of ['x','z'] as const) {
    const cross=along==='x'?'z':'x';
    const parallel=network.filter(road=>road.along===along).sort((a,b)=>a[cross]-b[cross]);
    for(let i=1;i<parallel.length;i++) {
      const a=parallel[i-1],b=parallel[i], length=b[cross]-a[cross]-(a.width+b.width)/2;
      if(length<7||length>27) continue;
      const begin=Math.ceil(Math.max(a[along]-a.length/2,b[along]-b.length/2)+3);
      const end=Math.min(a[along]+a.length/2,b[along]+b.length/2)-3;
      for(let offset=begin;offset<=end;offset+=2) {
        const at=(a[cross]+a.width/2+b[cross]-b.width/2)/2;
        const link:Road={x:along==='x'?offset:at,z:along==='x'?at:offset,width:3.6,length,along:cross};
        const box=footprint(link);
        if(fits(box)&&network.every(road=>road===a||road===b||!overlaps(box,footprint(road),.7))) links.push(link);
      }
    }
  }
  const road=links.sort(near)[0];
  const parks:Rect[]=[];
  for(let x=-44;x<=44;x+=2) for(let z=-34;z<=34;z+=2) {
    const candidate={x,z,w:7,d:6};
    if(fits(candidate)&&(!road||!overlaps(candidate,footprint(road),1))
       &&network.every(item=>!overlaps(candidate,footprint(item),1.4))) parks.push(candidate);
  }
  return {new_road:road,new_park:parks.sort(near)[0]};
}

export function municipalSite<Kind extends keyof Sites>(id:HoodZone,kind:Kind):Sites[Kind] {
  let plan=sites.get(id);
  if(!plan) {plan=survey(id);sites.set(id,plan);}
  return plan[kind];
}

export function reservesMunicipalGround(id:HoodZone,x:number,z:number) {
  const link=municipalSite(id,'new_road'), green=municipalSite(id,'new_park');
  const point={x,z,w:0,d:0};
  return Boolean(link&&overlaps(point,footprint(link),.8)||green&&overlaps(point,green,.45));
}
export const forgetSites=(id:HoodZone)=>{sites.delete(id);};
