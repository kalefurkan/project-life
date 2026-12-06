import {ElectionsPanel} from './elections';
import {PartiesPanel} from './parties';
import {useCallback,useEffect,useState} from 'react';
import {decisions,type Power} from '@life/game-config';
import type {GovernmentCommand,GovernmentOffice,GovernmentState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';

const holderText=(o:GovernmentOffice)=>o.holder?o.holder.name:`${o.deputy} (NPC vekil)`;
const statusText={open:'Onay bekliyor',passed:'Kabul edildi',rejected:'Reddedildi',expired:'Süresi doldu'} as const;

/** §20: the fictional state — its levels, institutions and offices, and decisions that need more than one office. */
export function GovernmentPanel({character,onBalanceChange}:{character:string;onBalanceChange:()=>void}) {
  const [view,setView]=useState<'government'|'parties'|'elections'>('government');
  const [state,setState]=useState<GovernmentState>();
  const [note,setNote]=useState(''), [busy,setBusy]=useState(false), [value,setValue]=useState('');
  const load=useCallback(()=>request<GovernmentState>('government').then(setState).catch(()=>undefined),[]);
  useEffect(()=>{if(view==='government') void load();},[load,view]);
  const navigation=<nav className="bank-actions government-nav" aria-label="Devlet bölümleri">
    <button className="account-secondary" aria-pressed={view==='government'} onClick={()=>setView('government')}>Kurumlar</button>
    <button className="account-secondary" aria-pressed={view==='parties'} onClick={()=>setView('parties')}>Partiler</button>
    <button className="account-secondary" aria-pressed={view==='elections'} onClick={()=>setView('elections')}>Seçimler</button>
  </nav>;
  if(view==='parties') return <>{navigation}<PartiesPanel character={character} onBalanceChange={onBalanceChange}/></>;
  if(view==='elections') return <>{navigation}<ElectionsPanel/></>;
  if(!state) return <p className="account-description" role="status">Devlet kayıtları yükleniyor…</p>;
  const send=(body:GovernmentCommand,done:string)=>{
    setBusy(true);setNote('');
    submitAccount<GovernmentState>('government/action',body).then(next=>{setState(next);setNote(done);})
      .catch(error=>setNote(error instanceof AccountError?error.message:'İşlem yapılamadı.')).finally(()=>setBusy(false));
  };
  const byId=new Map(state.offices.map(o=>[o.id,o]));
  const mine=state.mine.map(id=>byId.get(id)!).filter(Boolean);
  const powers=[...new Set(mine.flatMap(o=>o.powers))] as Power[];
  const institutions=[...new Map(state.offices.filter(o=>o.institution!=='headman'&&o.institution!=='municipality'&&o.institution!=='district_governorship').map(o=>[o.institution,o.institutionName])).entries()];
  return <div className="government">
    {navigation}
    <section className="shift-task" aria-label="Ülke">
      <strong>{state.country}</strong>
      <small>Kurgusal bir ülke. İller: {state.provinces.map(p=>p.name+(p.played?' (oynanan)':'')).join(' · ')}</small>
      <small>Belediye başkanlığı takvimi ve sonuçları Seçimler sekmesinde. Oyuncunun olmadığı makamı NPC vekil tutar, vekil karar vermez.</small>
    </section>

    <section className="shift-task" aria-label="Makamlarım">
      <strong>Makamlarım</strong>
      {mine.length?<>{mine.map(o=><small key={o.id}>{o.title} · {o.institutionName}</small>)}
        {powers.map(p=>{const rule=decisions[p];return <div key={p} className="company-form">
          <label>{rule.name} önerisi ({rule.min}–{rule.max})<input aria-label={rule.name} inputMode="numeric" value={value} onChange={event=>setValue(event.target.value)}/></label>
          <small>{rule.about}. Yürürlüğe girmesi için onaylayanlar: {rule.approvers.map(id=>byId.get(id)?.title).join(', ')}.</small>
          <button className="account-primary" disabled={busy||!value} onClick={()=>send({kind:'propose',power:p,value:Number(value)},'Öneri onaya sunuldu.')}>Öner</button>
        </div>;})}
        <button className="account-secondary" disabled={busy} onClick={()=>send({kind:'resign'},'Makamdan ayrıldın.')}>Makamdan ayrıl</button></>
        :!state.councilMemberships.length&&<small>Bir devlet makamın yok.</small>}
      {state.councilMemberships.map(member=><small key={member.districtId}>{state.districts.find(district=>district.id===member.districtId)?.municipality} Meclisi üyesi</small>)}
      {note&&<small role="status">{note}</small>}
    </section>

    <section className="shift-task" aria-label="Kararlar">
      <strong>Kararlar</strong>
      {state.decisions.length?<ul className="company-payroll">{state.decisions.map(d=><li key={d.id} data-decision={d.status}>
        <span>{d.name}: %{d.value} · öneren {d.proposer} · {statusText[d.status]}</span>
        <small>{d.votes.map(v=>`${v.title}: ${v.approve===null?(v.npc?'NPC vekil, karar vermez':'bekliyor'):v.approve?'onay':'ret'}`).join(' · ')}</small>
        {d.status==='open'&&d.votes.some(v=>state.mine.includes(v.office)&&v.approve===null)&&<span className="bank-actions">
          <button className="account-primary" disabled={busy} onClick={()=>send({kind:'vote',decisionId:d.id,approve:true},'Onay verdin.')}>Onayla</button>
          <button className="account-secondary" disabled={busy} onClick={()=>send({kind:'vote',decisionId:d.id,approve:false},'Reddettin.')}>Reddet</button></span>}
      </li>)}</ul>:<small>Henüz karar yok.</small>}
    </section>

    <section className="shift-task" aria-label="Devlet kurumları">
      <strong>Devlet kurumları</strong>
      {institutions.map(([id,name])=><details key={id}><summary>{name}</summary><ul className="company-payroll">
        {state.offices.filter(o=>o.institution===id).map(o=><li key={o.id} data-office={o.id}>{o.title} · {holderText(o)}</li>)}</ul></details>)}
    </section>

    <section className="shift-task" aria-label="Yönetim kademeleri">
      <strong>Çınar İli · {byId.get('governor')&&holderText(byId.get('governor')!)} (vali)</strong>
      {state.districts.map(d=><details key={d.id}><summary>{d.name}</summary><ul className="company-payroll">
        <li data-office={`kaymakam_${d.id}`}>Kaymakam · {holderText(byId.get(`kaymakam_${d.id}`)!)}</li>
        <li data-office={`mayor_${d.id}`}>{d.municipality} Başkanı · {holderText(byId.get(`mayor_${d.id}`)!)}</li>
        {d.hoods.map(h=><li key={h.id} data-office={`headman_${h.id}`}>{h.name} Mahallesi · Muhtar {holderText(byId.get(`headman_${h.id}`)!)}</li>)}
      </ul></details>)}
    </section>
  </div>;
}
