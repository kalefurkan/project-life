import {useEffect,useState} from 'react';
import {buildingDesigns,buildMachines,buildMaterials,buildRules,buildStages,propertyTypes,stageMaterials,type BuildMachine,type BuildMaterial} from '@life/game-config';
import type {ConstructionCommand,ConstructionProject,ConstructionState,HoodZone,PropertyState} from '@life/shared';
import {lotsOf,specOf} from '@life/world-system';
import {AccountError,request,submitAccount} from './account';
import {parseMoney} from './business';
import {formatBalance} from './life';

const lira=(minor:number)=>`₺ ${formatBalance(minor)}`;
const typeName=(type:string)=>propertyTypes[type]?.name??type;
const hoodName=(hood:string)=>specOf[hood as keyof typeof specOf]?.name??hood;
const buildable=Object.entries(propertyTypes).filter(([,value])=>value.build);
/** What the whole rest of the building still needs, minus what is already on site. */
function missing(project:ConstructionProject) {
  const need:Record<string,number>={};
  for(let s=project.stage+(buildStages[project.stage-1].kind==='work'?0:1);s<=buildStages.length;s++)
    for(const [id,n] of Object.entries(stageMaterials(s,project.size))) need[id]=(need[id]??0)+(n??0);
  return Object.entries(need).map(([id,n])=>[id,Math.max(0,n-(project.stock[id]??0))] as const).filter(([,n])=>n>0);
}

/**
 * §18: contracts, the fifteen stages and work on the plot. The plot owner offers a contract; the contractor's owner
 * runs the stages; the company's staff (and its owner) do the timed work units standing on the plot.
 */
export function ConstructionPanel({onChange,onWalk}:{onChange:()=>void;onWalk:(hood:HoodZone,at:{x:number;z:number})=>void}) {
  const [state,setState]=useState<ConstructionState>();
  const [land,setLand]=useState<PropertyState['owned']>([]);
  const [note,setNote]=useState(''), [busy,setBusy]=useState(false), [tick,setTick]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    request<ConstructionState>('construction',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted) setState(value);}).catch(()=>undefined);
    request<PropertyState>('property',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted) setLand(value.owned.filter(item=>item.type==='land'&&!item.building));}).catch(()=>undefined);
    return ()=>abort.abort();
  },[]);
  useEffect(()=>{
    if(!state?.work||state.work.secondsLeft<=0) return;
    const timer=setInterval(()=>setTick(value=>value+1),1000);
    return ()=>clearInterval(timer);
  },[state?.work]);
  if(!state) return <p className="account-description" role="status">İnşaat kayıtları yükleniyor…</p>;
  const send=(command:ConstructionCommand|ConstructionCommand[],done:string)=>{
    setBusy(true);setNote('');
    // Several orders go one after another, so the last answer is the whole site.
    const run=async()=>{let next:ConstructionState|undefined;for(const item of [command].flat()) next=await submitAccount<ConstructionState>('construction/action',item);return next!;};
    run().then(next=>{setState(next);setNote(done);setTick(0);onChange();})
      .catch(error=>setNote(error instanceof AccountError?error.message:'İşlem yapılamadı.')).finally(()=>setBusy(false));
  };
  const left=state.work?Math.max(0,state.work.secondsLeft-tick):0;
  return <div className="property construction">
    {land.length>0&&<Offer land={land} contractors={state.contractors} busy={busy} send={send}/>}
    {state.company&&<section className="shift-task" aria-label="İş makineleri">
      <strong>{state.company.name} · {lira(state.company.balanceMinor)}</strong>
      <small>Makineler: {state.company.machines.length?state.company.machines.map(id=>buildMachines[id as BuildMachine]?.name??id).join(', '):'yok'}</small>
      <BuyMachine busy={busy} send={send}/>
    </section>}
    {state.projects.length===0&&<p className="account-description">Açık inşaat yok. Arsan varsa bir inşaat şirketine sözleşme önerebilirsin; inşaat şirketin varsa belediye ihalelerine Şirket panelinden teklif verebilirsin.</p>}
    {state.projects.map(project=><Project key={project.id} project={project} busy={busy} send={send}
      work={state.work?.projectId===project.id?left:null} onWalk={onWalk}/>)}
    {note&&<p className="account-description" role="status">{note}</p>}
  </div>;
}

function Offer({land,contractors,busy,send}:{land:PropertyState['owned'];contractors:ConstructionState['contractors'];busy:boolean;send:(command:ConstructionCommand|ConstructionCommand[],done:string)=>void}) {
  const [plot,setPlot]=useState(land[0].id), [company,setCompany]=useState(''), [type,setType]=useState(''), [price,setPrice]=useState(''), [design,setDesign]=useState(0);
  return <section className="shift-task" aria-label="Sözleşme öner">
    <strong>Arsana bina yaptır</strong>
    <label>Arsa<select value={plot} onChange={event=>setPlot(event.target.value)}>{land.map(item=><option key={item.id} value={item.id}>{hoodName(item.hood)} · {item.lot}</option>)}</select></label>
    <label>Müteahhit<select value={company} onChange={event=>setCompany(event.target.value)}><option value="">Seç</option>
      {contractors.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    {contractors.length===0&&<small>Şehirde henüz inşaat şirketi yok.</small>}
    <label>Yapı türü<select value={type} onChange={event=>setType(event.target.value)}><option value="">Seç</option>
      {buildable.map(([key,value])=><option key={key} value={key}>{value.name} · tahmini maliyet {lira(value.build!.costMinor)}</option>)}</select></label>
    <label>Cephe tasarımı<select value={design} onChange={event=>setDesign(Number(event.target.value))}>{buildingDesigns.map((item,index)=><option key={item.name} value={index}>{item.name}</option>)}</select></label>
    <label>Sözleşme bedeli (₺)<input value={price} inputMode="decimal" onChange={event=>setPrice(event.target.value)}/></label>
    <small>Bedel, şirket kabul edince banka hesabından emanete alınır ve teslimde şirkete ödenir.</small>
    <button type="button" className="account-primary" disabled={busy||!company||!type||parseMoney(price)<1}
      onClick={()=>send({kind:'offer',propertyId:plot,companyId:company,buildType:type,priceMinor:parseMoney(price),design},'Sözleşme önerisi şirkete gitti.')}>Sözleşme öner</button>
  </section>;
}

function BuyMachine({busy,send}:{busy:boolean;send:(command:ConstructionCommand|ConstructionCommand[],done:string)=>void}) {
  const [machine,setMachine]=useState('');
  return <>
    <label>Makine satın al<select value={machine} onChange={event=>setMachine(event.target.value)}><option value="">Seç</option>
      {Object.entries(buildMachines).map(([key,value])=><option key={key} value={key}>{value.name} · {lira(value.priceMinor)}</option>)}</select></label>
    <button type="button" className="account-secondary" disabled={busy||!machine} onClick={()=>send({kind:'buy_machine',machine},'Makine şirkete katıldı.')}>Satın al</button>
  </>;
}

function Project({project,busy,send,work,onWalk}:{project:ConstructionProject;busy:boolean;send:(command:ConstructionCommand|ConstructionCommand[],done:string)=>void;work:number|null;
  onWalk:(hood:HoodZone,at:{x:number;z:number})=>void}) {
  const stage=buildStages[project.stage-1], projectId=project.id, manager=project.role==='manager';
  const [hire,setHire]=useState('');
  const lack=missing(project), stageNeed=Object.entries(project.stageMaterials);
  const plot=project.hood?lotsOf(project.hood as HoodZone).find(lot=>lot.id===project.propertyId):undefined;
  const advanceLabel=stage.kind==='paper'||stage.kind==='check'?`${stage.name} ücretini öde (${lira(stage.feeMinor??0)}) ve geç`
    :stage.kind==='handover'?'Binayı teslim et':stage.kind==='order'?'Malzeme teslim alındı, hafriyata geç':`${stage.name} bitti, sonraki aşamaya geç`;
  return <section className="shift-task construction-project" aria-label={`İnşaat: ${project.lot}`}>
    <strong>{typeName(project.buildType)} · {hoodName(project.hood)} · {project.lot}</strong>
    <small>{project.company.name} · {project.cityTender?'Belediye ihalesi':`Arsa sahibi: ${project.client??'—'}`} · {lira(project.priceMinor)}</small>
    {project.status==='offered'&&<>
      <small>Sözleşme onay bekliyor.</small>
      {manager&&<button type="button" className="account-primary" disabled={busy} onClick={()=>send({kind:'accept',projectId},'Sözleşme imzalandı; bedel emanette.')}>Sözleşmeyi kabul et</button>}
      <button type="button" className="account-secondary" disabled={busy} onClick={()=>send({kind:project.role==='client'?'cancel':'decline',projectId},'Sözleşme kapandı.')}>{project.role==='client'?'Öneriyi geri çek':'Reddet'}</button>
    </>}
    {project.status==='done'&&<small>Bina teslim edildi.</small>}
    {project.status==='active'&&<>
      <ol className="construction-stages" aria-label="Aşamalar">
        {buildStages.map((item,index)=><li key={item.name} aria-current={index+1===project.stage?'step':undefined} data-done={index+1<project.stage||undefined}>
          {item.name}{project.planDays[index]?` · ${project.planDays[index]} gün`:''}</li>)}
      </ol>
      {project.lateDays!==null&&<small>{project.lateDays>0?`Takvimin ${project.lateDays} gün gerisinde.`:'Takvime uygun ilerliyor.'}</small>}
      <small>Aşama {project.stage}/{buildStages.length}: {stage.name}{stage.kind==='work'?` · iş ${project.progress}/${project.needed}`:''}</small>
      {stageNeed.length>0&&<small>Bu aşamanın malzemesi: {stageNeed.map(([id,n])=>`${buildMaterials[id as BuildMaterial].name} ${project.stock[id]??0}/${n}`).join(' · ')}</small>}
      {stage.machines&&<small>Makine: {stage.machines.map(id=>buildMachines[id].name).join(' ya da ')} · {project.machineReady?'hazır':'yok'}{project.hired?` (kiralık ${buildMachines[project.hired as BuildMachine].name})`:''}</small>}
      {manager&&<>
        <Schedule project={project} busy={busy} save={days=>send({kind:'plan',projectId,days},project.planDays.length?'İnşaat takvimi güncellendi.':'İnşaat takvimi hazırlandı.')}/>
        {lack.length>0&&<>
          <small>Eksik malzeme: {lack.map(([id,n])=>`${buildMaterials[id as BuildMaterial].name} ${n}`).join(' · ')}</small>
          <button type="button" className="account-secondary" disabled={busy} onClick={()=>send(lack.map(([material,quantity])=>({kind:'order',projectId,material,quantity})),'Malzeme sipariş edildi ve şantiyeye geldi.')}>Eksikleri sipariş et ({lira(lack.reduce((sum,[id,n])=>sum+buildMaterials[id as BuildMaterial].unitMinor*n,0))})</button>
        </>}
        {stage.machines&&!project.machineReady&&<>
          <label>Operatörlü makine kirala<select value={hire} onChange={event=>setHire(event.target.value)}><option value="">Seç</option>
            {stage.machines.map(id=><option key={id} value={id}>{buildMachines[id].name} · {lira(buildMachines[id].hireMinor)} bu aşama için</option>)}</select></label>
          <button type="button" className="account-secondary" disabled={busy||!hire} onClick={()=>send({kind:'hire_machine',projectId,machine:hire},'Makine operatörüyle şantiyede.')}>Kirala</button>
        </>}
        <button type="button" className="account-primary" disabled={busy} onClick={()=>send({kind:'advance',projectId},stage.kind==='handover'?'Bina teslim edildi.':'Sonraki aşamaya geçildi.')}>{advanceLabel}</button>
      </>}
      {(manager||project.role==='staff')&&stage.kind==='work'&&<>
        <small>Şantiye işi: her birim {buildRules.unitSeconds} sn sürer ve şirket hesabından {lira(buildRules.unitPayMinor)} (vergi öncesi) öder. Arsanın yanında durmalısın.</small>
        {plot&&<button type="button" className="account-secondary" onClick={()=>onWalk(project.hood as HoodZone,{x:plot.x,z:plot.z+plot.d/2+1})}>Arsaya yürü</button>}
        {work===null
          ?<button type="button" className="account-primary" disabled={busy||project.progress>=project.needed} onClick={()=>send({kind:'work_start',projectId},'İş birimi başladı.')}>Şantiyede çalış</button>
          :<button type="button" className="account-primary" disabled={busy||work>0} onClick={()=>send({kind:'work_finish',projectId},'İş birimi bitti; ücret cüzdanına geçti.')}>{work>0?`Çalışıyorsun… ${work} sn`:'İş birimini bitir'}</button>}
      </>}
    </>}
  </section>;
}

/** The contractor's schedule: days for each stage. Stages already done keep their days; the rest can be changed at any time. */
function Schedule({project,busy,save}:{project:ConstructionProject;busy:boolean;save:(days:number[])=>void}) {
  const suggested=buildStages.map(item=>item.kind==='work'?Math.max(1,(item.work??1)*project.size/2|0):1);
  const [days,setDays]=useState<number[]>(project.planDays.length?project.planDays:suggested);
  const total=days.reduce((sum,value)=>sum+value,0);
  return <details className="construction-schedule" open={project.planDays.length===0}>
    <summary>{project.planDays.length?`İnşaat takvimi · ${project.planDays.reduce((sum,value)=>sum+value,0)} gün`:'İnşaat takvimi · henüz yok'}</summary>
    <div className="schedule-grid" role="group" aria-label="Aşama günleri">
      {buildStages.map((item,index)=><label key={item.name}>{item.name}
        <input type="number" min={0} max={10} value={days[index]} disabled={busy||index<project.stage-1}
          onChange={event=>{const next=[...days];next[index]=Math.max(0,Math.min(10,Math.round(Number(event.target.value)||0)));setDays(next);}}/></label>)}
    </div>
    <small>Toplam {total} gün</small>
    <button type="button" className="account-secondary" disabled={busy} onClick={()=>save(days)}>{project.planDays.length?'Takvimi güncelle':'İnşaat takvimini hazırla'}</button>
  </details>;
}
