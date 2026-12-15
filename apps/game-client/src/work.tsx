import {useCallback,useEffect,useRef,useState} from 'react';
import {contractStatuses,shiftOf,shiftRules,shiftsOf,authorities,documentNames,equipment,professionClasses,professionGroups,militaryRetirement,onTrack,professionRules,professions,skills,uniforms,workHours,workStatuses,type Gesture,type Profession,type ProfessionClass,type Prop,type SkillId} from '@life/game-config';
import type {WorkCommand,WorkState,Zone} from '@life/shared';
import {isOutdoor,portals,specOf,workplaces} from '@life/world-system';
import {AccountError,request,submitAccount} from './account';
import {ProfessionCareer,Promotion} from './career';
import {formatBalance} from './life';
import {flushPresence} from './presence';
import {t as tt} from './i18n';

export function useWork(characterId:string|undefined,onChange:()=>void) {
  const [state,setState]=useState<WorkState>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const latest=useRef(state);
  const keep=(next:WorkState)=>{latest.current=next;setState(next);};
  const load=useCallback((signal?:AbortSignal)=>request<WorkState>('work',{signal}).then(next=>{if(!signal?.aborted) keep(next);}).catch(()=>{
    if(!signal?.aborted) setError('Meslek bilgileri alınamadı.');
  }),[]);
  useEffect(()=>{
    if(!characterId) return;
    const abort=new AbortController();
    void load(abort.signal);
    return ()=>abort.abort();
  },[characterId,load]);
  async function act(command:WorkCommand):Promise<string> {
    if(busy) return 'Önce süren işlemi bitir.';
    setBusy(true);setError('');
    try {
      await flushPresence();
      keep(await submitAccount<WorkState>('work/action',command));
      onChange();
      return '';
    } catch(failure) {
      const message=failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.';
      setError(message);
      await load();
      return message;
    } finally {setBusy(false);}
  }
  return {state,error,busy,act,load,latest:()=>latest.current};
}

const poses:Record<string,[Gesture,...Prop[]]>={
  table:['hand','tray','paper','book'],counter:['hand','paper','keys','tray'],desk:['type','paper'],computer:['type'],shelf:['stock','box','paper','bread'],sink:['stir'],stove:['stir','pan'],floor:['sweep','broom'],
  coffee:['stir','cup'],pastry:['stock','tray'],parcels:['pick','box'],van:['pick','box'],truck:['steer'],bed:['hand','stethoscope','medicine','broom','tray'],luggage:['pick','box'],keys:['hand','keys'],gate:['read','radio','keys'],
  safe:['hand','keys'],meeting:['talk','paper'],car:['talk','paper','keys'],lift:['hammer','wrench'],tyres:['hammer','wrench'],panel:['hammer','wrench'],bench:['hammer','hammer','wrench','brush','scissors'],pipes:['hammer','wrench'],
  saw:['hammer'],paint:['stir','brush'],weld:['hammer','torch'],hvac:['hammer','wrench'],sewing:['type'],press:['hammer','wrench'],conveyor:['stock','box'],crates:['pick','box','bucket'],forklift:['steer'],dough:['stir'],oven:['hand','bread'],
  materials:['pick','box','bucket','paper'],mixer:['sweep','shovel'],wall:['hammer','hammer','bucket'],formwork:['hammer','hammer','wrench'],plans:['read','paper'],rebar:['hammer','wrench','hammer'],excavator:['steer'],crane:['steer'],
  drawing:['type'],server:['type'],lectern:['talk','book','paper'],court:['hammer','hammer'],lab:['stir','bucket','stethoscope'],pharmacy:['stock','medicine'],taxi:['steer'],bus:['steer'],wash:['stir','bucket'],train:['steer'],signal:['read','radio'],
  track:['sweep','wrench'],plane:['steer'],ship:['steer'],containers:['pick','box','bucket'],boat:['stir','net'],field:['sweep','shovel','bucket'],seedlings:['pick','bucket'],tractor:['steer'],animals:['hand','bucket'],lamp:['hand'],seam:['sweep','shovel','hammer'],
  cart:['pick','shovel'],timber:['pick'],tools:['pick','broom'],planter:['sweep','shovel','broom'],radio:['phone','radio'],patrol:['steer'],flag:['read'],course:['sweep'],map:['read','paper'],engine:['steer'],hose:['hand','hose'],ladder:['hammer'],
  podium:['talk','paper'],chair:['cut','scissors','comb','clipper'],mirror:['stir','comb'],
};
/** How a step looks: the gesture belongs to the furniture, the tool to the profession. */
export function stepLook(p:Profession,kind:string):{pose:Gesture;prop?:Prop} {
  const [pose,...wanted]=poses[kind]??['hand'], mine=p.equipment.map(id=>equipment[id].prop);
  return {pose,prop:wanted.find(prop=>mine.includes(prop))};
}
const skillList=(weights:Record<string,number>)=>Object.entries(weights).map(([id,level])=>`${skills[id as SkillId].name} ${level}`).join(', ');
const groups=(list:string[][])=>list.map(group=>group.map(id=>documentNames[id]).join(' veya ')).join(' · ');

/** A workplace with the neighbourhood it belongs to. */
export function placeName(id:string) {
  const {name,zone}=workplaces[id];
  return `${name} · ${specOf[isOutdoor(zone)?zone:portals[zone].host].name}`;
}
export function WorkPanel({work,zone,age,onWalk,onJobs}:{work:ReturnType<typeof useWork>;zone:Zone;age:number;onWalk:(workplace:string)=>void;onJobs:()=>void}) {
  const {state,error,busy,act,load}=work;
  const [cls,setClass]=useState<ProfessionClass|'all'|'fit'>('all');
  const [shift,setShift]=useState<string>();
  const [chosen,setChosen]=useState<string>();
  useEffect(()=>{void load();},[load]);
  if(!state) return error?<p className="account-error" role="alert">{error}</p>:<p role="status" className="account-description">Meslekler yükleniyor…</p>;
  const progress=state.employment&&state.progress[state.employment.profession], mine=state.employment&&onTrack(professions[state.employment.profession],progress?.track), deal=state.contract;
  const order=['officer','nco','enlisted'], up=mine&&progress?.track?state.tracksOpen.filter(id=>order.indexOf(id)<order.indexOf(progress.track!)).map(id=>mine.tracks![id as 'officer']!):[];
  const local=Object.keys(workplaces).filter(id=>workplaces[id].zone===zone&&!isOutdoor(zone));
  const pick=professions[chosen??'']??mine??Object.values(professions).find(p=>local.includes(p.workplace))??professions.market;
  const lack=state.lacking[pick.id]??[], here=zone==='jobs';
  const fits=(p:Profession)=>cls==='all'||(cls==='fit'?p.entry==='open'&&!state.lacking[p.id]:p.class===cls);
  const rows:[string,string][]=[
    ['Sınıf',professionClasses[pick.class]+(pick.selfEmployed?' · serbest çalışılabilir':'')],['Yer',placeName(pick.workplace)],['Alan',pick.groups.map(id=>professionGroups[id]).join(' · ')],
    ['En az yaş',String(pick.minAge)],['Eğitim',groups(pick.education)||'Gerekmez'],['Sertifika ve lisans',groups(pick.certificates)||'Gerekmez'],
    ['Beceri',skillList(pick.skills as Record<string,number>)||'Gerekmez'],
    ...(Object.keys(pick.experience).length?[['Deneyim',Object.entries(pick.experience).map(([id,xp])=>`${professions[id].name} ${xp} XP`).join(', ')] as [string,string]]:[]),
    ['Günlük maaş',`Başlangıç ₺ ${formatBalance(pick.salary.start)} · en az ₺ ${formatBalance(pick.salary.min)} · en çok ₺ ${formatBalance(pick.salary.max)}`],
    ['Çalışma saatleri',workHours[pick.hours].name],['Görevler',pick.duties.map(duty=>duty.name).join(', ')],['Üniforma',uniforms[pick.uniform].name],
    ['Ekipman',pick.equipment.map(id=>equipment[id].name).join(', ')],['Çalışma alanı',workplaces[pick.workplace].name],
    ['Emeklilik',`${pick.retirement.tasks} görevden sonra ${pick.retirement.age} yaşında · günlük ₺ ${formatBalance(Math.max(1000,pick.retirement.dailyMinor))}`+(pick.id==='soldier'?` · Albay ${militaryRetirement.colonelTasks} görevden sonra her yaşta, ${militaryRetirement.pensionFactor} kat maaşla`:'')+(militaryRetirement.civilian.includes(pick.id)?' · Emekli subaylar belgesiz, bir unvan yukarıdan başlar':'')],
    ...(pick.tracks?[['Kariyer hatları',Object.values(pick.tracks).map(t=>`${t.name}: ${t.career.map(step=>step.name).join(' → ')} (${t.needs.length?groups(t.needs):'belge gerekmez'})`).join(' · ')] as [string,string]]:[]),
    ['Yetkiler',pick.authorities.map(id=>authorities[id]+(pick.authorityRanks[id]?` (${pick.career[pick.authorityRanks[id]].name} ve üstü)`:'')).join(', ')],
  ];
  return <div className="company-panel skills-panel">
    <p className="account-description">Durumun: {state.statuses.map(id=>workStatuses[id as keyof typeof workStatuses]).join(', ')}</p>
    {mine&&progress&&<section className="shift-task" aria-label={tt('s8137abb')}>
      <strong>{mine.name} · {progress.track&&mine.tracks?.[progress.track as 'officer']?`${mine.tracks[progress.track as 'officer']!.name} · `:''}{mine.career[progress.rank].name}</strong>
      {deal&&<dl className="job-facts" aria-label={tt('s37ccf0a')}>{([['İşveren',deal.employer],['Çalışan',deal.employee],['Meslek',mine.name],['Pozisyon',deal.position],['Maaş',`Günde ₺ ${formatBalance(deal.salaryMinor)}`],
        ['Çalışma süresi',`${deal.shiftHours} oyun saati`],['Vardiya',shiftOf(mine,deal.shift).name],['Prim',`En az ${deal.bonusDuties} görev, ${shiftRules.bonusHours.toLocaleString('tr-TR')} saat ve hatasız vardiyaya %${deal.bonusPercent}`],
        ['İşe giriş',new Date(deal.hiredAt).toLocaleDateString('tr-TR')],['İzin hakkı',`Oyun yılında ${deal.leaveDays} gün · kullanılan ${deal.leaveUsed}`],['Sözleşme durumu',contractStatuses[deal.status]]] as const)
        .map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      {state.shift&&<small role="status">Vardiyadasın: {state.shift.worked.toLocaleString('tr-TR',{maximumFractionDigits:1})}/{shiftRules.hours} saat işlendi · {state.shift.duties} görev. Her görevden sonra en fazla {shiftRules.windowHours} oyun saati sayılır.</small>}
      {state.receipt?.profession===mine.id&&<small>Son vardiya: {state.receipt.hours.toLocaleString('tr-TR',{maximumFractionDigits:1})} saat · maaş ₺ {formatBalance(state.receipt.payMinor)}{state.receipt.bonusMinor>0&&` · prim ₺ ${formatBalance(state.receipt.bonusMinor)}`}{state.receipt.reason==='review'&&' · inceleme nedeniyle kapandı'}</small>}
      {!state.shift&&shiftsOf(mine).length>1&&<label className="job-shift">Vardiyam<select value={deal?.shift} disabled={busy} onChange={event=>void act({kind:'set_shift',shift:event.target.value})}>{shiftsOf(mine).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      <small>{progress.xp} XP · {progress.tasks} görev · yeterlilik {state.competence.toLocaleString('tr-TR')} </small>
      <div className="company-buttons">
        {zone!==workplaces[mine.workplace].zone&&<button className="account-primary" disabled={!isOutdoor(zone)} onClick={()=>onWalk(mine.workplace)}>{isOutdoor(zone)?'İş yerine yürü':'Önce dışarı çık'}</button>}
        {!state.shift&&<button className="account-secondary" disabled={busy||!deal?.leaveReady} onClick={()=>act({kind:'take_leave'})}>Ücretli izin kullan</button>}
        {state.duty?<button className="account-secondary" disabled={busy} onClick={()=>act({kind:'cancel_duty',id:state.duty!.id})}>Görevi bırak</button>
          :<button className="account-secondary" disabled={busy} onClick={()=>act({kind:'resign'})}>İşten ayrıl</button>}
        {!state.shift&&!state.duty&&up.map(t=><button key={t.id} className="account-secondary" disabled={busy} onClick={()=>act({kind:'switch_track',track:t.id})}>{t.name} hattına geç ({t.career[0].name})</button>)}
      </div>
    </section>}
    {mine&&<Promotion p={mine} state={state} work={work} here={zone===workplaces[mine.workplace].zone}/>}
    <section className="shift-task" aria-label={tt('sc7a23f9')}>
      <strong>{pick.name}</strong>
      <dl className="job-facts">{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {lack.length>0&&<small role="status">Eksik: {lack.join(' · ')}</small>}
      {pick.entry!=='open'?<small role="status">{pick.entry==='election'?'Bu göreve seçimle gelinir. Seçimler henüz oyunda değil.':'Bu göreve atamayla gelinir. Atamalar henüz oyunda değil.'}</small>
        :mine?.id===pick.id?<small role="status">{tt('se0290eb')}</small>
        :!here?<button className="account-secondary" disabled={!isOutdoor(zone)} onClick={onJobs}>{isOutdoor(zone)?'Başvuru için İş Bulma Merkezi’ne yürü':'Başvuru yeri: İş Bulma Merkezi'}</button>
        :<>{!mine&&shiftsOf(pick).length>1&&<label className="job-shift">Vardiya seç<select value={shiftOf(pick,shift).id} onChange={event=>setShift(event.target.value)}>{shiftsOf(pick).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
          <button className="account-primary" disabled={busy||lack.length>0||Boolean(mine)} onClick={()=>act({kind:'apply',profession:pick.id,shift:shiftOf(pick,shift).id})}>{mine?'Önce işinden ayrıl':'Sözleşmeyi imzala ve işe gir'}</button></>}
    </section>
    <h3>{pick.name} kariyer ağacı</h3>
    <ProfessionCareer p={pick} state={state}/>
    {error&&<p className="account-error" role="alert">{error}</p>}
    <div className="job-filter" role="group" aria-label={tt('s8b44cdc')}>{([['all','Hepsi'],['fit','Bana uygun'],...Object.entries(professionClasses)] as [typeof cls,string][]).map(([id,label])=>
      <button key={id} className="account-secondary" aria-pressed={cls===id} onClick={()=>setClass(id)}>{label}</button>)}</div>
    {(Object.keys(professionGroups) as (keyof typeof professionGroups)[]).map(group=>{
      const list=Object.values(professions).filter(p=>p.groups.includes(group)&&fits(p)).sort((a,b)=>Number(local.includes(b.workplace))-Number(local.includes(a.workplace)));
      return list.length>0&&<section key={group} aria-label={professionGroups[group]}>
        <h3>{professionGroups[group]}</h3>
        {list.map(p=><div className="product-row" key={p.id}>
          <div><strong>{p.name}</strong><small>₺ {formatBalance(p.salary.start)} / gün · {p.entry==='election'?'Seçimle':p.entry==='appointment'?'Atamayla':age<p.minAge?`${p.minAge} yaşında açılır`:state.lacking[p.id]?'Koşulları henüz tamam değil':'Başvurabilirsin'}</small></div>
          <button className="account-secondary" aria-pressed={pick.id===p.id} aria-label={`${p.name} ayrıntıları`} onClick={event=>{setChosen(p.id);event.currentTarget.closest('dialog')?.scrollTo({top:0});}}>Aç</button>
        </div>)}
      </section>;
    })}
  </div>;
}

/** The career of the current job, opened from the work place. */
export function CareerPanel({work,zone}:{work:ReturnType<typeof useWork>;zone:Zone}) {
  const {state,load}=work;
  useEffect(()=>{void load();},[load]);
  const mine=state?.employment&&onTrack(professions[state.employment.profession],state.progress[state.employment.profession]?.track);
  if(!state||!mine) return <p className="account-description">{tt('sbc8e264')}</p>;
  return <div className="company-panel skills-panel"><ProfessionCareer p={mine} state={state}/><Promotion p={mine} state={state} work={work} here={zone===workplaces[mine.workplace].zone}/></div>;
}
