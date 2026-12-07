import {hood,park,publicFacilitySite,roads} from '@life/world-system';
import type {HoodZone,MunicipalImprovement} from '@life/shared';
import {Kit} from '../kit';
import {flowers} from '../props';

/** Low-profile improvements follow the authored public spaces and road layout. */
export function municipalImprovements(id:HoodZone,completed:readonly MunicipalImprovement[]) {
  const k=new Kit(), plan=id==='district'?undefined:hood(id);
  if(completed.includes('park')) {
    const bed=plan?.items.find(item=>item.kind==='park')??(plan?{...plan.places.rest,w:3,d:2.2}:park);
    const span=Math.min(4,bed.w*.56);
    if(id==='district') {
      // Renew the existing paths without moving benches, hedges or the central tree.
      k.flat(0xd4bd98,park.x,.055,park.z,1.65,park.d,{pat:'slabs'});
      k.flat(0xd4bd98,park.x,.056,park.z,park.w,1.45,{pat:'slabs'});
    }
    for(const side of [-1,1]) {
      const x=bed.x+side*(span*.33+.3), z=bed.z-Math.min(2.8,bed.d*.32);
      k.block(0x9f8f76,x,.055,z,span*.43,.13,1.05,{pat:'stone',bevel:.06});
      k.flat(0x6f5336,x,.19,z,span*.37,.89,{pat:'soil'});
      k.at(x,.19,z,0,()=>flowers(k,0,0,span*.35,.72,31+side));
    }
  }
  if(completed.includes('road')||completed.includes('street_maintenance')) {
    const network=plan?.roads??roads;
    const built=completed.includes('road');
    for(const road of network) {
      const horizontal=road.along==='x';
      k.flat(built?0x394a52:0x4e5455,road.x,horizontal?.071:.075,road.z,
        horizontal?road.length:road.width,horizontal?road.width:road.length,{pat:'asphalt'});
      // Keep the repaved footpaths clear at intersections and preserve the existing paint and kerbs.
      const segments=Math.ceil(road.length/3), length=road.length/segments;
      for(let segment=0;segment<segments;segment++) {
        const offset=(segment+.5)*length-road.length/2;
        for(const side of [-1,1]) {
          const verge=side*(road.width/2+.79);
          const x=road.x+(horizontal?offset:verge), z=road.z+(horizontal?verge:offset);
          if(network.some(other=>other.along!==road.along&&(horizontal
            ?Math.abs(x-other.x)<other.width/2+length/2&&Math.abs(z-other.z)<other.length/2
            :Math.abs(z-other.z)<other.width/2+length/2&&Math.abs(x-other.x)<other.length/2))) continue;
          k.flat(0xb6b8a6,x,.054,z,horizontal?length:1.12,horizontal?1.12:length,{pat:'slabs'});
          if(built) {
            const edge=side*(road.width/2+.31);
            k.flat(0x485960,road.x+(horizontal?offset:edge),.077,road.z+(horizontal?edge:offset),
              horizontal?length:.58,horizontal?.58:length,{pat:'asphalt'});
          }
        }
      }
    }
  }
  if(completed.includes('public_space')) {
    const square=plan?.items.find(item=>item.kind==='square')
      ??(plan?{...plan.places.social,w:4,d:3}:{x:-1,z:-2,w:14.5,d:6.6});
    const w=Math.min(square.w-.3,12), d=Math.min(square.d-.3,6);
    k.flat(0xb6aaa0,square.x,.066,square.z,w,d,{pat:'slabs'});
    for(const side of [-1,1]) {
      k.flat(0x557e79,square.x,.069,square.z+side*(d/2-.14),w,.22,{pat:'slabs'});
      const x=square.x+side*(w/2-.5);
      k.block(0x817e70,x,.066,square.z-d/2+.48,.66,.24,.66,{pat:'stone',bevel:.08});
      k.at(x,.30,square.z-d/2+.48,0,()=>flowers(k,0,0,.48,.48,59+side));
    }
  }
  const facilities={
    hospital:{accent:0x277e83,paving:0xc6d7d3},
    school:{accent:0xc79042,paving:0xe2cda7},
    police_station:{accent:0x385f8e,paving:0xb5c5d4},
    military_facility:{accent:0x707a48,paving:0xc4c0a4},
  } as const;
  for(const kind of completed) {
    if(!Object.hasOwn(facilities,kind)) continue;
    const site=publicFacilitySite(id,kind);
    if(!site) continue;
    const {accent,paving}=facilities[kind as keyof typeof facilities];
    k.flat(paving,site.x,.091,site.z,4.1,2.4,{pat:'slabs'});
    for(const side of [-1,1]) {
      const x=site.x+side*1.71;
      k.flat(accent,x,.094,site.z,.22,2.35,{pat:'flat'});
      k.block(accent,x,.092,site.z,.42,.24,.75,{bevel:.06,pat:'paint'});
      k.at(x,.33,site.z,0,()=>flowers(k,0,0,.32,.59,97+side));
    }
  }
  return k.build();
}
