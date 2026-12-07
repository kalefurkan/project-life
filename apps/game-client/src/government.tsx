import {isOutdoor,isPublicFacility,municipalSite,publicFacilitySite} from '@life/world-system';
import {TreasuryPanel} from './treasury';
import {PublicAdministration} from './public-administration';
import {ElectionsPanel} from './elections';
import {PartiesPanel} from './parties';
import {useCallback,useEffect,useState} from 'react';
import {buildRules,decisions,municipalProjectKinds,municipalWorkSteps,type Power} from '@life/game-config';
import type {GovernmentCommand,GovernmentOffice,GovernmentState,HoodZone,Point} from '@life/shared';
import {AccountError,request,submitAccount} from './account';

const holderText=(o:GovernmentOffice)=>o.holder?o.holder.name:`${o.deputy} (NPC vekil)`;
const projectStatus={submitted:'Ön inceleme bekliyor',reviewed:'Ön inceleme tamamlandı',returned:'İade edildi'} as const;
const projectTitle=(kind:string)=>municipalProjectKinds[kind as keyof typeof municipalProjectKinds]??kind;
const statusText={open:'Onay bekliyor',passed:'Kabul edildi',rejected:'Reddedildi',expired:'Süresi doldu'} as const;

const liraFormat=new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'});
const money=(minor:number)=>liraFormat.format(minor/100);
const municipalTenderStatus={open:'Teklif alınıyor',awarded:'Kazanan belirlendi',delivered:'Teslim edildi',failed:'Başarısız',void:'Kapandı'} as const;
const allocationStatus={pending:'Onay bekliyor',approved:'Ödenek ayrıldı',rejected:'Reddedildi'} as const;

function AllocationRequest({busy,available,send}:{busy:boolean;available:number;send:(minor:number)=>void}) {
  const [amount,setAmount]=useState('');
  const minor=Math.round(Number(amount)*100);
  const valid=Number.isSafeInteger(minor)&&minor>0&&minor<=available;
  return <form className="company-form" onSubmit={event=>{event.preventDefault();if(valid&&!busy) send(minor);}}>
    <label>Ödenek tutarı (₺)<input type="number" min=".01" step=".01" max={available/100}
      value={amount} onChange={event=>setAmount(event.target.value)}/></label>
    <button className="account-secondary" disabled={busy||!valid}>Ödenek iste</button>
  </form>;
}

/** §20: the fictional state — its levels, institutions and offices, and decisions that need more than one office. */
export function GovernmentPanel({character,onBalanceChange,onMunicipalDelivery,onWalk}:{character:string;onBalanceChange:()=>void;onMunicipalDelivery:()=>void;onWalk:(hood:HoodZone,point:Point)=>void}) {
  const [view,setView]=useState<'government'|'parties'|'elections'|'treasury'>('government');
  const [state,setState]=useState<GovernmentState>();
  const [note,setNote]=useState(''), [busy,setBusy]=useState(false), [value,setValue]=useState('');
  const [projectKind,setProjectKind]=useState<keyof typeof municipalProjectKinds>('park');
  const [projectHood,setProjectHood]=useState('');
  const [projectNote,setProjectNote]=useState('');
  const [budgetNote,setBudgetNote]=useState('');
  const [publicNote,setPublicNote]=useState('');
  const load=useCallback(()=>request<GovernmentState>('government').then(setState).catch(()=>undefined),[]);
  useEffect(()=>{if(view==='government') void load();},[load,view]);
  const navigation=<nav className="bank-actions government-nav" aria-label="Devlet bölümleri">
    <button className="account-secondary" aria-pressed={view==='government'} onClick={()=>setView('government')}>Kurumlar</button>
    <button className="account-secondary" aria-pressed={view==='parties'} onClick={()=>setView('parties')}>Partiler</button>
    <button className="account-secondary" aria-pressed={view==='treasury'} onClick={()=>setView('treasury')}>Hazine</button>
    <button className="account-secondary" aria-pressed={view==='elections'} onClick={()=>setView('elections')}>Seçimler</button>
  </nav>;
  if(view==='parties') return <>{navigation}<PartiesPanel character={character} onBalanceChange={onBalanceChange}/></>;
  if(view==='elections') return <>{navigation}<ElectionsPanel/></>;
  if(view==='treasury') return <>{navigation}<TreasuryPanel districts={state?.districts??[]}/></>;
  if(!state) return <p className="account-description" role="status">Devlet kayıtları yükleniyor…</p>;
  const send=(body:GovernmentCommand,done:string,publicAction=false)=>{
    const feedback=publicAction?setPublicNote:['request_municipal_allocation','decide_municipal_allocation','publish_municipal_tender','start_municipal_work','finish_municipal_work','accept_municipal_delivery'].includes(body.kind)?setBudgetNote:
      body.kind==='propose_municipal_project'||body.kind==='review_municipal_project'?setProjectNote:setNote;
    setBusy(true);feedback('');
    submitAccount<GovernmentState>('government/action',body).then(next=>{setState(next);feedback(done);if(body.kind==='accept_municipal_delivery') onMunicipalDelivery();if(body.kind==='finish_municipal_shift') onBalanceChange();})
      .catch(error=>feedback(error instanceof AccountError?error.message:'İşlem yapılamadı.')).finally(()=>setBusy(false));
  };
  const byId=new Map(state.offices.map(o=>[o.id,o]));
  const mine=state.mine.map(id=>byId.get(id)!).filter(Boolean);
  const powers=[...new Set(mine.flatMap(o=>o.powers))] as Power[];
  const mayor=mine.find(o=>o.institution==='municipality');
  const district=state.districts.find(d=>d.id===mayor?.area);
  const projectHoods=district?.hoods.filter(item=>{
    if(!isOutdoor(item.id)) return false;
    if(projectKind==='new_road'||projectKind==='new_park') return Boolean(municipalSite(item.id,projectKind));
    return !isPublicFacility(projectKind)||Boolean(publicFacilitySite(item.id,projectKind));
  })??[];
  const hood=projectHoods.find(h=>h.id===projectHood)?.id??projectHoods[0]?.id??'';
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

    <section className="shift-task municipal-projects" aria-label="Belediye proje önerileri">
      <strong>Belediye proje önerileri</strong>
      {district&&<form className="company-form" onSubmit={event=>{
        event.preventDefault();
        if(hood&&!busy) send({kind:'propose_municipal_project',project:projectKind,hood},'Proje ön incelemeye gönderildi.');
      }}>
        <label>Proje türü<select value={projectKind} onChange={event=>setProjectKind(event.target.value as keyof typeof municipalProjectKinds)}>
          {Object.entries(municipalProjectKinds).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select></label>
        <label>Proje mahallesi<select value={hood} onChange={event=>setProjectHood(event.target.value)}>
          {projectHoods.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <button className="account-primary" disabled={busy||!hood}>Proje öner</button>
      </form>}
      {projectNote&&<small role="status">{projectNote}</small>}
      {state.municipalProjects.length?<ul className="company-payroll">{state.municipalProjects.map(project=>{
        const area=state.districts.find(item=>item.id===project.districtId);
        const neighbourhood=area?.hoods.find(item=>item.id===project.hood)?.name??project.hood;
        return <li key={project.id}>
          <strong>{projectTitle(project.kind)} · {neighbourhood}</strong>
          <small>{projectStatus[project.status]} · Öneren {project.proposer}{project.reviewer&&' · İnceleyen '+project.reviewer}</small>
          {project.status==='submitted'&&state.mine.includes(`kaymakam_${project.districtId}`)&&<div className="bank-actions">
            <button className="account-primary" disabled={busy} onClick={()=>send({kind:'review_municipal_project',proposalId:project.id,approve:true},'Ön inceleme kaydedildi.')}>Ön incelemeyi tamamla</button>
            <button className="account-secondary" disabled={busy} onClick={()=>send({kind:'review_municipal_project',proposalId:project.id,approve:false},'Öneri iade edildi.')}>İade et</button>
          </div>}
        </li>;
      })}</ul>:<small>Henüz öneri yok.</small>}
    </section>

    <section className="shift-task municipal-projects" aria-label="Belediye bütçeleri">
      <strong>Belediye bütçeleri</strong>
      <small>Onaylanan ödenek bütçe tavanından ayrılır. Harcama, ihale ve ödeme aşamasında gerçekleşir.</small>
      {budgetNote&&<small role="status">{budgetNote}</small>}
      {state.budgets.map(budget=>{
        const area=state.districts.find(item=>item.id===budget.districtId);
        const available=Math.max(0,budget.ceilingMinor-budget.approvedMinor);
        const proposals=state.municipalProjects.filter(project=>project.districtId===budget.districtId&&project.status==='reviewed'
          &&!state.allocations.some(a=>a.proposalId===project.id&&a.status!=='rejected'));
        return <details key={budget.districtId} open={mayor?.area===budget.districtId||undefined}>
          <summary>{area?.municipality} · Kullanılabilir {money(available)}</summary>
          <ul className="company-payroll">
            <li>Tavan {money(budget.ceilingMinor)}</li>
            <li>Proje ve personel taahhütleri {money(budget.approvedMinor)}</li>
            <li>Onay bekleyen {money(budget.pendingMinor)}</li>
          </ul>
          {mayor?.area===budget.districtId&&proposals.map(project=><div key={project.id} className="election-contest">
            <strong>{projectTitle(project.kind)} · {area?.hoods.find(item=>item.id===project.hood)?.name}</strong>
            <AllocationRequest busy={busy} available={available} send={amountMinor=>send(
              {kind:'request_municipal_allocation',proposalId:project.id,amountMinor},'Ödenek teklifi onaya gönderildi.')}/>
          </div>)}
          {state.allocations.filter(item=>item.districtId===budget.districtId).map(item=>{
            const steps=municipalWorkSteps[item.project as keyof typeof municipalWorkSteps];
            const tenderId=item.tenderId;
            const site=(item.project==='new_road'||item.project==='new_park')&&isOutdoor(item.hood)
              ?municipalSite(item.hood,item.project):undefined;
            return <div key={item.id} className="election-contest">
            <strong>{projectTitle(item.project)} · {area?.hoods.find(h=>h.id===item.hood)?.name} · {money(item.amountMinor)}</strong>
            <small>{allocationStatus[item.status]} · Öneren {item.proposer}{item.decidedBy&&' · Karar veren '+item.decidedBy}</small>
            {item.tenderStatus&&<small>İhale · {municipalTenderStatus[item.tenderStatus]}</small>}
            {item.contractor&&<small>Yüklenici {item.contractor}</small>}
            {item.tenderStatus==='delivered'&&item.paidMinor!==null&&<small>Kabul eden {item.acceptedBy} · Ödenen {money(item.paidMinor)}</small>}
            {site&&(item.tenderStatus==='awarded'||item.tenderStatus==='delivered')&&<button className="account-secondary"
              onClick={()=>onWalk(item.hood as HoodZone,site)}>Proje alanına git</button>}
            {item.tenderStatus==='awarded'&&tenderId&&steps&&<>
              <small>Saha işi {item.progress}/{steps.length} · {site?'Yeni proje alanı':isPublicFacility(item.project)?'Tesis girişi':'Mahalle varış noktası'}</small>
              {item.progress===steps.length&&<small>Kaymakamın sahada kabulü bekleniyor.</small>}
              {item.crew&&item.progress<steps.length&&<>
                <small>{steps[item.progress]} · {buildRules.unitSeconds} saniye</small>
                <button className="account-secondary" disabled={busy} onClick={()=>item.workStarted
                  ?send({kind:'finish_municipal_work',tenderId},'Saha adımı tamamlandı.')
                  :send({kind:'start_municipal_work',tenderId},'Saha adımı başladı.')}>
                  {item.workStarted?'Adımı tamamla':'Adımı başlat'}
                </button>
              </>}
              {item.canInspect&&!item.crew&&item.progress===steps.length&&<button className="account-primary" disabled={busy}
                onClick={()=>send({kind:'accept_municipal_delivery',tenderId},'Teslim kabul edildi ve yükleniciye ödeme yapıldı.')}>Teslimi kabul et ve öde</button>}
            </>}
            {item.status==='approved'&&!item.tenderStatus&&mayor?.area===budget.districtId&&<button className="account-primary"
              disabled={busy} onClick={()=>send({kind:'publish_municipal_tender',allocationId:item.id},'Belediye ihalesi yayımlandı.')}>İhaleyi yayımla</button>}
            {item.status==='pending'&&state.mine.includes('minister_finance')&&<div className="bank-actions">
              <button className="account-primary" disabled={busy} onClick={()=>send({kind:'decide_municipal_allocation',allocationId:item.id,approve:true},'Ödenek ayrıldı.')}>Ödeneği onayla</button>
              <button className="account-secondary" disabled={busy} onClick={()=>send({kind:'decide_municipal_allocation',allocationId:item.id,approve:false},'Teklif reddedildi.')}>Teklifi reddet</button>
            </div>}
          </div>;})}
        </details>;
      })}
    </section>

    <PublicAdministration state={state} busy={busy} note={publicNote} send={(body,done)=>send(body,done,true)}/>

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
        {state.offices.filter(o=>o.institution===id).map(o=><li key={o.id} data-office={o.id}>{o.title} · {holderText(o)} · {o.selection==='elected'?'Seçim':'Atama'}</li>)}</ul></details>)}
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
