import {useEffect,useState} from 'react';
import {bankRules,barberRules,barberStyles,barberTools,constructionMaterials,constructionRules,courierRules,marketProducts,marketShelves,marketTasks,officeDocuments,officeTasks,promotionRules,taskSkill} from '@life/game-config';
import {courierDestinations} from '@life/world-system';
import type {ActivityCommand,LifeAction,LifeCommand,LifeState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {flushPresence} from './presence';

const labels = {fullness:'Tokluk',hydration:'Su',energy:'Enerji'} as const;
const currency=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2});
export const formatBalance=(minor:number)=>currency.format(minor/100);

export function useLife(characterId?:string) {
  const [state,setState]=useState<LifeState>();
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const [payment,setPayment]=useState('');
  const [pending,setPending]=useState<LifeAction>();
  const [busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);

  useEffect(()=>{
    if(!characterId) return;
    const abort=new AbortController();
    setLoading(true);
    setError('');
    request<LifeState>('life',{signal:abort.signal}).then(next=>{
      if(!abort.signal.aborted) setState(previous=>!previous||next.revision>=previous.revision?next:previous);
    }).catch(error=>{
      if(!abort.signal.aborted) setError(error.message);
    }).finally(()=>{
      if(!abort.signal.aborted) setLoading(false);
    });
    return ()=>abort.abort();
  },[characterId,refresh]);

  async function execute(action:LifeAction) {
    if(busy) return;
    setBusy(true);
    setPending(action);
    setError('');
    setPayment('');
    try {
      await flushPresence();
      const next=await submitAccount<LifeState>('life/action',action);
      setState(previous=>!previous||next.revision>=previous.revision?next:previous);
      setPending(undefined);
      if(action.kind==='finish_work') {
        const entry=next.marketHistory.find(item=>item.id===action.shiftId);
        if(entry) setPayment(`${marketTasks[entry.task].name} tamamlandı. Cüzdanına ₺ ${formatBalance(entry.payMinor)} eklendi. +${entry.xp} XP`);
      }
      if(action.kind==='finish_office') {
        const receipt=next.officeReceipt;
        if(receipt) setPayment(`${officeTasks[receipt.task].name} tamamlandı. Cüzdanına ₺ ${formatBalance(receipt.payMinor)} eklendi. +${receipt.xp} XP`);
      }
    } catch(error) {
      const uncertain=!(error instanceof AccountError)||error.code==='SERVICE_ERROR';
      if(!uncertain) setPending(undefined);
      setError(uncertain?'İşlemin sonucu alınamadı. Aynı işlemi yeniden deneyebilirsin.':error.message);
      if(!uncertain && ['ITEM_MISSING','INSUFFICIENT_FUNDS','WORK_ACTIVE','WORK_MISSING','STOCK_CHANGED','STOCK_INCOMPLETE','DELIVERY_ACTIVE','DELIVERY_MISSING','BARBER_ACTIVE','BARBER_MISSING','BARBER_STYLE_SET','BARBER_STEPS_DONE','CONSTRUCTION_ACTIVE','CONSTRUCTION_MISSING','CONSTRUCTION_MATERIAL','CONSTRUCTION_CARRYING','OFFICE_ACTIVE','OFFICE_MISSING','OFFICE_DOCUMENT','OFFICE_FOLDER'].includes(error.code)) {
        const next=await request<LifeState>('life').catch(()=>undefined);
        if(next) setState(previous=>!previous||next.revision>=previous.revision?next:previous);
      }
    } finally {
      setBusy(false);
    }
  }

  async function activity(command:ActivityCommand) {
    if(busy||pending) return;
    setBusy(true);
    setError('');
    try {
      await flushPresence();
      const next=await submitAccount<LifeState>('life/activity',command);
      setState(previous=>!previous||next.revision>=previous.revision?next:previous);
    } catch(failure) {
      setError(failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.');
      const next=await request<LifeState>('life').catch(()=>undefined);
      if(next) setState(previous=>!previous||next.revision>=previous.revision?next:previous);
    } finally {setBusy(false);}
  }

  return {
    activity,
    state,error,busy,loading,pending,payment,
    reload:()=>setRefresh(value=>value+1),
    retry:()=>{if(pending) void execute(pending);},
    act:(action:LifeCommand)=>{if(!pending) void execute({...action,requestId:crypto.randomUUID()});},
  };
}

type LifeControls=ReturnType<typeof useLife>;

export function LifePanel({life,view,registered,onWork,onCourier,canWalk,arrived,onRoute,riding,onToggleBike,nearDepot,nearStage,onSiteRoute}:{
  life:LifeControls;view:'shop'|'bag'|'bank'|'work'|'courier'|'barber'|'construction'|'office';registered:boolean;onWork:()=>void;onCourier:()=>void;
  canWalk:boolean;arrived:boolean;onRoute:()=>void;riding:boolean;onToggleBike:()=>void;
  nearDepot:boolean;nearStage:boolean;onSiteRoute:()=>void;
}) {
  const shop=view==='shop';
  if(!registered) return <p className="account-description">{import.meta.env.MODE==='pages'?'Bu önizlemede dükkânı gezebilirsin. İşlemler yerel oyun sunucusunu gerektirir.':view==='shop'?'Alışveriş yapmak için Hesap menüsünden bir karakter oluştur.':'Bu işe başlamak için Hesap menüsünden bir karakter oluştur.'}</p>;
  const {state,error,busy,loading,pending}=life;
  if(!state) return <>
    <p role={loading?'status':undefined}>{loading?'Karakter bilgileri yükleniyor…':error||'Karakter bilgileri bekleniyor.'}</p>
    {!loading&&<button className="account-secondary" onClick={life.reload}>Tekrar yükle</button>}
  </>;
  const inventory=state.inventory;
  const products=shop?marketProducts:marketProducts.filter(product=>inventory.some(item=>item.sku===product.sku));
  return <>
    {view==='bank'&&<BankForm life={life} state={state}/>}
    {view==='work'&&<WorkForm life={life} state={state}/>}
    {view==='construction'&&<ConstructionPanel life={life} state={state} nearDepot={nearDepot} nearStage={nearStage} onRoute={onSiteRoute}/>}
    {view==='office'&&<OfficePanel life={life} state={state}/>}
    {view==='barber'&&<BarberPanel life={life} state={state}/>}
    {view==='courier'&&<CourierPanel life={life} state={state} canWalk={canWalk} arrived={arrived} onRoute={onRoute} riding={riding} onToggleBike={onToggleBike}/>}
    {shop&&<div className="market-heading"><p className="account-description">Cüzdan · ₺ {formatBalance(state.balanceMinor)}</p>
      {registered&&<div className="shop-jobs">
        <button className="account-secondary" onClick={onWork}>Market görevleri</button>
        <button className="account-secondary" onClick={onCourier}>Kurye siparişleri</button>
      </div>}
    </div>}
    {view==='bag'&&<ul className="identity-items"><li>Kimlik kartı</li><li>Akıllı telefon</li></ul>}
    {view==='bag'&&products.length===0&&<p className="account-description">Çantanda tüketilebilir ürün yok.</p>}
    {(shop||view==='bag')&&<div className="product-list">
      {products.map(product=>{
        const count=inventory.find(item=>item.sku===product.sku)?.quantity??0;
        const effects=(Object.keys(labels) as (keyof typeof labels)[]).filter(key=>product.effect[key]>0)
          .map(key=>`${labels[key]} +${product.effect[key]}`).join(' · ');
        return <div className="product-row" key={product.sku}>
          <div><strong>{product.name}</strong><small>{effects}{count>0?` · Çantada ${count}`:''}</small></div>
          <button className={shop?'account-primary':'account-secondary'}
            aria-label={shop?`${product.name} satın al`:`${product.name} tüket`}
            disabled={busy||Boolean(pending)||(shop&&product.priceMinor>state.balanceMinor)}
            onClick={()=>life.act({kind:shop?'buy':'consume',sku:product.sku})}>
            {shop?`₺ ${formatBalance(product.priceMinor)}`:'Tüket'}
          </button>
        </div>;
      })}
    </div>}
    {error&&<p className="account-error" role="alert">{error}</p>}
    {pending&&error&&<button className="account-secondary" onClick={life.retry} disabled={busy}>İşlemi yeniden dene</button>}
  </>;
}


function BankForm({life,state}:{life:LifeControls;state:LifeState}) {
  const [input,setInput]=useState('');
  const value=input.trim();
  const amount=/^\d{1,5}([.,]\d{1,2})?$/.test(value)?Math.round(Number(value.replace(',','.'))*100):0;
  const blocked=life.busy||Boolean(life.pending)||amount<1||amount>bankRules.maxTransferMinor;
  return <div className="bank-form">
    <dl className="bank-balances">
      <div><dt>Cüzdan</dt><dd>₺ {formatBalance(state.balanceMinor)}</dd></div>
      <div><dt>Banka bakiyesi</dt><dd>₺ {formatBalance(state.bankBalanceMinor)}</dd></div>
    </dl>
    <label>Tutar (₺)<input value={input} inputMode="decimal" maxLength={8} onChange={event=>setInput(event.target.value)} placeholder="0,00"/></label>
    <div className="bank-actions">
      <button className="account-primary" disabled={blocked||amount>state.balanceMinor} onClick={()=>life.act({kind:'deposit',amountMinor:amount})}>Para yatır</button>
      <button className="account-secondary" disabled={blocked||amount>state.bankBalanceMinor} onClick={()=>life.act({kind:'withdraw',amountMinor:amount})}>Para çek</button>
    </div>
  </div>;
}

const shiftDate=new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'short'});
const itemName=(sku:string)=>marketProducts.find(item=>item.sku===sku)?.name??sku;

function WorkForm({life,state}:{life:LifeControls;state:LifeState}) {
  const [now,setNow]=useState(Date.now);
  const shift=state.marketShift;
  const readyAt=shift?.readyAt;
  useEffect(()=>{
    if(!readyAt) return;
    const timer=window.setInterval(()=>setNow(Date.now()),250);
    return ()=>window.clearInterval(timer);
  },[readyAt]);
  const seconds=readyAt?Math.max(0,Math.ceil((Date.parse(readyAt)-now)/1000)):0;
  const blocked=life.busy||Boolean(life.pending);
  const nextSku=shift?.stock[shift.placed];
  const rank=promotionRules.titles.market[state.ranks.market], nextRank=promotionRules.titles.market[state.ranks.market+1];
  const priceCheck=shift?.task==='price_check';
  const priceUnlock=marketTasks.price_check.minXp;
  const canCheckPrices=state.marketXp>=priceUnlock&&state.taskLevels.trade>=taskSkill.price_check.level;

  return <div className="work-form">
    <div className="shift-summary">
      <div><strong>{rank.name}</strong><small>{nextRank?`Sıradaki unvan: ${nextRank.name} · Beceriler ekranından başvur`:'Market kariyerinin en yüksek rütbesi'}</small></div>
      <span aria-label="Market deneyimi">{state.marketXp} XP</span>
    </div>
    {!shift?<>
      {life.payment&&<p role="status">{life.payment}</p>}
      <div className="shift-task-list">
        <div className="shift-task">
          <strong>{marketTasks.shelf_stock.name}</strong>
          <small>Üç ürünü doğru raflara yerleştir. ₺ {formatBalance(marketTasks.shelf_stock.payMinor)} · +{marketTasks.shelf_stock.xp} XP</small>
          <button className="account-primary" disabled={blocked} onClick={()=>life.act({kind:'start_work'})}>İşe başla</button>
        </div>
        <div className="shift-task">
          <strong>{marketTasks.price_check.name}</strong>
          <small>{canCheckPrices?`Etiketleri katalogla karşılaştır. ₺ ${formatBalance(marketTasks.price_check.payMinor)} · +${marketTasks.price_check.xp} XP`:`${priceUnlock} XP ve Ticaret seviye ${taskSkill.price_check.level} gerekir`}</small>
          <button className="account-secondary" disabled={blocked||!canCheckPrices} onClick={()=>life.act({kind:'start_work',task:'price_check'})}>Fiyat kontrolüne başla</button>
        </div>
      </div>
    </>:<>
      <div className="shift-progress">
        <label htmlFor="shelf-progress">{priceCheck?'Kontrol edilen etiketler':'Yerleştirilen ürünler'} <strong>{shift.placed}/{shift.stock.length}</strong></label>
        <progress id="shelf-progress" max={shift.stock.length} value={shift.placed}/>
      </div>
      {nextSku ? <>
        <div className="stock-current" aria-live="polite">
          <div><small>Sıradaki ürün</small><strong>{itemName(nextSku)}</strong></div>
          <span className="stock-box" aria-hidden="true">▦</span>
        </div>
        {priceCheck?<div className="price-check">
          <details>
            <summary>Market kataloğu</summary>
            <ul>{shift.priceCatalog.map(product=><li key={product.sku}>{itemName(product.sku)} <strong>₺ {formatBalance(product.priceMinor)}</strong></li>)}</ul>
          </details>
          <div className="shelf-buttons" aria-label="Fiyat etiketleri">
            {shift.priceChoices.map(price=><button key={price} type="button" className="account-secondary"
              disabled={blocked} onClick={()=>life.act({kind:'check_price',shiftId:shift.id,sku:nextSku,priceMinor:price})}>₺ {formatBalance(price)}</button>)}
          </div>
        </div>:<div className="shelf-buttons" aria-label="Ürün rafları">
          {marketShelves.map(shelf=><button type="button" className="account-secondary" key={shelf.id}
            disabled={blocked} onClick={()=>life.act({kind:'place_stock',shiftId:shift.id,sku:nextSku,shelf:shelf.id})}>{shelf.name}</button>)}
        </div>}
      </>:<p role="status">{seconds>0?`Görev tamamlandı · ${seconds} sn`:'Görev tamamlandı. Ücretini alabilirsin.'}</p>}
      <button className="account-primary" disabled={blocked||Boolean(nextSku)||seconds>0}
        onClick={()=>life.act({kind:'finish_work',shiftId:shift.id})}>İşi tamamla</button>
    </>}
    <details className="shift-history">
      <summary>Son vardiyalar</summary>
      {state.marketHistory.length===0?<p className="account-description">Henüz vardiya tamamlanmadı.</p>:<ul>
        {state.marketHistory.map(entry=><li key={entry.id}>
          <div>{marketTasks[entry.task].name}<small><time dateTime={entry.completedAt}>{shiftDate.format(new Date(entry.completedAt))}</time></small></div>
          <strong>₺ {formatBalance(entry.payMinor)} · +{entry.xp} XP</strong>
        </li>)}
      </ul>}
    </details>
  </div>;
}

function CourierPanel({life,state,canWalk,arrived,onRoute,riding,onToggleBike}:{
  life:LifeControls;state:LifeState;canWalk:boolean;arrived:boolean;onRoute:()=>void;riding:boolean;onToggleBike:()=>void;
}) {
  const delivery=state.courierDelivery;
  const address=courierDestinations.find(destination=>destination.id===delivery?.destinationId);
  const last=state.courierReceipt;
  const lastAddress=courierDestinations.find(destination=>destination.id===last?.destinationId);
  const readyAt=delivery?.readyAt;
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!readyAt) return;
    const timer=window.setInterval(()=>setNow(Date.now()),250);
    return ()=>window.clearInterval(timer);
  },[readyAt]);
  const seconds=readyAt?Math.max(0,Math.ceil((Date.parse(readyAt)-now)/1000)):0;
  const blocked=life.busy||Boolean(life.pending);

  return <div className="courier-panel">
    <div className="shift-summary">
      <div><strong>Mahalle kuryesi</strong><small>Çınar Market çıkışlı paketler</small></div>
      <span aria-label="Kurye deneyimi">{state.courierXp} XP</span>
    </div>
    {delivery ? <>
      <div className="courier-address">
        <small>Teslimat adresi</small>
        <strong>{address?.name??delivery.destinationId}</strong>
        <small>{canWalk?(arrived?riding?'Paketi bırakmak için motosikletten in.':'Teslimat noktasındasın.':'Motosikletle git veya turuncu işareti takip et.'):'Rotayı izlemek için marketten dışarı çık.'}</small>
      </div>
      <div className="courier-buttons">
        {canWalk&&!arrived&&<button className="account-secondary" onClick={onRoute}>Motosikletle git</button>}
        {canWalk&&(!arrived||riding)&&<button className="account-secondary" onClick={onToggleBike}>
          {riding?'Motosikletten in':'Motosiklete bin'}</button>}
        <button className="account-primary" disabled={blocked||!arrived||riding||seconds>0}
          onClick={()=>life.act({kind:'finish_delivery',deliveryId:delivery.id,destinationId:delivery.destinationId})}>
          {arrived&&seconds>0?`Teslimata ${seconds} sn`:'Paketi teslim et'}
        </button>
      </div>
    </>:<>
      {last&&<p className="courier-receipt" role="status">
        {lastAddress?.name??last.destinationId} teslim edildi. ₺ {formatBalance(last.payMinor)} · +{last.xp} XP
      </p>}
      {!canWalk&&<>
        <p className="account-description">Teslimat başına ₺ {formatBalance(courierRules.payMinor)} ve {courierRules.xp} XP.</p>
        <p className="account-description">Tokluk −{courierRules.cost.fullness} · Su −{courierRules.cost.hydration} · Enerji −{courierRules.cost.energy}</p>
        {state.marketShift&&<p className="account-description">Sipariş almak için açık market vardiyanı tamamla.</p>}
        <button className="account-primary" disabled={blocked||Boolean(state.marketShift)}
          onClick={()=>life.act({kind:'accept_delivery'})}>Paketi al</button>
      </>}
    </>}
  </div>;
}

function BarberPanel({life,state}:{life:LifeControls;state:LifeState}) {
  const service=state.barberService;
  const receipt=state.barberReceipt;
  const style=barberStyles.find(entry=>entry.id===service?.styleId);
  const receiptStyle=barberStyles.find(entry=>entry.id===receipt?.styleId);
  const nextTool=barberTools.find(tool=>tool.id===service?.steps[service.completedSteps]);
  const readyAt=service?.readyAt;
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!readyAt) return;
    const timer=window.setInterval(()=>setNow(Date.now()),250);
    return ()=>window.clearInterval(timer);
  },[readyAt]);
  const seconds=readyAt?Math.max(0,Math.ceil((Date.parse(readyAt)-now)/1000)):0;
  const blocked=life.busy||Boolean(life.pending);
  const otherWork=Boolean(state.marketShift||state.courierDelivery);

  return <div className="barber-panel">
    <div className="shift-summary">
      <div><strong>Berber</strong><small>₺ {formatBalance(barberRules.payMinor)} ve {barberRules.xp} XP / kesim</small></div>
      <span aria-label="Berber deneyimi">{state.barberXp} XP</span>
    </div>
    {service?<>
      <div className="barber-order">
        <small>{style?.customer ?? 'Müşteri'} · NPC</small>
        <strong>{style?.name??service.styleId}</strong>
        <p>“{style?.brief}”</p>
      </div>
      {!service.styleSelected?
        <div className="shelf-buttons" aria-label="Saç modelleri">
          {barberStyles.map(option=><button className="account-secondary" key={option.id} disabled={blocked}
            onClick={()=>life.act({kind:'choose_haircut',serviceId:service.id,choice:option.id})}>
            {option.name}
          </button>)}
        </div>
        :<>
          <div className="shift-progress">
            <label htmlFor="barber-progress">Kesim aşaması <strong>{service.completedSteps}/{service.steps.length}</strong></label>
            <progress id="barber-progress" max={service.steps.length} value={service.completedSteps}/>
          </div>
          {nextTool ? <>
            <p className="account-description" aria-live="polite">{nextTool.instruction}</p>
            <div className="shelf-buttons" aria-label="Kesim aletleri">
              {barberTools.map(tool=><button className="account-secondary" key={tool.id} disabled={blocked}
                onClick={()=>life.act({kind:'cut_hair',serviceId:service.id,choice:tool.id})}>{tool.name}</button>)}
            </div>
          </>:<p role="status">{seconds>0?`Kesim tamamlandı · ${seconds} sn`:'Kesim tamamlandı. Ücreti alabilirsin.'}</p>}
        </>}
      <button className="account-primary" disabled={blocked||!service.styleSelected||Boolean(nextTool)||seconds>0}
        onClick={()=>life.act({kind:'finish_haircut',serviceId:service.id})}>Kesimi bitir</button>
    </>:<>
      {receipt&&<p role="status" className="barber-receipt">
        {receiptStyle?.name??receipt.styleId} tamamlandı. ₺ {formatBalance(receipt.payMinor)} · +{receipt.xp} XP
      </p>}
      {otherWork&&<p className="account-description">Yeni müşteri almak için açık işini tamamla.</p>}
      <p className="account-description">Tokluk −{barberRules.cost.fullness} · Su −{barberRules.cost.hydration} · Enerji −{barberRules.cost.energy}</p>
      <button className="account-primary" disabled={blocked||otherWork} onClick={()=>life.act({kind:'accept_haircut'})}>Müşteriyi karşıla</button>
    </>}
  </div>;
}

function ConstructionPanel({life,state,nearDepot,nearStage,onRoute}:{
  life:LifeControls;state:LifeState;nearDepot:boolean;nearStage:boolean;onRoute:()=>void;
}) {
  const job=state.constructionJob;
  const receipt=state.constructionReceipt;
  const readyAt=job?.carryReadyAt;
  const picked=Boolean(readyAt);
  const material=constructionMaterials.find(item=>item.id===job?.materials[job.placed]);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!readyAt) return;
    const timer=window.setInterval(()=>setNow(Date.now()),200);
    return ()=>window.clearInterval(timer);
  },[readyAt]);
  const waiting=readyAt!==null&&readyAt!==undefined&&Date.parse(readyAt)>now;
  const nearTarget=picked?nearStage:nearDepot;
  const blocked=life.busy||Boolean(life.pending);
  const otherWork=Boolean(state.marketShift||state.courierDelivery||state.barberService);

  return <div className="construction-panel">
    <div className="shift-summary">
      <div><strong>İnşaat işçisi</strong><small>₺ {formatBalance(constructionRules.payMinor)} ve {constructionRules.xp} XP / iş</small></div>
      <span aria-label="İnşaat deneyimi">{state.constructionXp} XP</span>
    </div>
    {job ? <>
      <div className="shift-progress">
        <label htmlFor="construction-progress">Yerleştirilen malzeme <strong>{job.placed}/{job.materials.length}</strong></label>
        <progress id="construction-progress" max={job.materials.length} value={job.placed}/>
      </div>
      <div className="courier-address">
        <small>{picked?'Taşıdığın malzeme':'Sıradaki malzeme'}</small>
        <strong>{material?.name??job.materials[job.placed]}</strong>
        <small>{picked?'Yerleştirme alanına götür.':'Depodan teslim al.'}</small>
      </div>
      <div className="courier-buttons">
        {!nearTarget&&<button className="account-secondary" onClick={onRoute}>{picked?'Yerleştirme alanına yürü':'Depoya yürü'}</button>}
        <button className="account-primary" disabled={blocked||!nearTarget||(picked&&waiting)||!material}
          onClick={()=>{if(material) life.act({kind:picked?'place_material':'pick_material',jobId:job.id,material:material.id});}}>
          {picked?'Malzemeyi yerleştir':'Malzemeyi al'}
        </button>
      </div>
    </>:<>
      {receipt&&<p className="courier-receipt" role="status">İş tamamlandı. ₺ {formatBalance(receipt.payMinor)} · +{receipt.xp} XP</p>}
      <p className="account-description">Kereste, tuğla ve çimentoyu depodan alıp yerleştirme alanına taşı.</p>
      {otherWork&&<p className="account-description">Başlamak için açık meslek işini tamamla.</p>}
      {!nearDepot&&<button className="account-secondary" onClick={onRoute}>Depoya yürü</button>}
      <button className="account-primary" disabled={blocked||otherWork||!nearDepot}
        onClick={()=>life.act({kind:'start_construction'})}>Şantiye işine başla</button>
    </>}
  </div>;
}

function OfficePanel({life,state}:{life:LifeControls;state:LifeState}) {
  const shift=state.officeShift;
  const receipt=state.officeReceipt;
  const blocked=life.busy||Boolean(life.pending);
  const rank=promotionRules.titles.office[state.ranks.office], nextRank=promotionRules.titles.office[state.ranks.office+1];
  const task=shift?officeTasks[shift.task]:null;
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!shift) return;
    const timer=window.setInterval(()=>setNow(Date.now()),250);
    return ()=>window.clearInterval(timer);
  },[shift?.readyAt]);
  const seconds=shift?Math.max(0,Math.ceil((Date.parse(shift.readyAt)-now)/1000)):0;
  const document=shift?officeDocuments.find(item=>item.id===shift.documents[shift.completed]):undefined;
  const otherWork=Boolean(state.marketShift||state.courierDelivery||state.barberService||state.constructionJob);
  return <div className="office-panel">
    <div className="shift-summary">
      <div><strong>{rank.name}</strong><small>{nextRank?`Sıradaki unvan: ${nextRank.name} · Beceriler ekranından başvur`:'Ofis kariyerinin en yüksek rütbesi'}</small></div>
      <span aria-label="Ofis deneyimi">{state.officeXp} XP</span>
    </div>
    {shift&&task? <>
      <div className="shift-progress">
        <label htmlFor="office-progress">Tamamlanan belgeler <strong>{shift.completed}/{shift.documents.length}</strong></label>
        <progress id="office-progress" max={shift.documents.length} value={shift.completed}/>
      </div>
      {document?<>
        <div className="stock-current"><div><small>{task.name}</small><strong>{document.name}</strong></div><span className="stock-box" aria-hidden="true">▤</span></div>
        <div className="shelf-buttons" aria-label="Belge klasörleri">
          {[...new Set(officeDocuments.map(item=>item.folder))].map(folder=>{
            const folderInfo=officeDocuments.find(item=>item.folder===folder)!;
            return <button className="account-secondary" key={folder} disabled={blocked}
              onClick={()=>life.act({kind:'process_document',shiftId:shift.id,document:document.id,folder})}>{folderInfo.folderName}</button>;
          })}
        </div>
      </>:<p role="status">{seconds>0?`Belgeler tamamlandı · ${seconds} sn`:'Belgeler hazır. Vardiyayı tamamlayabilirsin.'}</p>}
      <button className="account-primary" disabled={blocked||Boolean(document)||seconds>0} onClick={()=>life.act({kind:'finish_office',shiftId:shift.id})}>Vardiyayı tamamla</button>
    </>:<>
      {receipt&&<p role="status" className="courier-receipt">Son vardiya: {officeTasks[receipt.task].name} · ₺ {formatBalance(receipt.payMinor)} · +{receipt.xp} XP</p>}
      <div className="shift-task-list">
        {(Object.entries(officeTasks) as [keyof typeof officeTasks,(typeof officeTasks)[keyof typeof officeTasks]][]).map(([id,entry])=>{
          const locked='minXp' in entry&&(state.officeXp<entry.minXp||state.taskLevels.computer<taskSkill.file_records.level);
          return <div className="shift-task" key={id}>
            <strong>{entry.name}</strong><small>{entry.description} ₺ {formatBalance(entry.payMinor)} · +{entry.xp} XP</small>
            <button className={locked?'account-secondary':'account-primary'} disabled={blocked||otherWork||locked}
              onClick={()=>life.act({kind:'start_office',task:id})}>{locked?`${entry.minXp} XP ve Bilgisayar seviye ${taskSkill.file_records.level} gerekir`:'Vardiyaya başla'}</button>
          </div>;
        })}
      </div>
      {otherWork&&<p className="account-description">Başlamak için açık meslek işini tamamla.</p>}
    </>}
    <p className="account-description">Vardiya sonunda tokluk −{task?.cost.fullness??officeTasks.sort_mail.cost.fullness} · Su −{task?.cost.hydration??officeTasks.sort_mail.cost.hydration} · Enerji −{task?.cost.energy??officeTasks.sort_mail.cost.energy}</p>
  </div>;
}
