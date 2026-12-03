import {useState} from 'react';
import {brand,tr} from '@life/game-config';
import {buildings,buildingKinds,distance,doorsOf,edges,fareOf,fields,garagesOf,gatesOf,hood,hoodEdge,hoodOf,isOutdoor,lake,park,portals,roads,seaStart,specOf,specs,stationOf,travelRules,workplaces} from '@life/world-system';
import type {HoodZone,Passage,Point,Zone} from '@life/shared';
import type {SceneState} from './scene-state';
import {formatBalance} from './life';

const kinds:Record<string,string>={market:'#1f9d7a',barber:'#d0564f',office:'#3f6fa8',bank:'#c79a3c',hospital:'#e07a73',school:'#d99b3a',cafe:'#b5763f',restaurant:'#c9593f',police:'#34588f',university:'#8a6fb0',government:'#7b8894'};
const themes:Record<string,string>={Orman:'#3f7f55',Maden:'#7b6653',Enerji:'#4f8fb0',Dağ:'#5f8a6f',Bağ:'#8a5a8a',Tarım:'#b59a3f',Kampüs:'#8a6fb0',Banliyö:'#7aa35a',İstasyon:'#b5673f',Sanayi:'#8a6f5f',Lojistik:'#9a7a4f',Havaalanı:'#4f7fae',Teknopark:'#3f8f9f',Kamu:'#7b8894',
  'Merkez mahalle':'#2f8f6f',Metropol:'#4a5a78',Spor:'#4f9a4b','Eski şehir':'#a8743f',Sağlık:'#d0706a',Askerî:'#66733f',Kültür:'#a85a7a',Balıkçı:'#3f8fae',Plaj:'#d0a84f',Marina:'#3f86b5',Liman:'#5a6f8f',Tersane:'#6f7f8a',Burun:'#4f90a0'};
const lots:Record<string,string>={park:'#8fbf6a',lake:'#5fb6d3',reservoir:'#5fb6d3',square:'#e6d8bd',parking:'#b9bfc2',field:'#b98f5c',vineyard:'#a8925c',runway:'#7d878c',apron:'#aab2b5',sand:'#ecdcae',promenade:'#e6d8bd',rails:'#a39a8c',platform:'#c9c0b0'};
const problems:Record<string,string>={FAR:'Biraz daha yaklaş.',ZONE:'Buradan oraya geçilemiyor.',INSUFFICIENT_FUNDS:'Yol ücreti için paran yetmiyor.',HANDS_FULL:'Önce taşıdığın malzemeyi bırak.',ROAD_BLOCKED:'Sınırın öbür yanında yol dolu, biraz bekle.',WAY_CLOSED:'Yol şu an kapalı, yeniden dene.'};
export const travelProblem=(code:string)=>problems[code]??'Yolculuk tamamlanamadı, yeniden dene.';

type Street={x:number;z:number;length:number;width:number;along:'x'|'z'};
function street(r:Street,extra:number,fill:string,key:string) {
  const w=r.along==='x'?r.length:r.width+extra,h=r.along==='x'?r.width+extra:r.length;
  return <rect key={key} x={r.x-w/2} y={r.z-h/2} width={w} height={h} fill={fill}/>;
}
/** The neighbourhood around the player. */
export function CityMap({expanded=false,target,state}:{expanded?:boolean;target?:Point;state:Pick<SceneState,'zone'|'origin'|'position'>}) {
  const {zone,position,origin}=state, here=hoodOf(zone,origin), className=expanded?'map large-map':'map';
  const me=isOutdoor(zone)?position:doorsOf(here).find(d=>d.room===zone)?.at??portals[zone].outside, {x:W,z:H}=edges[here];
  // The small map is a moving window around the player; the large one shows everything.
  const half={w:24,h:19}, cx=Math.max(-W+half.w,Math.min(W-half.w,me.x)), cy=Math.max(-H+half.h,Math.min(H-half.h,me.z));
  const view=expanded?`${-W} ${-H} ${W*2} ${H*2}`:`${cx-half.w} ${cy-half.h} ${half.w*2} ${half.h*2}`;
  const stop=stationOf(here);
  return <svg viewBox={view} role="img" aria-label={tr.map} className={className}>
    {here==='district'?<District expanded={expanded}/>:<Neighbourhood id={here} expanded={expanded}/>}
    {garagesOf(here).map(g=><g key={g.id}><rect x={g.sign.x-1.3} y={g.sign.z-1.3} width="2.6" height="2.6" rx=".6" fill="#2a5fa8"/><text x={g.sign.x} y={g.sign.z+.75} textAnchor="middle" fontSize="2" fontWeight="800" fill="#fff">P</text></g>)}
    <g><circle cx={stop.x} cy={stop.z} r="1.7" fill="#2b4a78" stroke="#fff" strokeWidth=".35"/><text x={stop.x} y={stop.z+.75} textAnchor="middle" fontSize="2" fontWeight="800" fill="#fff">M</text></g>
    {expanded&&gatesOf(here).map(g=><text key={g.to} x={Math.max(-W+9,Math.min(W-9,g.at.x))} y={Math.max(-H+2.4,Math.min(H-.8,g.at.z))} textAnchor="middle" fontSize="1.9" fontWeight="800" fill="#1f5f4c" stroke="#fff" strokeWidth=".55" paintOrder="stroke">{['↓','→','↑','←'][g.side]} {specOf[g.to].name}</text>)}
    {target&&<path aria-label="Hedef" d={`M${target.x} ${target.z-1.8}l1.800 1.800-1.800 1.800-1.800-1.800Z`} fill="#f0a22f" stroke="#fff" strokeWidth=".45"/>}
    <circle cx={me.x} cy={me.z} r="2.100" fill="#f0642f" opacity=".25"/>
    <circle cx={me.x} cy={me.z} r="1.100" fill="#f0642f" stroke="#fff" strokeWidth=".5"><title>{here==='district'?brand.district:specOf[here].name}</title></circle>
  </svg>;
}
function District({expanded}:{expanded:boolean}) {
  const {x:W,z:H}=edges.district;
  return <>
    <rect x={-W} y={-H} width={W*2} height={H*2} fill="#bcd69a"/>
    {roads.map((r,i)=>street(r,2.6,'#e9e0cd','k'+i))}
    {roads.map((r,i)=>street(r,0,'#ffffff','r'+i))}
    <rect x="-8" y="-7" width="23" height="8" rx="1" fill="#f0e6d0"/>
    <rect x={park.x-park.w/2} y={park.z-park.d/2} width={park.w} height={park.d} rx="1" fill="#8fbf6a"/>
    <ellipse cx={lake.x} cy={lake.z} rx={lake.w/2+.7} ry={lake.d/2+.7} fill="#e4d5a8"/>
    <ellipse cx={lake.x} cy={lake.z} rx={lake.w/2} ry={lake.d/2} fill="#5fb6d3"/>
    {fields.map((f,i)=><rect key={i} x={f.x-f.w/2} y={f.z-f.d/2} width={f.w} height={f.d} rx=".4" fill="#b98f5c"/>)}
    {buildings.map(b=><rect key={b.id} x={b.x-b.w/2} y={b.z-b.d/2} width={b.w} height={b.d} rx=".7" fill={kinds[b.id]??'#98a5ac'} stroke="#ffffff" strokeWidth=".35"/>)}
    {expanded&&buildings.map(b=><text key={b.id} x={b.x} y={b.id==='estate'?b.z-b.d/2-.8:b.z+b.d/2+1.9} textAnchor="middle" fontSize="1.75" fontWeight="700" fill="#22303a" stroke="#f7f6ee" strokeWidth=".5" paintOrder="stroke">{b.name}</text>)}
  </>;
}
function Neighbourhood({id,expanded}:{id:HoodZone;expanded:boolean}) {
  const h=hood(id), {x:W,z:H}=hoodEdge;
  return <>
    <rect x={-W} y={-H} width={W*2} height={H*2} fill={{grass:'#bcd69a',dry:'#d8caa0',sand:'#ecdcae',paving:'#cfd3b0'}[h.ground??'grass']}/>
    {h.sea&&<rect x={-W} y={seaStart} width={W*2} height={H-seaStart} fill="#7cc3da"/>}
    {h.roads.map((r,i)=>street(r,2.6,'#e9e0cd','k'+i))}
    {h.roads.map((r,i)=>street(r,0,'#ffffff','r'+i))}
    {h.items.filter(i=>lots[i.kind]).map((i,n)=><rect key={'l'+n} x={i.x-i.w/2} y={i.z-i.d/2} width={i.w} height={i.d} rx=".8" fill={lots[i.kind]}/>)}
    {h.items.filter(i=>!lots[i.kind]).map((i,n)=><rect key={'b'+n} x={i.x-i.w/2} y={i.z-i.d/2} width={i.w} height={i.d} rx=".6" fill={i.room?kinds[i.room]??'#8a6fb0':buildingKinds[i.kind]?'#98a5ac':'#7d8f9a'} stroke="#fff" strokeWidth=".3"/>)}
    {h.trees.map((t,n)=><circle key={'t'+n} cx={t.x} cy={t.z} r=".7" fill="#6f9f55" opacity=".7"/>)}
    {expanded&&h.items.filter(i=>i.name&&(i.room||!['shop'].includes(i.kind))).map((i,n)=><text key={'n'+n} x={i.x} y={i.z+.6} textAnchor="middle" fontSize="1.6" fontWeight="700" fill="#22303a" stroke="#f7f6ee" strokeWidth=".5" paintOrder="stroke">{i.name}</text>)}
  </>;
}
/** The whole city: pick a neighbourhood, see what is there and how to get to it. */
export function CityPlan({zone,origin,position,driving,busy,balance,goal,onTravel,onWalk}:{zone:Zone;origin:HoodZone;position:Point;driving:boolean;busy:boolean;balance?:number;goal?:HoodZone;onTravel:(way:Passage)=>void;onWalk:(point:Point)=>void}) {
  const here=hoodOf(zone,origin), outside=isOutdoor(zone), [chosen,setChosen]=useState<HoodZone>(goal??here), spec=specOf[chosen];
  const jobs=Object.values(workplaces).filter(p=>(isOutdoor(p.zone)?p.zone:portals[p.zone].host)===chosen).map(p=>p.name);
  const gate=gatesOf(here).find(g=>g.to===chosen), metro=fareOf('metro',here,chosen), taxi=fareOf('taxi',here,chosen), stop=stationOf(here), atStop=distance(position,stop)<=travelRules.stationReach;
  const poor=(fare:number)=>balance!==undefined&&balance<fare;
  return <section className="city-plan" aria-label="Kent planı">
    <h3 className="map-title">Kent planı · {specs.length} mahalle</h3>
    <div className="city-grid">{[...specs].sort((a,b)=>a.row-b.row||a.col-b.col).map(s=><button key={s.id} aria-pressed={s.id===chosen} aria-label={`${s.name}, ${s.theme}`} className={[s.id===here&&'here',s.id===goal&&'goal'].filter(Boolean).join(' ')} style={{background:themes[s.theme]}} onClick={()=>setChosen(s.id)}><b>{s.name}</b><small>{s.theme}</small></button>)}</div>
    <div className="city-info">
      <strong>{spec.name}</strong><span>{spec.about}</span>
      {jobs.length>0&&<span>İş yerleri: {jobs.join(', ')}</span>}
      {chosen===here?<span>Şu an buradasın.</span>:!outside?<span>Yola çıkmak için önce dışarı çık.</span>:driving?<span>Araçla gitmek için yolu izle: mahalle sınırlarında yeşil tabelalar var.</span>:<div className="company-buttons">
        {atStop?<button className="account-primary" disabled={busy||poor(metro)} onClick={()=>onTravel({kind:'metro',to:chosen})}>Metro · ₺ {formatBalance(metro)}</button>
          :<button className="account-secondary" onClick={()=>onWalk(stop)}>Metro durağına yürü</button>}
        <button className="account-secondary" disabled={busy||poor(taxi)} onClick={()=>onTravel({kind:'taxi',to:chosen})}>Taksi · ₺ {formatBalance(taxi)}</button>
        {gate&&<button className="account-secondary" onClick={()=>onWalk(gate.at)}>Sınıra yürü</button>}
      </div>}
    </div>
  </section>;
}
