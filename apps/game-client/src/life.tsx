import {useEffect,useRef,useState} from 'react';
import {FinancePanel} from './finance';
import {bankRules,barberRules,constructionRules,courierRules,marketProducts,marketTasks,officeTasks,promotionRules,stepSeconds,taskSkill,type Gesture,type Prop} from '@life/game-config';
import type {ActivityCommand,LifeAction,LifeCommand,LifeState,Point} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {flushPresence} from './presence';
import {t as tt} from './i18n';

const labels = {fullness:'Tokluk',hydration:'Su',energy:'Enerji'} as const;
const currency=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2});
export const formatBalance=(minor:number)=>currency.format(minor/100);

export function useLife(characterId?:string) {
  const [state,setState]=useState<LifeState>();
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const latest=useRef(state);
  const [pending,setPending]=useState<LifeAction>();
  const [busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);

  function keep(next:LifeState) {
    if(latest.current&&next.revision<latest.current.revision) return;
    latest.current=next;
    setState(next);
  }
  useEffect(()=>{
    if(!characterId) return;
    const abort=new AbortController();
    setLoading(true);
    setError('');
    request<LifeState>('life',{signal:abort.signal}).then(next=>{
      if(!abort.signal.aborted) keep(next);
    }).catch(error=>{
      if(!abort.signal.aborted) setError(error.message);
    }).finally(()=>{
      if(!abort.signal.aborted) setLoading(false);
    });
    return ()=>abort.abort();
  },[characterId,refresh]);

  async function execute(action:LifeAction):Promise<string> {
    if(busy) return 'Önce süren işlemi bitir.';
    setBusy(true);
    setPending(action);
    setError('');
    try {
      await flushPresence();
      const next=await submitAccount<LifeState>('life/action',action);
      keep(next);
      setPending(undefined);
      return '';
    } catch(error) {
      const uncertain=!(error instanceof AccountError)||error.code==='SERVICE_ERROR';
      if(!uncertain) setPending(undefined);
      const message=uncertain?'İşlemin sonucu alınamadı. Aynı işlemi yeniden deneyebilirsin.':error.message;
      setError(message);
      if(!uncertain && ['ITEM_MISSING','INSUFFICIENT_FUNDS','WORK_ACTIVE','WORK_MISSING','STOCK_CHANGED','STOCK_INCOMPLETE','DELIVERY_ACTIVE','DELIVERY_MISSING','BARBER_ACTIVE','BARBER_MISSING','BARBER_STYLE_SET','BARBER_STEPS_DONE','CONSTRUCTION_ACTIVE','CONSTRUCTION_MISSING','CONSTRUCTION_MATERIAL','CONSTRUCTION_CARRYING','OFFICE_ACTIVE','OFFICE_MISSING','OFFICE_DOCUMENT','OFFICE_FOLDER'].includes(error.code)) {
        const next=await request<LifeState>('life').catch(()=>undefined);
        if(next) keep(next);
      }
      return message;
    } finally {
      setBusy(false);
    }
  }

  async function activity(command:ActivityCommand):Promise<string> {
    if(busy||pending) return 'Önce süren işlemi bitir.';
    setBusy(true);
    setError('');
    try {
      await flushPresence();
      const next=await submitAccount<LifeState>('life/activity',command);
      keep(next);
      return '';
    } catch(failure) {
      const message=failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.';
      setError(message);
      const next=await request<LifeState>('life').catch(()=>undefined);
      if(next) keep(next);
      return message;
    } finally {setBusy(false);}
  }

  return {
    activity,
    state,error,busy,loading,pending,
    latest:()=>latest.current,
    reload:()=>setRefresh(value=>value+1),
    retry:()=>pending?execute(pending):Promise.resolve(''),
    act:(action:LifeCommand)=>pending?Promise.resolve('Önce yarım kalan işlemi yeniden dene.'):execute({...action,requestId:crypto.randomUUID()}),
  };
}

type LifeControls=ReturnType<typeof useLife>;
/** A short job the character is seen doing in the world before its result is asked from the server. */
export type Step={label:string;seconds:number;pose:Gesture;prop?:Prop;face?:Point;at?:Point;y?:number;run:()=>Promise<string>;done:string|(()=>string)};
export type Perform=(step:Step)=>void;
export type JobView='work'|'barber'|'courier'|'construction'|'office';

export const eating=(sku:string,life:LifeControls):Step=>{
  const product=marketProducts.find(item=>item.sku===sku)!, drink=sku==='water';
  return {label:drink?`${product.name} içiliyor`:`${product.name} yeniyor`,seconds:drink?stepSeconds.drink:stepSeconds.eat,pose:drink?'drink':'eat',prop:sku as Prop,
    run:()=>life.act({kind:'consume',sku:product.sku}),done:`${product.name} ${drink?'içildi':'yendi'}`};
};

export function LifePanel({life,view,registered,perform}:{life:LifeControls;view:'bag'|'bank'|JobView;registered:boolean;perform:Perform}) {
  if(!registered) return <p className="account-description">{import.meta.env.MODE==='pages'?'Bu önizlemede dükkânı gezebilirsin. İşlemler yerel oyun sunucusunu gerektirir.':'Bu işe başlamak için Hesap menüsünden bir karakter oluştur.'}</p>;
  const {state,error,busy,loading,pending}=life;
  if(!state) return <>
    <p role={loading?'status':undefined}>{loading?'Karakter bilgileri yükleniyor…':error||'Karakter bilgileri bekleniyor.'}</p>
    {!loading&&<button className="account-secondary" onClick={life.reload}>{tt('s5167eb8')}</button>}
  </>;
  const products=marketProducts.filter(product=>state.inventory.some(item=>item.sku===product.sku));
  return <>
    {view==='bank'&&<BankForm life={life} state={state} perform={perform}/>}
    {view==='work'&&<MarketCareer state={state}/>}
    {view!=='bag'&&view!=='bank'&&view!=='work'&&<JobInfo view={view} state={state}/>}
    {view==='bag'&&<>
      <ul className="identity-items"><li>{tt('s5aa752e')}</li><li>{tt('s8b75f04')}</li></ul>
      {products.length===0&&<p className="account-description">{tt('sc5d068f')}</p>}
      <div className="product-list">{products.map(product=>{
        const count=state.inventory.find(item=>item.sku===product.sku)!.quantity;
        const effects=(Object.keys(labels) as (keyof typeof labels)[]).filter(key=>product.effect[key]>0).map(key=>`${labels[key]} +${product.effect[key]}`).join(' · ');
        return <div className="product-row" key={product.sku}>
          <div><strong>{product.name}</strong><small>{effects} · Çantada {count}</small></div>
          <button className="account-secondary" aria-label={`${product.name} tüket`} disabled={busy||Boolean(pending)} onClick={()=>perform(eating(product.sku,life))}>Tüket</button>
        </div>;
      })}</div>
    </>}
    {error&&<p className="account-error" role="alert">{error}</p>}
    {pending&&error&&<button className="account-secondary" onClick={life.retry} disabled={busy}>{tt('s45f8f16')}</button>}
  </>;
}

/** Money moves through the phone, so this works anywhere. */
function BankForm({life,state,perform}:{life:LifeControls;state:LifeState;perform:Perform}) {
  const [input,setInput]=useState('');
  const value=input.trim();
  const amount=/^\d{1,5}([.,]\d{1,2})?$/.test(value)?Math.round(Number(value.replace(',','.'))*100):0;
  const blocked=life.busy||Boolean(life.pending)||amount<1||amount>bankRules.maxTransferMinor;
  const move=(kind:'deposit'|'withdraw')=>perform({label:kind==='deposit'?'Para yatırılıyor':'Para çekiliyor',seconds:stepSeconds.bank,pose:'phone',prop:'phone',
    run:()=>life.act({kind,amountMinor:amount}),done:`₺ ${formatBalance(amount)} ${kind==='deposit'?'bankaya yatırıldı':'cüzdana çekildi'}`});
  return <div className="bank-form">
    <dl className="bank-balances">
      <div><dt>{tt('s4d52113')}</dt><dd>₺ {formatBalance(state.balanceMinor)}</dd></div>
      <div><dt>{tt('s744052d')}</dt><dd>₺ {formatBalance(state.bankBalanceMinor)}</dd></div>
    </dl>
    <label>Tutar (₺)<input value={input} inputMode="decimal" maxLength={8} onChange={event=>setInput(event.target.value)} placeholder="0,00"/></label>
    <div className="bank-actions">
      <button className="account-primary" disabled={blocked||amount>state.balanceMinor} onClick={()=>move('deposit')}>Para yatır</button>
      <button className="account-secondary" disabled={blocked||amount>state.bankBalanceMinor} onClick={()=>move('withdraw')}>Para çek</button>
    </div>
    <FinancePanel onChange={life.reload}/>
  </div>;
}

const shiftDate=new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'short'});
export const itemName=(sku:string)=>marketProducts.find(item=>item.sku===sku)?.name??sku;
const costText=(cost:{fullness:number;hydration:number;energy:number})=>`İş sonunda tokluk −${cost.fullness} · Su −${cost.hydration} · Enerji −${cost.energy}`;
const titleText=(next?:{name:string})=>next?`Sıradaki unvan: ${next.name} · Beceriler ekranından başvur`:'Kariyerin en yüksek unvanı';

function MarketCareer({state}:{state:LifeState}) {
  const shift=state.marketShift, titles=promotionRules.titles.market, rank=state.ranks.market;
  return <div className="work-form">
    <div className="shift-summary">
      <div><strong>{titles[rank].name}</strong><small>{titleText(titles[rank+1])}</small></div>
      <span aria-label={tt('sf8ce24a')}>{state.marketXp} XP</span>
    </div>
    <div className="shift-task-list">{(['shelf_stock','price_check'] as const).map(id=>{
      const task=marketTasks[id];
      return <div className="shift-task" key={id}><strong>{task.name}</strong>
        <small>{id==='shelf_stock'?'Kolideki üç ürünü raflarına yerleştir.':'Raflardaki etiketleri katalogla karşılaştır.'} ₺ {formatBalance(task.payMinor)} · +{task.xp} XP</small>
        <small>{costText(task.cost)}</small>
        {id==='price_check'&&<small>{task.minXp} XP ve Ticaret seviye {taskSkill.price_check.level} gerekir</small>}</div>;
    })}</div>
    <p className="account-description">{tt('se268149')}</p>
    {shift?.task==='price_check'&&<section aria-label={tt('sba151df')}><h3>{tt('sba151df')}</h3>
      <ul>{shift.priceCatalog.map(product=><li key={product.sku}>{itemName(product.sku)} <strong>₺ {formatBalance(product.priceMinor)}</strong></li>)}</ul></section>}
    <details className="shift-history">
      <summary>{tt('sb456d21')}</summary>
      {state.marketHistory.length===0?<p className="account-description">{tt('sd2c43c2')}</p>:<ul>
        {state.marketHistory.map(entry=><li key={entry.id}>
          <div>{marketTasks[entry.task].name}<small><time dateTime={entry.completedAt}>{shiftDate.format(new Date(entry.completedAt))}</time></small></div>
          <strong>₺ {formatBalance(entry.payMinor)} · +{entry.xp} XP</strong>
        </li>)}
      </ul>}
    </details>
  </div>;
}

function JobInfo({view,state}:{view:Exclude<JobView,'work'>;state:LifeState}) {
  const office=promotionRules.titles.office, rank=state.ranks.office;
  const job={
    barber:{name:'Berber',xp:state.barberXp,label:'Berber deneyimi',rules:barberRules,last:state.barberReceipt,how:'Müşteriyi koltukta karşıla, istediği modeli seç ve aletleri doğru sırayla kullan.'},
    courier:{name:'Mahalle kuryesi',xp:state.courierXp,label:'Kurye deneyimi',rules:courierRules,last:state.courierReceipt,how:'Paketi market kasasından al, motosikletle adrese götür ve teslim et.'},
    construction:{name:'İnşaat işçisi',xp:state.constructionXp,label:'İnşaat deneyimi',rules:constructionRules,last:state.constructionReceipt,how:'Kereste, tuğla ve çimentoyu depodan alıp yerleştirme alanına taşı.'},
    office:{name:office[rank].name,xp:state.officeXp,label:'Ofis deneyimi',rules:officeTasks.sort_mail,last:state.officeReceipt,how:'Belgeyi masadan al ve doğru dolaba yerleştir.'},
  }[view];
  return <div className="work-form">
    <div className="shift-summary">
      <div><strong>{job.name}</strong><small>{view==='office'?titleText(office[rank+1]):`₺ ${formatBalance(job.rules.payMinor)} ve ${job.rules.xp} XP / iş`}</small></div>
      <span aria-label={job.label}>{job.xp} XP</span>
    </div>
    <p className="account-description">{job.how}</p>
    {view==='office'&&<div className="shift-task-list">{Object.values(officeTasks).map(task=><div className="shift-task" key={task.name}><strong>{task.name}</strong>
      <small>{task.description} ₺ {formatBalance(task.payMinor)} · +{task.xp} XP</small>
      {'minXp' in task&&<small>{task.minXp} XP ve Bilgisayar seviye {taskSkill.file_records.level} gerekir</small>}</div>)}</div>}
    <p className="account-description">{costText(job.rules.cost)}</p>
    {job.last&&<p role="status" className="courier-receipt">Son iş: ₺ {formatBalance(job.last.payMinor)} · +{job.last.xp} XP</p>}
  </div>;
}
