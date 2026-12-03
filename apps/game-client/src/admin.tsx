import {useEffect,useState} from 'react';
import type {GameCalendar} from '@life/shared';
import {request,submitAccount} from './account';

/** The manager's part of the account window. Other accounts get no answer from the server and see nothing. */
export function AdminPanel() {
  const [calendar,setCalendar]=useState<GameCalendar>();
  const [minutes,setMinutes]=useState('');
  const [paused,setPaused]=useState(false);
  const [note,setNote]=useState('');
  const show=(value:GameCalendar)=>{setCalendar(value);setMinutes(String(value.minutesPerDay));setPaused(value.paused);};
  useEffect(()=>{
    const abort=new AbortController();
    request<GameCalendar>('admin/calendar',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted) show(value);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[]);
  if(!calendar) return null;
  const value=Number(minutes), valid=value>=10&&value<=1440;
  return <section className="shift-task admin" aria-label="Yönetim paneli">
    <strong>Yönetim paneli · Oyun zamanı</strong>
    <label>Bir oyun günü kaç gerçek dakika?<input type="number" min={10} max={1440} value={minutes} onChange={event=>setMinutes(event.target.value)}/></label>
    <small>{valid?`8 oyun saati = ${(value/3).toLocaleString('tr-TR',{maximumFractionDigits:1})} gerçek dakika`:'10 ile 1440 arasında bir sayı yaz.'}</small>
    <label className="admin-check"><input type="checkbox" checked={paused} onChange={event=>setPaused(event.target.checked)}/> Zamanı durdur</label>
    <button type="button" className="account-primary" disabled={!valid} onClick={()=>submitAccount<GameCalendar>('admin/calendar',{minutesPerDay:value,paused}).then(next=>{show(next);setNote('Kaydedildi.');}).catch(()=>setNote('Kaydedilemedi.'))}>Kaydet</button>
    {note&&<small role="status">{note}</small>}
  </section>;
}
