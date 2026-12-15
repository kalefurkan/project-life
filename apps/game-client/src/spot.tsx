import {useEffect,useRef,useState,type RefObject} from 'react';
import type {Controls} from './scene-state';
import {t as tt} from './i18n';

/** Something that takes time: what it is, when it is done, and whether the character is where it happens. */
export type Timed={id:string;label:string;readyAt:string;seconds:number;here:boolean;busy:boolean;finish:()=>Promise<string>;cancel?:()=>Promise<string>;done:string|(()=>string)};
export type SpotPlace=Omit<NonNullable<Controls['anchor']>,'element'>;

/** A bar above the place of a running job: it counts down and the job ends by itself. */
export function Spot({controls,place,task,note,onNote}:{controls:RefObject<Controls>;place?:SpotPlace;task?:Timed; note:string;onNote:(text:string)=>void}) {
  const box=useRef<HTMLDivElement>(null);
  const [now,setNow]=useState(Date.now);
  const latest=useRef(task);latest.current=task;
  const tried=useRef(0), working=useRef(false);
  useEffect(()=>{
    controls.current.anchor=box.current&&place?{...place,follow:Boolean(task),element:box.current}:undefined;
  });
  useEffect(()=>()=>{controls.current.anchor=undefined;},[controls]);
  useEffect(()=>{
    if(!note) return;
    const timer=window.setTimeout(()=>onNote(''),3500);
    return ()=>window.clearTimeout(timer);
  },[note,onNote]);
  useEffect(()=>{
    if(!task?.id) return;
    tried.current=0;
    const tick=()=>{
      setNow(Date.now());
      const open=latest.current;
      if(!open||!open.here||open.busy||working.current||Date.now()<Date.parse(open.readyAt)+80||Date.now()-tried.current<1500) return;
      tried.current=Date.now();working.current=true;
      void open.finish().then(problem=>onNote(problem||(typeof open.done==='string'?open.done:open.done()))).finally(()=>{working.current=false;});
    };
    tick();
    const timer=window.setInterval(tick,100);
    return ()=>window.clearInterval(timer);
  },[task?.id,onNote]);
  const left=task?Math.max(0,Date.parse(task.readyAt)-now):0;
  return <>
    <div ref={box} className="spot" hidden>
      {task?<div className="spot-card" role="group" aria-label={tt('sed21440')}>
        <strong>{task.label}</strong>
        <i className="spot-bar" role="progressbar" aria-label={task.label} aria-valuemin={0} aria-valuemax={task.seconds} aria-valuenow={Math.round(task.seconds-left/1000)}>
          <b style={{width:`${Math.min(100,100-left/task.seconds/10)}%`}}/></i>
        <span>{left>0?`${Math.ceil(left/1000)} sn kaldı`:task.here?'Tamamlanıyor…':'Bitirmek için yerine dön'}</span>
        {task.cancel&&<button disabled={task.busy} onClick={()=>void task.cancel!().then(onNote)}>Vazgeç</button>}
      </div>:null}
    </div>
    {note&&<p className="spot-note" role="status">{note}</p>}
  </>;
}
