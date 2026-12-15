import {useState} from 'react';
import {branchesOf,businessText,careerModes,companyCareerRules,documentNames,onTrack,type CareerStep,type CompanyRank,type Profession} from '@life/game-config';
import type {CareerCriterion,CompanyCareer,WorkState} from '@life/shared';
import type {useWork} from './work';
import {t as tt} from './i18n';

const show=(value:number)=>value.toLocaleString('tr-TR',{maximumFractionDigits:1});
const papers=(groups:string[][])=>groups.map(group=>group.map(id=>documentNames[id]).join(' veya ')).join(' · ');
type Node={name:string;mode:'auto'|'employer'|'owner';needs:[string,string][]};
const professionNode=(p:Profession)=>(step:CareerStep,i:number):Node=>({name:step.name,mode:step.mode,needs:i===0?[['Başlangıç','Bu meslekte işe girince']]:[
  ['Mesleki deneyim',`${step.minXp} XP`],['Beceri seviyesi',`Yeterlilik ${show(step.competence)}`],['Tamamlanan görevler',`${step.tasks} görev`],
  ['Eğitim seviyesi',papers([...p.education,...p.certificates,...step.documents])||'Gerekmez'],['Çalışma performansı',`En az %${step.performance} · ${step.shifts} vardiya`],
  [p.selfEmployed?'Müşteri değerlendirmesi':'İşveren değerlendirmesi',`En az ${step.rating}/5`],['Pozisyon uygunluğu',step.business?businessText(step.business):step.mode==='employer'?'Boş kadro':'Açık sözleşme']]});
const companyNode=(rank:CompanyRank,i:number):Node=>({name:rank.name,mode:rank.mode,needs:i===0?[['Başlangıç','Bir şirkette işe girince']]:[
  ['Mesleki deneyim',`${rank.minXp} XP`],['Beceri seviyesi',rank.competence?`Yeterlilik ${show(rank.competence)}`:'Gerekmez'],['Tamamlanan görevler',`Bu şirkette ${rank.records} kayıt`],
  ['Eğitim seviyesi',rank.seniorAge?`${companyCareerRules.seniorAge} yaş veya üniversite diploması`:rank.documents?papers(rank.documents):'Gerekmez'],['Çalışma performansı',`En az %${rank.performance}`],
  ['İşveren değerlendirmesi',rank.rating?`En az ${show(rank.rating)}/5`:'Kötü not olmaması'],
  ['Pozisyon uygunluğu',rank.role?`${rank.role==='director'?'Direktör':'Sorumlu veya direktör'} rolü · ${rank.seats} kişilik kadro${rank.minAge?` · ${rank.minAge} yaş`:''}`:'Açık sözleşme']]});

/** The tree: titles from the bottom up, where the character stands, and what each one asks for. */
function Tree({nodes,at,title,branches}:{nodes:Node[];at:number|null;title:string;branches?:{id:string;name:string;minXp:number}[]}) {
  const [picked,setPicked]=useState<number>();
  const open=picked??(at===null?0:Math.min(at+1,nodes.length-1)), node=nodes[open];
  return <section className="career" aria-label={title}>
    <ol className="career-tree">{nodes.map((item,i)=>{
      const state=at===null?'plan':i<at?'done':i===at?'now':i===at+1?'next':'far';
      return <li key={item.name} data-state={state}>
        <button aria-pressed={open===i} aria-current={state==='now'?'step':undefined} onClick={()=>setPicked(i)}>
          <b>{state==='done'?'✓':i+1}</b><span>{item.name}<small>{state==='now'?'Şu an buradasın':state==='done'?'Tamamlandı':i===0?'Başlangıç':careerModes[item.mode]}</small></span></button>
      </li>;})}
    </ol>
    <div className="career-needs" aria-live="polite"><strong>{node.name}</strong>
      <dl className="job-facts">{node.needs.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>
    {branches&&branches.length>0&&<div className="career-branches"><small>{tt('s5adc48a')}</small>{branches.map(item=><span key={item.id}>{item.name} · {item.minXp} XP</span>)}</div>}
  </section>;
}
export function Criteria({list,name}:{list:CareerCriterion[];name:string}) {
  return <ul className="career-criteria" aria-label={`${name} koşulları`}>{list.map(item=><li key={item.key} data-ok={item.ok}>
    <b aria-hidden="true">{item.ok?'✓':'•'}</b><span>{item.name}<small>İstenen: {item.need} · Sende: {item.have}</small></span></li>)}</ul>;
}
export const stars=(rating:number|null)=>rating?`${show(rating)}/5`:'henüz yok';

export function ProfessionCareer({p,state}:{p:Profession;state:WorkState}) {
  const progress=state.progress[p.id], t=onTrack(p,progress?.track);
  return <Tree key={p.id+(progress?.track??'')} nodes={t.career.map(professionNode(t))} at={progress?progress.rank:null} title={`${p.name} kariyer ağacı`} branches={branchesOf(p.id)}/>;
}
export const CompanyTree=({career,employed}:{career:CompanyCareer;employed:boolean})=>
  <Tree nodes={companyCareerRules.ranks.map(companyNode)} at={employed||career.completedShifts>0?career.level:null} title={tt('sbcc723f')}/>;

/** The promotion of the current job: criteria, the request, and the answer. */
export function Promotion({p,state,work,here}:{p:Profession;state:WorkState;work:ReturnType<typeof useWork>;here:boolean}) {
  const career=state.career, next=career&&p.career[career.rank+1];
  if(!career) return null;
  const ready=career.criteria.length>0&&career.criteria.every(item=>item.ok);
  return <section className="shift-task" aria-label={tt('sdd9901a')}>
    <strong>{next?`Sıradaki unvan: ${next.name}`:'En yüksek unvandasın'}</strong>
    <small>Performans %{career.performance} · {p.selfEmployed?'müşteri':'işveren'} notu {stars(career.rating)} · {career.shifts} vardiya</small>
    {next&&<Criteria list={career.criteria} name={next.name}/>}
    {career.pending?<><small role="status">İşveren {career.pending.name} isteğini değerlendiriyor. Cevap saati: {new Date(career.pending.answerAt).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})}</small>
      <button className="account-secondary" disabled={work.busy} onClick={()=>work.act({kind:'withdraw_promotion'})}>İsteği geri çek</button></>
      :next&&<small role="status">{next.mode==='employer'?ready?here?'Koşullar tamam. İş yerindeki noktadan terfi iste.':'Koşullar tamam. Terfi istemek için iş yerine git.':'Koşullar tamamlanınca iş yerinde terfi isteyebilirsin.'
        :ready?'Koşullar tamam. Vardiyan kapanınca unvanın kendiliğinden yükselir.':next.mode==='owner'?'Koşullar tamamlanınca unvan kendiliğinden gelir. İşletmeni Şirket panelinden kurarsın.':'Koşullar tamamlanınca unvan kendiliğinden gelir.'}</small>}
    {career.last&&<small role="status">{career.last.status==='approved'?`Son terfi: ${career.last.name} · ${careerModes[career.last.mode as keyof typeof careerModes].toLocaleLowerCase('tr')}`:`${career.last.name} isteğin reddedildi. Eksik: ${career.last.reason}`}</small>}
  </section>;
}
