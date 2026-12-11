import {useCallback,useEffect,useState} from 'react';
import {citationRules,policeRules,violations,type ViolationKind} from '@life/game-config';
import type {HoodZone,MiniView,Point,Zone} from '@life/shared';
import {distance,specOf} from '@life/world-system';
import {AccountError,request,submitAccount} from './account';
import {Board} from './mini';
import {flushPresence} from './presence';

type Incident={id:string;hood:HoodZone;kind:string;name:string;how?:string;place:string;point:Point};
export type PoliceState={onDuty:boolean;reviewer:boolean;open:(Incident&{mini:MiniView})|null;incidents:Incident[];
  reports:{id:string;name:string;report:string;officer:string}[];lost:{id:number;item:string;owner:string}[];history:{id:string;name:string;review:string|null}[];nextSlotAt:string;
  citations:{id:number;kind:ViolationKind;name:string;fine:number;paid:number;status:string;until:string|null;decision:string|null}[];detainedUntil:string|null;
  nearby:{id:string;name:string;proven:ViolationKind[]}[];
  appeals:{id:number;name:string;fine:number;appeal:string;evidence:Record<string,unknown>;officer:string;target:string}[]|null;complainable:{id:string;name:string;messages:number}[]};
const errors:Record<string,string>={POLICE_OFF_DUTY:'Önce polis vardiyasını başlat.',WRONG_PLACE:'Olay yerinde (veya karakolda) olmalısın.',INCIDENT_TAKEN:'Bu olaya başka bir polis bakıyor ya da açık bir olayın var.',
  INCIDENT_MISSING:'Olay artık geçerli değil.',MINI_WRONG:'Olay çözülemedi; yeniden dene.',REPORT_LENGTH:`Rapor ${policeRules.report.min}-${policeRules.report.max} karakter olmalı.`,
  POLICE_RANK:'Bu işlem için rütben yetmiyor.',DETAIN_RANK:'Gözaltı için en az Kıdemli polis olmalısın ve ihlal gözaltı gerektirmeli.',TARGET_FAR:'Kişinin yanında olmalısın.',
  CITE_REPEAT:'Bu kişiye bugün aynı ihlalden ceza yazıldı.',EVIDENCE_MISSING:'Sunucu bu ihlal için kanıt bulamadı.',CITE_SELF:'Kendine ceza yazamazsın.',
  COMPLAINT_EVIDENCE:`Şikâyet için son 10 dakikada bu kişiden en az ${citationRules.complaintMessages} mesaj almış olmalısın.`,COMPLAINT_OPEN:'Bu kişi hakkında açık şikâyetin var.',
  FINE_MISSING:'Ödenecek ceza yok (itirazdaki ceza karar çıkana kadar ödenmez).',APPEAL_LENGTH:`İtiraz ${citationRules.appeal.min}-${citationRules.appeal.max} karakter olmalı.`,
  APPEAL_CLOSED:'Bu cezaya artık itiraz edilemez (3 günlük süre geçti ya da zaten itiraz edildi).',JUDGE_ONLY:'Yalnız hâkim karar verebilir.',DECISION_LENGTH:`Gerekçe ${citationRules.decision.min}-${citationRules.decision.max} karakter olmalı.`,
  JUDGE_INVOLVED:'Tarafı olduğun cezaya karar veremezsin.',APPEAL_MISSING:'Bu itiraz zaten karara bağlanmış.',INSUFFICIENT_FUNDS:'Cüzdanında para yok.',REPORT_MISSING:'Rapor bulunamadı.',LOST_MISSING:'Eşya zaten teslim edilmiş.'};
const money=(minor:number)=>'₺ '+(minor/100).toLocaleString('tr-TR');
async function send<T>(command:object):Promise<{state?:T;note?:string}> {
  try {await flushPresence();return {state:await submitAccount<T>('police/action',command)};}
  catch(error) {return {note:error instanceof AccountError?errors[error.code]??'İşlem yapılamadı.':'Bağlantı kurulamadı.'};}
}
/** Fines, detention and complaints: every player sees this in the profile. */
export function CitationsSection() {
  const [state,setState]=useState<PoliceState>();
  const [note,setNote]=useState('');
  const [writing,setWriting]=useState<{id:number;mode:'appeal'|'upheld'|'cancelled'}|null>(null);
  const load=useCallback(()=>request<PoliceState>('police').then(setState).catch(()=>{}),[]);
  useEffect(()=>{void load();},[load]);
  if(!state) return null;
  const act=async(command:object,done:string)=>{const r=await send<PoliceState>(command);if(r.state) {setState(r.state);setWriting(null);} else void load();setNote(r.note??done);};
  if(!state.citations.length&&!state.complainable.length&&!state.detainedUntil&&!state.appeals?.length) return null;
  return <section className="company-card" aria-label="Cezalar ve şikâyetler">
    <div><strong>Cezalar ve şikâyetler</strong></div>
    {note&&<p role="status">{note}</p>}
    {state.detainedUntil&&<p role="alert">Gözaltındasın: yaklaşık {Math.max(1,Math.ceil((Date.parse(state.detainedUntil)-Date.now())/60000))} dakika (1 oyun saati) çalışamaz ve araç kullanamazsın.</p>}
    {state.citations.map(item=><div className="product-row" key={item.id}><span>{item.name} · {money(item.fine)}{item.paid<item.fine&&item.status!=='cancelled'?` (kalan ${money(item.fine-item.paid)})`:''} · {({active:'geçerli',appealed:'itirazda',upheld:'itiraz reddedildi',cancelled:'iptal edildi'} as Record<string,string>)[item.status]}</span>
      {item.paid<item.fine&&(item.status==='active'||item.status==='upheld')&&<button type="button" onClick={()=>act({kind:'pay_fine',citation:item.id},'Ceza ödendi.')}>Öde</button>}
      {item.status==='active'&&<button type="button" onClick={()=>setWriting({id:item.id,mode:'appeal'})}>İtiraz et</button>}
      {item.decision&&<small>Karar: {item.decision}</small>}
      {writing?.id===item.id&&writing.mode==='appeal'&&<Reason label="İtiraz gerekçen" min={citationRules.appeal.min} max={citationRules.appeal.max} onSend={text=>act({kind:'appeal',citation:item.id,text},'İtirazın hâkime iletildi. 1 gün içinde bakılmazsa sunucu kanıta göre karar verir.')}/>}</div>)}
    {state.appeals&&<><div><strong>Hâkim incelemesi bekleyen itirazlar</strong></div>{state.appeals.map(item=><div className="product-row" key={item.id}>
      <span>{item.name} · {money(item.fine)} · polis {item.officer}, itiraz eden {item.target}<small>İtiraz: {item.appeal}</small><small>Kanıt: {Object.entries(item.evidence).map(([k,v])=>`${k}: ${String(v)}`).join(', ')}</small></span>
      {writing?.id===item.id&&writing.mode!=='appeal'?<Reason label={writing.mode==='upheld'?'Cezayı onaylama gerekçesi':'İptal gerekçesi'} min={citationRules.decision.min} max={citationRules.decision.max}
        onSend={text=>act({kind:'decide',citation:item.id,verdict:writing.mode,text},writing.mode==='upheld'?'Ceza onaylandı.':'Ceza iptal edildi, para iade edildi.')}/>
        :<><button type="button" onClick={()=>setWriting({id:item.id,mode:'upheld'})}>Cezayı onayla</button><button type="button" onClick={()=>setWriting({id:item.id,mode:'cancelled'})}>İptal et</button></>}
    </div>)}{!state.appeals.length&&<p>Bekleyen itiraz yok.</p>}</>}
    {state.complainable.map(item=><div className="product-row" key={item.id}><span>{item.name} son 10 dakikada sana {item.messages} mesaj gönderdi.</span>
      <button type="button" onClick={()=>act({kind:'complain',target:item.id},'Şikâyetin polise iletildi.')}>Şikâyet et</button></div>)}
  </section>;
}
function Reason({label,min,max,onSend}:{label:string;min:number;max:number;onSend:(text:string)=>void}) {
  const [text,setText]=useState('');
  return <div className="police-reason"><label>{label}<textarea value={text} maxLength={max} onChange={event=>setText(event.target.value)}/></label>
    <button type="button" disabled={text.trim().length<min} onClick={()=>onSend(text)}>Gönder</button></div>;
}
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
        :<><strong>{state.open.mini.title}</strong><Board key={state.open.id} view={state.open.mini} busy={busy} onAnswer={setAnswer}/></>}
    </div>:state.onDuty&&<ul className="police-list">{[...state.incidents].sort((a,b)=>Number(b.hood===zone)-Number(a.hood===zone)||(a.hood===zone?distance(here,a.point)-distance(here,b.point):0)).slice(0,6).map(item=><li key={item.id}>
      <span><b>{item.name}</b> · {hoodName(item.hood)}, {item.place}<small>{item.how}</small></span>
      {close(item)?<button type="button" disabled={busy} onClick={()=>act({kind:'claim',incident:item.id},'Olaya müdahale ediyorsun.')}>Müdahale et</button>
        :<button type="button" onClick={()=>onWalk(item.hood,item.point)}>Git</button>}
    </li>)}{!state.incidents.length&&<li>Şu an açık olay yok. Yeni olaylar yaklaşık {Math.max(1,Math.ceil((Date.parse(state.nextSlotAt)-Date.now())/60000))} dakika sonra.</li>}</ul>}
    {state.onDuty&&state.nearby.length>0&&<><h3>Yakındaki kişiler</h3><ul className="police-list">{state.nearby.map(person=><li key={person.id}><span><b>{person.name}</b>
      <small>{person.proven.length?person.proven.map(kind=>violations[kind].name).join(', '):'Kanıtlanmış ihlal yok'}</small></span>
      {person.proven.map(kind=><span key={kind}><button type="button" disabled={busy} onClick={()=>act({kind:'cite',target:person.id,violation:kind},`${violations[kind].name} cezası yazıldı (${money(violations[kind].fineMinor)}).`)}>Ceza yaz · {money(violations[kind].fineMinor)}</button>
        {violations[kind].detain&&<button type="button" disabled={busy} onClick={()=>act({kind:'cite',target:person.id,violation:kind,detain:true},'Ceza yazıldı, kişi gözaltına alındı.')}>Ceza + gözaltı</button>}</span>)}
    </li>)}</ul></>}
    {state.lost.length>0&&<><h3>Karakoldaki kayıp eşyalar</h3><ul className="police-list">{state.lost.map(item=><li key={item.id}><span>{item.item} · sahibi {item.owner}</span>
      {state.onDuty&&zone==='w_station'&&<button type="button" disabled={busy} onClick={()=>act({kind:'return_lost',item:item.id},'Eşya sahibine teslim edildi.')}>Teslim et</button>}</li>)}</ul></>}
    {state.reviewer&&<><h3>Onay bekleyen raporlar</h3><ul className="police-list">{state.reports.map(item=><li key={item.id}><span><b>{item.name}</b> · {item.officer}<small>{item.report}</small></span>
      <button type="button" disabled={busy} onClick={()=>act({kind:'review',incident:item.id,verdict:'approved'},'Rapor onaylandı.')}>Onayla</button>
      <button type="button" disabled={busy} onClick={()=>act({kind:'review',incident:item.id,verdict:'returned'},'Rapor iade edildi.')}>İade et</button></li>)}
      {!state.reports.length&&<li>Bekleyen rapor yok.</li>}</ul></>}
    {state.history.length>0&&<p className="account-description">Son raporların: {state.history.map(item=>`${item.name} (${item.review==='approved'?'onaylandı':item.review==='returned'?'iade':'bekliyor'})`).join(', ')}</p>}
  </section>;
}
