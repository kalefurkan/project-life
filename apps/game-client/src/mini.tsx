import {useEffect,useState} from 'react';
import {professions,shiftRules} from '@life/game-config';
import type {DutyState,MiniView} from '@life/shared';
import type {useWork} from './work';

/** A mini task. The server made the question and checks the answer; this only collects it. */
export function MiniPanel({work,duty,onDone}:{work:ReturnType<typeof useWork>;duty:DutyState;onDone:(note:string)=>void}) {
  const view=duty.mini, left=shiftRules.tries-duty.tries;
  async function answer(list:number[]) {
    const problem=await work.act({kind:'do_step',id:duty.id,step:duty.step,answer:list});
    if(problem) return;
    const now=work.latest();
    if(!now) return;
    if(now.duty?.id===duty.id&&now.duty.step===duty.step) return;
    if(!now.shift) onDone('Vardiya inceleme için kapandı. Çalıştığın süre ödendi.');
    else if(now.duty) onDone('Doğru! Sıradaki adıma geç.');
    else onDone(now.lastDuty?.id===duty.id&&now.lastDuty.passed?`Görev tamamlandı · +${now.lastDuty.xp} XP`:'Görev olmadı. Kısa bir moladan sonra yenisini al.');
  }
  if(!view) return <p role="status" className="account-description">Görev hazırlanıyor…</p>;
  return <div className="mini" data-mini={view.type}>
    <p className="account-description">{professions[duty.profession].duties[duty.task].steps[duty.step].label}</p>
    <strong>{view.title}</strong>
    <small role="status">{duty.tries>0?`Yanlış oldu. Yeni soru geldi. Kalan hak: ${left}`:`Hak: ${left}`}</small>
    <Board key={JSON.stringify(view)+duty.tries} view={view} busy={work.busy} onAnswer={answer}/>
    {work.error&&<p className="account-error" role="alert">{work.error}</p>}
  </div>;
}
export function Board({view,busy,onAnswer}:{view:MiniView;busy:boolean;onAnswer:(list:number[])=>void}) {
  const [given,setGiven]=useState<number[]>([]);
  const [hidden,setHidden]=useState(false);
  useEffect(()=>{
    if(view.type!=='grid'||view.mode!=='copy') return;
    const timer=window.setTimeout(()=>setHidden(true),2600);
    return ()=>window.clearTimeout(timer);
  },[view]);
  const add=(value:number,total:number)=>{const next=[...given,value];setGiven(next);if(next.length===total) onAnswer(next);};
  if(view.type==='pick') {
    const round=view.rounds[given.length];
    if(!round) return <p role="status">Kontrol ediliyor…</p>;
    return <div className="mini-pick"><small>{given.length+1}/{view.rounds.length}</small><p className="mini-text">{round.text}</p>
      <div className={round.code?'mini-code':'mini-options'}>{round.options.map((option,i)=><button key={i} className="account-secondary" disabled={busy} onClick={()=>add(i,view.rounds.length)}>{option}</button>)}</div></div>;
  }
  if(view.type==='order') return <div>
    <ol className="mini-order">{given.map(i=><li key={i}>{view.items[i]}</li>)}</ol>
    <div className="mini-options">{view.items.map((item,i)=>!given.includes(i)&&<button key={i} className="account-secondary" disabled={busy} onClick={()=>add(i,view.items.length)}>{item}</button>)}</div>
    <button className="account-secondary" disabled={busy||!given.length} onClick={()=>setGiven([])}>Baştan sırala</button>
  </div>;
  if(view.type==='cash') return <div>
    <p className="mini-text" role="status">Hazırlanan: ₺ {given.reduce((a,b)=>a+b,0)}</p>
    <div className="mini-options">{view.notes.map(note=><button key={note} className="account-secondary" disabled={busy||given.length>=40} onClick={()=>setGiven([...given,note])}>₺ {note}</button>)}</div>
    <div className="company-buttons"><button className="account-secondary" disabled={busy||!given.length} onClick={()=>setGiven([])}>Temizle</button>
      <button className="account-primary" disabled={busy||!given.length} onClick={()=>onAnswer(given)}>Ver</button></div>
  </div>;
  const shown=view.mode==='copy'&&!hidden, locked=busy||shown;
  return <div>
    {view.mode==='copy'&&<small role="status">{shown?'Deseni aklında tut…':`Seçilen: ${given.length}/${view.cells.length}`}</small>}
    <div className="mini-grid" data-labels={Boolean(view.rows)} style={{gridTemplateColumns:`${view.rows?'minmax(64px,auto) ':''}repeat(${view.size},1fr)`}}>
      {view.cols&&<><span/>{view.cols.map(col=><span key={col}>No: {col}</span>)}</>}
      {Array.from({length:view.size*view.size},(_,i)=>{
        const order=view.cells.indexOf(i), done=given.includes(i), lit=shown?order>=0:done;
        return [view.rows&&i%view.size===0&&<span key={'r'+i}>{view.rows[i/view.size]}</span>,
          <button key={i} data-lit={lit} disabled={locked} aria-label={view.rows?`${view.rows[Math.floor(i/view.size)]} No: ${view.cols![i%view.size]}`:`Kare ${i+1}${view.mode==='path'&&order>=0?`, sıra ${order+1}`:''}`}
            onClick={()=>{if(view.mode==='find') onAnswer([i]);else if(!done) add(i,view.cells.length);else if(view.mode==='copy') setGiven(given.filter(item=>item!==i));}}>{view.mode==='path'&&order>=0?order+1:view.rows?'⌂':''}</button>];
      })}
    </div>
    {view.mode!=='find'&&<button className="account-secondary" disabled={locked||!given.length} onClick={()=>setGiven([])}>Baştan başla</button>}
  </div>;
}
