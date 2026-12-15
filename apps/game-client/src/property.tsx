import {useEffect,useState} from 'react';
import {financeRules,furniture,interiorSlots,propertyRules,propertyTypes,propertyUses} from '@life/game-config';
import type {PropertyCommand,PropertyState,PropertyView} from '@life/shared';
import {isHome,specOf} from '@life/world-system';
import {t,t as tt} from './i18n';
import {AccountError,request,submitAccount} from './account';
import {parseMoney} from './business';
import {formatBalance} from './life';

const lira=(minor:number)=>`₺ ${formatBalance(minor)}`;
const typeName=(type:string)=>propertyTypes[type]?.name??type;
const hoodName=(hood:string)=>specOf[hood as keyof typeof specOf]?.name??hood;

/** §17: the land registry on the phone. Every payment comes from the bank account. */
export function PropertyPanel({hood:start,onChange,onBuild}:{hood:string;onChange:()=>void;onBuild?:()=>void}) {
  const [hood,setHood]=useState(start);
  const [state,setState]=useState<PropertyState>();
  const [open,setOpen]=useState<string>();
  const [note,setNote]=useState(''), [busy,setBusy]=useState(false);
  useEffect(()=>{
    const abort=new AbortController();
    request<PropertyState>('property?hood='+encodeURIComponent(hood),{signal:abort.signal}).then(value=>{if(!abort.signal.aborted) setState(value);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[hood]);
  if(!state) return <p className="account-description" role="status">Tapu kayıtları yükleniyor…</p>;
  const send=(command:PropertyCommand,done:string)=>{
    setBusy(true);setNote('');
    submitAccount<PropertyState>('property/action',command).then(next=>{setState(next);setNote(done);onChange();})
      .catch(error=>setNote(error instanceof AccountError?error.message:'İşlem yapılamadı.')).finally(()=>setBusy(false));
  };
  const all=[...state.owned,...state.rented,...state.hood];
  const chosen=open?all.find(item=>item.id===open):undefined;
  const row=(item:PropertyView)=><button type="button" key={item.id} className="property-row" aria-pressed={open===item.id} onClick={()=>setOpen(open===item.id?undefined:item.id)}>
    <strong>{typeName(item.type)}{item.building&&' · inşaatta'}</strong>
    <small>{hoodName(item.hood)} · {item.lot} · {item.mine?t('property.you'):item.renting?t('property.renting'):item.owner??t('property.city')}{item.saleMinor!==null&&!item.mine?` · ${lira(item.saleMinor)}`:''}{item.rentMinor&&!item.tenant&&!item.mine?` · kira ${lira(item.rentMinor)}/gün`:''}</small>
  </button>;
  return <div className="property">
    {(state.owned.length>0||state.rented.length>0)&&<section className="shift-task" aria-label={t('property.mine')}>
      <strong>{t('property.mine')}</strong>{state.owned.map(row)}{state.rented.map(row)}
    </section>}
    <label>{t('property.hood')}<select value={hood} onChange={event=>{setHood(event.target.value);setOpen(undefined);}}>
      {Object.keys(specOf).map(id=><option key={id} value={id}>{hoodName(id)}</option>)}
    </select></label>
    <section className="shift-task" aria-label={t('property.list')}>
      <strong>{hoodName(hood)} {t('property.deed')}</strong>{state.hood.map(row)}
    </section>
    {chosen&&<Detail key={chosen.id} item={chosen} busy={busy} send={send} onBuild={onBuild}/>}
    {note&&<p className="account-description" role="status">{note}</p>}
  </div>;
}

function Detail({item,busy,send,onBuild}:{item:PropertyView;busy:boolean;send:(command:PropertyCommand,done:string)=>void;onBuild?:()=>void}) {
  const rule=propertyTypes[item.type];
  const [price,setPrice]=useState(''), [rent,setRent]=useState(''), [down,setDown]=useState(''), [days,setDays]=useState<number>(0);
  const [use,setUse]=useState(item.use), [piece,setPiece]=useState(''), [guest,setGuest]=useState('');
  const id=item.id, slots=rule.interior==='none'?[]:interiorSlots[rule.interior];
  return <section className="shift-task property-detail" aria-label={t('property.detail')}>
    <strong>{typeName(item.type)} · {hoodName(item.hood)}</strong>
    <dl className="property-facts">
      <div><dt>{tt('s284463a')}</dt><dd>{item.id}</dd></div><div><dt>{tt('s141e669')}</dt><dd>{item.lot}</dd></div>
      <div><dt>{t('property.owner')}</dt><dd>{item.owner??t('property.city')}</dd></div><div><dt>{tt('sadbbbd9')}</dt><dd>{item.floors} kat · {item.area} m²</dd></div>
      <div><dt>{tt('s4556bc4')}</dt><dd>{lira(item.valueMinor)}</dd></div><div><dt>{tt('s63e0e69')}</dt><dd>{lira(item.baseRentMinor)}/gün</dd></div>
      <div><dt>{tt('sae59dda')}</dt><dd>{lira(item.upkeepMinor)} · {lira(item.taxMinor)}/gün</dd></div><div><dt>{tt('sbf2da2f')}</dt><dd>{item.development}/{propertyRules.maxDevelopment}</dd></div>
      <div><dt>{tt('scedd920')}</dt><dd>{propertyUses[item.use]}</dd></div><div><dt>{tt('sb586d2c')}</dt><dd>{item.tenant??'—'}</dd></div>
    </dl>
    {item.building&&<small>{typeName(item.building.type)} inşa ediliyor. Aşamaları İnşaat panelinden izlenir.</small>}
    {item.arrearsMinor>0&&<small>Ödenmemiş bakım ve vergi: {lira(item.arrearsMinor)}. Borç bitene kadar satış ve kiraya verme kapalı.</small>}
    {slots.length>0&&(isHome(item.type)
      ?<small>Evdeki mobilyalar: {Object.values(item.furniture).map(key=>furniture[key]?.name??key).join(', ')||'yok'}. Yerlerini evin içinde “Evi düzenle” ile değiştirirsin.</small>
      :<small>İç mekân: {slots.map(slot=>`${slot.name}: ${item.furniture[slot.id]?furniture[item.furniture[slot.id]].name:'boş'}`).join(' · ')}</small>)}

    {!item.mine&&item.saleMinor!==null&&<>
      <label>Konut kredisi<select value={days} onChange={event=>setDays(Number(event.target.value))}>
        <option value={0}>{tt('s94b32fd')}</option>
        {financeRules.loans.mortgage.days.map(value=><option key={value} value={value}>{value} gün vadeli kredi</option>)}
      </select></label>
      {days>0&&<label>Peşinat (₺, en az %{propertyRules.mortgageDown*100})<input value={down} inputMode="decimal" onChange={event=>setDown(event.target.value)}/></label>}
      <button type="button" className="account-primary" disabled={busy}
        onClick={()=>send(days?{kind:'buy',id,mortgageDays:days,downMinor:Math.max(1,parseMoney(down))}:{kind:'buy',id},'Tapu senin adına geçti.')}>{lira(item.saleMinor)} öde ve satın al</button>
    </>}
    {!item.mine&&!item.renting&&item.rentMinor!==null&&!item.tenant&&<button type="button" className="account-secondary" disabled={busy} onClick={()=>send({kind:'rent',id},'Kira sözleşmesi başladı.')}>Günlük {lira(item.rentMinor)} kirala</button>}
    {item.renting&&<button type="button" className="account-secondary" disabled={busy} onClick={()=>send({kind:'end_lease',id},t('property.leaseEnded'))}>{t('property.endLease')}</button>}

    {(item.mine||item.renting)&&slots.length>0&&<>
      <label>Mobilya<select value={piece} onChange={event=>setPiece(event.target.value)}><option value="">{tt('sa958cab')}</option>
        {Object.entries(furniture).filter(([key,value])=>slots.some(slot=>slot.id===value.slot)&&!(isHome(item.type)&&Object.values(item.furniture).filter(held=>held===key).length>=propertyRules.pieceCopies)).map(([key,value])=><option key={key} value={key}>{value.name} · {slots.find(slot=>slot.id===value.slot)!.name} · {lira(value.priceMinor)}</option>)}
      </select></label>
      <button type="button" className="account-secondary" disabled={busy||!piece} onClick={()=>send({kind:'furnish',id,item:piece},'Mobilya yerleştirildi.')}>Satın al ve yerleştir</button>
    </>}

    {(item.mine||item.renting)&&isHome(item.type)&&<div className="property-guests" aria-label={tt('s10a08af')}>
      <small>Eve sen{item.tenant&&item.mine?', kiracın':''} ve davet ettiklerin girer; kapı bu mahallenin konut girişidir. {item.guests.length?'Davetliler:':'Davetli yok.'}</small>
      {item.guests.map(name=><button type="button" key={name} className="account-secondary" disabled={busy} onClick={()=>send({kind:'uninvite',id,name},`${name} artık giremez.`)}>{name} · daveti kaldır</button>)}
      <label>Davet edilecek kişinin adı<input value={guest} maxLength={60} onChange={event=>setGuest(event.target.value)}/></label>
      <button type="button" className="account-secondary" disabled={busy||guest.trim().length<2||item.guests.length>=propertyRules.guestLimit}
        onClick={()=>{send({kind:'invite',id,name:guest.trim()},`${guest.trim()} davet edildi.`);setGuest('');}}>Davet et</button>
    </div>}

    {item.mine&&<>
      {item.saleMinor===null
        ?<><label>Satış fiyatı (₺)<input value={price} inputMode="decimal" onChange={event=>setPrice(event.target.value)}/></label>
          <button type="button" className="account-secondary" disabled={busy||parseMoney(price)<1} onClick={()=>send({kind:'list_sale',id,priceMinor:parseMoney(price)},'Mülk satışa çıktı.')}>Satışa çıkar</button></>
        :<button type="button" className="account-secondary" disabled={busy} onClick={()=>send({kind:'cancel_sale',id},'Satış ilanı kaldırıldı.')}>Satış ilanını kaldır ({lira(item.saleMinor)})</button>}
      <button type="button" className="account-secondary" disabled={busy} onClick={()=>send({kind:'sell_city',id},'Mülk belediyeye satıldı.')}>Belediyeye sat ({lira(Math.round(item.valueMinor*propertyRules.cityBuyBack))})</button>
      {item.rentMinor===null
        ?<><label>Günlük kira (₺, en çok {lira(rule.rentMinor*propertyRules.maxRentFactor)})<input value={rent} inputMode="decimal" onChange={event=>setRent(event.target.value)}/></label>
          <button type="button" className="account-secondary" disabled={busy||parseMoney(rent)<1} onClick={()=>send({kind:'rent_out',id,rentMinor:parseMoney(rent)},'Mülk kiraya verildi.')}>Kiraya ver</button></>
        :!item.tenant&&<button type="button" className="account-secondary" disabled={busy} onClick={()=>send({kind:'stop_rent',id},'Kira ilanı kaldırıldı.')}>Kira ilanını kaldır</button>}
      {rule.interior!=='none'&&<button type="button" className="account-secondary" disabled={busy||item.development>=propertyRules.maxDevelopment}
        onClick={()=>send({kind:'develop',id},'Bina geliştirildi.')}>Binayı geliştir ({lira(Math.round(rule.valueMinor*propertyRules.developCost*(item.development+1)))})</button>}
      {rule.uses.length>1&&<><label>Kullanım amacı<select value={use} onChange={event=>setUse(event.target.value)}>{rule.uses.map(value=><option key={value} value={value}>{propertyUses[value]}</option>)}</select></label>
        <button type="button" className="account-secondary" disabled={busy||use===item.use} onClick={()=>send({kind:'change_use',id,use},'Kullanım izni alındı.')}>İzin al ve değiştir ({lira(propertyRules.useChangeFeeMinor)})</button></>}
      {item.type==='land'&&!item.building&&<><small>{tt('scc20e0b')}</small>
        {onBuild&&<button type="button" className="account-secondary" onClick={onBuild}>{tt('sf4ce352')}</button>}</>}
    </>}
  </section>;
}
