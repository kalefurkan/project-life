import {hood,municipalSite,park,publicFacilitySite,roads} from '@life/world-system';
import type {HoodZone,MunicipalImprovement} from '@life/shared';
import {Kit} from '../kit';
import {flowers} from '../props';

/** Low-profile improvements follow the authored public spaces and road layout. */
export function municipalImprovements(id:HoodZone,completed:readonly MunicipalImprovement[]) {
  const k=new Kit(), plan=id==='district'?undefined:hood(id);
  if(completed.includes('new_road')) {
    const link=municipalSite(id,'new_road');
    if(link) {
      const horizontal=link.along==='x';
      k.flat(0x405058,link.x,.076,link.z,horizontal?link.length:link.width,horizontal?link.width:link.length,{pat:'asphalt'});
      for(const side of [-1,1]) {
        const edge=side*(link.width/2+.36);
        k.flat(0xcfbfaa,link.x+(horizontal?0:edge),.07,link.z+(horizontal?edge:0),
          horizontal?link.length:.72,horizontal?.72:link.length,{pat:'slabs'});
      }
      for(let offset=-link.length/2+1.8;offset<link.length/2-1;offset+=2.4) {
        k.flat(0xf2e4bc,link.x+(horizontal?offset:0),.082,link.z+(horizontal?0:offset),
          horizontal?1.15:.10,horizontal?.10:1.15,{pat:'flat'});
      }
    }
  }
  if(completed.includes('new_park')) {
    const site=municipalSite(id,'new_park');
    if(site) {
      const {x,z,w,d}=site;
      k.flat(0x84ae62,x,.036,z,w,d,{pat:'grass'});
      k.flat(0xd7c4a3,x,.051,z,1.45,d,{pat:'slabs'});
      k.flat(0xd7c4a3,x,.053,z,w,1.35,{pat:'slabs'});
      for(const side of [-1,1]) {
        const benchX=x+side*2, benchZ=z-1.48;
        for(const dx of [-.55,.55]) k.block(0x45544a,benchX+dx,.04,benchZ,.13,.36,.44,{pat:'metal'});
        k.block(0xab7949,benchX,.39,benchZ,1.45,.1,.49,{bevel:.04,pat:'planks'});
        k.block(0xab7949,benchX,.49,benchZ-.21,1.45,.3,.09,{pat:'planks'});
        const bedX=x+side*2.04, bedZ=z+1.62;
        k.block(0xb9a78b,bedX,.036,bedZ,1.9,.18,1.15,{bevel:.07,pat:'stone'});
        k.flat(0x715536,bedX,.22,bedZ,1.73,1,{pat:'soil'});
        k.at(bedX,.22,bedZ,0,()=>flowers(k,0,0,1.55,.82,41+side));
      }
    }
  }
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
