import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {skills,type SkillId} from '@life/game-config';
import {branches,hoodIds,lockOf,noGrowth,specOf} from '@life/world-system';
import type {HoodLock,HoodsState,HoodZone} from '@life/shared';
import {request} from './account';

/** Guests have no record, so only the neighbourhood they start in is open. */
function guestHoods(home:HoodZone):HoodsState {
  const locks=hoodIds.map(id=>lockOf(home,id,noGrowth));
  return {home,open:locks.filter(lock=>lock.open).map(lock=>lock.hood),points:{xp:0,wealth:0,education:0,career:0,quests:0},locks};
}
/** What a closed neighbourhood still needs, in short Turkish phrases. */
export function lacks(lock:HoodLock) {
  return [...lock.points<lock.need?[`${lock.need-lock.points} gelişim puanı`]:[],...lock.branchPoints<lock.branchNeed?[`${lock.branchNeed-lock.branchPoints} ${branches[lock.branch].toLocaleLowerCase('tr')} puanı`]:[]];
}
export const specialistNote=(lock:HoodLock)=>lock.specialist?'Uzmanlığın sayesinde bu mahalle sana daha az puanla açılır.':`${skills[lock.skill as SkillId].name} becerisi 3. seviyede ya da burada çalışan biri için daha kolay açılır.`;

export function useHoods(characterId:string|undefined,revision:number|undefined,onOpened:(names:string)=>void) {
  const [loaded,setLoaded]=useState<HoodsState>();
  const known=useRef<HoodZone[]|undefined>(undefined), tell=useRef(onOpened);
  tell.current=onOpened;
  const load=useCallback((signal?:AbortSignal)=>request<HoodsState>('hoods',{signal}).then(next=>{
    if(signal?.aborted) return;
    const fresh=known.current?next.open.filter(id=>!known.current!.includes(id)):[];
    known.current=next.open;setLoaded(next);
    if(fresh.length) tell.current(fresh.map(id=>specOf[id].name).join(', '));
  }).catch(()=>undefined),[]);
  useEffect(()=>{
    if(!characterId) return;
    const abort=new AbortController();
    void load(abort.signal);
    // Lessons, duties and promotions do not all change the life record, so the map also looks by itself.
    const timer=window.setInterval(()=>void load(abort.signal),30_000);
    return ()=>{abort.abort();window.clearInterval(timer);};
  },[characterId,revision,load]);
  const guest=useMemo(()=>guestHoods('district'),[]);
  const state=characterId?loaded:guest;
  const open=(id:HoodZone)=>Boolean(specOf[id]?.growth)||(state?.open.includes(id)??false);
  const lock=(id:HoodZone)=>state?.locks.find(item=>item.hood===id);
  const note=(id:HoodZone)=>{const item=lock(id), list=item?lacks(item):[];return !item?'Kilitli':list.length?`Kilitli · ${list.join(', ')}`:'Kilitli';};
  return {state,open,lock,note,load};
}
