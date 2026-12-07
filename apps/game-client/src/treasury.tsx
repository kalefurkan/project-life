import {useEffect,useState} from 'react';
import {fiscalRules,localFiscalRules,municipalProjectKinds} from '@life/game-config';
import type {TreasuryState} from '@life/shared';
import {request} from './account';
import {reasons} from './business';

const cash=(minor:number)=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(minor/100);
const percent=(value:number)=>'%'+(value/100).toLocaleString('tr-TR');
const label=(category:string)=>({
  public_wages:'Kamu kaynaklı ücretler',municipal_service:'Belediye hizmetleri ve vardiyaları',
  public_tender:'Diğer kamu ihaleleri',corporate_tax:'Kurumlar vergisi',vehicle_tax:'Araç vergisi',company_licence:'İşletme ruhsat bedeli',
}[category]??municipalProjectKinds[category as keyof typeof municipalProjectKinds]??reasons[category]??category);

export function TreasuryPanel({districts}:{districts:{id:string;name:string}[]}) {
  const [state,setState]=useState<TreasuryState>(), [error,setError]=useState(false);
  useEffect(()=>{
    const abort=new AbortController();
    const load=()=>request<TreasuryState>('government/treasury',{signal:abort.signal})
      .then(value=>{if(!abort.signal.aborted) {setState(value);setError(false);}})
      .catch(()=>{if(!abort.signal.aborted) setError(true);});
    void load();
    const timer=setInterval(load,10_000);
    return ()=>{abort.abort();clearInterval(timer);};
  },[]);
  if(!state) return <p role="status">{error?'Hazine kayıtları alınamadı.':'Hazine kayıtları yükleniyor…'}</p>;
  return <section className="shift-task" aria-label="Kamu hazinesi">
    <strong>Kamu hazinesi · {cash(state.balanceMinor)}</strong>
    <small>Son {state.windowDays} oyun gününün gelir ve giderleri</small>
    {error&&<small role="status">Son güncelleme alınamadı.</small>}
    <details open><summary>Yürürlükteki vergi ve ruhsat oranları</summary>
      <ul className="company-payroll">{state.rates.map(rate=>{
        const rule=fiscalRules[rate.kind as keyof typeof fiscalRules];
        const scope=districts.find(district=>district.id===rate.scope)?.name;
        const range=scope?`${percent(0)}–${percent(localFiscalRules[rate.kind as keyof typeof localFiscalRules])}`
          :`${percent(rule.min)}–${percent(rule.max)}`;
        return <li key={rate.scope+'/'+rate.kind}>{rule.name} · {scope?`${scope} ek oranı`:'Ulusal'} · {percent(rate.basisPoints)} · Sınır {range}
          {rate.kind==='business_licence'&&!scope&&' · sektörün taban bedeline uygulanır'}
          {rate.pending!==null&&` · ${rate.effectiveDay} numaralı oyun gününde ${percent(rate.pending)}`}</li>;
      })}</ul>
    </details>
    {([{name:'Hazine gelirleri',entries:state.receipts},{name:'Kamu harcamaları',entries:state.payments}]).map(({name,entries})=><details key={name} open>
      <summary>{name} · {cash(entries.reduce((total,item)=>total+item.amountMinor,0))}</summary>
      {entries.length?<ul className="company-payroll">{entries.map(item=><li key={item.category}>{label(item.category)} · {cash(item.amountMinor)}</li>)}</ul>
        :<small>Bu dönemde kayıt yok.</small>}
    </details>)}
  </section>;
}
