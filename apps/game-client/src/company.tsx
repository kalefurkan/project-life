import {useCallback,useEffect,useState} from 'react';
import {companyCareerRules,companyDepartments,companyRoles,companyRules,companyShiftRules,companyTradeRules} from '@life/game-config';
import type {CompanyApplicant,CompanyCommand,CompanyDepartment,CompanyOwnedListing,CompanyState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {formatBalance} from './life';

const sectorName=(id:string)=>(companyRules.sectors as Record<string,string>)[id]??id;
const parseMoney=(input:string)=>{
  const value=input.trim();
  return /^\d{1,5}([.,]\d{1,2})?$/.test(value)?Math.round(Number(value.replace(',','.'))*100):0;
};
const money=(minor:number)=>`₺ ${formatBalance(minor)}`;

export function useCompany(open:boolean,registered:boolean,onMoney:()=>void) {
  const [state,setState]=useState<CompanyState>();
  const [error,setError]=useState('');
  // Kept apart from refusals: a background refresh must not wipe the reason an action was refused.
  const [loadError,setLoadError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=useCallback(async(signal?:AbortSignal)=>{
    try {setState(await request<CompanyState>('company',{signal}));setLoadError('');}
    catch(failure) {if(!signal?.aborted) setLoadError(failure instanceof AccountError?failure.message:'Şirket bilgileri alınamadı.');}
  },[]);
  useEffect(()=>{
    if(!open||!registered) return;
    const abort=new AbortController();
    void load(abort.signal);
    // New applicants and wages show up without reopening the panel.
    const timer=window.setInterval(()=>void load(abort.signal),8000);
    return ()=>{abort.abort();window.clearInterval(timer);};
  },[open,registered,load]);
  async function act(command:CompanyCommand) {
    if(busy) return;
    setBusy(true);setError('');
    try {
      setState(await submitAccount<CompanyState>('company/action',{...command,requestId:crypto.randomUUID()}));
      onMoney();
    } catch(failure) {
      setError(failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.');
      void load();
    } finally {setBusy(false);}
  }
  return {state,error:error||loadError,busy,act};
}
type Company = ReturnType<typeof useCompany>;

export function CompanyPanel({company,registered}:{company:Company;registered:boolean}) {
  const [chosen,setTab]=useState<'jobs'|'mine'|null>(null);
  if(!registered) return <p className="account-description">Şirket işlemleri için Hesap menüsünden bir karakter oluştur.</p>;
  const {state,error}=company;
  if(!state) return <p role="status" className="account-description">{error||'Şirket bilgileri yükleniyor…'}</p>;
  // Owners open on their company, everyone else on the job board, until a tab is picked.
  const tab=chosen??(state.company?'mine':'jobs');
  return <div className="company-panel">
    <div className="company-tabs" role="tablist">
      <button role="tab" aria-selected={tab==='jobs'} onClick={()=>setTab('jobs')}>İş ilanları</button>
      <button role="tab" aria-selected={tab==='mine'} onClick={()=>setTab('mine')}>{state.company?'Şirketim':state.management?'Departmanım':'Şirket kur'}</button>
    </div>
    {tab==='jobs'?<Jobs company={company} state={state}/>:state.company?<Manage company={company} state={state}/>:state.management
      ?<><Department company={company} view={state.management}/>{state.secondManagement&&<Department company={company} view={state.secondManagement}/>}</>
      :<Found company={company} state={state}/>}
    {error&&<p className="account-error" role="alert">{error}</p>}
  </div>;
}

function Jobs({company,state}:{company:Company;state:CompanyState}) {
  const {busy,act}=company;
  const pending=new Set(state.applications.filter(item=>item.status==='pending').map(item=>item.listingId));
  const applied=new Set(state.applications.map(item=>item.listingId));
  return <>
    {state.employment&&<section className="company-card" aria-label="Mevcut iş">
      <div><strong>{state.employment.position}</strong><small>{state.employment.companyName} · {companyDepartments[state.employment.department]} · {companyRoles[state.employment.role]} · {money(state.employment.wageMinor)} / vardiya</small></div>
      <button className="account-secondary" disabled={busy} onClick={()=>act({kind:'quit'})}>İşten ayrıl</button>
    </section>}
    {(state.employment||state.career.completedShifts>0)&&<CareerProgress career={state.career}/>}
    <ShiftWork company={company} state={state}/>
    <h3>Açık ilanlar</h3>
    {state.listings.length===0&&<p className="account-description">Şu an açık iş ilanı yok.</p>}
    {state.listings.map(item=><div className="product-row" key={item.id}>
      <div><strong>{item.title}</strong><small>{item.companyName} · {money(item.wageMinor)} / vardiya · {item.slotsLeft} kontenjan</small></div>
      <button className="account-primary" disabled={busy||applied.has(item.id)||state.age<item.minAge}
        aria-label={`${item.title} ilanına başvur`} onClick={()=>act({kind:'apply',listingId:item.id})}>
        {pending.has(item.id)?'Başvuruldu':applied.has(item.id)?'Sonuçlandı':'Başvur'}</button>
    </div>)}
    {state.applications.length>0&&<><h3>Başvurularım</h3>
      {state.applications.map(item=><div className="product-row" key={item.id}>
        <div><strong>{item.title}</strong><small>{item.companyName} · {({pending:'Bekliyor',hired:'İşe alındın',rejected:'Reddedildi',withdrawn:'Geri çekildi'})[item.status]}</small></div>
        {item.status==='pending'&&<button className="account-secondary" disabled={busy} onClick={()=>act({kind:'withdraw_application',applicationId:item.id})}>Geri çek</button>}
      </div>)}</>}
  </>;
}

function Department({company,view}:{company:Company;view:NonNullable<CompanyState['management']>}) {
  return view.department==='operations'
    ?<Production company={company} trade={view.trade} hasFunds={view.canProduce}/>
    :<><ListingForm company={company}/><OwnedListings company={company} items={view.listings}/><Applicants company={company} items={view.applicants}/></>;
}

function CareerProgress({career}:{career:CompanyState['career']}) {
  const next=career.nextRank;
  return <section className="shift-task shift-progress" aria-label="Şirket kariyeri">
    <strong>{career.rank}</strong>
    <p className="account-description">{career.xp} XP · {career.completedShifts} tamamlanan vardiya · Vardiya başına +{companyCareerRules.xpPerShift} XP</p>
    {next?<><label htmlFor="company-career-progress">{next.name} için {Math.max(0,next.minXp-career.xp)} XP kaldı{next.minAge?` · en az ${next.minAge} yaş`:''}</label>
      <progress id="company-career-progress" value={career.xp} max={next.minXp}/></>
      :<small>En yüksek kariyer derecesine ulaştın.</small>}
  </section>;
}

function ShiftWork({company,state}:{company:Company;state:CompanyState}) {
  const {shift,employment,lastWage}=state;
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!shift) return;
    const timer=window.setInterval(()=>setNow(Date.now()),200);
    return ()=>window.clearInterval(timer);
  },[shift?.id]);
  const task=shift?companyShiftRules.tasks[shift.completedSteps]:null;
  const seconds=shift?Math.max(0,Math.ceil((Date.parse(shift.readyAt)-now)/1000)):0;
  if(!employment&&!lastWage) return null;
  return <section className="shift-task" aria-label="Şirket vardiyası">
    {shift&&task ? <>
      <div className="shift-progress">
        <label htmlFor="company-shift-progress">Tamamlanan kayıtlar <strong>{shift.completedSteps}/{companyShiftRules.tasks.length}</strong></label>
        <progress id="company-shift-progress" max={companyShiftRules.tasks.length} value={shift.completedSteps}/>
      </div>
      <div className="stock-current"><strong>{task.name}</strong></div>
      <div className="shelf-buttons" aria-label="Kayıt klasörleri">
        {Object.entries(companyShiftRules.folders).map(([choice,name])=>
          <button key={choice} className="account-secondary" disabled={company.busy||seconds>0}
            onClick={()=>company.act({kind:'work_shift',shiftId:shift.id,step:shift.completedSteps,choice})}>{name}</button>)}
      </div>
      <small>{seconds>0?`Kayıt hazırlanıyor · ${seconds} sn`:'Kaydı uygun klasöre gönder.'}</small>
    </>:employment&&<>
      <p className="account-description">Vardiyada üç kaydı doğru klasöre gönder. Oyun günü başına bir vardiya çalışabilirsin.</p>
      <button className="account-primary" disabled={company.busy||!state.canStartShift}
        onClick={()=>company.act({kind:'start_shift'})}>Vardiyaya başla</button>
      {!state.canStartShift&&<small>Bir sonraki oyun gününde yeni vardiya açılır.</small>}
    </>}
    {lastWage&&<p role="status" className="courier-receipt">Son ücret · {money(lastWage.amountMinor)} · {lastWage.status==='paid'?'Ödendi':'Şirketten alacak'}</p>}
  </section>;
}

function Found({company,state}:{company:Company;state:CompanyState}) {
  const [name,setName]=useState('');
  const [companyKind,setKind]=useState<'sole'|'limited'>('sole');
  const [sector,setSector]=useState('retail');
  const need=companyRules.kinds[companyKind].capitalMinor;
  const young=state.age<companyRules.minAge;
  return <form className="company-form" onSubmit={event=>{event.preventDefault();void company.act({kind:'found',name,companyKind,sector});}}>
    <p className="account-description">Şirket kurmak için {companyRules.minAge} yaşında olmalısın (şimdi {state.age}). Sermaye şirket hesabına geçer, ücretler buradan ödenir ve kişisel cüzdanından ayrı tutulur.</p>
    {state.employment&&<p className="account-description">Şirket kurmadan önce işinden ayrılmalısın.</p>}
    <label>Şirket adı<input value={name} maxLength={40} onChange={event=>setName(event.target.value)} placeholder="Örn. Çınar Büfe" autoComplete="off"/></label>
    <label>Tür<select value={companyKind} onChange={event=>setKind(event.target.value as 'sole'|'limited')}>
      {Object.entries(companyRules.kinds).map(([id,kind])=><option key={id} value={id}>{kind.name} · sermaye {money(kind.capitalMinor)}</option>)}</select></label>
    <label>Sektör<select value={sector} onChange={event=>setSector(event.target.value)}>
      {Object.entries(companyRules.sectors).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <button className="account-primary" disabled={company.busy||young||name.trim().length<3}>Şirketi kur · {money(need)}</button>
    {young&&<p className="account-description">Yaşın yetmediği için şirket kurulamaz. Karakterin oyun takviminde yaşlanır.</p>}
  </form>;
}

function Production({company,trade,hasFunds}:{company:Company;trade:NonNullable<CompanyState['company']>['trade'];hasFunds:boolean}) {
  const {product,batchSize,batchCostMinor,unitPriceMinor,stockLimit}=companyTradeRules;
  const saleQuantity=Math.min(trade.stock,trade.demandRemaining);
  const canProduce=trade.stock+batchSize<=stockLimit&&hasFunds;
  return <section className="shift-task" aria-label="Üretim ve satış">
    <h3>Üretim ve satış</h3>
    <strong>{product}</strong>
    <p className="account-description">Stok {trade.stock}/{stockLimit} · Bugünkü kalan talep {trade.demandRemaining} · Birim fiyat {money(unitPriceMinor)}</p>
    <div className="company-buttons">
      <button className="account-secondary" disabled={company.busy||!canProduce}
        onClick={()=>company.act({kind:'produce_goods'})}>Üret · {batchSize} paket · {money(batchCostMinor)}</button>
      <button className="account-primary" disabled={company.busy||saleQuantity===0}
        onClick={()=>company.act({kind:'sell_goods'})}>{saleQuantity>0?`Sat · ${saleQuantity} paket · ${money(saleQuantity*unitPriceMinor)}`:'Sat'}</button>
    </div>
    {!hasFunds&&<small>Üretim için ücret rezervinin üzerinde {money(batchCostMinor)} gerekli.</small>}
  </section>;
}

function Manage({company,state}:{company:Company;state:CompanyState}) {
  const {busy,act}=company;
  const mine=state.company!;
  const [amount,setAmount]=useState('');
  const minor=parseMoney(amount);
  return <>
    <section className="company-card" aria-label="Şirket özeti">
      <div><strong>{mine.name}</strong><small>{companyRules.kinds[mine.kind].name} · {sectorName(mine.sector)}</small></div>
      <span aria-label="Şirket bakiyesi">{money(mine.balanceMinor)}</span>
    </section>
    <dl className="company-figures">
      <div><dt>Tam vardiya bordrosu</dt><dd>{money(mine.dailyPayrollMinor)}</dd></div>
      <div><dt>Gerekli rezerv</dt><dd>{money(mine.reserveMinor)}</dd></div>
      <div><dt>Çekilebilir</dt><dd>{money(mine.withdrawableMinor)}</dd></div>
      <div><dt>Ödenmemiş ücret</dt><dd className={mine.arrearsMinor?'warn':''}>{money(mine.arrearsMinor)}</dd></div>
    </dl>
    <div className="company-form">
      <label>Tutar (₺)<input value={amount} inputMode="decimal" maxLength={8} placeholder="0,00" onChange={event=>setAmount(event.target.value)}/></label>
      <div className="bank-actions">
        <button className="account-primary" disabled={busy||minor<1} onClick={()=>act({kind:'fund',amountMinor:minor})}>Şirkete para yatır</button>
        <button className="account-secondary" disabled={busy||minor<1||minor>mine.withdrawableMinor} onClick={()=>act({kind:'withdraw',amountMinor:minor})}>Şirketten çek</button>
      </div>
    </div>

    <Production company={company} trade={mine.trade} hasFunds={mine.withdrawableMinor>=companyTradeRules.batchCostMinor}/>
    <ListingForm company={company}/>
    <OwnedListings company={company} items={mine.listings}/>
    <Applicants company={company} items={mine.applicants}/>

    <h3>Çalışanlar</h3>
    {mine.staff.length===0&&<p className="account-description">Henüz çalışanın yok.</p>}
    {mine.staff.map(item=><StaffAssignment key={item.id} company={company} item={item}/>)}

    {mine.payroll.length>0&&<><h3>Son ücret ödemeleri</h3>
      <ul className="company-payroll">{mine.payroll.map(item=><li key={item.id}>{item.name} · gün {item.day} · {money(item.amountMinor)} · {item.status==='paid'?'ödendi':'ödenmedi'}</li>)}</ul></>}
  </>;
}

function ListingForm({company}:{company:Company}) {
  const {busy,act}=company;
  const [title,setTitle]=useState('');
  const [wage,setWage]=useState('');
  const [slots,setSlots]=useState('1');
  const wageMinor=parseMoney(wage);
  return <>
    <h3>İş ilanı yayınla</h3>
    <form className="company-form" onSubmit={event=>{event.preventDefault();void act({kind:'post_listing',title,wageMinor,slots:Number(slots)});}}>
      <label>Pozisyon<input value={title} maxLength={40} placeholder="Örn. Kasiyer" onChange={event=>setTitle(event.target.value)}/></label>
      <label>Vardiya ücreti (₺)<input value={wage} inputMode="decimal" maxLength={8} placeholder="0,00" onChange={event=>setWage(event.target.value)}/></label>
      <label>Kontenjan<input value={slots} inputMode="numeric" maxLength={1} onChange={event=>setSlots(event.target.value)}/></label>
      <button className="account-primary" disabled={busy||title.trim().length<3||wageMinor<companyRules.wage.minMinor||wageMinor>companyRules.wage.maxMinor||!/^[1-5]$/.test(slots)}>İlanı yayınla</button>
      <p className="account-description">Ücret {money(companyRules.wage.minMinor)} ile {money(companyRules.wage.maxMinor)} arasında olmalı. İşe alırken şirket hesabında {companyRules.reserveDays} vardiyalık ücret rezervi bulunmalı.</p>
    </form>
  </>;
}

function OwnedListings({company,items}:{company:Company;items:CompanyOwnedListing[]}) {
  const {busy,act}=company;
  return <>
    {items.map(item=><div className="product-row" key={item.id}>
      <div><strong>{item.title}</strong><small>{money(item.wageMinor)} / vardiya · {item.filled}/{item.slots} dolu · {item.status==='open'?'Açık':'Kapalı'}</small></div>
      {item.status==='open'&&<button className="account-secondary" disabled={busy} aria-label={`${item.title} ilanını kapat`} onClick={()=>act({kind:'close_listing',listingId:item.id})}>Kapat</button>}
    </div>)}

  </>;
}

function Applicants({company,items}:{company:Company;items:CompanyApplicant[]}) {
  const {busy,act}=company;
  return <>
    <h3>Başvurular</h3>
    {items.length===0&&<p className="account-description">Bekleyen başvuru yok.</p>}
    {items.map(item=><div className="product-row" key={item.id}>
      <div><strong>{item.name}</strong><small>{item.title} · {item.age} yaş · yeterlilik {item.competence.toLocaleString('tr-TR')} · {money(item.wageMinor)} / vardiya</small></div>
      <div className="company-buttons">
        <button className="account-primary" disabled={busy} aria-label={`${item.name} adayını işe al`} onClick={()=>act({kind:'decide',applicationId:item.id,decision:'hire'})}>İşe al</button>
        <button className="account-secondary" disabled={busy} aria-label={`${item.name} adayını reddet`} onClick={()=>act({kind:'decide',applicationId:item.id,decision:'reject'})}>Reddet</button>
      </div>
    </div>)}

  </>;
}

function StaffAssignment({company,item}:{company:Company;item:NonNullable<CompanyState['company']>['staff'][number]}) {
  const [department,setDepartment]=useState(item.department);
  const [role,setRole]=useState(item.role);
  useEffect(()=>{setDepartment(item.department);setRole(item.role);},[item.department,item.role]);
  return <section className="shift-task" aria-label={`${item.name} departman ve rol`}>
    <div className="product-row">
      <div><strong>{item.name}</strong><small>{item.position} · {money(item.wageMinor)} / vardiya</small><small>{item.career.rank} · {item.career.xp} XP · yeterlilik {item.competence.toLocaleString('tr-TR')}</small></div>
      <button className="account-secondary" disabled={company.busy} aria-label={`${item.name} çalışanını işten çıkar`}
        onClick={()=>company.act({kind:'fire',staffId:item.id})}>İşten çıkar</button>
    </div>
    <form className="company-form" onSubmit={event=>{event.preventDefault();void company.act({kind:'assign_staff',staffId:item.id,department,role});}}>
      <label>Departman<select value={department} onChange={event=>{
        const next=event.target.value as CompanyDepartment;
        setDepartment(next);
        if(next==='general') setRole('member');
      }}>
        {Object.entries(companyDepartments).map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Rol<select value={role} onChange={event=>setRole(event.target.value as typeof role)}>
        <option value="member">{companyRoles.member}</option>
        {department!=='general'&&<><option value="lead">{companyRoles.lead} (18+)</option><option value="director">{companyRoles.director} (25+)</option></>}
      </select></label>
      <button className="account-secondary" disabled={company.busy||(item.department===department&&item.role===role)}>Görevi kaydet</button>
    </form>
  </section>;
}
