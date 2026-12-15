import {useCallback,useEffect,useState} from 'react';
import {documentNames,listingRules,skills,formOf,companyCareerRules,companyDepartments,companyRoles,companyRules,companyShiftRules,companySites,companyTradeRules,stepSeconds} from '@life/game-config';
import type {CompanyApplicant,CompanyCommand,CompanyDepartment,CompanyOwnedListing,CompanyState,ListingTerms} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {Books,ForSale,Found,Growth,Logo,parseMoney,Powers,Price,StaffTerms,Structure,Trading,useCan} from './business';
import {CompanyTree,Criteria,stars} from './career';
import {SupplyPart} from './supply';
import {formatBalance,type Perform} from './life';

const sectorName=(id:string)=>(companyRules.sectors as Record<string,string>)[id]??id;
const money=(minor:number)=>`₺ ${formatBalance(minor)}`;
/** One line for what an advert offers and asks: hours, place, paper, skill and extras. */
export function termsLine(item:ListingTerms) {
  return [listingRules.hours[item.hours],item.site?companySites[item.site as keyof typeof companySites]?.name??item.site:null,
    item.education?`Belge: ${documentNames[item.education]??item.education}`:null,
    item.skill?`${skills[item.skill as keyof typeof skills]?.name??item.skill} ${item.skillLevel}. seviye`:null,
    item.benefits.length?`Yan haklar: ${item.benefits.map(id=>listingRules.benefits[id as keyof typeof listingRules.benefits]??id).join(', ')}`:null,
  ].filter(Boolean).join(' · ');
}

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
  async function act(command:CompanyCommand):Promise<string> {
    if(busy) return 'Önce süren işlemi bitir.';
    setBusy(true);setError('');
    try {
      setState(await submitAccount<CompanyState>('company/action',{...command,requestId:crypto.randomUUID()}));
      onMoney();
      return '';
    } catch(failure) {
      const message=failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.';
      setError(message);
      void load();
      return message;
    } finally {setBusy(false);}
  }
  return {state,error:error||loadError,busy,act};
}
type Company = ReturnType<typeof useCompany>;

export function CompanyPanel({company,registered,perform,onDesk,zone,onHall,onWork}:{company:Company;registered:boolean;perform:Perform;onDesk:()=>void;zone:string;onHall:()=>void;onWork:()=>void}) {
  const [chosen,setTab]=useState<'jobs'|'mine'|'sale'|null>(null);
  if(!registered) return <p className="account-description">Şirket işlemleri için Hesap menüsünden bir karakter oluştur.</p>;
  const {state,error}=company;
  if(!state) return <p role="status" className="account-description">{error||'Şirket bilgileri yükleniyor…'}</p>;
  // Owners open on their company, everyone else on the job board, until a tab is picked; the town hall is where companies begin.
  const tab=chosen??(state.company||zone==='w_hall'&&!state.employment?'mine':'jobs');
  return <div className="company-panel">
    <div className="company-tabs" role="tablist">
      <button role="tab" aria-selected={tab==='jobs'} onClick={()=>setTab('jobs')}>İş ilanları</button>
      <button role="tab" aria-selected={tab==='mine'} onClick={()=>setTab('mine')}>{state.company?'Şirketim':state.desk?'Departmanım':'Şirket kur'}</button>
      <button role="tab" aria-selected={tab==='sale'} onClick={()=>setTab('sale')}>Satılık</button>
    </div>
    {tab==='sale'?<ForSale company={company} state={state} perform={perform} zone={zone} onHall={onHall}/>:tab==='jobs'?<Jobs company={company} state={state} onWork={onWork} onDesk={onDesk}/>
      :state.company?<Manage company={company} state={state} perform={perform} zone={zone} onHall={onHall}/>
      :state.desk?<Powers.Provider value={state.desk.powers}><Manage company={company} state={state} desk={state.desk.company} perform={perform} zone={zone} onHall={onHall}/></Powers.Provider>
      :<Found company={company} state={state} perform={perform} zone={zone} onHall={onHall}/>}
    {error&&<p className="account-error" role="alert">{error}</p>}
  </div>;
}

function Jobs({company,state,onDesk,onWork}:{company:Company;state:CompanyState;onDesk:()=>void;onWork:()=>void}) {
  const {busy,act}=company;
  const pending=new Set(state.applications.filter(item=>item.status==='pending').map(item=>item.listingId));
  const applied=new Set(state.applications.map(item=>item.listingId));
  return <>
    {state.employment&&<section className="company-card" aria-label="Mevcut iş">
      <div><strong>{state.employment.position}</strong><small>{state.employment.companyName} · {companyDepartments[state.employment.department]} · {companyRoles[state.employment.role]} · {money(state.employment.wageMinor)} / vardiya</small></div>
      <button className="account-secondary" disabled={busy} onClick={()=>act({kind:'quit'})}>İşten ayrıl</button>
    </section>}
    {(state.employment||state.career.completedShifts>0)&&<CareerProgress career={state.career} company={company} employed={Boolean(state.employment)}/>}
    <ShiftWork state={state} onDesk={onDesk}/>
    <h3>Açık ilanlar</h3>
    {state.listings.length===0&&<p className="account-description">Şu an açık iş ilanı yok.</p>}
    {state.listings.map(item=><div className="product-row" key={item.id}>
      <div><strong>{item.featured?'★ Öne çıkan · ':''}{item.title}</strong><small>{item.companyName} · {money(item.wageMinor)} / vardiya · {item.slotsLeft} kontenjan</small><small>{termsLine(item)}</small></div>
      <button className="account-primary" disabled={busy||applied.has(item.id)||state.age<item.minAge}
        aria-label={`${item.title} ilanına başvur`} onClick={()=>act({kind:'apply',listingId:item.id})}>
        {pending.has(item.id)?'Başvuruldu':applied.has(item.id)?'Sonuçlandı':'Başvur'}</button>
    </div>)}
    {state.npcListings.length>0&&<><h3>NPC işveren ilanları</h3>
      {state.npcListings.map(item=><div className="product-row" key={item.profession} data-npc-ad={item.profession}>
        <div><strong>{item.title}</strong><small>{item.employer} · {money(item.wageMinor)} / gün · {item.hours}</small><small>{item.site} · en az {item.minAge} yaş · başvuru meslek panelinde</small></div>
        <button className="account-secondary" disabled={state.age<item.minAge} aria-label={`${item.title} NPC ilanı, meslek panelinde başvur`} onClick={onWork}>Meslek panelinde başvur</button>
      </div>)}</>}
    {state.applications.length>0&&<><h3>Başvurularım</h3>
      {state.applications.map(item=><div className="product-row" key={item.id}>
        <div><strong>{item.title}</strong><small>{item.companyName} · {({pending:'Bekliyor',hired:'İşe alındın',rejected:'Reddedildi',withdrawn:'Geri çekildi'})[item.status]}</small></div>
        {item.status==='pending'&&<button className="account-secondary" disabled={busy} onClick={()=>act({kind:'withdraw_application',applicationId:item.id})}>Geri çek</button>}
      </div>)}</>}
  </>;
}


function CareerProgress({career,company,employed}:{career:CompanyState['career'];company:Company;employed:boolean}) {
  const next=career.nextRank;
  return <>
    <section className="shift-task shift-progress" aria-label="Şirket kariyeri">
      <strong>{career.rank}{career.badge&&` · ${career.badge}`}</strong>
      <p className="account-description">{career.xp} XP · {career.completedShifts} tamamlanan vardiya · Vardiya başına +{companyCareerRules.xpPerShift} XP</p>
      {employed&&<small>Performans %{career.performance} · işveren notu {stars(career.rating)}</small>}
      {next?<><label htmlFor="company-career-progress">{next.name} için {Math.max(0,next.minXp-career.xp)} XP kaldı · {next.mode==='auto'?'otomatik terfi':'şirket sahibi onaylar'}</label>
        <progress id="company-career-progress" value={career.xp} max={next.minXp}/>
        <Criteria list={career.criteria} name={next.name}/></>
        :employed&&<small>En yüksek kariyer derecesine ulaştın.</small>}
      {career.pending?<><small role="status">{career.pending.name} isteğin şirket sahibinin onayını bekliyor.</small>
        <button className="account-secondary" disabled={company.busy} onClick={()=>company.act({kind:'withdraw_promotion'})}>İsteği geri çek</button></>
        :career.canRequest&&<small role="status">Koşullar tamam. Ofisteki şirket masasından terfi iste.</small>}
      {career.last&&<small role="status">{career.last.status==='approved'?`Son terfi: ${career.last.name}${career.last.automatic?' · otomatik':' · şirket sahibi onayladı'}`:`${career.last.name} isteğin reddedildi.`}</small>}
    </section>
    <CompanyTree career={career} employed={employed}/>
  </>;
}

function ShiftWork({state,onDesk}:{state:CompanyState;onDesk:()=>void}) {
  const {shift,employment,lastWage}=state;
  if(!employment&&!lastWage) return null;
  return <section className="shift-task" aria-label="Şirket vardiyası">
    {shift?<div className="shift-progress">
      <label htmlFor="company-shift-progress">Tamamlanan kayıtlar <strong>{shift.completedSteps}/{companyShiftRules.tasks.length}</strong></label>
      <progress id="company-shift-progress" max={companyShiftRules.tasks.length} value={shift.completedSteps}/>
    </div>:employment&&<p className="account-description">Vardiyada üç kaydı doğru klasöre gönder. Oyun günü başına bir vardiya çalışabilirsin.</p>}
    {employment&&<button className="account-primary" onClick={onDesk}>Ofisteki şirket masasına git</button>}
    {employment&&!shift&&!state.canStartShift&&<small>Bir sonraki oyun gününde yeni vardiya açılır.</small>}
    {lastWage&&<p role="status" className="courier-receipt">Son ücret · {money(lastWage.amountMinor)} · {lastWage.status==='paid'?'Ödendi':'Şirketten alacak'}</p>}
  </section>;
}

function Production({company,trade,hasFunds,perform}:{company:Company;perform:Perform;trade:NonNullable<CompanyState['company']>['trade'];hasFunds:boolean}) {
  const {batchSize}=companyTradeRules, {product,batchCostMinor,unitPriceMinor,stockLimit}=trade;
  const saleQuantity=Math.min(trade.stock,trade.demandRemaining);
  const canProduce=trade.stock+batchSize<=stockLimit&&hasFunds, can=useCan();
  return <section className="shift-task" aria-label="Üretim ve satış">
    <h3>Üretim ve satış</h3>
    <strong>{product}</strong>
    <p className="account-description">Stok {trade.stock}/{stockLimit} · Bugünkü kalan talep {trade.demandRemaining}/{trade.demand} · Birim fiyat {money(unitPriceMinor)}</p>
    <div className="company-buttons">
      {can('produce_goods')&&<button className="account-secondary" disabled={company.busy||!canProduce}
        onClick={()=>perform({label:'Paketler hazırlanıyor',seconds:stepSeconds.produce,pose:'stock',prop:'box',run:()=>company.act({kind:'produce_goods'}),done:`${batchSize} paket üretildi`})}>Üret · {batchSize} paket · {money(batchCostMinor)}</button>}
      {can('sell_goods')&&<button className="account-primary" disabled={company.busy||saleQuantity===0}
        onClick={()=>perform({label:'Paketler satılıyor',seconds:stepSeconds.sell,pose:'hand',prop:'box',run:()=>company.act({kind:'sell_goods'}),done:`${saleQuantity} paket satıldı`})}>{saleQuantity>0?`Sat · ${saleQuantity} paket · ${money(saleQuantity*unitPriceMinor)}`:'Sat'}</button>}
    </div>
    {!hasFunds&&<small>Üretim için ücret rezervinin üzerinde {money(batchCostMinor)} gerekli.</small>}
  </section>;
}

const parts={home:'Genel',team:'Ekip',supply:'Tedarik',growth:'Büyüme',trade:'Anlaşma',books:'Kayıtlar'};
function Manage({company,state,perform,zone,onHall,desk}:{company:Company;state:CompanyState;desk?:NonNullable<CompanyState['company']>;perform:Perform;zone:string;onHall:()=>void}) {
  const [part,setPart]=useState<keyof typeof parts>('home'), [adding,setAdding]=useState(false);
  const {busy,act}=company;
  const mine=desk??state.company!, can=useCan(), owner=!desk;
  const [amount,setAmount]=useState('');
  const minor=parseMoney(amount);
  const common={company,state,mine,perform,zone,onHall}, late=mine.business.insolventHours;
  return <>
    {owner&&state.companies.length>1&&<label className="company-form">Yönetilen şirket<select value={mine.id} disabled={busy} onChange={event=>void act({kind:'switch_company',companyId:event.target.value})}>{state.companies.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    <section className="company-card" aria-label="Şirket özeti">
      <Logo id={mine.business.logo} color={mine.business.color} name="Şirket logosu"/>
      <div className="company-name"><strong>{mine.name}</strong><small>{formOf(mine.kind).name} · {sectorName(mine.sector)}</small></div>
      {owner?<span aria-label="Şirket bakiyesi">{money(mine.balanceMinor)}</span>:<small>{state.employment&&`${companyDepartments[state.employment.department]} · ${companyRoles[state.employment.role]}`}</small>}
    </section>
    {late!==null&&<p className="account-error" role="status">Ödenmemiş ücret var. {late} saat içinde ödenmezse şirket iflas eder.</p>}
    <div className="company-tabs company-parts" role="tablist" aria-label="Şirket bölümleri">{(Object.keys(parts) as (keyof typeof parts)[]).map(id=><button key={id} role="tab" aria-selected={part===id} onClick={()=>setPart(id)}>{parts[id]}</button>)}</div>
    {part==='supply'&&<SupplyPart sector={mine.sector}/>}{part==='growth'&&<Growth {...common}/>}{part==='trade'&&<Trading {...common}/>}{part==='books'&&<Books {...common}/>}
    {part==='home'&&<>{(owner||can('set_wage'))&&<dl className="company-figures">
      <div><dt>Tam vardiya bordrosu</dt><dd>{money(mine.dailyPayrollMinor)}</dd></div>
      <div><dt>Gerekli rezerv</dt><dd>{money(mine.reserveMinor)}</dd></div>
      <div><dt>Çekilebilir</dt><dd>{money(mine.withdrawableMinor)}</dd></div>
      <div><dt>Ödenmemiş ücret</dt><dd className={mine.arrearsMinor?'warn':''}>{money(mine.arrearsMinor)}</dd></div>
    </dl>}
    {owner&&<div className="company-form">
      <label>Tutar (₺)<input value={amount} inputMode="decimal" maxLength={8} placeholder="0,00" onChange={event=>setAmount(event.target.value)}/></label>
      <div className="bank-actions">
        <button className="account-primary" disabled={busy||minor<1} onClick={()=>act({kind:'fund',amountMinor:minor})}>Şirkete para yatır</button>
        <button className="account-secondary" disabled={busy||minor<1||minor>mine.withdrawableMinor} onClick={()=>act({kind:'withdraw',amountMinor:minor})}>Şirketten çek</button>
      </div>
    </div>}

    {(can('produce_goods')||can('sell_goods'))&&<Production company={company} perform={perform} trade={mine.trade} hasFunds={mine.withdrawableMinor>=mine.trade.batchCostMinor}/>}
    <Price company={company} mine={mine}/>
    {owner&&state.canFound&&<><button className="account-secondary" onClick={()=>setAdding(!adding)}>{adding?'Vazgeç':'Bağlı şirket kur'}</button>{adding&&<Found company={company} state={state} perform={perform} zone={zone} onHall={onHall}/>}</>}
    </>}
    {part==='team'&&<>
    {can('post_listing')&&<ListingForm company={company} positions={mine.business.positions} sites={mine.business.sites.map(item=>item.site)}/>}
    <OwnedListings company={company} items={mine.listings}/>
    {can('decide')&&<Applicants company={company} items={mine.applicants}/>}

    <h3>Çalışanlar</h3>
    {owner&&<><label className="review-switch"><input type="checkbox" checked={mine.autoPromotions} disabled={busy} onChange={event=>void act({kind:'set_auto_promotions',enabled:event.target.checked})}/>Kıdemli Uzman’a kadar terfiler otomatik olsun</label>
    <p className="account-description">Takım Lideri ve üstü her zaman senin onayını ister. Koşullarda verdiğin notlar da sayılır.</p></>}
    {mine.staff.length===0&&<p className="account-description">Henüz çalışanın yok.</p>}
    {owner?mine.staff.map(item=><StaffAssignment key={item.id} perform={perform} company={company} item={item} mine={mine}/>)
      :mine.staff.filter(item=>item.role==='member').map(item=><section className="shift-task" key={item.id} aria-label={`${item.name} çalışanı`}><strong>{item.name}</strong><small>{item.position} · {companyDepartments[item.department]} · {money(item.wageMinor)} / vardiya</small><StaffTerms company={company} mine={mine} item={item} perform={perform}/></section>)}
    <Structure company={company} mine={mine}/>
    </>}
  </>;
}

function ListingForm({company,positions=[],sites=[]}:{company:Company;positions?:{id:string;title:string;wageMinor:number}[];sites?:string[]}) {
  const {busy,act}=company;
  const [hours,setHours]=useState<ListingTerms['hours']>('morning'), [site,setSite]=useState(''), [education,setEducation]=useState('');
  const [skill,setSkill]=useState(''), [level,setLevel]=useState('2'), [benefits,setBenefits]=useState<string[]>([]);
  const [title,setTitle]=useState('');
  const [wage,setWage]=useState('');
  const [slots,setSlots]=useState('1');
  const wageMinor=parseMoney(wage);
  return <>
    <h3>İş ilanı yayınla</h3>
    <form className="company-form" onSubmit={event=>{event.preventDefault();void act({kind:'post_listing',title,wageMinor,slots:Number(slots),hours,site:site||null,education:education||null,
      skill:skill||null,skillLevel:skill?Number(level):null,benefits});}}>
      {positions.length>0&&<label>Hazır pozisyon<select value="" onChange={event=>{const item=positions.find(entry=>entry.id===event.target.value);if(item) {setTitle(item.title);setWage(String(item.wageMinor/100).replace('.',','));}}}><option value="">Seç</option>{positions.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}
      <label>Pozisyon<input value={title} maxLength={40} placeholder="Örn. Kasiyer" onChange={event=>setTitle(event.target.value)}/></label>
      <label>Vardiya ücreti (₺)<input value={wage} inputMode="decimal" maxLength={8} placeholder="0,00" onChange={event=>setWage(event.target.value)}/></label>
      <label>Kontenjan<input value={slots} inputMode="numeric" maxLength={1} onChange={event=>setSlots(event.target.value)}/></label>
      <label>Çalışma saatleri<select value={hours} onChange={event=>setHours(event.target.value as ListingTerms['hours'])}>{Object.entries(listingRules.hours).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
      {sites.length>0&&<label>İş yeri<select value={site} onChange={event=>setSite(event.target.value)}><option value="">Merkez</option>{sites.map(id=><option key={id} value={id}>{companySites[id as keyof typeof companySites]?.name??id}</option>)}</select></label>}
      <label>Eğitim şartı<select value={education} onChange={event=>setEducation(event.target.value)}><option value="">Yok</option>{Object.entries(documentNames).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
      <label>Beceri şartı<select value={skill} onChange={event=>setSkill(event.target.value)}><option value="">Yok</option>{Object.entries(skills).map(([id,item])=><option key={id} value={id}>{item.name}</option>)}</select></label>
      {skill&&<label>En az seviye<select value={level} onChange={event=>setLevel(event.target.value)}>{Array.from({length:listingRules.maxSkillLevel-1},(_,n)=>n+2).map(n=><option key={n} value={n}>{n}</option>)}</select></label>}
      <fieldset className="listing-benefits"><legend>Yan haklar</legend>{Object.entries(listingRules.benefits).map(([id,name])=><label key={id} className="review-switch"><input type="checkbox" checked={benefits.includes(id)}
        onChange={event=>setBenefits(event.target.checked?[...benefits,id]:benefits.filter(item=>item!==id))}/>{name}</label>)}</fieldset>
      <button className="account-primary" disabled={busy||title.trim().length<3||wageMinor<companyRules.wage.minMinor||wageMinor>companyRules.wage.maxMinor||!/^[1-5]$/.test(slots)}>İlanı yayınla</button>
      <p className="account-description">Ücret {money(companyRules.wage.minMinor)} ile {money(companyRules.wage.maxMinor)} arasında olmalı. İşe alırken şirket hesabında {companyRules.reserveDays} vardiyalık ücret rezervi bulunmalı.</p>
    </form>
  </>;
}

function OwnedListings({company,items}:{company:Company;items:CompanyOwnedListing[]}) {
  const {busy,act}=company, can=useCan();
  return <>
    {items.map(item=><div className="product-row" key={item.id}>
      <div><strong>{item.title}</strong><small>{money(item.wageMinor)} / vardiya · {item.filled}/{item.slots} dolu · {item.status==='open'?'Açık':'Kapalı'}</small><small>{termsLine(item)}</small></div>
      {can('close_listing')&&item.status==='open'&&<button className="account-secondary" disabled={busy} aria-label={`${item.title} ilanını kapat`} onClick={()=>act({kind:'close_listing',listingId:item.id})}>Kapat</button>}
    </div>)}

  </>;
}

function Applicants({company,items}:{company:Company;items:CompanyApplicant[]}) {
  const {busy,act}=company;
  return <>
    <h3>Başvurular</h3>
    {items.length===0&&<p className="account-description">Bekleyen başvuru yok.</p>}
    {items.map(item=><div className="product-row" key={item.id}>
      <div><strong>{item.name}</strong><small>{item.title} · {item.age} yaş · yeterlilik {item.competence.toLocaleString('tr-TR')} · {money(item.wageMinor)} / vardiya</small>
        <small>{item.skillLevel!==null&&`İlandaki beceri ${item.skillLevel}. seviye · `}Belgeler: {item.documents.length?item.documents.map(id=>documentNames[id]??id).join(', '):'yok'}</small></div>
      <div className="company-buttons">
        <button className="account-primary" disabled={busy} aria-label={`${item.name} adayını işe al`} onClick={()=>act({kind:'decide',applicationId:item.id,decision:'hire'})}>İşe al</button>
        <button className="account-secondary" disabled={busy} aria-label={`${item.name} adayını reddet`} onClick={()=>act({kind:'decide',applicationId:item.id,decision:'reject'})}>Reddet</button>
      </div>
    </div>)}

  </>;
}

function StaffAssignment({company,item,perform,mine}:{company:Company;mine:NonNullable<CompanyState['company']>;perform:Perform;item:NonNullable<CompanyState['company']>['staff'][number]}) {
  const [department,setDepartment]=useState(item.department);
  const [role,setRole]=useState(item.role);
  useEffect(()=>{setDepartment(item.department);setRole(item.role);},[item.department,item.role]);
  return <section className="shift-task" aria-label={`${item.name} departman ve rol`}>
    <div className="product-row">
      <div><strong>{item.name}</strong><small>{item.position} · {money(item.wageMinor)} / vardiya</small><small>{item.career.rank} · {item.career.xp} XP · yeterlilik {item.competence.toLocaleString('tr-TR')}</small><small>Performans %{item.career.performance} · notun {stars(item.career.rating)}</small></div>
      <button className="account-secondary" disabled={company.busy} aria-label={`${item.name} çalışanını işten çıkar`}
        onClick={()=>company.act({kind:'fire',staffId:item.id})}>İşten çıkar</button>
    </div>
    {item.career.pending&&<div className="product-row" role="group" aria-label={`${item.name} terfi isteği`}>
      <div><strong>Terfi isteği: {item.career.pending.name}</strong><small>Onaylarsan ücreti %{companyCareerRules.raisePercent} artar.</small></div>
      <div className="company-buttons">
        <button className="account-primary" disabled={company.busy} onClick={()=>perform({label:'Terfi imzalanıyor',seconds:stepSeconds.sign,pose:'hand',prop:'paper',run:()=>company.act({kind:'decide_promotion',promotionId:item.career.pending!.id,decision:'approve'}),done:'Terfi onaylandı'})}>Onayla</button>
        <button className="account-secondary" disabled={company.busy} onClick={()=>company.act({kind:'decide_promotion',promotionId:item.career.pending!.id,decision:'refuse'})}>Reddet</button>
      </div>
    </div>}
    {item.career.completedShifts>0&&<div className="review" role="group" aria-label={`${item.name} değerlendirmesi`}>
      <small>{item.career.reviewedToday?'Bugünkü notu verdin.':'Bugünkü notu ver:'}</small>
      {[1,2,3,4,5].map(score=><button key={score} className="account-secondary" disabled={company.busy||item.career.reviewedToday} aria-label={`${score} yıldız ver`} onClick={()=>company.act({kind:'review_staff',staffId:item.id,score})}>{score}★</button>)}
    </div>}
    {item.career.nextRank&&<details><summary>{item.career.nextRank.name} koşulları</summary><Criteria list={item.career.criteria} name={item.career.nextRank.name}/></details>}
    <details><summary>Ücret, pozisyon ve terfi</summary><StaffTerms company={company} mine={mine} item={item} perform={perform}/></details>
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
