import {isOutdoor} from '@life/world-system';
import {useCallback,useEffect,useState} from 'react';
import {campuses,courses,documentKinds,documentNames,educationRules,futureGates,institutions,missing,openGates,professionGates,opens,skills,type CampusId,type SkillId} from '@life/game-config';
import type {EducationCommand,EducationState,Zone} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {formatBalance} from './life';
import {flushPresence} from './presence';
import {t as tt} from './i18n';

export function useEducation(characterId:string|undefined,revision:number|undefined,open:boolean,onChange:()=>void) {
  const [state,setState]=useState<EducationState>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=useCallback((signal?:AbortSignal)=>request<EducationState>('education',{signal}).then(next=>{if(!signal?.aborted) setState(next);}).catch(()=>{
    if(!signal?.aborted) setError('Eğitim bilgileri alınamadı.');
  }),[]);
  useEffect(()=>{
    if(!characterId) return;
    const abort=new AbortController();
    void load(abort.signal);
    return ()=>abort.abort();
  },[characterId,load,open?revision:0,open]);
  async function act(command:EducationCommand):Promise<string> {
    if(busy) return 'Önce süren işlemi bitir.';
    setBusy(true);setError('');
    try {
      await flushPresence();
      setState(await submitAccount<EducationState>('education/action',command));
      onChange();
      return '';
    } catch(failure) {
      const message=failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.';
      setError(message);
      await load();
      return message;
    } finally {setBusy(false);}
  }
  return {state,error,busy,act};
}
const isCampus=(zone:Zone):zone is CampusId=>zone in campuses;
const gains=(id:string)=>(Object.entries(courses[id].gains) as [SkillId,number][]).map(([skill,xp])=>`${skills[skill].name} +${xp}`).join(' · ');

export function EducationPanel({data,zone,age,onWalk,onSit,onStarted}:{data:ReturnType<typeof useEducation>;zone:Zone;age:number;onWalk:(campus:CampusId)=>void;onSit:()=>void;onStarted:()=>void}) {
  const {state,error,busy,act}=data;
  const [chosen,setChosen]=useState<string>();
  const [answers,setAnswers]=useState<number[]>([]);
  const [now,setNow]=useState(Date.now);
  const readyAt=state?.lesson?.readyAt, examId=state?.exam?.id;
  useEffect(()=>{
    if(!readyAt) return;
    setNow(Date.now());
    const timer=window.setInterval(()=>setNow(Date.now()),250);
    return ()=>window.clearInterval(timer);
  },[readyAt]);
  useEffect(()=>setAnswers([]),[examId]);
  // What was just studied stays on screen when the lesson or exam ends.
  const current=state?.lesson?.course??state?.exam?.course;
  useEffect(()=>{if(current) setChosen(current);},[current]);
  if(!state) return error?<p className="account-error" role="alert">{error}</p>:<p role="status" className="account-description">Eğitimler yükleniyor…</p>;
  const owned=state.documents.map(item=>item.id);
  const visible=Object.keys(courses).filter(id=>!isCampus(zone)||institutions[courses[id].institution].campus===zone);
  const active=Object.keys(courses).find(id=>state.courses[id]?.enrolled&&visible.includes(id));
  // An open lesson or exam always comes first, so it can be finished or left from anywhere.
  const id=state.lesson?.course??state.exam?.course??(chosen&&visible.includes(chosen)?chosen:active??visible[0]);
  const course=courses[id], mine=state.courses[id], campus=institutions[course.institution].campus as CampusId, here=zone===campus;
  const done=owned.includes(id), lacking=missing(course.needs,owned,state.experience), young=age<course.minAge;
  const finished=Boolean(mine&&mine.lessons>=course.lessons&&!mine.failed);
  const seconds=state.lesson?Math.max(0,Math.ceil((Date.parse(state.lesson.readyAt)-now)/1000)):0;
  const exam=state.exam;
  const walk=<button className="account-secondary" disabled={!isOutdoor(zone)} onClick={()=>onWalk(campus)}>{campuses[campus].name} binasına yürü</button>;
  const open=opens(id,[...openGates,...professionGates]), later=opens(id,futureGates);
  return <div className="company-panel skills-panel">
    {exam?<section className="shift-task" aria-label={tt('sc549af8')}>
      <strong>{course.name} sınavı</strong>
      <small>{educationRules.examQuestions} sorudan en az {educationRules.passMark} doğru gerekir.</small>
      {exam.questions.map((question,index)=><fieldset className="exam-question" key={index}>
        <legend>{index+1}. {question.text}</legend>
        {question.choices.map((choice,value)=><label key={choice}><input type="radio" name={`q${index}`} checked={answers[index]===value} onChange={()=>setAnswers(list=>{const next=[...list];next[index]=value;return next;})}/><span>{choice}</span></label>)}
      </fieldset>)}
      {here?<button className="account-primary" disabled={busy||exam.questions.some((_,index)=>answers[index]===undefined)} onClick={()=>act({kind:'submit_exam',id:exam.id,answers})}>Sınavı bitir</button>:walk}
    </section>:<section className="shift-task" aria-label={tt('s300674e')}>
      <strong>{course.name}</strong>
      <small>{institutions[course.institution].name} · {campuses[campus].name}</small>
      <small>Sonunda alınan belge: {course.document.name} ({documentKinds[course.document.kind].toLocaleLowerCase('tr')})</small>
      <small>{course.lessons} ders · oyun gününde en fazla {course.perDay} ders · {course.feeMinor?`₺ ${formatBalance(course.feeMinor)}`:'Ücretsiz'} · en az {course.minAge} yaş</small>
      <small>Kazanım: {gains(id)}. Bu becerilerde kendi kendine çalışma sınırı {educationRules.studyLimitWithDocument}. seviyeye çıkar.</small>
      {open.length>0&&<small>Şimdi açtıkları: {open.join(', ')}</small>}
      {later.length>0&&<small>Seçim ve atama geldiğinde gerekecek: {later.join(', ')}</small>}
      {lacking.length>0&&!done&&!mine&&<small role="status">Önce gerekli: {lacking.join(' · ')}</small>}
      {young&&!done&&!mine&&<small role="status">{course.minAge} yaşında açılır.</small>}
      {state.lastExam?.course===id&&<small role="status">Son sınav: {state.lastExam.score}/{educationRules.examQuestions} doğru. {state.lastExam.passed?'Geçtin.':'Bir ders daha alıp yeniden dene.'}</small>}
      {mine&&!done&&<><progress aria-label={tt('s5d4835a')} value={mine.lessons} max={course.lessons}/><small>{mine.lessons}/{course.lessons} ders · bugün {mine.today}/{course.perDay}</small></>}
      {mine&&mine.notes.length>0&&<ul className="lesson-notes" aria-label={tt('s3ab58dc')}>{mine.notes.map(note=><li key={note}>{note}</li>)}</ul>}
      {done?<small role="status">{tt('sec4f776')}</small>
        :state.lesson?<div className="company-buttons">
          <button className="account-primary" disabled={busy||seconds>0||!here} onClick={()=>act({kind:'finish_lesson',id:state.lesson!.id})}>{!here?'Dersliğe dön':seconds>0?`${seconds} sn`:'Dersi bitir'}</button>
          <button className="account-secondary" disabled={busy} onClick={()=>act({kind:'cancel_lesson',id:state.lesson!.id})}>Dersten çık</button>
        </div>
        :!here?walk
        :!mine?<button className="account-primary" disabled={busy||young||lacking.length>0} onClick={()=>act({kind:'enroll',course:id})}>Kaydol · {course.feeMinor?`₺ ${formatBalance(course.feeMinor)}`:'Ücretsiz'}</button>
        :finished?<button className="account-primary" disabled={busy} onClick={()=>act({kind:'start_exam',course:id})}>Sınava gir</button>
        :<button className="account-primary" disabled={busy||mine.today>=course.perDay} onClick={async()=>{onSit();if(!await act({kind:'start_lesson',course:id})) onStarted();}}>{mine.today>=course.perDay?'Bugünkü dersler bitti':`Derse başla · ${educationRules.lessonSeconds} sn · ${educationRules.energy} enerji`}</button>}
    </section>}
    {error&&<p className="account-error" role="alert">{error}</p>}

    {(Object.keys(institutions) as (keyof typeof institutions)[]).map(key=>{
      const list=visible.filter(entry=>courses[entry].institution===key);
      return list.length>0&&<section key={key} aria-label={institutions[key].name}>
        <h3>{institutions[key].name}</h3>
        {list.map(entry=>{
          const item=courses[entry], own=state.courses[entry], blocked=missing(item.needs,owned,state.experience).length>0||age<item.minAge;
          return <div className="product-row" key={entry}>
            <div><strong>{item.name}</strong><small>{owned.includes(entry)?'Tamamlandı':own?`${own.lessons}/${item.lessons} ders`:blocked?'Koşulları henüz tamam değil':`${documentKinds[item.document.kind]} · ${item.feeMinor?`₺ ${formatBalance(item.feeMinor)}`:'Ücretsiz'}`}</small></div>
            <button className="account-secondary" aria-pressed={id===entry} aria-label={`${item.name} ayrıntıları`} disabled={Boolean(state.lesson||exam)} onClick={event=>{setChosen(entry);event.currentTarget.closest('dialog')?.scrollTo({top:0});}}>Aç</button>
          </div>;
        })}
      </section>;
    })}

    <h3>{tt('s60d8c98')}</h3>
    <ul className="company-payroll" aria-label={tt('s60d8c98')}>{state.documents.map(item=><li key={item.id}>{documentNames[item.id]??item.id}{item.score!==null&&` · sınav ${item.score}/${educationRules.examQuestions}`} · {new Date(item.earnedAt).toLocaleDateString('tr-TR')}</li>)}</ul>

    <h3>{tt('s9f6e53d')}</h3>
    <ul className="company-payroll" aria-label={tt('seab3de9')}>{[...openGates,...professionGates].map(gate=>{
      const lack=missing(gate,owned,state.experience);
      return <li key={gate.name}>{gate.name} · {gate.by==='experience'?'deneyim':documentKinds[gate.by].toLocaleLowerCase('tr')} · {lack.length?`Gerekli: ${lack.join(' · ')}`:'Belge tamam'}</li>;
    })}</ul>
    <h3>{tt('s5a4974f')}</h3>
    <ul className="company-payroll" aria-label={tt('s6b17e8f')}>{futureGates.map(gate=>{
      const lack=missing(gate,owned,state.experience);
      return <li key={gate.name}>{gate.name} · {lack.length?`Gerekecek: ${lack.join(' · ')}`:'Belgen hazır'}</li>;
    })}</ul>
  </div>;
}
