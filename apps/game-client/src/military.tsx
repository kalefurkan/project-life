import {useCallback,useEffect,useState} from 'react';
import {militaryRules} from '@life/game-config';
import type {MiniView,Zone} from '@life/shared';
import {workplaces} from '@life/world-system';
import {AccountError,request,submitAccount} from './account';
import {Board} from './mini';
import {flushPresence} from './presence';

type Duty={id:string;kind:string;name:string;how:string};
export type MilitaryState={onDuty:boolean;canAssign:boolean;atBarracks:boolean;me:{title:string;seniority:number}|null;freeAt:string;nextSlotAt:string;
  board:(Duty&{soldier:string|null;by:string|null;done:boolean})[];subordinates:{id:string;name:string;title:string}[];
  mine:(Duty&{by:string|null;mini:MiniView})|null;history:{id:string;name:string;by:string|null;xp:number}[]};
const errors:Record<string,string>={MILITARY_OFF_DUTY:'Önce asker vardiyasını başlat.',MILITARY_TASK_MISSING:'Bu görev artık geçerli değil.',MILITARY_RANK:'Görev atamak için en az Yüzbaşı olmalısın.',
  MILITARY_TARGET_OFF_DUTY:'Bu asker şu an vardiyada değil.',MILITARY_NOT_JUNIOR:'Yalnız senden alt rütbedekilere görev atayabilirsin.',MILITARY_WAIT_ASSIGN:'Görevler önce üst rütbelerin atamasını bekliyor.',
  MILITARY_BUSY:'Elinde zaten açık bir görev var.',MILITARY_TASK_TAKEN:'Bu görev başkasına verildi.',WRONG_PLACE:'Görevi kışlada yapmalısın.',MINI_WRONG:'Görev tamamlanamadı; yeniden dene.'};
const minutes=(at:string)=>Math.max(0,Math.ceil((Date.parse(at)-Date.now())/60000));

/** §26 barracks duties: the board, assigning to juniors, taking a free duty and solving the one in hand. */
export function MilitaryPanel({zone,onWalk}:{zone:Zone;onWalk:()=>void}) {
  const [state,setState]=useState<MilitaryState>();
  const [note,setNote]=useState('');
  const [busy,setBusy]=useState(false);
  const [answer,setAnswer]=useState<number[]|null>(null);
  const [target,setTarget]=useState('');
  const load=useCallback(()=>request<MilitaryState>('military').then(setState).catch(()=>setNote('Kışla bilgileri alınamadı.')),[]);
  useEffect(()=>{void load();},[load]);
  async function act(command:object,done:string) {
    if(busy) return;
    setBusy(true);setNote('');
    try {await flushPresence();setState(await submitAccount<MilitaryState>('military/action',command));setNote(done);setAnswer(null);}
    catch(error) {if(error instanceof AccountError) {setNote(errors[error.code]??'İşlem yapılamadı.');void load();} else setNote('Bağlantı kurulamadı.');}
    finally {setBusy(false);}
  }
  if(!state) return <p role="status">{note||'Yükleniyor…'}</p>;
  if(!state.onDuty) return <p className="account-description">Görev panosunu görmek için asker vardiyasını başlat.</p>;
  const free=Date.now()>=Date.parse(state.freeAt), here=zone===workplaces.barracks.zone;
  const who=target||state.subordinates[0]?.id;
  return <div className="company-panel police-panel">
    {note&&<p role="status">{note}</p>}
    <p className="account-description">{state.me?.title} · Pano {minutes(state.nextSlotAt)} dakika sonra yenilenir. {free?'Atanmamış görevleri herkes alabilir.':`Atanmamış görevler ${minutes(state.freeAt)} dakika sonra herkese açılır.`}</p>
    {state.mine&&<section className="shift-task" aria-label="Elimdeki görev">
      <strong>{state.mine.name}{state.mine.by?` · ${state.mine.by} atadı`:''}</strong><small>{state.mine.how}</small>
      {here?<><strong>{state.mine.mini.title}</strong><Board key={state.mine.id} view={state.mine.mini} busy={busy} onAnswer={setAnswer}/>
        <button className="account-primary" disabled={busy||!answer} onClick={()=>act({kind:'solve',task:state.mine!.id,answer},`Görev tamamlandı · +${militaryRules.xp} XP`)}>Görevi tamamla</button></>
        :<button className="account-primary" onClick={onWalk}>Kışlaya git</button>}
    </section>}
    {state.canAssign&&<label className="job-shift">Atanacak asker<select value={who??''} onChange={event=>setTarget(event.target.value)} disabled={!state.subordinates.length}>
      {state.subordinates.length?state.subordinates.map(item=><option key={item.id} value={item.id}>{item.name} · {item.title}</option>):<option value="">Vardiyada boşta alt rütbe yok</option>}</select></label>}
    <ul className="police-list" aria-label="Görev panosu">{state.board.map(item=><li key={item.id}>
      <span><strong>{item.name}</strong><small>{item.done?`${item.soldier} tamamladı`:item.soldier?`${item.soldier}${item.by?` (${item.by} atadı)`:''} yapıyor`:item.how}</small></span>
      {!item.soldier&&state.canAssign&&who&&<button type="button" disabled={busy} onClick={()=>act({kind:'assign',task:item.id,target:who},'Görev atandı.')}>Ata</button>}
      {!item.soldier&&!state.mine&&<button type="button" disabled={busy||!free} onClick={()=>act({kind:'take',task:item.id},'Görev sende.')}>Al</button>}
    </li>)}</ul>
    {state.history.length>0&&<><strong>Son görevlerim</strong><ul className="police-list">{state.history.map(item=><li key={item.id}><span>{item.name}{item.by?` · ${item.by} atadı`:''} · +{item.xp} XP</span></li>)}</ul></>}
  </div>;
}
