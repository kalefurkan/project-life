import {useEffect,useLayoutEffect,useRef,type RefObject} from 'react';
import type {Point,Zone} from '@life/shared';
import {distance} from '@life/world-system';
import type {Controls} from './scene-state';

export type Option={id:string;label:string;aria?:string;disabled?:boolean;run:()=>void};
/** Something in the world that can be used. `at` is where the button floats, `stand` where the character must be. */
export type Hotspot={id:string;title?:string;at?:Point;y?:number;stand?:Point;reach?:number;guide?:boolean;options:Option[]};

const inReach=(spot:Hotspot,position:Point)=>!spot.stand||distance(position,spot.stand)<=(spot.reach??.9);

/** Buttons over things. Using a far one walks there first; E uses the closest one. */
export function Hotspots({controls,zone,position,spots}:{controls:RefObject<Controls>;zone:Zone;position:Point;spots:Hotspot[]}) {
  const goal=useRef<{spot:string;option?:string}|undefined>(undefined);
  const latest=useRef({spots,position});latest.current={spots,position};
  function use(spot:Hotspot,option?:Option) {
    goal.current=undefined;
    const here=controls.current.pose?.().position??position;
    if(inReach(spot,here)) {if(option&&!option.disabled) option.run();return;}
    goal.current={spot:spot.id,option:option?.id};
    controls.current.navigate=spot.stand;
  }
  useEffect(()=>{
    const wanted=goal.current, spot=wanted&&spots.find(item=>item.id===wanted.spot);
    if(!wanted||!spot?.stand||distance(position,spot.stand)>Math.min(.35,spot.reach??.35)) return;
    goal.current=undefined;
    const option=spot.options.find(item=>item.id===wanted.option);
    if(option&&!option.disabled) option.run();
  },[position,spots]);
  useEffect(()=>{
    const world=controls.current;
    world.onAct=()=>{
      const {spots:list,position:at}=latest.current;
      const spot=list.filter(item=>item.stand&&item.options.length&&!item.options.every(option=>option.disabled))
        .sort((a,b)=>distance(at,a.stand!)-distance(at,b.stand!)).find(item=>!item.guide||inReach(item,at));
      if(!spot) return false;
      if(spot.options.length===1) use(spot,spot.options[0]);
      else if(inReach(spot,at)) document.querySelector<HTMLElement>(`[data-spot="${spot.id}"] button:enabled`)?.focus();
      else use(spot);
      return true;
    };
    return ()=>{world.onAct=undefined;};
  },[controls]);
  // Steering by hand drops the errand.
  useEffect(()=>{controls.current.dropErrand=()=>{goal.current=undefined;};},[controls]);
  return <>{spots.map(spot=>{
    const near=inReach(spot,position), single=spot.options.length===1;
    return <Place key={spot.id} controls={controls} zone={zone} spot={spot} near={near}>
      {spot.title&&(near||single||!spot.options.length)&&<span className="hot-title">{spot.title}</span>}
      {single||near?spot.options.map(option=><button key={option.id} aria-label={option.aria} disabled={option.disabled} onClick={event=>{event.currentTarget.blur();use(spot,option);}}>{option.label}</button>)
        :spot.options.length>0&&<button className="hot-far" onClick={event=>{event.currentTarget.blur();use(spot);}}>{spot.title}</button>}
    </Place>;
  })}</>;
}

function Place({controls,zone,spot,near,children}:{controls:RefObject<Controls>;zone:Zone;spot:Hotspot;near:boolean;children:React.ReactNode}) {
  const box=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    (controls.current.hotspots??=new Map()).set(spot.id,{element:box.current!,zone,x:spot.at?.x,z:spot.at?.z,y:spot.y??2,guide:spot.guide});
  });
  useEffect(()=>()=>{controls.current.hotspots?.delete(spot.id);},[controls,spot.id]);
  return <div ref={box} className="hot" data-spot={spot.id} data-near={near} hidden>{children}</div>;
}
