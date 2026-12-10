import {useCallback,useEffect,useState} from 'react';
import {policeRules} from '@life/game-config';
import type {HoodZone,MiniView,Point,Zone} from '@life/shared';
import {distance,specOf} from '@life/world-system';
import {AccountError,request,submitAccount} from './account';
import {Board} from './mini';
import {flushPresence} from './presence';

type Incident={id:string;hood:HoodZone;kind:string;name:string;how?:string;place:string;point:Point};
export type PoliceState={onDuty:boolean;reviewer:boolean;open:(Incident&{mini:MiniView})|null;incidents:Incident[];
  reports:{id:string;name:string;report:string;officer:string}[];lost:{id:number;item:string;owner:string}[];history:{id:string;name:string;review:string|null}[];nextSlotAt:string};
const errors:Record<string,string>={POLICE_OFF_DUTY:'Önce polis vardiyasını başlat.',WRONG_PLACE:'Olay yerinde (veya karakolda) olmalısın.',INCIDENT_TAKEN:'Bu olaya başka bir polis bakıyor ya da açık bir olayın var.',
  INCIDENT_MISSING:'Olay artık geçerli değil.',MINI_WRONG:'Olay çözülemedi; yeniden dene.',REPORT_LENGTH:`Rapor ${policeRules.report.min}-${policeRules.report.max} karakter olmalı.`,
  POLICE_RANK:'Rapor onaylamak için en az Komiser yardımcısı olmalısın.',REPORT_MISSING:'Rapor bulunamadı.',LOST_MISSING:'Eşya zaten teslim edilmiş.'};
const hoodName=(hood:HoodZone)=>hood==='district'?'Çınar':specOf[hood]?.name??hood;

export function PolicePanel({zone,here,onWalk}:{zone:Zone;here:Point;onWalk:(hood:HoodZone,at:Point)=>void}) {
  const [state,setState]=useState<PoliceState>();
  const [note,setNote]=useState('');
  const [busy,setBusy]=useState(false);
  const [answer,setAnswer]=useState<number[]|null>(null);
  const [report,setReport]=useState('');
  const load=useCallback(()=>request<PoliceState>('police').then(setState).catch(()=>setNote('Polis bilgileri alınamadı.')),[]);
  useEffect(()=>{void load();},[load]);
  async function act(command:object,done:string) {
    if(busy) return;
    setBusy(true);setNote('');
    try {await flushPresence();setState(await submitAccount<PoliceState>('police/action',command));setNote(done);setAnswer(null);setReport('');}
    catch(error) {if(error instanceof AccountError) {setNote(errors[error.code]??'İşlem yapılamadı.');void load();} else setNote('Bağlantı kurulamadı.');}
    finally {setBusy(false);}
  }
  if(!state) return <p role="status">{note||'Yükleniyor…'}</p>;
  const close=(item:Incident)=>zone===item.hood&&distance(here,item.point)<=policeRules.reach;
  return <section className="police-panel" aria-label="Polis görevleri">
    <h3>Devriye ve olaylar</h3>
    {note&&<p role="status">{note}</p>}
    {!state.onDuty&&<p className="account-description">Olayları görmek için vardiyanı başlat.</p>}
    {state.open?<div className="police-open">
      <p><b>{state.open.name}</b> · {hoodName(state.open.hood)}, {state.open.place}</p>
      {!close(state.open)?<button type="button" onClick={()=>onWalk(state.open!.hood,state.open!.point)}>Olay yerine git</button>
        :answer?<><label>Olay raporu<textarea value={report} maxLength={policeRules.report.max} onChange={event=>setReport(event.target.value)} placeholder="Ne oldu, nasıl çözüldü?"/></label>
          <button type="button" disabled={busy||report.trim().length<policeRules.report.min} onClick={()=>act({kind:'solve',incident:state.open!.id,answer,report},'Olay çözüldü, rapor amire gönderildi.')}>Raporu gönder</button></>
        :<Board view={state.open.mini} busy={busy} onAnswer={setAnswer}/>}
    </div>:state.onDuty&&<ul className="police-list">{state.incidents.map(item=><li key={item.id}>
      <span><b>{item.name}</b> · {hoodName(item.hood)}, {item.place}<small>{item.how}</small></span>
      {close(item)?<button type="button" disabled={busy} onClick={()=>act({kind:'claim',incident:item.id},'Olaya müdahale ediyorsun.')}>Müdahale et</button>
        :<button type="button" onClick={()=>onWalk(item.hood,item.point)}>Git</button>}
    </li>)}{!state.incidents.length&&<li>Şu an açık olay yok. Yeni olaylar {new Date(state.nextSlotAt).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})} sularında.</li>}</ul>}
    {state.lost.length>0&&<><h3>Karakoldaki kayıp eşyalar</h3><ul className="police-list">{state.lost.map(item=><li key={item.id}><span>{item.item} · sahibi {item.owner}</span>
      {state.onDuty&&zone==='w_station'&&<button type="button" disabled={busy} onClick={()=>act({kind:'return_lost',item:item.id},'Eşya sahibine teslim edildi.')}>Teslim et</button>}</li>)}</ul></>}
    {state.reviewer&&<><h3>Onay bekleyen raporlar</h3><ul className="police-list">{state.reports.map(item=><li key={item.id}><span><b>{item.name}</b> · {item.officer}<small>{item.report}</small></span>
      <button type="button" disabled={busy} onClick={()=>act({kind:'review',incident:item.id,verdict:'approved'},'Rapor onaylandı.')}>Onayla</button>
      <button type="button" disabled={busy} onClick={()=>act({kind:'review',incident:item.id,verdict:'returned'},'Rapor iade edildi.')}>İade et</button></li>)}
      {!state.reports.length&&<li>Bekleyen rapor yok.</li>}</ul></>}
    {state.history.length>0&&<p className="account-description">Son raporların: {state.history.map(item=>`${item.name} (${item.review==='approved'?'onaylandı':item.review==='returned'?'iade':'bekliyor'})`).join(', ')}</p>}
  </section>;
}
