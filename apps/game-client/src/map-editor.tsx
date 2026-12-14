/** §41: the world editor. A plan seen from above; what is drawn here is laid over the code's map when published. */
import {useEffect,useMemo,useRef,useState,type PointerEvent} from 'react';
import {baseMap,buildingKinds,emptyLayer,homeZones,itemId,jobSpots,layerProblems,mapPointKinds,placeableKinds,portals,specOf,workRooms,zoneIds,frontOf,
  type MapItem,type MapLayer,type MapPoint,type MapPointKind} from '@life/world-system';
import type {HoodZone} from '@life/shared';
import {AccountError,request,submitAccount} from './account';

type State={published:MapLayer;draft:MapLayer|null;versions:{version:number;at:string;by:string|null}[]};
type Tool='select'|'building'|'road'|'point'|'hide';
type Picked={list:'add'|'roads'|'points';index:number};
const rooms:Record<string,string>={market:'Market',barber:'Berber',lodging:'Konaklama',office:'Ofis',school:'Okul',university:'Üniversite',police:'Polis Merkezi',jobs:'İş Bulma Merkezi',
  ...Object.fromEntries(Object.entries(workRooms).map(([id,room])=>[id,room.name]))};
const kindNames:Record<string,string>={block:'Kapalı alan (yürünmez)',lot:'Arsa',shop:'Dükkân',mall:'Çarşı',office:'Ofis binası',flats:'Apartman',villa:'Villa',cottage:'Kır evi',warehouse:'Depo',works:'Atölye',
  tower:'Kule',hotel:'Otel',civic:'Kamu binası',clinic:'Klinik',hall:'Salon',faculty:'Fakülte'};
const snap=(value:number)=>Math.round(value*2)/2;
const size=(kind:string)=>{const s=buildingKinds[kind];return s?{w:snap((s.w[0]+s.w[1])/2),d:snap((s.d[0]+s.d[1])/2),h:snap((s.h[0]+s.h[1])/2)}:kind==='lot'?{w:10,d:10,h:0}:{w:4,d:4,h:0};};

export function MapEditor({edit}:{edit:boolean}) {
  const [zone,setZone]=useState<HoodZone>('district'),[state,setState]=useState<State>(),[layer,setLayer]=useState<MapLayer>(emptyLayer()),[dirty,setDirty]=useState(false);
  const [tool,setTool]=useState<Tool>('select'),[kind,setKind]=useState('shop'),[room,setRoom]=useState(''),[label,setLabel]=useState('');
  const [along,setAlong]=useState<'x'|'z'>('x'),[pointKind,setPointKind]=useState<MapPointKind>('npc'),[spot,setSpot]=useState<keyof typeof jobSpots>('square');
  const [picked,setPicked]=useState<Picked>(),[note,setNote]=useState(''),[problems,setProblems]=useState<string[]>([]);
  const dragging=useRef<Picked>(undefined);
  const base=useMemo(()=>baseMap(zone),[zone]);
  const show=(next:State)=>{setState(next);setLayer(next.draft??next.published);setDirty(false);setPicked(undefined);setProblems([]);};
  useEffect(()=>{
    let current=true;setState(undefined);setNote('');
    request<State>(`panel/map/${zone}`).then(next=>{if(current) show(next);}).catch(()=>{if(current) setNote('Harita okunamadı.');});
    return ()=>{current=false;};
  },[zone]);
  const change=(next:MapLayer)=>{if(!edit) return;setLayer(next);setDirty(true);setProblems([]);setNote('');};
  const at=(event:PointerEvent<SVGElement>)=>{
    const svg=(event.currentTarget.ownerSVGElement??event.currentTarget) as SVGSVGElement, point=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return {x:snap(point.x),z:snap(point.y)};
  };
  const place=(event:PointerEvent<SVGSVGElement>)=>{
    if(!edit) return;
    const p=at(event);
    if(tool==='building') {
      const item:MapItem={kind,...p,...size(kind),face:0,...label&&{name:label},...room&&kind!=='block'&&kind!=='lot'&&{room}};
      change({...layer,add:[...layer.add,item]});setPicked({list:'add',index:layer.add.length});
    } else if(tool==='road') {
      change({...layer,roads:[...layer.roads,{...p,length:20,width:5,along}]});setPicked({list:'roads',index:layer.roads.length});
    } else if(tool==='point') {
      // Everything but NPC stops and delivery points exists once, so placing it again moves it.
      const single=pointKind!=='npc'&&pointKind!=='courier';
      const rest=single?layer.points.filter(q=>q.kind!==pointKind||pointKind==='job'&&q.spot!==spot):layer.points;
      const next:MapPoint={kind:pointKind,...p,...pointKind==='job'&&{spot},...pointKind==='courier'&&label&&{name:label}};
      change({...layer,points:[...rest,next]});setPicked({list:'points',index:rest.length});
    } else setPicked(undefined);
  };
  const grab=(target:Picked)=>(event:PointerEvent<SVGElement>)=>{
    if(tool!=='select') return;
    event.stopPropagation();setPicked(target);dragging.current=edit?target:undefined;
    (event.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(event.pointerId);
  };
  const drag=(event:PointerEvent<SVGSVGElement>)=>{
    const held=dragging.current;
    if(!held) return;
    const p=at(event);
    change({...layer,[held.list]:layer[held.list].map((item,index)=>index===held.index?{...item,...p}:item)});
  };
  const chosen=picked&&layer[picked.list][picked.index];
  const patch=(value:object)=>picked&&change({...layer,[picked.list]:layer[picked.list].map((item,index)=>index===picked.index?{...item,...value}:item)});
  const remove=()=>{if(!picked) return;change({...layer,[picked.list]:layer[picked.list].filter((_,index)=>index!==picked.index)});setPicked(undefined);};
  const toggleHidden=(id:string)=>change({...layer,hide:layer.hide.includes(id)?layer.hide.filter(x=>x!==id):[...layer.hide,id]});
  const send=(body:object,done:string)=>submitAccount<State>(`panel/map/${zone}`,body).then(next=>{show(next);setNote(done);}).catch(error=>{
    setNote(error instanceof AccountError&&error.code==='MAP_INVALID'?'Yayınlanamadı; denetime bas.':'İşlem tamamlanamadı.');
  });
  const exportJson=()=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify({zone,layer},null,2)],{type:'application/json'}));
    link.download=`harita-${zone}.json`;link.click();URL.revokeObjectURL(link.href);
  };
  const importJson=async(file:File)=>{
    try {
      const data=JSON.parse(await file.text()) as {layer?:Partial<MapLayer>};
      const next={...emptyLayer(),...data.layer};
      if(![next.add,next.hide,next.roads,next.points].every(Array.isArray)) throw new Error('shape');
      change(next);setNote('İçe aktarıldı; yayınlanmadan oyuna geçmez.');
    } catch {setNote('Dosya okunamadı.');}
  };
  const {edge}=base, view=`${-edge.x} ${-edge.z} ${edge.x*2} ${edge.z*2}`;
  return <section className="map-editor" aria-label="Harita editörü">
    <div className="panel-inline">
      <label>Mahalle<select value={zone} onChange={event=>{if(!dirty||window.confirm('Kaydedilmemiş değişiklikler silinsin mi?')) setZone(event.target.value as HoodZone);}}>
        {zoneIds.map(id=><option key={id} value={id}>{specOf[id].name}</option>)}</select></label>
      <label>Araç<select value={tool} onChange={event=>setTool(event.target.value as Tool)} disabled={!edit}>
        <option value="select">Seç ve sürükle</option><option value="building">Bina / alan koy</option><option value="road">Yol çiz</option><option value="point">Nokta koy</option><option value="hide">Koddaki binayı gizle</option></select></label>
      {tool==='building'&&<>
        <label>Tür<select value={kind} onChange={event=>setKind(event.target.value)}>{placeableKinds().filter(k=>k!=='lot'||specOf[zone].growth).map(k=><option key={k} value={k}>{kindNames[k]??k}</option>)}</select></label>
        <label>Kapısı<select value={room} onChange={event=>setRoom(event.target.value)}><option value="">Kapısız (dekor)</option>
          {Object.keys(portals).filter(id=>!(homeZones as readonly string[]).includes(id)).map(id=><option key={id} value={id}>{rooms[id]??id}</option>)}</select></label>
      </>}
      {tool==='road'&&<label>Yön<select value={along} onChange={event=>setAlong(event.target.value as 'x'|'z')}><option value="x">Doğu–batı</option><option value="z">Kuzey–güney</option></select></label>}
      {tool==='point'&&<label>Nokta<select value={pointKind} onChange={event=>setPointKind(event.target.value as MapPointKind)}>{Object.entries(mapPointKinds).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
      {tool==='point'&&pointKind==='job'&&<label>Alan<select value={spot} onChange={event=>setSpot(event.target.value as keyof typeof jobSpots)}>{Object.entries(jobSpots).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
      {(tool==='building'||tool==='point'&&pointKind==='courier')&&<label>Ad<input value={label} maxLength={40} onChange={event=>setLabel(event.target.value)}/></label>}
    </div>
    <svg className="map-plan" viewBox={view} role="application" aria-label="Harita planı" onPointerDown={place} onPointerMove={drag} onPointerUp={()=>{dragging.current=undefined;}}>
      <defs><pattern id="grid" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M2 0H0V2" fill="none" stroke="#0002" strokeWidth=".06"/></pattern></defs>
      <rect x={-edge.x} y={-edge.z} width={edge.x*2} height={edge.z*2} fill="#cfe0b8"/><rect x={-edge.x} y={-edge.z} width={edge.x*2} height={edge.z*2} fill="url(#grid)"/>
      {base.roads.map((r,i)=><rect key={i} x={r.x-(r.along==='x'?r.length:r.width)/2} y={r.z-(r.along==='x'?r.width:r.length)/2} width={r.along==='x'?r.length:r.width} height={r.along==='x'?r.width:r.length} fill="#8c8a86"/>)}
      {base.trees.map((t,i)=><circle key={i} cx={t.x} cy={t.z} r=".6" fill="#5d8a3f"/>)}
      {base.items.map(item=><rect key={item.id} data-item={item.id} x={item.x-item.w/2} y={item.z-item.d/2} width={item.w} height={item.d}
        fill={layer.hide.includes(item.id)?'none':'lot' in item&&item.lot?'#e8d9a8':'#a7a39b'} stroke={layer.hide.includes(item.id)?'#b5473c':'#6f6b64'} strokeWidth=".25" strokeDasharray={layer.hide.includes(item.id)?'1':undefined}
        onPointerDown={event=>{if(tool==='hide') {event.stopPropagation();toggleHidden(item.id);}}}><title>{item.name}</title></rect>)}
      {layer.roads.map((r,i)=><rect key={i} x={r.x-(r.along==='x'?r.length:r.width)/2} y={r.z-(r.along==='x'?r.width:r.length)/2} width={r.along==='x'?r.length:r.width} height={r.along==='x'?r.width:r.length}
        fill="#6d6a75" stroke={picked?.list==='roads'&&picked.index===i?'#c9461d':'none'} strokeWidth=".5" onPointerDown={grab({list:'roads',index:i})}/>)}
      {base.anchors.map((a,i)=><circle key={i} cx={a.at.x} cy={a.at.z} r=".45" fill="#ffffff" stroke="#35424d" strokeWidth=".15"><title>{a.name}</title></circle>)}
      {layer.add.map((item,i)=><g key={`${itemId(item)}:${i}`} data-added={i} onPointerDown={grab({list:'add',index:i})}>
        <rect x={item.x-item.w/2} y={item.z-item.d/2} width={item.w} height={item.d} fill={item.kind==='block'?'#b5473c66':item.kind==='lot'?'#f0d775':'#2f8f78'} stroke={picked?.list==='add'&&picked.index===i?'#c9461d':'#14493d'} strokeWidth=".35"/>
        {item.room&&<circle cx={frontOf(item).x} cy={frontOf(item).z} r=".7" fill="#1f5fbf"/>}
        {(item.name||item.room)&&<text x={item.x} y={item.z} textAnchor="middle" fontSize="1.6" fill="#fff">{item.name||rooms[item.room!]}</text>}
      </g>)}
      {layer.points.map((p,i)=><g key={i} data-point={p.kind} onPointerDown={grab({list:'points',index:i})}>
        <circle cx={p.x} cy={p.z} r="1" fill="#7650a8" stroke={picked?.list==='points'&&picked.index===i?'#c9461d':'#fff'} strokeWidth=".35"/>
        <title>{p.kind==='job'?jobSpots[p.spot!]:mapPointKinds[p.kind]}</title></g>)}
    </svg>
    <p><small>Kuzey yukarıda, ızgara 2 m, yerleşim yarım metreye oturur. Beyaz noktalar oyunun kullandığı yerlerdir; üstlerine yapı konamaz.</small></p>
    {chosen&&<div className="panel-inline" role="group" aria-label="Seçili nesne">
      <label>X<input type="number" step=".5" value={chosen.x} disabled={!edit} onChange={event=>patch({x:Number(event.target.value)})}/></label>
      <label>Z<input type="number" step=".5" value={chosen.z} disabled={!edit} onChange={event=>patch({z:Number(event.target.value)})}/></label>
      {'w' in chosen&&<>
        <label>En<input type="number" min={1} step=".5" value={chosen.w} disabled={!edit} onChange={event=>patch({w:Number(event.target.value)})}/></label>
        <label>Derinlik<input type="number" min={1} step=".5" value={chosen.d} disabled={!edit} onChange={event=>patch({d:Number(event.target.value)})}/></label>
        <label>Yükseklik<input type="number" min={0} step=".5" value={chosen.h} disabled={!edit} onChange={event=>patch({h:Number(event.target.value)})}/></label>
        <button type="button" disabled={!edit} onClick={()=>patch({face:(chosen.face+1)%4,w:chosen.d,d:chosen.w})}>Döndür</button></>}
      {'length' in chosen&&<label>Uzunluk<input type="number" min={2} value={chosen.length} disabled={!edit} onChange={event=>patch({length:Number(event.target.value)})}/></label>}
      <button type="button" disabled={!edit} onClick={remove}>Sil</button>
    </div>}
    <p className="panel-inline">
      <button type="button" onClick={()=>{const found=layerProblems(zone,layer);setProblems(found);setNote(found.length?'':'Sorun yok.');}}>Denetle</button>
      {edit&&<button type="button" disabled={!state||!dirty} onClick={()=>void send({kind:'save',layer},'Taslak kaydedildi.')}>Taslağı kaydet</button>}
      {edit&&<button type="button" disabled={!state} onClick={()=>void send({kind:'publish',layer},'Yayınlandı.')}>Yayınla</button>}
      <button type="button" onClick={exportJson}>JSON indir</button>
      {edit&&<label>JSON yükle<input type="file" accept="application/json" onChange={event=>{const file=event.target.files?.[0];if(file) void importJson(file);event.target.value='';}}/></label>}
    </p>
    {note&&<p role="status">{note}</p>}
    {problems.length>0&&<ul role="alert">{problems.map(problem=><li key={problem}>{problem}</li>)}</ul>}
    {state&&state.versions.length>0&&<><h3>Sürümler</h3><ul className="panel-switches">{state.versions.map((v,i)=><li key={v.version} className="panel-inline">
      <span>Sürüm {v.version} · {v.at} · {v.by??'—'}{i===0&&' · yayında'}</span>{edit&&i>0&&<button type="button" onClick={()=>void send({kind:'restore',version:v.version},`Sürüm ${v.version} yeniden yayınlandı.`)}>Buna dön</button>}</li>)}
      {edit&&<li><button type="button" onClick={()=>void send({kind:'restore',version:0},'Koddaki haritaya dönüldü.')}>Koddaki haritaya dön</button></li>}</ul></>}
  </section>;
}
