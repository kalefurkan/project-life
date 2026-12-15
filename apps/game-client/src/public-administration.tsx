import {useState} from 'react';
import {buildRules,fiscalRules,localFiscalRules,ministryDutyLimit,ministryDutyTargets,municipalJobs,municipalProjectKinds,municipalWageMinor,publicActions,type PublicAction} from '@life/game-config';
import type {GovernmentState,PublicAdministrationCommand} from '@life/shared';
import {districtOfRow} from '@life/game-config';
import {isOutdoor,specOf} from '@life/world-system';
import {t as tt} from './i18n';

const money=(minor:number)=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(minor/100);
const jobName=(role:string)=>municipalJobs[role as keyof typeof municipalJobs]??role;
const recordName=(action:string)=>publicActions[action as PublicAction]??action;
const statusNames={open:'Oylamada',approved:'Kabul edildi',rejected:'Reddedildi',assigned:'Uygulama bekliyor',completed:'Tamamlandı',expired:'Süresi doldu'} as const;
type Option={id:string;label:string};
type Draft={action:PublicAction;scope:string;targets?:Option[];budget?:boolean};
type Props={state:GovernmentState;busy:boolean;note:string;send:(body:PublicAdministrationCommand,done:string)=>void};

function draftsOf(state:GovernmentState):Draft[] {
  const drafts:Draft[]=[];
  const held=state.offices.filter(o=>state.mine.includes(o.id));
  const add=(scope:string,actions:PublicAction[])=>drafts.push(...actions.map(action=>({scope,action})));
  const names=(offices:GovernmentState['offices'])=>offices.map(o=>({id:o.id,label:o.title}));
  for(const office of held) {
    switch(office.institution) {
      case 'municipality':
        drafts.push({scope:office.area,action:'service',targets:state.vacancies.filter(job=>job.districtId===office.area&&job.state==='active')
          .map(job=>({id:job.id,label:jobName(job.role)+' · '+job.hired}))});
        drafts.push({scope:office.area,action:'local_tax',targets:[{id:'property',label:'Mülk vergisi'},{id:'business_licence',label:'İşyeri ruhsatı'}]});
        break;
      case 'district_governorship': {
        const mayor=state.offices.filter(o=>o.id===`mayor_${office.area}`);
        const local=state.offices.filter(o=>o.institution==='headman'&&isOutdoor(o.area)&&districtOfRow(specOf[o.area].row).id===office.area);
        drafts.push({scope:office.area,action:'district_coordination',targets:names(mayor)});
        for(const action of ['district_inspection','district_administration'] as const) {
          drafts.push({scope:office.area,action,targets:names([...mayor,...local])});
        }
        break;
      }
      case 'governorship':
        drafts.push({scope:'cinar',action:'provincial_coordination',targets:names(state.offices.filter(o=>o.institution==='district_governorship'||o.level==='province'&&o.id!=='governor'))});
        drafts.push({scope:'cinar',action:'project_audit',targets:state.municipalProjects.map(project=>({
          id:project.id,label:`${municipalProjectKinds[project.kind as keyof typeof municipalProjectKinds]??project.kind} · ${project.hood}`,
        }))});
        drafts.push({scope:'cinar',action:'provincial_budget',budget:true});
        for(const district of state.districts) drafts.push({scope:district.id,action:'district_budget',budget:true});
        break;
      case 'ministry':
        drafts.push({scope:office.id,action:'ministry_policy',targets:[{id:'duty_limit',label:'Eşzamanlı kurumsal görev sınırı'}]});
        drafts.push({scope:office.id,action:'ministry_budget',budget:true});
        drafts.push({scope:office.id,action:'ministry_duty',targets:names(state.offices.filter(o=>o.id===office.id||ministryDutyTargets[office.id]?.includes(o.id)))});
        break;
      case 'parliament':
        if(office.id.startsWith('deputy_')) {
          add('national',['bill']);
          drafts.push({action:'tax_law',scope:'national',targets:Object.entries(fiscalRules).map(([id,rule])=>({
            id,label:`${rule.name} (%${rule.min/100}–%${rule.max/100})`,
          }))});
        }
        break;
      case 'presidency':
        add('national',['presidential_direction']);
        drafts.push({scope:'national',action:'national_budget',budget:true});
        for(const district of state.districts) drafts.push({scope:district.id,action:'investment',budget:true});
        for(const cabinet of state.offices.filter(o=>o.institution==='ministry')) add(cabinet.id,['cabinet']);
        break;
    }
  }
  return drafts;
}

export function PublicAdministration({state,busy,note,send}:Props) {
  const [draftId,setDraftId]=useState('');
  const [jobRole,setJobRole]=useState<keyof typeof municipalJobs>('parks');
  const [shifts,setShifts]=useState('5');
  const drafts=draftsOf(state);
  const selected=drafts.find(item=>item.action+'/'+item.scope===draftId)??drafts[0];
  const mayor=state.offices.find(office=>state.mine.includes(office.id)&&office.institution==='municipality');
  const scopeName=(scope:string)=>state.districts.find(d=>d.id===scope)?.municipality
    ??state.offices.find(o=>o.id===scope)?.title??(scope==='national'?'Ardıçova Cumhuriyeti':scope==='cinar'?'Çınar İli':scope);
  const targetName=(target:string)=>state.offices.find(o=>o.id===target)?.title
    ??state.vacancies.find(v=>v.id===target)?.hired
    ??state.municipalProjects.find(v=>v.id===target)?.hood
    ??fiscalRules[target as keyof typeof fiscalRules]?.name
    ??({duty_limit:'Kurumsal görev sınırı'} as Record<string,string>)[target]??'Kayıtlı hedef';
  return <section className="shift-task" aria-label={tt('sfa1942c')}>
    <strong>{tt('sfa1942c')}</strong>
    {note&&<small role="status">{note}</small>}
    <details><summary>{tt('s0e19542')}</summary>
      <ul className="company-payroll">{state.publicLimits.map(item=><li key={item.scope}>{scopeName(item.scope)} · {money(item.ceilingMinor)}</li>)}</ul>
    </details>
    {selected&&<details open><summary>{tt('sd0e7ee8')}</summary>
      <label>Yetki<select value={selected.action+'/'+selected.scope} onChange={event=>setDraftId(event.target.value)}>
        {drafts.map(item=><option key={item.action+'/'+item.scope} value={item.action+'/'+item.scope}>{recordName(item.action)} · {scopeName(item.scope)}</option>)}
      </select></label>
      <form className="company-form" key={selected.action+'/'+selected.scope} onSubmit={event=>{
        event.preventDefault();
        const data=new FormData(event.currentTarget);
        const value=Number(data.get('value')??0);
        send({kind:'create_public_record',action:selected.action,scope:selected.scope,target:String(data.get('target')??''),
          title:String(data.get('title')),detail:String(data.get('detail')),value:selected.action==='ministry_policy'?value:Math.round(value*100)},'İşlem kaydedildi.');
      }}>
        {selected.targets&&<label>Hedef<select name="target" required>
          <option value="">{tt('scb9c446')}</option>
          {selected.targets.map(target=><option key={target.id} value={target.id}>{target.label}</option>)}
        </select></label>}
        <label>{selected.action==='cabinet'?'Adayın tam karakter adı':'Başlık'}<input name="title" required minLength={3} maxLength={80}/></label>
        <label>Gerekçe veya görev açıklaması<input name="detail" required minLength={3} maxLength={500}/></label>
        {selected.budget&&<label>Tutar (₺)<input name="value" type="number" required min=".01" max="1000000" step=".01"/></label>}
        {(selected.action==='local_tax'||selected.action==='tax_law')&&<>
          <label>Önerilen oran (%)<input name="value" type="number" required min="0" max={selected.action==='local_tax'?localFiscalRules.business_licence/100:125} step=".01"/></label>
          <small>{selected.action==='tax_law'?'Dört milletvekili ve Maliye Bakanı onayı gerekir.':'Belediye meclisinin üç kabul oyu gerekir.'} Kabul edilen oran ertesi oyun günü uygulanır.</small>
        </>}
        {selected.action==='ministry_policy'&&<label>En fazla açık görev<input name="value" type="number" required min={ministryDutyLimit.min} max={ministryDutyLimit.max} step={1}/></label>}
        <button className="account-primary" disabled={busy||selected.targets?.length===0}>{tt('sb809440')}</button>
        {selected.targets?.length===0&&<small>{tt('sd9d2951')}</small>}
      </form>
    </details>}
    {state.records.length>0&&<details open><summary>{tt('s2e640ed')}</summary>
      {state.records.map(item=><div key={item.id} className="election-contest">
        <strong>{item.title} · {recordName(item.action)}</strong>
        <small>{scopeName(item.scope)} · {item.author} · {statusNames[item.status]}{item.target&&' · '+targetName(item.target)}</small>
        <small>{item.detail}</small>
        {(item.action==='local_tax'||item.action==='tax_law')?<small>Önerilen oran %{(item.value/100).toLocaleString('tr-TR')}</small>
          :item.action==='ministry_policy'?<small>En fazla {item.value} açık görev</small>
          :item.value>0&&<small>{money(item.value)}</small>}
        {item.quorum>0&&<small>{item.yes} kabul, {item.no} ret · Gerekli kabul {item.quorum}</small>}
        {item.canVote&&<div className="bank-actions">
          <button className="account-primary" disabled={busy} onClick={()=>send({kind:'vote_public_record',id:item.id,approve:true},'Kabul oyu kaydedildi.')}>Kabul oyu ver</button>
          <button className="account-secondary" disabled={busy} onClick={()=>send({kind:'vote_public_record',id:item.id,approve:false},'Ret oyu kaydedildi.')}>Ret oyu ver</button>
        </div>}
        {item.comments.map(comment=><small key={comment.author}>{comment.author} · {comment.text}</small>)}
        {(item.canComplete||item.canDiscuss)&&<form className="company-form" onSubmit={event=>{
          event.preventDefault();
          const text=String(new FormData(event.currentTarget).get('report'));
          send(item.canComplete?{kind:'complete_public_record',id:item.id,outcome:text}:{kind:'discuss_public_record',id:item.id,text},
            item.canComplete?'Görev sonuçlandırıldı.':'Bütçe görüşü kaydedildi.');
        }}>
          <label>{item.canComplete?'Sonuç raporu':'Bütçe görüşü'}<input name="report" required minLength={3} maxLength={500}/></label>
          <button className="account-secondary" disabled={busy}>{item.canComplete?'Görevi sonuçlandır':'Görüşü kaydet'}</button>
        </form>}
        {item.outcome&&<small>Sonuç · {item.outcome}</small>}
      </div>)}
    </details>}
    <details open><summary>{tt('s5b9fd73')}</summary>
      {mayor&&<form className="company-form" onSubmit={event=>{
        event.preventDefault();
        send({kind:'open_municipal_vacancy',role:jobRole,district:mayor.area,shifts:Number(shifts)},'Kadro ilanı yayımlandı.');
      }}>
        <label>Kadro<select value={jobRole} onChange={event=>setJobRole(event.target.value as keyof typeof municipalJobs)}>
          {Object.entries(municipalJobs).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>Vardiya sayısı<input type="number" min={1} max={20} required value={shifts} onChange={event=>setShifts(event.target.value)}/></label>
        <button className="account-primary" disabled={busy}>{tt('sb30dc3e')}</button>
      </form>}
      {!state.vacancies.length&&<small>{tt('se464b3c')}</small>}
      {state.vacancies.map(job=><div key={job.id} className="election-contest">
        <strong>{jobName(job.role)} · {scopeName(job.districtId)}</strong>
        <small>{job.paidShifts}/{job.shifts} vardiya · Brüt {money(municipalWageMinor)} / vardiya
          {job.hired&&' · '+job.hired} · {{open:'Başvuruya açık',active:'Görevde',completed:'Tamamlandı',cancelled:'Kapatıldı'}[job.state]}</small>
        {job.state==='open'&&!job.applied&&mayor?.area!==job.districtId&&<button className="account-secondary" disabled={busy}
          onClick={()=>send({kind:'apply_municipal_vacancy',id:job.id},'Başvurun kaydedildi.')}>Başvur</button>}
        {job.state==='open'&&job.applied&&<small>{tt('se879b3f')}</small>}
        {job.applicants.map(applicant=><button key={applicant.id} className="account-secondary" disabled={busy}
          onClick={()=>send({kind:'hire_municipal_worker',id:job.id,candidateId:applicant.id},'Aday işe alındı.')}>{applicant.name} adlı adayı işe al</button>)}
        {mayor?.area===job.districtId&&['open','active'].includes(job.state)&&<button className="account-secondary" disabled={busy}
          onClick={()=>send({kind:'end_municipal_vacancy',id:job.id},'Kadro kapatıldı.')}>Kadroyu kapat</button>}
        {job.mine&&job.state==='active'&&<>
          <small>İlçenin açık alanında çalış · {buildRules.unitSeconds} saniye · Oyun günü başına bir vardiya.</small>
          <button className="account-primary" disabled={busy} onClick={()=>job.workStarted
            ?send({kind:'finish_municipal_shift',id:job.id},'Vardiya tamamlandı ve ücret ödendi.')
            :send({kind:'start_municipal_shift',id:job.id},'Belediye vardiyası başladı.')}>
            {job.workStarted?'Vardiyayı tamamla':'Vardiyaya başla'}
          </button>
        </>}
      </div>)}
    </details>
  </section>;
}
