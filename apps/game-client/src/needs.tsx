import {useEffect,useState} from 'react';
import {coreNeeds,needActivities,needRules,needWarning,needs,type NeedId} from '@life/game-config';
import {activitySpots,distance} from '@life/world-system';
import type {ActivityKind,LifeState,Point,Zone} from '@life/shared';
import type {useLife} from './life';

const all=Object.keys(needs) as NeedId[];
export function nearActivity(zone:Zone,position:Point):ActivityKind|undefined {
  return (Object.keys(activitySpots) as ActivityKind[]).find(kind=>activitySpots[kind].zone===zone&&distance(position,activitySpots[kind])<=activitySpots[kind].reach);
}

function Meter({need,value}:{need:NeedId;value:number}) {
  return <div className={needWarning(need,value)?'need need-warning':'need'}>
    <span>{needs[need]}</span>
    <meter min="0" max="100" value={value} aria-label={needs[need]}/>
    <span>{value}</span>
  </div>;
}

/** Main screen: the three core needs, plus any other need that wants attention. */
export function Needs({state,onOpen}:{state:LifeState;onOpen:()=>void}) {
  const shown=[...coreNeeds,...all.filter(need=>!coreNeeds.includes(need)&&needWarning(need,state[need]))];
  return <div className="needs" aria-label="Karakter ihtiyaçları">
    {shown.map(need=><Meter key={need} need={need} value={state[need]}/>)}
    <button className="mission-open" onClick={onOpen}>Tüm ihtiyaçlar</button>
  </div>;
}

const effectText=(effects:Partial<Record<NeedId,number>>)=>(Object.entries(effects) as [NeedId,number][])
  .map(([need,value])=>`${needs[need]} ${value>0?'+':'−'}${Math.abs(value)}`).join(' · ');

export function NeedsPanel({life,near,zone,onWalk}:{life:ReturnType<typeof useLife>;near?:ActivityKind;zone:Zone;onWalk:(kind:ActivityKind)=>void}) {
  const {state,error,busy}=life;
  const [now,setNow]=useState(Date.now);
  const readyAt=state?.activity?.readyAt;
  useEffect(()=>{
    if(!readyAt) return;
    setNow(Date.now());
    const timer=window.setInterval(()=>setNow(Date.now()),250);
    return ()=>window.clearInterval(timer);
  },[readyAt]);
  if(!state) return <p role="status" className="account-description">İhtiyaçlar için Hesap menüsünden bir karakter oluştur.</p>;
  const open=state.activity;
  const seconds=open?Math.max(0,Math.ceil((Date.parse(open.readyAt)-now)/1000)):0;
  return <div className="company-panel needs-panel">
    <div className="needs-all">{all.map(need=><Meter key={need} need={need} value={state[need]}/>)}</div>
    <p className="account-description">Oyunda değilken ihtiyaçların değişmez. Oyundayken yavaşça azalır ve zamanla {needRules.time.floor} altına inmez. Stresin düşük olması iyidir.</p>
    {open&&<section className="shift-task" aria-label="Süren faaliyet">
      <strong>{needActivities[open.kind].name}</strong>
      <div className="company-buttons">
        <button className="account-primary" disabled={busy||seconds>0||near!==open.kind} onClick={()=>life.activity({kind:'finish',id:open.id})}>
          {seconds>0?`${seconds} sn`:near!==open.kind?'Yerine dön':'Tamamla'}</button>
        <button className="account-secondary" disabled={busy} onClick={()=>life.activity({kind:'cancel',id:open.id})}>Vazgeç</button>
      </div>
    </section>}
    <h3>Faaliyetler</h3>
    {(Object.keys(needActivities) as ActivityKind[]).map(kind=>{
      const rule=needActivities[kind], here=near===kind;
      return <div className="product-row" key={kind}>
        <div><strong>{rule.name}</strong><small>{rule.place} · {effectText(rule.effects)}</small></div>
        {here?<button className="account-primary" disabled={busy||Boolean(open)} onClick={()=>life.activity({kind:'start',activity:kind})}>Başla</button>
          :<button className="account-secondary" aria-label={`${rule.place} konumuna yürü`} disabled={zone!==activitySpots[kind].zone&&zone!=='district'} onClick={()=>onWalk(kind)}>Yürü</button>}
      </div>;
    })}
    <p className="account-description">Yemek ve içecek marketten, arkadaşlarla yazışmak sosyalliği biraz artırır. Art arda çalışmak stresi daha çok yükseltir.</p>
    {error&&<p className="account-error" role="alert">{error}</p>}
  </div>;
}
