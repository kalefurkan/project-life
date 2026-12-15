import {isOutdoor} from '@life/world-system';
import {useCallback,useEffect,useState} from 'react';
import {educationRules,maxSkillLevel,studyLimit,promotionRules,roleSkills,sectorSkills,companyRules,skillGroups,skillLevel,skillLevelXp,skillRules,skills,tradeSkills,
  type SkillId,type SkillWeights,type Trade} from '@life/game-config';
import type {SkillCommand,SkillState,Zone} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {flushPresence} from './presence';
import {t as tt} from './i18n';

const all=Object.keys(skills) as SkillId[];
export const tradeNames:Record<Trade,string>={market:'Market',barber:'Berber',office:'Ofis',courier:'Kurye',construction:'İnşaat'};
const points=(value:number)=>value.toLocaleString('tr-TR',{maximumFractionDigits:1});

export function useSkills(characterId:string|undefined,revision:number|undefined,open:boolean,onChange:()=>void) {
  const [state,setState]=useState<SkillState>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=useCallback((signal?:AbortSignal)=>request<SkillState>('skills',{signal}).then(next=>{if(!signal?.aborted) setState(next);}).catch(()=>{
    if(!signal?.aborted) setError('Beceriler alınamadı.');
  }),[]);
  useEffect(()=>{
    if(!characterId) return;
    const abort=new AbortController();
    setError('');
    void load(abort.signal);
    return ()=>abort.abort();
  },[characterId,open?revision:0,open,load]);
  async function act(command:SkillCommand):Promise<string> {
    if(busy) return 'Önce süren işlemi bitir.';
    setBusy(true);setError('');
    try {
      await flushPresence();
      setState(await submitAccount<SkillState>('skills/action',command));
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

const weightText=(weights:SkillWeights)=>(Object.entries(weights) as [SkillId,number][])
  .map(([skill,share])=>`${skills[skill].name} %${Math.round(share*100)}`).join(' · ');
const usedIn=(skill:SkillId)=>[
  ...(Object.keys(tradeSkills) as Trade[]).filter(trade=>skill in tradeSkills[trade]).map(trade=>tradeNames[trade]),
  ...(Object.keys(sectorSkills) as (keyof typeof sectorSkills)[]).filter(sector=>skill in sectorSkills[sector]).map(sector=>`${companyRules.sectors[sector]} şirketi`),
  ...(Object.values(roleSkills).some(needed=>skill in needed)?['Şirket yöneticiliği']:[]),
];

export function SkillsPanel({data,zone,onWalk,onStarted}:{data:ReturnType<typeof useSkills>;zone:Zone;onWalk:()=>void;onStarted:()=>void}) {
  const {state,error,busy,act}=data;
  const [chosen,setChosen]=useState<SkillId>('intelligence');
  const [now,setNow]=useState(Date.now);
  const readyAt=state?.study?.readyAt;
  useEffect(()=>{
    if(!readyAt) return;
    setNow(Date.now());
    const timer=window.setInterval(()=>setNow(Date.now()),250);
    return ()=>window.clearInterval(timer);
  },[readyAt]);
  if(!state) return error?<p className="account-error" role="alert">{error}</p>:<p role="status" className="account-description">Beceriler yükleniyor…</p>;
  const levelOf=(skill:SkillId)=>skillLevel(state.skills[skill]??0);
  const study=state.study, seconds=study?Math.max(0,Math.ceil((Date.parse(study.readyAt)-now)/1000)):0;
  const {study:rule}=skillRules;
  const level=levelOf(chosen), xp=state.skills[chosen]??0, atHome=zone==='lodging';
  const limit=studyLimit(chosen,state.documents,rule.maxLevel);
  return <div className="company-panel skills-panel">
    <section className="shift-task" aria-label={tt('s9238b16')}>
      <strong>{skills[chosen].name} · Seviye {level}</strong>
      <small>{level>=maxSkillLevel?`${xp} XP · en yüksek seviye`:`${xp} / ${skillLevelXp(level+1)} XP`}</small>
      <small>{usedIn(chosen).length?`İşe yaradığı yerler: ${usedIn(chosen).join(', ')}`:'Bu beceriyi kullanan meslekler ileride açılacak.'}</small>
      {study?<>
        <small>Çalışılan beceri: {skills[study.skill as SkillId]?.name}</small>
        <div className="company-buttons">
          <button className="account-primary" disabled={busy||seconds>0||!atHome} onClick={()=>act({kind:'finish_study',id:study.id})}>{seconds>0?`${seconds} sn`:atHome?'Çalışmayı bitir':'Odana dön'}</button>
          <button className="account-secondary" disabled={busy} onClick={()=>act({kind:'cancel_study',id:study.id})}>Vazgeç</button>
        </div>
      </>:level>=limit?<small>Kendi kendine çalışma {limit}. seviyede biter. {limit<educationRules.studyLimitWithDocument?'Bu beceriyi öğreten bir eğitimi bitirince sınır yükselir.':'Daha ilerisi için bu beceriyi kullanan bir işte çalış.'}</small>
        :atHome?<button className="account-primary" disabled={busy} onClick={async()=>{if(!await act({kind:'start_study',skill:chosen})) onStarted();}}>Çalış · {rule.seconds} sn · +{rule.xp} XP · {rule.energy} enerji</button>
        :<button className="account-secondary" disabled={!isOutdoor(zone)} onClick={onWalk}>{tt('se6971ca')}</button>}
    </section>

    {skillGroups.map(group=><section key={group} aria-label={group}>
      <h3>{group}</h3>
      <div className="skill-grid">{all.filter(skill=>skills[skill].group===group).map(skill=>{
        const value=levelOf(skill), from=skillLevelXp(value), to=skillLevelXp(value+1);
        return <button key={skill} className="skill" aria-pressed={chosen===skill} aria-label={`${skills[skill].name}, seviye ${value}`} onClick={()=>setChosen(skill)}>
          <span>{skills[skill].name}</span><b>{value}</b>
          <i style={{width:`${value>=maxSkillLevel?100:((state.skills[skill]??0)-from)/(to-from)*100}%`}}/>
        </button>;
      })}</div>
    </section>)}

    <h3>{tt('sc68bc30')}</h3>
    <p className="account-description">Yeterlilik, mesleğin kullandığı becerilerden hesaplanır. Her tam seviye kazancı %{skillRules.payPerLevel*100} artırır ve süreyi %{skillRules.timePerLevel*100} kısaltır. Her terfi kazanca %{skillRules.payPerRank*100} ekler.</p>
    {(Object.keys(tradeSkills) as Trade[]).map(trade=>{
      const career=state.careers[trade], titles=promotionRules.titles[trade], next=titles[career.rank+1];
      const why=!next?'En yüksek unvan':career.xp<next.minXp?`${next.name} için ${next.minXp-career.xp} meslek XP’si gerekiyor`
        :career.competence<next.competence?`${next.name} için yeterlilik ${points(next.competence)} olmalı`
        :career.missing.length?`${next.name} için gerekli: ${career.missing.join(' · ')}`
        :career.tasksToWait?`Yeniden başvurmak için ${career.tasksToWait} iş daha tamamla`
        :`${next.name} için terfi olasılığı %${career.chance}`;
      return <div className="product-row" key={trade}>
        <div><strong>{tradeNames[trade]} · {titles[career.rank].name}</strong>
          <small>Yeterlilik {points(career.competence)} · {weightText(tradeSkills[trade])}</small><small>{why}</small>
          {career.lastResult&&<small role="status">{career.lastResult==='promoted'?'Son başvuru: terfi ettin.':'Son başvuru: bu kez olmadı.'}</small>}</div>
        {next&&<button className="account-primary" disabled={busy||!career.chance} aria-label={`${tradeNames[trade]} terfisine başvur`} onClick={()=>act({kind:'promote',trade})}>Başvur</button>}
      </div>;
    })}
    {error&&<p className="account-error" role="alert">{error}</p>}
  </div>;
}
