import {useEffect,useState,type MouseEvent} from 'react';
import {brand,propertyRules,tr} from '@life/game-config';
import {buildings,buildingKinds,distance,growthIds,hoodIds,regionOf,regions,lotsOf,doorsOf,edges,fareOf,fields,garagesOf,gatesOf,hood,zoneIds,hoodOf,isOutdoor,lake,offsetOf,park,plotEdge,portals,roads,seaStart,specOf,specs,stationOf,travelRules,walkRoute,workplaces,branches,branchCaps} from '@life/world-system';
import type {PropertyMarks,HoodBranch,HoodsState,HoodZone,Passage,PlotStage,Point,Zone} from '@life/shared';
import type {SceneState} from './scene-state';
import {formatBalance} from './life';
import {request} from './account';
import {t} from './i18n';
import {lacks,specialistNote} from './hoods';

const kinds:Record<string,string>={market:'#1f9d7a',barber:'#d0564f',office:'#3f6fa8',bank:'#c79a3c',hospital:'#e07a73',school:'#d99b3a',cafe:'#b5763f',restaurant:'#c9593f',police:'#34588f',university:'#8a6fb0',government:'#7b8894'};
const lots:Record<string,string>={lot:'#e8dcb4',park:'#8fbf6a',lake:'#5fb6d3',reservoir:'#5fb6d3',square:'#e6d8bd',parking:'#b9bfc2',field:'#b98f5c',vineyard:'#a8925c',runway:'#7d878c',apron:'#aab2b5',sand:'#ecdcae',promenade:'#e6d8bd',rails:'#a39a8c',platform:'#c9c0b0'};
const problems:Record<string,string>={HOME_CLOSED:'Bu eve girme iznin yok.',LOCKED:'Bu mahalle henüz kilitli. Haritada ne gerektiğini gör.',FAR:'Biraz daha yaklaş.',ZONE:'Buradan oraya geçilemiyor.',INSUFFICIENT_FUNDS:'Yol ücreti için paran yetmiyor.',HANDS_FULL:'Önce taşıdığın malzemeyi bırak.',ROAD_BLOCKED:'Sınırın öbür yanında yol dolu, biraz bekle.',WAY_CLOSED:'Yol şu an kapalı, yeniden dene.'};
export const travelProblem=(code:string)=>problems[code]??'Yolculuk tamamlanamadı, yeniden dene.';

type Street={x:number;z:number;length:number;width:number;along:'x'|'z'};
function street(r:Street,extra:number,fill:string,key:string) {
  const w=r.along==='x'?r.length:r.width+extra,h=r.along==='x'?r.width+extra:r.length;
  return <rect key={key} x={r.x-w/2} y={r.z-h/2} width={w} height={h} fill={fill}/>;
}
type MapProps={plots?:PlotStage[];expanded?:boolean;whole?:boolean;target?:Point;state:Pick<SceneState,'zone'|'origin'|'position'>;open:(id:HoodZone)=>boolean;note?:(id:HoodZone)=>string;onPick?:(id:HoodZone,at:Point)=>void};
const columns=specs.map(s=>s.col), rows=specs.map(s=>s.row);
/** The whole city on one sheet, in metres from the middle of Çınar's plot. */
const sheet={x:Math.min(...columns)*plotEdge.x*2-plotEdge.x,z:Math.min(...rows)*plotEdge.z*2-plotEdge.z,w:(Math.max(...columns)-Math.min(...columns)+1)*plotEdge.x*2,h:(Math.max(...rows)-Math.min(...rows)+1)*plotEdge.z*2};
/** The neighbourhood around the player, or the whole city. Touching a place walks there. */
export function CityMap({plots,expanded=false,whole=false,target,state,open,note,onPick}:MapProps) {
  const {zone,position,origin}=state, here=hoodOf(zone,origin), [chosen,setCity]=useState(false), city=expanded?chosen:whole, o=offsetOf(here);
  const me=isOutdoor(zone)?position:doorsOf(here).find(d=>d.room===zone)?.at??portals[zone].outside, {x:W,z:H}=edges[here];
  function pick(event:MouseEvent<SVGSVGElement>) {
    if(!onPick) return;
    const matrix=event.currentTarget.getScreenCTM();
    if(!matrix) return;
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    if(!city) {p.x+=o.x;p.y+=o.z;}
    const id=zoneIds.find(item=>{const o=offsetOf(item);return Math.abs(p.x-o.x)<plotEdge.x&&Math.abs(p.y-o.z)<plotEdge.z;});
    if(id) onPick(id,{x:p.x-offsetOf(id).x,z:p.y-offsetOf(id).z});
  }
  const toggle=expanded&&<div className="map-scale" role="group" aria-label="Harita ölçeği"><button aria-pressed={!city} onClick={()=>setCity(false)}>Mahalle</button><button aria-pressed={city} onClick={()=>setCity(true)}>Bütün kent</button></div>;
  const hint=expanded&&onPick&&<p className="account-description">Haritada bir yere dokun: karakterin oraya yürür.{city&&' Bulutlu mahalleler kilitli.'}</p>;
  if(city) return <>{toggle}{hint}<svg viewBox={`${sheet.x} ${sheet.z} ${sheet.w} ${sheet.h}`} role="img" aria-label="Kent haritası" className={expanded?'map large-map city-sheet':'map city-sheet'} onClick={pick}>
    <City here={here} open={open} note={note} names={expanded}/><Me x={me.x+offsetOf(here).x} z={me.z+offsetOf(here).z} size={expanded?7:11} title={specOf[here].name}/>
  </svg></>;
  // The small map is a moving window around the player; the large one shows everything.
  const half={w:24,h:19};
  const view=expanded?`${-W} ${-H} ${W*2} ${H*2}`:`${me.x-half.w} ${me.z-half.h} ${half.w*2} ${half.h*2}`;
  const stop=stationOf(here);
  const around=expanded?[]:zoneIds.filter(id=>{if(id===here) return false;const a=offsetOf(id);return Math.abs(a.x-o.x-me.x)<plotEdge.x+half.w&&Math.abs(a.z-o.z-me.z)<plotEdge.z+half.h;});
  return <>{toggle}{hint}<svg viewBox={view} role="img" aria-label={tr.map} className={expanded?'map large-map':'map'} onClick={pick}>
    {!expanded&&<rect x={me.x-60} y={me.z-60} width="120" height="120" fill="#7f9f78"/>}
    {around.map(id=>{const a=offsetOf(id);return <g key={id} transform={`translate(${a.x-o.x} ${a.z-o.z})`}>{id==='district'?<District expanded={false}/>:<Neighbourhood id={id} expanded={false}/>}{!open(id)&&<Cloud/>}</g>;})}
    {here==='district'?<District expanded={expanded}/>:<Neighbourhood id={here} expanded={expanded} plots={plots}/>}
    <rect x={-W} y={-H} width={W*2} height={H*2} fill="none" stroke="#f0642f" strokeWidth=".7" strokeDasharray="2 1.4"/>
    {garagesOf(here).map(g=><g key={g.id}><rect x={g.sign.x-1.3} y={g.sign.z-1.3} width="2.6" height="2.6" rx=".6" fill="#2a5fa8"/><text x={g.sign.x} y={g.sign.z+.75} textAnchor="middle" fontSize="2" fontWeight="800" fill="#fff">P</text></g>)}
    <g><circle cx={stop.x} cy={stop.z} r="1.7" fill="#2b4a78" stroke="#fff" strokeWidth=".35"/><text x={stop.x} y={stop.z+.75} textAnchor="middle" fontSize="2" fontWeight="800" fill="#fff">M</text></g>
    {expanded&&gatesOf(here).map(g=><text key={g.to+g.pair} x={Math.max(-W+9,Math.min(W-9,g.at.x))} y={Math.max(-H+2.4,Math.min(H-.8,g.at.z))} textAnchor="middle" fontSize="1.9" fontWeight="800" fill={open(g.to)?'#1f5f4c':'#66747c'} stroke="#fff" strokeWidth=".55" paintOrder="stroke">{['↓','→','↑','←'][g.side]} {specOf[g.to].name}{open(g.to)?'':' (kilitli)'}</text>)}
    {target&&<path aria-label="Hedef" d={`M${target.x} ${target.z-1.8}l1.800 1.800-1.800 1.800-1.800-1.800Z`} fill="#f0a22f" stroke="#fff" strokeWidth=".45"/>}
    <Me x={me.x} z={me.z} size={1.1} title={here==='district'?brand.district:specOf[here].name}/>
  </svg></>;
}
function Me({x,z,size,title}:{x:number;z:number;size:number;title:string}) {
  return <><circle cx={x} cy={z} r={size*1.9} fill="#f0642f" opacity=".25"/><circle cx={x} cy={z} r={size} fill="#f0642f" stroke="#fff" strokeWidth={size*.45}><title>{title}</title></circle></>;
}
/** Covers a plot that is still closed. */
function Cloud() {
  const puffs=[[-34,-24,20],[-6,-28,23],[26,-22,21],[-38,4,19],[-10,0,26],[22,4,25],[40,10,15],[-28,28,20],[2,28,21],[32,30,17]];
  return <g className="map-cloud"><rect x={-plotEdge.x} y={-plotEdge.z} width={plotEdge.x*2} height={plotEdge.z*2} fill="#c7d3da" opacity=".7"/>{puffs.map(([x,y,r],i)=><ellipse key={i} cx={x} cy={y} rx={Math.min(r,plotEdge.x-Math.abs(x))} ry={Math.min(r*.62,plotEdge.z-Math.abs(y))} fill="#f4f8fa" opacity=".9"/>)}</g>;
}
function City({here,open,note,names}:{names:boolean;here:HoodZone;open:(id:HoodZone)=>boolean;note?:(id:HoodZone)=>string}) {
  return <>{zoneIds.map(id=>{
    const o=offsetOf(id), free=id===here||open(id);
    return <g key={id} data-hood={id} className={free?undefined:'locked'} transform={`translate(${o.x} ${o.z})`}>
      <title>{free?specOf[id].name:`${specOf[id].name}: ${note?.(id)??'Kilitli'}`}</title>
      {id==='district'?<District expanded={false}/>:<Neighbourhood id={id} expanded={false}/>}
      {!free&&<Cloud/>}
      <rect x={-plotEdge.x} y={-plotEdge.z} width={plotEdge.x*2} height={plotEdge.z*2} fill="none" stroke={id===here?'#f0642f':free?'#1f6f57':'#6f7f88'} strokeWidth={id===here?5:2.4}/>
      {names&&<text y="4" textAnchor="middle" fontSize={specOf[id].name.length>9?13:15} fontWeight="800" fill="#22303a" stroke="#fff" strokeWidth="4" paintOrder="stroke">{specOf[id].name}</text>}
      {names&&!free&&<text y="20" textAnchor="middle" fontSize="10" fontWeight="700" fill="#53636d" stroke="#fff" strokeWidth="2.5" paintOrder="stroke">Kilitli</text>}
    </g>;
  })}</>;
}
function District({expanded}:{expanded:boolean}) {
  const {x:W,z:H}=plotEdge;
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
/** §18: how a plot looks on the map, by what happens on it. */
const plotFill={empty:'#e8dcb4',offered:'#f2c97a',active:'#e08a3c',built:'#8a9aa6'} as const;
const plotWord={empty:'Arsa',offered:'Arsa',active:'Şantiye',built:'Bina'} as const;
function Neighbourhood({id,expanded,plots}:{id:HoodZone;expanded:boolean;plots?:PlotStage[]}) {
  const h=hood(id), {x:W,z:H}=plotEdge;
  return <>
    <rect x={-W} y={-H} width={W*2} height={H*2} fill={{grass:'#bcd69a',dry:'#d8caa0',sand:'#ecdcae',paving:'#cfd3b0'}[h.ground??'grass']}/>
    {h.sea&&<rect x={-W} y={seaStart} width={W*2} height={H-seaStart} fill="#7cc3da"/>}
    {h.roads.map((r,i)=>street(r,2.6,'#e9e0cd','k'+i))}
    {h.roads.map((r,i)=>street(r,0,'#ffffff','r'+i))}
    {h.items.filter(i=>lots[i.kind]).map((i,n)=><rect key={'l'+n} x={i.x-i.w/2} y={i.z-i.d/2} width={i.w} height={i.d} rx=".8" fill={lots[i.kind]}/>)}
    {h.items.filter(i=>!lots[i.kind]).map((i,n)=><rect key={'b'+n} x={i.x-i.w/2} y={i.z-i.d/2} width={i.w} height={i.d} rx=".6" fill={i.room?kinds[i.room]??'#8a6fb0':buildingKinds[i.kind]?'#98a5ac':'#7d8f9a'} stroke="#fff" strokeWidth=".3"/>)}
    {lotsOf(id).map(lot=>{const status=plots?.find(item=>item.id===lot.id)?.status??'empty';return <g key={lot.id} data-plot={lot.id} data-status={status}>
      <rect x={lot.x-lot.w/2} y={lot.z-lot.d/2} width={lot.w} height={lot.d} rx=".6" fill={plotFill[status]} stroke="#b08a4f" strokeWidth=".3" strokeDasharray={status==='empty'?'1 .6':undefined}/>
      {expanded&&<text x={lot.x} y={lot.z+.6} textAnchor="middle" fontSize="1.6" fontWeight="700" fill="#22303a" stroke="#f7f6ee" strokeWidth=".5" paintOrder="stroke">{plotWord[status]} {lot.n}</text>}
    </g>;})}
    {h.trees.map((t,n)=><circle key={'t'+n} cx={t.x} cy={t.z} r=".7" fill="#6f9f55" opacity=".7"/>)}
    {expanded&&h.items.filter(i=>i.name&&i.kind!=='lot'&&(i.room||!['shop'].includes(i.kind))).map((i,n)=><text key={'n'+n} x={i.x} y={i.z+.6} textAnchor="middle" fontSize="1.6" fontWeight="700" fill="#22303a" stroke="#f7f6ee" strokeWidth=".5" paintOrder="stroke">{i.name}</text>)}
  </>;
}
/** The whole city: pick a neighbourhood, see what is there and how to get to it. */
export function CityPlan({zone,origin,position,driving,busy,balance,goal,hoods,open,onTravel,onWalk,onWalkTo}:{zone:Zone;origin:HoodZone;position:Point;driving:boolean;busy:boolean;balance?:number;goal?:HoodZone;hoods?:HoodsState;open:(id:HoodZone)=>boolean;onWalkTo:(id:HoodZone)=>void;onTravel:(way:Passage)=>void;onWalk:(point:Point)=>void}) {
  const here=hoodOf(zone,origin), outside=isOutdoor(zone), [chosen,setChosen]=useState<HoodZone>(goal??here), spec=specOf[chosen];
  const jobs=Object.values(workplaces).filter(p=>(isOutdoor(p.zone)?p.zone:portals[p.zone].host)===chosen).map(p=>p.name);
  const gate=gatesOf(here).filter(g=>g.to===chosen).sort((a,b)=>distance(position,a.at)-distance(position,b.at))[0], metro=fareOf('metro',here,chosen), taxi=fareOf('taxi',here,chosen), stop=stationOf(here), atStop=distance(position,stop)<=travelRules.stationReach;
  const lock=hoods?.locks.find(item=>item.hood===chosen), closed=chosen!==here&&!open(chosen), route=chosen!==here&&!closed?walkRoute(here,chosen,open):undefined;
  const poor=(fare:number)=>balance!==undefined&&balance<fare;
  const [marks,setMarks]=useState<PropertyMarks>({});
  useEffect(()=>{const abort=new AbortController();request<PropertyMarks>('property/marks',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted) setMarks(value);}).catch(()=>undefined);return()=>abort.abort();},[]);
  const mark=marks[chosen];
  return <section className="city-plan" aria-label={t('map.cityPlan')}>
    <h3 className="map-title">{t('map.cityPlan')} · {hoodIds.length} mahalle · {growthIds.length} gelişim alanı</h3>
    {hoods&&<div className="growth" aria-label={t('map.growth')}><b>Gelişim: {Object.values(hoods.points).reduce((a,b)=>a+b,0)} puan</b>{(Object.keys(branches) as HoodBranch[]).map(key=><label key={key}>{branches[key]}<meter value={hoods.points[key]} max={branchCaps[key]}/><span>{hoods.points[key]}/{branchCaps[key]}</span></label>)}</div>}
    <div className="city-grid">{[...specs].sort((a,b)=>a.row-b.row||a.col-b.col).map(s=><button key={s.id} aria-pressed={s.id===chosen} aria-label={`${s.name}, ${regions[regionOf(s.id)].name}, ${s.theme}${s.id===here||open(s.id)?'':', kilitli'}`} className={[s.id===here&&'here',s.id!==here&&!open(s.id)&&'locked',s.id===goal&&'goal'].filter(Boolean).join(' ')} style={{background:regions[regionOf(s.id)].color,gridColumn:s.col-Math.min(...columns)+1,gridRow:s.row-Math.min(...rows)+1}} onClick={()=>setChosen(s.id)}><b>{s.name}</b><small>{s.theme}</small>{(marks[s.id]?.mine||marks[s.id]?.sale||marks[s.id]?.rent)?<i className="prop-mark" aria-hidden="true">{marks[s.id].mine?'★':''}{marks[s.id].sale+marks[s.id].rent>0?' ⌂'+(marks[s.id].sale+marks[s.id].rent):''}</i>:null}</button>)}</div>
    <ul className="region-legend" aria-label={t('map.regions')}>{(Object.keys(regions) as (keyof typeof regions)[]).map(id=><li key={id}><i style={{background:regions[id].color}}/>{regions[id].name}</li>)}</ul>
    <div className="city-info">
      <strong>{spec.name}</strong><span className="region-tag">{regions[regionOf(chosen)].name} · {spec.theme}</span><span>{spec.about}</span>
      {spec.growth&&<span>Kentin büyüdüğü yeşil alan: {propertyRules.landPerGrowthArea} arsa. Arsa Mülkler panelinden alınır, inşaat şirketiyle yapılır.</span>}
      {mark&&(mark.mine>0||mark.sale>0||mark.rent>0)&&<span aria-label={t('map.listings')}>Mülk: {mark.mine>0&&`${mark.mine} tanesi senin`}{mark.mine>0&&(mark.sale>0||mark.rent>0)&&' · '}{(mark.sale>0||mark.rent>0)&&`oyuncu ilanı: ${mark.sale} satılık, ${mark.rent} kiralık`}. Belediye ve NPC emlakçı stoğu her zaman açıktır.</span>}
      {jobs.length>0&&<span>İş yerleri: {jobs.join(', ')}</span>}
      {closed?lock&&<><span className="lock-note"><b>Kilitli.</b> Açmak için: {lacks(lock).join(' ve ')||'gelişimini sürdür'}.</span><span>Gereken: {lock.need} puan (sende {lock.points}){lock.branchNeed>0&&` · ${branches[lock.branch]} ${lock.branchNeed} (sende ${lock.branchPoints})`}</span><span>{specialistNote(lock)}</span></>
        :chosen===here?<span>{t('map.here')}</span>:!outside?<span>Yola çıkmak için önce dışarı çık.</span>:driving?<span>Araçla gitmek için yolu izle: mahalle sınırlarında yeşil tabelalar var.</span>:<div className="company-buttons">
        {atStop?<button className="account-primary" disabled={busy||poor(metro)} onClick={()=>onTravel({kind:'metro',to:chosen})}>Metro · ₺ {formatBalance(metro)}</button>
          :<button className="account-secondary" onClick={()=>onWalk(stop)}>Metro durağına yürü</button>}
        <button className="account-secondary" disabled={busy||poor(taxi)} onClick={()=>onTravel({kind:'taxi',to:chosen})}>Taksi · ₺ {formatBalance(taxi)}</button>
        {gate&&<button className="account-secondary" onClick={()=>onWalk(gate.at)}>Sınıra yürü</button>}
        {route&&<button className="account-secondary" onClick={()=>onWalkTo(chosen)}>Yürüyerek git · {route.length} mahalle</button>}
      </div>}
    </div>
  </section>;
}
