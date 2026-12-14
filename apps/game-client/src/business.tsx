import {createContext,useContext,useState,type ReactNode} from 'react';
import {businessRules,companyCampaigns,companyColors,companyDepartments,companyForms,companyLogos,companyRules,companySites,companyTradeRules,companyVehicles,fiscalCharge,formOf,foundingCost,licenceMissing,nextForm,sectorLicences,sitesFor,stepSeconds,
  type CampaignId,type CompanyFormId,type SectorId,type VehicleId} from '@life/game-config';
import type {CompanyCommand,CompanyDepartment,CompanyState} from '@life/shared';
import {formatBalance,type Perform} from './life';
import type {useCompany} from './company';

type Company=ReturnType<typeof useCompany>;
type Mine=NonNullable<CompanyState['company']>;
type Props={company:Company;state:CompanyState;mine:Mine;perform:Perform;zone:string;onHall:()=>void};
const money=(minor:number)=>`₺ ${formatBalance(minor)}`;
/** What a manager may do in the company they see; null for the owner, who may do everything. */
export const Powers=createContext<string[]|null>(null);
export const useCan=()=>{const powers=useContext(Powers);return (kind:string)=>!powers||powers.includes(kind);};
export const parseMoney=(input:string)=>{
  const value=input.trim();
  return /^\d{1,7}([.,]\d{1,2})?$/.test(value)?Math.round(Number(value.replace(',','.'))*100):0;
};
const sectorName=(id:string)=>(companyRules.sectors as Record<string,string>)[id]??id;
/** Papers are signed by hand: an animation, then the request. */
export const paper=(perform:Perform,company:Company,label:string,done:string,command:CompanyCommand,seconds=stepSeconds.paper)=>
  ()=>perform({label,seconds,pose:'hand',prop:'paper',run:()=>company.act(command),done});

export function Logo({id,color,name}:{id:string;color:string;name?:string}) {
  return <span className="company-logo" style={{background:(companyColors as Record<string,string>)[color]}} role={name?'img':undefined} aria-label={name}>
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={(companyLogos as Record<string,string>)[id]}/></svg></span>;
}
const logoNames:Record<string,string>={store:'Dükkân',tower:'Bina',gear:'Çark',leaf:'Yaprak',wheel:'Tekerlek',spark:'Şimşek',crown:'Taç',home:'Ev'};
const colorNames:Record<string,string>={green:'Yeşil',blue:'Mavi',red:'Kırmızı',orange:'Turuncu',purple:'Mor',black:'Siyah'};
function Pick({label,list,value,onPick,show}:{label:string;list:string[];value:string;onPick:(id:string)=>void;show:(id:string)=>[ReactNode,string]}) {
  return <div className="company-pick" role="radiogroup" aria-label={label}>{list.map(id=>{const [face,name]=show(id);
    return <button type="button" key={id} role="radio" aria-checked={id===value} aria-label={name} onClick={()=>onPick(id)}>{face}</button>;})}</div>;
}
export function GoHall({onHall}:{onHall:()=>void}) {
  return <div className="company-go"><p className="account-description">Bu işlem Belediye’de yapılır.</p><button type="button" className="account-secondary" onClick={onHall}>Belediye’ye git</button></div>;
}

export function Found({company,state,perform,zone,onHall}:Omit<Props,'mine'>) {
  const [name,setName]=useState(''), [kind,setKind]=useState<CompanyFormId>('sole'), [free,setFree]=useState<SectorId>('retail');
  const [logo,setLogo]=useState('store'), [color,setColor]=useState('green'), [chosen,setSite]=useState(''), [amount,setAmount]=useState('');
  const form=formOf(kind), sector=form.sector??free, sites=sitesFor(sector), site=sites.includes(chosen)?chosen:sites[0];
  const licence=sectorLicences[sector], cost=foundingCost(sector,site), capital=amount.trim()?parseMoney(amount):form.capitalMinor;
  cost.licence=fiscalCharge(cost.licence,state.licenceRateBps);
  const lacks=[licenceMissing(form.documents,state.documents),licenceMissing(licence.documents,state.documents)].filter(Boolean);
  const young=state.age<companyRules.minAge, here=zone==='w_hall', low=capital<form.capitalMinor;
  return <form className="company-form" onSubmit={event=>{event.preventDefault();paper(perform,company,'Kuruluş belgeleri imzalanıyor',`${name.trim()} kuruldu`,{kind:'found',name,companyKind:kind,sector,logo,color,site,capitalMinor:capital},stepSeconds.found)();}}>
    <p className="account-description">Şirket kurmak için {companyRules.minAge} yaşında olmalısın (şimdi {state.age}). Sermaye şirketin kendi banka hesabına geçer. Kişisel paran ayrı kalır.</p>
    {state.lastClosed&&<p className="account-description">{state.lastClosed.name} {state.lastClosed.reason==='bankrupt'?'iflas etti':'kapandı'}.</p>}
    {state.employment&&<p className="account-description">Şirket kurmadan önce işinden ayrılmalısın.</p>}
    <label>Şirket adı<input value={name} maxLength={40} onChange={event=>setName(event.target.value)} placeholder="Örn. Çınar Büfe" autoComplete="off"/></label>
    <div className="company-brand"><Logo id={logo} color={color}/><div>
      <Pick label="Logo" list={Object.keys(companyLogos)} value={logo} onPick={setLogo} show={id=>[<Logo key={id} id={id} color={color}/>,logoNames[id]]}/>
      <Pick label="Logo rengi" list={Object.keys(companyColors)} value={color} onPick={setColor} show={id=>[<i key={id} style={{background:(companyColors as Record<string,string>)[id]}}/>,colorNames[id]]}/>
    </div></div>
    <label>Tür<select value={kind} onChange={event=>setKind(event.target.value as CompanyFormId)}>
      {(Object.keys(companyForms) as CompanyFormId[]).filter(id=>id!=='holding'||!state.companies.length).map(id=><option key={id} value={id}>{formOf(id).name} · en az {money(formOf(id).capitalMinor)}</option>)}</select></label>
    <label>Sektör<select value={sector} disabled={Boolean(form.sector)} onChange={event=>setFree(event.target.value as SectorId)}>
      {Object.entries(companyRules.sectors).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label>İş yeri<select value={site} onChange={event=>setSite(event.target.value)}>{sites.map(id=><option key={id} value={id}>{companySites[id].name} · {money(companySites[id].feeMinor)}</option>)}</select></label>
    <label>Başlangıç sermayesi (₺)<input value={amount} inputMode="decimal" maxLength={10} placeholder={formatBalance(form.capitalMinor)} onChange={event=>setAmount(event.target.value)}/></label>
    <ul className="company-payroll" aria-label="Kuruluş masrafları"><li>Vergi kaydı · {money(cost.registration)}</li><li>{licence.name} · {money(cost.licence)}</li><li>İş yeri açılışı · {money(cost.site)}</li><li>Şirket banka hesabı · ücretsiz</li><li>Sermaye · {money(capital)}</li></ul>
    <p className="account-description">En fazla {form.staff} çalışan, {form.branches} şube{form.demand?`, günlük +${form.demand} müşteri`:''}{form.subsidiaries?`, ${form.subsidiaries} bağlı şirket`:''}.</p>
    {lacks.map(item=><p key={item} className="account-description" role="status">Gereken belge: {item}</p>)}
    {low&&<p className="account-description">Bu tür için en az {money(form.capitalMinor)} sermaye gerekir.</p>}
    {!here&&<GoHall onHall={onHall}/>}
    <button className="account-primary" disabled={company.busy||young||!here||low||lacks.length>0||Boolean(state.employment)||name.trim().length<3}>Şirketi kur · {money(capital+cost.registration+cost.licence+cost.site)}</button>
    {young&&<p className="account-description">Yaşın yetmediği için şirket kurulamaz. Karakterin oyun takviminde yaşlanır.</p>}
  </form>;
}

export function Price({company,mine}:{company:Company;mine:Mine}) {
  const can=useCan();
  const [price,setPrice]=useState(''), minor=parseMoney(price), {usualMinor}=mine.trade, {min,max}=businessRules.price;
  if(!can('set_price')) return null;
  return <form className="company-form" onSubmit={event=>{event.preventDefault();void company.act({kind:'set_price',priceMinor:minor}).then(problem=>{if(!problem) setPrice('');});}}>
    <label>Ürün fiyatı (₺)<input value={price} inputMode="decimal" maxLength={7} placeholder={formatBalance(mine.trade.unitPriceMinor)} onChange={event=>setPrice(event.target.value)}/></label>
    <p className="account-description">Alışılmış fiyat {money(usualMinor)}. Pahalı ürünü daha az kişi alır. Sınır {money(usualMinor*min)} – {money(usualMinor*max)}.</p>
    <button className="account-secondary" disabled={company.busy||minor<usualMinor*min||minor>usualMinor*max}>Fiyatı kaydet</button>
  </form>;
}

export function Structure({company,mine}:{company:Company;mine:Mine}) {
  const {busy,act}=company, {units,positions}=mine.business, can=useCan();
  const [name,setName]=useState(''), [area,setArea]=useState<CompanyDepartment>('operations'), [title,setTitle]=useState(''), [wage,setWage]=useState('');
  const wageMinor=parseMoney(wage);
  return <>
    <h3>Departmanlar</h3>
    {units.map(unit=><div className="product-row" key={unit.id}><div><strong>{unit.name}</strong><small>{companyDepartments[unit.area]} · {unit.members} kişi</small></div>
      {can('remove_unit')&&<button className="account-secondary" disabled={busy} aria-label={`${unit.name} departmanını sil`} onClick={()=>act({kind:'remove_unit',unitId:unit.id})}>Sil</button>}</div>)}
    {can('add_unit')&&<form className="company-form" onSubmit={event=>{event.preventDefault();void act({kind:'add_unit',name,area}).then(problem=>{if(!problem) setName('');});}}>
      <label>Departman adı<input value={name} maxLength={40} placeholder="Örn. Satış ekibi" onChange={event=>setName(event.target.value)}/></label>
      <label>Çalışma alanı<select value={area} onChange={event=>setArea(event.target.value as CompanyDepartment)}>{Object.entries(companyDepartments).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <button className="account-secondary" disabled={busy||name.trim().length<3}>Departman oluştur</button>
    </form>}
    <h3>Pozisyonlar</h3>
    {positions.map(item=><div className="product-row" key={item.id}><div><strong>{item.title}</strong><small>{money(item.wageMinor)} / vardiya</small></div>
      {can('remove_position')&&<button className="account-secondary" disabled={busy} aria-label={`${item.title} pozisyonunu sil`} onClick={()=>act({kind:'remove_position',positionId:item.id})}>Sil</button>}</div>)}
    {can('add_position')&&<form className="company-form" onSubmit={event=>{event.preventDefault();void act({kind:'add_position',title,wageMinor}).then(problem=>{if(!problem) {setTitle('');setWage('');}});}}>
      <label>Pozisyon adı<input value={title} maxLength={40} placeholder="Örn. Vardiya amiri" onChange={event=>setTitle(event.target.value)}/></label>
      <label>Pozisyon ücreti (₺)<input value={wage} inputMode="decimal" maxLength={8} placeholder="0,00" onChange={event=>setWage(event.target.value)}/></label>
      <button className="account-secondary" disabled={busy||title.trim().length<3||wageMinor<companyRules.wage.minMinor||wageMinor>companyRules.wage.maxMinor}>Pozisyon oluştur</button>
    </form>}
  </>;
}

export function StaffTerms({company,mine,item,perform}:{company:Company;mine:Mine;item:Mine['staff'][number];perform:Perform}) {
  const {busy,act}=company, [wage,setWage]=useState(''), wageMinor=parseMoney(wage), can=useCan();
  return <div className="company-form" role="group" aria-label={`${item.name} ücret ve pozisyon`}>
    {can('set_wage')&&<><label>Yeni vardiya ücreti (₺)<input value={wage} inputMode="decimal" maxLength={8} placeholder={formatBalance(item.wageMinor)} onChange={event=>setWage(event.target.value)}/></label>
    <button className="account-secondary" disabled={busy||wageMinor<companyRules.wage.minMinor||wageMinor>companyRules.wage.maxMinor} onClick={()=>act({kind:'set_wage',staffId:item.id,wageMinor}).then(problem=>{if(!problem) setWage('');})}>Ücreti değiştir</button></>}
    {can('set_position')&&mine.business.positions.length>0&&<label>Pozisyon seç<select value="" disabled={busy} onChange={event=>void act({kind:'set_position',staffId:item.id,positionId:event.target.value})}><option value="">{item.position}</option>{mine.business.positions.map(entry=><option key={entry.id} value={entry.id}>{entry.title}</option>)}</select></label>}
    {can('set_unit')&&mine.business.units.length>0&&<label>Şirket departmanı<select value={item.unitId??''} disabled={busy} onChange={event=>void act({kind:'set_unit',staffId:item.id,unitId:event.target.value})}><option value="" disabled>Seçilmedi</option>{mine.business.units.map(entry=><option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>}
    {can('promote_staff')&&item.promotable&&<button className="account-primary" disabled={busy} onClick={paper(perform,company,'Terfi imzalanıyor',`${item.name} terfi etti`,{kind:'promote_staff',staffId:item.id})}>{item.career.nextRank!.name} unvanını ver</button>}
  </div>;
}

export function Growth({company,mine,perform,zone,onHall}:Props) {
  const {busy}=company, b=mine.business, form=formOf(mine.kind), free=sitesFor(mine.sector).filter(id=>!b.sites.some(item=>item.site===id));
  const branches=b.sites.filter(item=>!item.main).length, can=(price:number)=>mine.withdrawableMinor>=price, here=zone==='w_hall', may=useCan();
  return <>
    <h3>İş yerleri · {branches}/{form.branches} şube</h3>
    {b.sites.map(item=>{const site=companySites[item.site];return <div className="product-row" key={item.id}>
      <div><strong>{site.name}</strong><small>{item.main?'Merkez':'Şube'} · {item.owned?'Şirketin mülkü':'Kullanım hakkı'}</small></div>
      <div className="company-buttons">{!may('buy_property')?null:item.owned
        ?<button className="account-secondary" disabled={busy} onClick={paper(perform,company,'Mülk satılıyor',`${site.name} satıldı`,{kind:'sell_property',site:item.site})}>Mülkü sat · {money(site.propertyMinor*businessRules.resale.property)}</button>
        :<button className="account-secondary" disabled={busy||!here||!can(site.propertyMinor)} onClick={paper(perform,company,'Tapu imzalanıyor',`${site.name} artık şirketin`,{kind:'buy_property',site:item.site})}>Satın al · {money(site.propertyMinor)}</button>}
        {may('close_branch')&&!item.main&&<button className="account-secondary" disabled={busy} aria-label={`${site.name} şubesini kapat`} onClick={paper(perform,company,'Şube kapanıyor',`${site.name} şubesi kapandı`,{kind:'close_branch',site:item.site})}>Şubeyi kapat</button>}</div>
    </div>;})}
    {!here&&<p className="account-description">Mülk için tapu işlemi Belediye’de yapılır. <button className="link" onClick={onHall}>Belediye’ye git</button></p>}
    {may('open_branch')&&branches<form.branches&&free.map(id=><div className="product-row" key={id}><div><strong>{companySites[id].name}</strong><small>Günlük +{businessRules.branchDemand} müşteri · +{businessRules.branchStock} depo</small></div>
      <button className="account-secondary" disabled={busy||!can(companySites[id].feeMinor)} aria-label={`${companySites[id].name} şubesini aç`} onClick={paper(perform,company,'Şube sözleşmesi imzalanıyor',`${companySites[id].name} şubesi açıldı`,{kind:'open_branch',site:id})}>Şube aç · {money(companySites[id].feeMinor)}</button></div>)}
    <h3>Araçlar · {b.vehicles.length}/{businessRules.maxVehicles}</h3>
    {b.vehicles.map(item=>{const model=companyVehicles[item.model as VehicleId];return <div className="product-row" key={item.id}><div><strong>{model.name}</strong><small>Günlük +{model.demand} müşteri</small></div>
      {may('sell_vehicle')&&<button className="account-secondary" disabled={busy} onClick={paper(perform,company,'Araç satılıyor',`${model.name} satıldı`,{kind:'sell_vehicle',vehicleId:item.id})}>Sat · {money(model.priceMinor*businessRules.resale.vehicle)}</button>}</div>;})}
    <p className="account-description">Araçlar Araç Galerisi’ndeki sergiden alınır. Sahibinin veya bir çalışanın ehliyeti olmalı.</p>
    <h3>Reklam</h3>
    {b.advert?<p className="account-description" role="status">{companyCampaigns[b.advert.campaign as CampaignId].name} sürüyor · {b.advert.daysLeft} oyun günü kaldı</p>
      :may('advertise')&&(Object.keys(companyCampaigns) as CampaignId[]).map(id=>{const plan=companyCampaigns[id];return <div className="product-row" key={id}><div><strong>{plan.name}</strong><small>{plan.days} oyun günü · günlük +{plan.demand} müşteri</small></div>
        <button className="account-secondary" disabled={busy||!can(plan.priceMinor)} aria-label={`${plan.name} ver`} onClick={paper(perform,company,'Reklam hazırlanıyor',`${plan.name} başladı`,{kind:'advertise',campaign:id})}>Ver · {money(plan.priceMinor)}</button></div>;})}
  </>;
}

const dealStatus={pending:'Bekliyor',accepted:'Tamamlandı',refused:'Reddedildi',withdrawn:'Geri çekildi'};
const tenderStatus={open:'Teklife açık',awarded:'Teslim bekleniyor',delivered:'Teslim edildi',failed:'Teslim edilmedi',void:'Teklif gelmedi'};
const bidStatus={sealed:'Teklifin kapalı zarfta',won:'İhaleyi kazandın',lost:'Kazanamadın, teminat geri geldi',delivered:'Teslim ettin',failed:'Teslim etmedin, teminat yandı'};
const left=(minutes:number)=>minutes>=60?`${Math.floor(minutes/60)} sa ${minutes%60} dk`:`${minutes} dk`;
export function Trading({company,state,mine,perform,zone,onHall}:Props) {
  const {busy,act}=company, [partnerId,setPartner]=useState(''), [side,setSide]=useState<'sell'|'buy'>('sell'), [count,setCount]=useState('3'), [unit,setUnit]=useState(''), [bids,setBids]=useState<Record<string,string>>({});
  const can=useCan();
  const unitMinor=parseMoney(unit), quantity=/^\d{1,2}$/.test(count)?Number(count):0, {deal}=businessRules, here=zone==='w_hall';
  return <>
    <h3>Şirketler arası anlaşma</h3>
    {can('offer_deal')&&<form className="company-form" onSubmit={event=>{event.preventDefault();void act({kind:'offer_deal',partnerId,side,quantity,unitMinor});}}>
      <label>Karşı şirket<select value={partnerId} onChange={event=>setPartner(event.target.value)}><option value="">Seç</option>{state.directory.map(item=><option key={item.id} value={item.id}>{item.name} · {sectorName(item.sector)}</option>)}</select></label>
      <label>Anlaşma<select value={side} onChange={event=>setSide(event.target.value as 'sell')}><option value="sell">Toptan satmak</option><option value="buy">Toptan almak</option></select></label>
      <label>Adet<input value={count} inputMode="numeric" maxLength={2} onChange={event=>setCount(event.target.value)}/></label>
      <label>Birim fiyat (₺)<input value={unit} inputMode="decimal" maxLength={6} placeholder="0,00" onChange={event=>setUnit(event.target.value)}/></label>
      <p className="account-description">Birim fiyat {money(deal.minUnitMinor)} – {money(deal.maxUnitMinor)}. Mal ve para, karşı taraf kabul edince yer değiştirir.</p>
      <button className="account-secondary" disabled={busy||!partnerId||quantity<1||quantity>deal.maxQuantity||unitMinor<deal.minUnitMinor||unitMinor>deal.maxUnitMinor}>Teklif gönder</button>
    </form>}
    {mine.business.deals.map(item=><div className="product-row" key={item.id}><div><strong>{item.partner}</strong><small>{item.selling?'Sen satıyorsun':'Sen alıyorsun'} · {item.quantity} adet · {money(item.unitMinor)} · {dealStatus[item.status]}</small></div>
      {can('decide_deal')&&item.status==='pending'&&(item.mine?<button className="account-secondary" disabled={busy} onClick={()=>act({kind:'decide_deal',dealId:item.id,decision:'withdraw'})}>Geri çek</button>
        :<div className="company-buttons"><button className="account-primary" disabled={busy} aria-label={`${item.partner} teklifini kabul et`} onClick={paper(perform,company,'Anlaşma imzalanıyor','Anlaşma tamamlandı',{kind:'decide_deal',dealId:item.id,decision:'accept'})}>Kabul et</button>
          <button className="account-secondary" disabled={busy} aria-label={`${item.partner} teklifini reddet`} onClick={()=>act({kind:'decide_deal',dealId:item.id,decision:'refuse'})}>Reddet</button></div>)}</div>)}
    <h3>İhaleler</h3>
    <p className="account-description">En düşük teklif kazanır. Teminat, tavan fiyatın %{businessRules.tender.bond*100} kadarıdır ve teslimde geri gelir.</p>
    {!here&&<GoHall onHall={onHall}/>}
    {state.tenders.map(item=>{const minor=parseMoney(bids[item.id]??'');return <section className="shift-task" key={item.id} aria-label={item.title}>
      <strong>{item.title}</strong><small>{item.quantity} adet {item.status==='open'?`· tavan ${money(item.maxMinor)} `:''}· {tenderStatus[item.status]}{['open','awarded'].includes(item.status)&&` · ${left(item.minutesLeft)}`} · {item.bids} teklif{item.winner&&` · ${item.winner}`}</small>
      {item.kind==='municipal'&&<small>Belediye projesi · Saha işi Devlet menüsündeki Belediye bütçeleri bölümünden yürütülür. Ödeme ve teminat iadesi teslim kabulünde yapılır. Süre aşımında yalnızca teminat iade edilir.</small>}
      {item.bid&&<small role="status">{bidStatus[item.bid.status]} · {money(item.bid.amountMinor)}</small>}
      {can('bid_tender')&&item.status==='open'&&!item.bid&&item.kind!=='goods'&&mine.sector!=='construction'&&<small>İnşaat ihalesi: yalnızca inşaat sektöründeki şirketler teklif verebilir.</small>}
      {can('bid_tender')&&item.status==='open'&&!item.bid&&(item.kind==='goods'||mine.sector==='construction')&&<div className="company-form"><label>Teklif (₺)<input value={bids[item.id]??''} inputMode="decimal" maxLength={8} placeholder="0,00" onChange={event=>setBids({...bids,[item.id]:event.target.value})}/></label>
        <button className="account-secondary" disabled={busy||!here||minor<1||minor>item.maxMinor} onClick={paper(perform,company,'Teklif zarfa konuyor','Teklif verildi',{kind:'bid_tender',tenderId:item.id,amountMinor:minor})}>Teklif ver</button></div>}
      {item.kind==='build'&&item.bid?.status==='won'&&item.status==='awarded'&&<small>İnşaat ihalesi: aşamalar İnşaat panelinden yürütülür; teslimde bedel ve teminat ödenir.</small>}
      {can('deliver_tender')&&item.kind==='goods'&&item.bid?.status==='won'&&item.status==='awarded'&&<button className="account-primary" disabled={busy||mine.trade.stock<item.quantity} onClick={()=>perform({label:'Mallar teslim ediliyor',seconds:stepSeconds.deliver,pose:'stock',prop:'box',run:()=>company.act({kind:'deliver_tender',tenderId:item.id}),done:'İhale teslim edildi'})}>Teslim et · {mine.trade.stock}/{item.quantity}</button>}
    </section>;})}
  </>;
}

export const reasons:Record<string,string>={admin_adjust:'Yönetim düzeltmesi',npc_task:'NPC isteği',npc_sale:'NPC müşteri satışı',npc_wage:'NPC ücreti',police_fine:'Ceza',police_refund:'Ceza iadesi',construction_payment:'İnşaat ödemesi',construction_contract:'İnşaat sözleşmesi',vat:'KDV',wage_guarantee:'Ücret güvence fonu',starting_grant:'Başlangıç parası',market_buy:'Market alışverişi',bank_deposit:'Bankaya yatırma',bank_withdraw:'Bankadan çekme',
  market_work:'Market işi',courier_delivery:'Kurye teslimatı',barber_service:'Berber hizmeti',construction_work:'Şantiye işi',office_work:'Ofis işi',
  starter_quest:'Başlangıç görevi',apprenticeship:'Çıraklık',pension:'Emekli maaşı',tuition:'Okul ücreti',profession_work:'Meslek maaşı',paid_leave:'Ücretli izin',
  vehicle_rental:'Araç kiralama',transit_fare:'Ulaşım ücreti',income_tax:'Gelir vergisi',corporate_tax:'Kurumlar vergisi',vehicle_tax:'Araç vergisi',company_licence:'İşletme ruhsat bedeli',premium_purchase:'Premium satın alma',bank_transfer:'Para transferi',salary_account:'Maaş hesabı',term_deposit:'Vadeli mevduat',term_deposit_return:'Vade dönüşü',deposit_interest:'Mevduat faizi',loan_disbursement:'Kredi kullandırımı',loan_repayment:'Kredi taksiti',property_purchase:'Mülk alımı',property_sale:'Mülk satışı',property_rent:'Kira',property_upkeep:'Mülk bakımı',property_tax:'Emlak vergisi',property_development:'Bina geliştirme',property_build:'Arsa inşaatı',property_permit:'Kullanım izni',furniture_purchase:'Mobilya',company_capital:'Kuruluş sermayesi',company_funding:'Sahibinden gelen para',company_withdrawal:'Sahibine ödeme',payroll:'Ücret',company_production:'Üretim',company_sale:'Satış',company_fee:'Kayıt harcı',company_site:'İş yeri',company_vehicle:'Araç',company_property:'Mülk',company_advert:'Reklam',
  company_deal:'Şirket anlaşması',tender_bond:'İhale teminatı',tender_refund:'Teminat iadesi',tender_payment:'İhale ödemesi',company_assets:'Varlık satışı'};
export function Books({company,state,mine,perform,zone,onHall}:Props) {
  const {busy,act}=company, b=mine.business, [price,setPrice]=useState(''), [sure,setSure]=useState(false), minor=parseMoney(price);
  const next=nextForm[mine.kind as CompanyFormId], form=next&&formOf(next), lacks=form&&licenceMissing(form.documents,state.documents), owner=useCan()('close_company');
  return <>
    <h3>Resmî kayıt</h3>
    <ul className="company-payroll" aria-label="Resmî kayıt"><li>Vergi no · {b.taxNo}</li><li>Şirket hesabı · {b.bankNo}</li>{b.licences.map(item=><li key={item}>{item}</li>)}</ul>
    <h3>Hesap hareketleri</h3>
    <ul className="company-payroll" aria-label="Hesap hareketleri">{b.entries.map(item=><li key={item.id}>{reasons[item.reason]??item.reason} · {item.amountMinor>0?'+':'−'}{money(Math.abs(item.amountMinor))}</li>)}</ul>
    {mine.payroll.length>0&&<><h3>Son ücret ödemeleri</h3>
      <ul className="company-payroll">{mine.payroll.map(item=><li key={item.id}>{item.name} · gün {item.day} · {money(item.amountMinor)} · {item.status==='paid'?'ödendi':'ödenmedi'}</li>)}</ul></>}
    <p className="account-description">Ücret güvence fonu: {money(state.fundMinor)}. Şirket iflas ederse kalan ücretleri bu fon karşılar.</p>
    {owner&&<>
    {next&&<><h3>Tür değişikliği</h3><p className="account-description">{form!.name} için şirket hesabında {money(form!.capitalMinor)} ve {money(businessRules.registrationMinor)} kayıt harcı gerekir.{lacks&&` Gereken belge: ${lacks}.`}</p>
      {zone!=='w_hall'?<GoHall onHall={onHall}/>:<button className="account-secondary" disabled={busy||Boolean(lacks)||mine.balanceMinor<form!.capitalMinor+businessRules.registrationMinor} onClick={paper(perform,company,'Tür değişikliği imzalanıyor',`Şirket artık ${form!.name}`,{kind:'convert_company'})}>{form!.name} ol</button>}</>}
    <h3>Şirketi sat</h3>
    {b.askingMinor?<div className="product-row"><div><strong>Satışta · {money(b.askingMinor)}</strong><small>Çalışanlar ve borçlar alıcıya geçer.</small></div><button className="account-secondary" disabled={busy} onClick={()=>act({kind:'cancel_sale'})}>Satıştan çek</button></div>
      :<form className="company-form" onSubmit={event=>{event.preventDefault();void act({kind:'offer_company',priceMinor:minor});}}>
        <label>Satış fiyatı (₺)<input value={price} inputMode="decimal" maxLength={10} placeholder="0,00" onChange={event=>setPrice(event.target.value)}/></label>
        <p className="account-description">En fazla {money(b.maxAskingMinor)}. Varlık değeri {money(b.assetsMinor)}.</p>
        <button className="account-secondary" disabled={busy||minor<businessRules.sale.minMinor||minor>b.maxAskingMinor}>Satışa çıkar</button></form>}
    <h3>Şirketi kapat</h3>
    <p className="account-description">Varlıklar satılır, önce ücretler ödenir, kalan para sana döner. Bu işlem geri alınamaz.</p>
    <label className="review-switch"><input type="checkbox" checked={sure} onChange={event=>setSure(event.target.checked)}/>{mine.name} kapansın</label>
    <button className="account-secondary" disabled={busy||!sure} onClick={paper(perform,company,'Kapanış imzalanıyor',`${mine.name} kapandı`,{kind:'close_company'})}>Şirketi kapat</button>
    </>}
  </>;
}

export function ForSale({company,state,perform,zone,onHall}:Omit<Props,'mine'>) {
  return <>
    <h3>Satılık şirketler</h3>
    {!state.forSale.length&&<p className="account-description">Şu an satılık şirket yok.</p>}
    {zone!=='w_hall'&&state.forSale.length>0&&<GoHall onHall={onHall}/>}
    {state.forSale.map(item=>{const lacks=[licenceMissing(formOf(item.kind).documents,state.documents),licenceMissing(sectorLicences[item.sector as SectorId].documents,state.documents)].filter(Boolean).join(', ');
      return <div className="product-row" key={item.id}><div><strong>{item.name}</strong><small>{formOf(item.kind).name} · {sectorName(item.sector)} · {item.staff} çalışan</small><small>Kasa {money(item.balanceMinor)} · ücret borcu {money(item.arrearsMinor)}</small>{lacks&&<small>Gereken belge: {lacks}</small>}</div>
        <button className="account-primary" disabled={company.busy||zone!=='w_hall'||!state.canFound||state.age<companyRules.minAge||Boolean(state.employment)||Boolean(lacks)} aria-label={`${item.name} şirketini satın al`}
          onClick={paper(perform,company,'Devir imzalanıyor',`${item.name} artık senin`,{kind:'buy_company',companyId:item.id,priceMinor:item.priceMinor})}>Satın al · {money(item.priceMinor)}</button></div>;})}
  </>;
}
export const batchLabel=`${companyTradeRules.batchSize} paket`;
