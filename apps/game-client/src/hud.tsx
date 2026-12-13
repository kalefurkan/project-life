import {useEffect,useState} from 'react';
import {Icon,type IconName} from './icons';

/** What a logo on the screen unfolds. Only one is open at a time, so the neighbourhood stays in view. */
export type HudSection='menu'|'needs'|'tasks'|'openings'|'map'|'camera';

export function useHud() {
  const [open,setOpen]=useState<HudSection|null>(null);
  useEffect(()=>{
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape') setOpen(null);};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[]);
  return {open,setOpen,toggle:(id:HudSection)=>setOpen(current=>current===id?null:id)};
}

export function HudButton({id,icon,label,hud,badge,alert}:{id:HudSection;icon:IconName;label:string;hud:ReturnType<typeof useHud>;badge?:number;alert?:boolean}) {
  return <button type="button" className="hud-button" aria-label={label} title={label} aria-expanded={hud.open===id} onClick={event=>{event.currentTarget.blur();hud.toggle(id);}}>
    <Icon name={icon}/>{badge?<i className="nav-badge" aria-hidden="true">{badge}</i>:alert?<i className="hud-dot" aria-hidden="true"/>:null}
  </button>;
}
