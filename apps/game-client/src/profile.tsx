import {CitationsSection} from './police';
import {useCallback,useEffect,useState} from 'react';
import {ageMilestones,ageRequirements,apprenticeshipRules,clothing,clothingSlots,documentNames,jobMinAge,pensionRules,starterProfile,starterQuests} from '@life/game-config';
import type {CharacterCommand,CharacterProgress,GameCalendar,Zone} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {formatBalance} from './life';
import {t as tt} from './i18n';

const tradeNames={market:'Market',barber:'Berber',office:'Ofis',courier:'Motosikletli kurye',construction:'Şantiye'} as const;

/** The shared game clock: read from the server once a minute and carried forward in between. */
export function useCalendar(enabled:boolean) {
  const [base,setBase]=useState<{calendar:GameCalendar;at:number}>();
  const [,tick]=useState(0);
  useEffect(()=>{
    if(!enabled) return;
    const abort=new AbortController();
    const load=()=>request<GameCalendar>('calendar',{signal:abort.signal})
      .then(calendar=>setBase({calendar,at:Date.now()})).catch(()=>undefined);
    void load();
    const refresh=window.setInterval(load,60_000), clock=window.setInterval(()=>tick(value=>value+1),1000);
    return ()=>{abort.abort();window.clearInterval(refresh);window.clearInterval(clock);};
  },[enabled]);
  if(!base) return undefined;
  const {calendar}=base;
  const day=calendar.day+(calendar.paused?0:(Date.now()-base.at)/60_000/calendar.minutesPerDay);
  const minutes=Math.floor((day%1)*1440), two=(value:number)=>String(value).padStart(2,'0');
  return {day:Math.floor(day),time:`${two(Math.floor(minutes/60))}:${two(minutes%60)}`};
}

export function useProfile(characterId:string|undefined,revision:number|undefined,zone:Zone,onMoney:()=>void,onOutfit:(outfit:string)=>void) {
  const [state,setState]=useState<CharacterProgress>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=useCallback((signal?:AbortSignal)=>request<CharacterProgress>('character/progress',{signal}).then(next=>{
    if(!signal?.aborted) setState(next);
  }).catch(()=>undefined),[]);
  useEffect(()=>{
    if(!characterId) return;
    const abort=new AbortController();
    void load(abort.signal);
    // A door crossing is stored by the room a moment after the screen changes.
    const later=window.setTimeout(()=>void load(abort.signal),1500);
    return ()=>{abort.abort();window.clearTimeout(later);};
  },[characterId,revision,zone,load]);
  async function act(command:CharacterCommand) {
    if(busy) return;
    setBusy(true);setError('');
    try {
      const next=await submitAccount<CharacterProgress>('character/action',command);
      setState(next);
      if(command.kind==='equip') onOutfit(next.outfit); else onMoney();
    } catch(failure) {
      setError(failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.');
      await load();
    } finally {setBusy(false);}
  }
  return {state,error,busy,act};
}
type Profile=ReturnType<typeof useProfile>;

export const activeQuest=(state:CharacterProgress|undefined)=>{
  const open=state?.quests.find(quest=>quest.done&&!quest.claimed)??state?.quests.find(quest=>!quest.claimed);
  const quest=starterQuests.find(item=>item.id===open?.id);
  return quest&&{...quest,ready:Boolean(open?.done)};
};

export function ProfilePanel({profile,name,day,onEducation,onJobs}:{profile:Profile;name:string;day?:number;onEducation:()=>void;onJobs:()=>void}) {
  const {state,error,busy,act}=profile;
  if(!state) return <p role="status" className="account-description">Profil yükleniyor…</p>;
  const stage=[...ageMilestones].reverse().find(item=>state.age>=item.min);
  const training=state.apprenticeship;
  const owned=clothing.filter(item=>state.wardrobe.includes(item.id));
  const rights=[
    ...Object.entries(jobMinAge).map(([trade,min])=>({label:tradeNames[trade as keyof typeof tradeNames]+' işi',min})),
    {label:'Şirket kurma ve departman sorumluluğu',min:ageRequirements.companyOwnership},
    {label:'Siyasi katılım',min:ageRequirements.politicalParticipation},
    {label:'Direktörlük',min:ageRequirements.seniorManagement},
    {label:'Kıdemli uzman ve deneyimli yönetici unvanı',min:ageRequirements.seniorSpecialist},
    {label:'Emeklilik',min:ageRequirements.retirement},
  ];
  return <div className="company-panel">
    <section className="company-card" aria-label={tt('sd08fa97')}>
      <div><strong>{name} · {state.age} yaş</strong><small>{state.retired?state.retiredAs??'Emekli':stage?.label}{!state.retired&&state.retiredAs?` · ${state.retiredAs}`:''}{day!==undefined&&` · Oyun günü ${day}`}</small></div>
    </section>

    <h3>{tt('s8c0c361')}</h3>
    {state.quests.map(quest=>{
      const info=starterQuests.find(item=>item.id===quest.id)!;
      return <div className="product-row" key={quest.id}>
        <div><strong>{info.title}</strong><small>{info.hint} · ₺ {formatBalance(info.rewardMinor)}</small></div>
        {quest.claimed?<small>{tt('s0dbadb3')}</small>:<button className="account-primary" disabled={busy||!quest.done}
          aria-label={`${info.title} ödülünü al`} onClick={()=>act({kind:'claim_quest',questId:quest.id})}>{quest.done?'Ödülü al':'Sürüyor'}</button>}
      </div>;
    })}

    <h3>{tt('s369db5d')}</h3>
    <ul className="company-payroll">
      {state.education.map(level=><li key={level}>{documentNames[level]??level}</li>)}
      {state.certificates.map(id=><li key={id}>{documentNames[id]??id}</li>)}
    </ul>
    <button className="account-secondary" onClick={onEducation}>{tt('s36c3fdb')}</button>
    <button className="account-secondary" onClick={onJobs}>{tt('s891794d')}</button>
    {training?<section className="shift-task" aria-label={tt('s825c2e6')}>
      <strong>{apprenticeshipRules.trades[training.trade]}</strong>
      <progress value={training.progress} max={apprenticeshipRules.tasks}/>
      <small>{training.progress}/{apprenticeshipRules.tasks} görev</small>
      {!training.completed&&<button className="account-primary" disabled={busy||training.progress<apprenticeshipRules.tasks}
        onClick={()=>act({kind:'finish_apprenticeship'})}>Belgeyi al · ₺ {formatBalance(apprenticeshipRules.rewardMinor)}</button>}
    </section>:state.age<=apprenticeshipRules.maxAge?<>
      <p className="account-description">16–17 yaşında bir meslekte çırak olabilirsin. {apprenticeshipRules.tasks} görev tamamlayınca çıraklık belgesi alırsın.</p>
      <div className="company-buttons">{(Object.keys(apprenticeshipRules.trades) as (keyof typeof apprenticeshipRules.trades)[]).map(trade=>
        <button key={trade} className="account-secondary" disabled={busy} onClick={()=>act({kind:'start_apprenticeship',trade})}>{apprenticeshipRules.trades[trade]}</button>)}</div>
    </>:<p className="account-description">{tt('s5cb07ed')}</p>}

    <h3>{tt('s7569fec')}</h3>
    {owned.map(item=><div className="product-row" key={item.id}>
      <div><strong>{item.label}</strong><small>{clothingSlots[item.slot]}</small></div>
      {item.slot!=='top'||item.id===state.outfit?<small>{tt('sf121a8c')}</small>
        :<button className="account-secondary" disabled={busy} aria-label={`${item.label} giy`} onClick={()=>act({kind:'equip',itemId:item.id})}>Giy</button>}
    </div>)}

    <h3>{tt('s1f6e9d7')}</h3>
    <ul className="company-payroll">{[...starterProfile.items,'Banka hesabı',starterProfile.lodging].map(item=><li key={item}>{item}</li>)}</ul>

    <h3>{tt('s8892536')}</h3>
    <ul className="company-payroll" aria-label={tt('s8892536')}>{rights.map(item=><li key={item.label}>{item.label} · {state.age>=item.min?'Açık':`${item.min} yaşında açılır`}</li>)}
      <li>Genel sohbet · {state.age>=ageRequirements.adultWork?'Açık':'18 yaşına kadar yalnızca yakınlık kanalı'}</li></ul>

    {state.age>=state.retirement.age&&<section className="shift-task" aria-label={tt('sbd16c05')}>
      <strong>{tt('sbd16c05')}</strong>
      {state.retirement.colonel&&!state.retired&&<p className="account-description">Albay olarak hizmet süreni doldurdun: yaşını beklemeden emekli olabilir, günde ₺ {formatBalance(state.retirement.dailyMinor)} emekli maaşı alırsın. Emekli subay olarak güvenlik mesleklerine belgesiz ve bir unvan yukarıdan başlarsın.</p>}
      {state.retired?<>
        <p className="account-description">Her oyun günü ₺ {formatBalance(state.retirement.dailyMinor)} maaş alabilirsin. Varlıkların ve deneyimin korunur.{state.retiredAs&&' Emekli subay olarak Güvenlik görevlisi ve İş güvenliği uzmanı mesleklerine belgesiz, bir unvan yukarıdan başlayabilirsin.'}</p>
        <button className="account-primary" disabled={busy||!state.pensionReady} onClick={()=>act({kind:'claim_pension'})}>{state.pensionReady?'Emekli maaşını al':'Bugünkü maaş alındı'}</button>
        <button className="account-secondary" disabled={busy} onClick={()=>act({kind:'return_to_work'})}>Çalışmaya dön</button>
      </>:<button className="account-secondary" disabled={busy} onClick={()=>act({kind:'retire'})}>Emekli ol</button>}
    </section>}
    <CitationsSection/>
    {error&&<p className="account-error" role="alert">{error}</p>}
  </div>;
}
