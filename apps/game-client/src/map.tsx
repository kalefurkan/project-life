import {brand,tr} from '@life/game-config';
import {buildings,edges,fields,lake,park,portals,roads} from '@life/world-system';
import type {Point} from '@life/shared';
import type {SceneState} from './scene-state';

const kinds:Record<string,string>={market:'#1f9d7a',barber:'#d0564f',office:'#3f6fa8',bank:'#c79a3c',hospital:'#e07a73',school:'#d99b3a',cafe:'#b5763f',restaurant:'#c9593f',police:'#34588f',university:'#8a6fb0',government:'#7b8894'};

export function CityMap({expanded=false,target,state}:{expanded?:boolean;target?:Point;state:Pick<SceneState,'zone'|'position'>}) {
  const {zone,position}=state, className=expanded?'map large-map':'map';
  if(zone==='ihlamur') return <svg viewBox="-7 -6 14 12" role="img" aria-label="Ihlamur haritası" className={className}>
    <rect x="-7" y="-6" width="14" height="12" fill="#e6dcc6"/><rect x="-5" y="-5" width="10" height="2" rx=".25" fill="#3f6fa8"/>
    <text x="0" y="-3.65" textAnchor="middle" fontSize=".85" fill="#fff" fontWeight="700">İstasyon</text>
    <text x="0" y="5.7" textAnchor="middle" fontSize=".85" fill="#33424e" fontWeight="600">Çınar bağlantısı</text>
    <circle cx={position.x} cy={position.z} r=".36" fill="#f0642f" stroke="#fff" strokeWidth=".15"/>
  </svg>;
  const me=zone==='district'?position:portals[zone].outside, {x:W,z:H}=edges.district;
  // The small map is a moving window around the player; the large one shows the whole district.
  const half={w:24,h:19}, cx=Math.max(-W+half.w,Math.min(W-half.w,me.x)), cy=Math.max(-H+half.h,Math.min(H-half.h,me.z));
  const view=expanded?`${-W} ${-H} ${W*2} ${H*2}`:`${cx-half.w} ${cy-half.h} ${half.w*2} ${half.h*2}`;
  const road=(r:typeof roads[number],extra:number,fill:string,key:string)=>{
    const w=(r.along==='x'?r.length:r.width)+(r.along==='x'?0:extra),h=(r.along==='x'?r.width:r.length)+(r.along==='x'?extra:0);
    return <rect key={key} x={r.x-w/2} y={r.z-h/2} width={w} height={h} fill={fill}/>;
  };
  return <svg viewBox={view} role="img" aria-label={tr.map} className={className}>
    <rect x={-W} y={-H} width={W*2} height={H*2} fill="#bcd69a"/>
    {roads.map((r,i)=>road(r,2.6,'#e9e0cd','k'+i))}
    {roads.map((r,i)=>road(r,0,'#ffffff','r'+i))}
    <rect x="-8" y="-7" width="23" height="8" rx="1" fill="#f0e6d0"/>
    <rect x={park.x-park.w/2} y={park.z-park.d/2} width={park.w} height={park.d} rx="1" fill="#8fbf6a"/>
    <ellipse cx={lake.x} cy={lake.z} rx={lake.w/2+.7} ry={lake.d/2+.7} fill="#e4d5a8"/>
    <ellipse cx={lake.x} cy={lake.z} rx={lake.w/2} ry={lake.d/2} fill="#5fb6d3"/>
    {fields.map((f,i)=><rect key={i} x={f.x-f.w/2} y={f.z-f.d/2} width={f.w} height={f.d} rx=".4" fill="#b98f5c"/>)}
    {buildings.map(b=><rect key={b.id} x={b.x-b.w/2} y={b.z-b.d/2} width={b.w} height={b.d} rx=".7" fill={kinds[b.id]??'#98a5ac'} stroke="#ffffff" strokeWidth=".35"/>)}
    {expanded&&buildings.map(b=><text key={b.id} x={b.x} y={b.id==='estate'?b.z-b.d/2-.8:b.z+b.d/2+1.9} textAnchor="middle" fontSize="1.75" fontWeight="700" fill="#22303a" stroke="#f7f6ee" strokeWidth=".5" paintOrder="stroke">{b.name}</text>)}
    {target&&<path aria-label="Teslimat adresi" d={`M${target.x} ${target.z-1.8}l1.800 1.800-1.800 1.800-1.800-1.800Z`} fill="#f0a22f" stroke="#fff" strokeWidth=".45"/>}
    <circle cx={me.x} cy={me.z} r="2.100" fill="#f0642f" opacity=".25"/>
    <circle cx={me.x} cy={me.z} r="1.100" fill="#f0642f" stroke="#fff" strokeWidth=".5"><title>{brand.district}</title></circle>
  </svg>;
}
