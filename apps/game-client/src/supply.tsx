import {useCallback,useEffect,useState} from 'react';
import {goodIds,goods,npcEconomy,supplyRules,type GoodId} from '@life/game-config';
import type {SupplyCommand,SupplyState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {parseMoney} from './business';
import {formatBalance} from './life';

const money=(minor:number)=>`₺ ${formatBalance(minor)}`;
const nameOf=(id:string)=>goods[id as GoodId]?.name??id;
const stars=(quality:number)=>'★'.repeat(quality)+'☆'.repeat(3-quality);
const recipe=(id:GoodId)=>{const inputs=Object.entries(goods[id].inputs);return inputs.length?inputs.map(([g,n])=>`${n} ${nameOf(g)}`).join(' + '):'ham madde';};

/** §19: a company's part of the production chains — what it makes, holds, sells and buys. */
export function SupplyPart({sector}:{sector:string}) {
  const [state,setState]=useState<SupplyState>();
  const [busy,setBusy]=useState(false), [note,setNote]=useState('');
  const [amounts,setAmounts]=useState<Record<string,string>>({});
  const load=useCallback(()=>request<SupplyState>('supply').then(setState).catch(()=>undefined),[]);
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),5000);return ()=>window.clearInterval(timer);},[load]);
  const act=(body:SupplyCommand,done:string)=>{
    setBusy(true);setNote('');
    submitAccount('supply/action',body).then(()=>{setNote(done);return load();})
      .catch(error=>setNote(error instanceof AccountError?error.message:'İşlem yapılamadı.')).finally(()=>setBusy(false));
  };
  if(!state?.company) return <p className="account-description">Tedarik bilgisi yükleniyor.</p>;
  const c=state.company, retail=sector==='retail';
  const held=(good:string)=>c.goods.filter(item=>item.good===good).reduce((sum,item)=>sum+item.quantity,0);
  const buyable=goodIds.filter(id=>retail?goods[id].final:goodIds.some(out=>goods[out].sector===sector&&id in goods[out].inputs));
  const sellable=[...new Set([...c.makeable,...c.goods.map(item=>item.good)])] as GoodId[];
  const field=(key:string,placeholder:string)=><input aria-label={placeholder} value={amounts[key]??''} placeholder={placeholder} inputMode="decimal" maxLength={8}
    onChange={event=>setAmounts({...amounts,[key]:event.target.value})}/>;
  return <section className="shift-task supply" aria-label="Tedarik zinciri">
    <strong>Depo · {c.used}/{c.storage} birim yer · {c.people} kişi</strong>
    <progress max={c.storage} value={c.used} aria-label="Depo doluluğu"/>
    {note&&<small role="status">{note}</small>}

    {c.makeable.length>0&&<><h3>Üretim</h3>
    <ul className="company-payroll" aria-label="Üretilebilen mallar">{c.makeable.map(id=>{const g=goods[id as GoodId],run=c.runs.find(item=>item.good===id);
      return <li key={id} data-good={id}><span><b>{g.name}</b> · {recipe(id as GoodId)} → {g.batch} birim · {g.seconds} sn · {g.labor} kişi</span>
        {run?<small>Üretiliyor: {run.quantity} birim {stars(run.quality)} · {new Date(run.readyAt).toLocaleTimeString('tr-TR')}</small>
          :<span className="bank-actions">{field('make:'+id,'Parti')}<button className="account-primary" disabled={busy}
            onClick={()=>act({kind:'produce',good:id,batches:Math.max(1,Math.min(supplyRules.maxBatches,Number(amounts['make:'+id])||1))},`${g.name} üretimi başladı.`)}>Üret</button></span>}
      </li>;})}</ul></>}

    {c.transit.length>0&&<><h3>Yolda</h3>
    <ul className="company-payroll" aria-label="Yoldaki yükler">{c.transit.map((load,i)=><li key={i}><span>{goods[load.good as GoodId]?.name??load.good} · {load.quantity} birim {stars(load.quality)}</span><small>Varış {new Date(load.readyAt).toLocaleTimeString('tr-TR')}</small></li>)}</ul></>}

    {c.makeable.length>0&&<><h3>NPC çalışan</h3>
    <small>Oyuncu başvurusu yokken eksik eli tamamlar; kaliteyi artırmaz, partiyi yavaşlatır. Günlük ücret {money(npcEconomy.worker.dailyWageMinor)}; ödenemezse ayrılır, bir oyuncu işe alınca yerini bırakır.</small>
    <ul className="company-payroll" aria-label="NPC çalışanlar">{c.npcWorkers.map(worker=><li key={worker.id}><span>NPC · {worker.name}</span>
      <button className="account-secondary" disabled={busy} aria-label={`NPC ${worker.name} işten çıkar`} onClick={()=>act({kind:'dismiss_npc',workerId:worker.id},'NPC çalışan ayrıldı.')}>Çıkar</button></li>)}</ul>
    {c.npcWorkers.length<npcEconomy.worker.max&&<button className="account-secondary" disabled={busy} onClick={()=>act({kind:'hire_npc'},'NPC çalışan işe alındı.')}>NPC çalışan al</button>}</>}

    <p className="account-description">NPC müşteriler bugün {c.npcSales.units} birim aldı: {money(c.npcSales.amountMinor)}. Günlük alımları sınırlıdır ve oyuncular aldıkça azalır.</p>

    <h3>Stok</h3>
    <ul className="company-payroll" aria-label="Şirket stoğu">{c.goods.length?c.goods.map(item=><li key={item.good+item.quality}>{nameOf(item.good)} {stars(item.quality)} · {item.quantity} birim</li>):<li>Depo boş.</li>}</ul>

    {!retail&&sellable.length>0&&<><h3>Satış fiyatı</h3>
    <small>Fiyat koymadığın mal satılmaz. Kalite 2 ×{supplyRules.quality[2]}, kalite 3 ×{supplyRules.quality[3]} ile satılır.</small>
    <ul className="company-payroll" aria-label="Satış fiyatları">{sellable.map(id=><li key={id} data-good={id}>
      <span>{nameOf(id)} · olağan {money(goods[id].priceMinor)} · {c.prices[id]?`senin fiyatın ${money(c.prices[id])}`:'satışta değil'} · stok {held(id)}</span>
      <span className="bank-actions">{field('price:'+id,'₺')}
        <button className="account-secondary" disabled={busy||parseMoney(amounts['price:'+id]??'')<1} onClick={()=>act({kind:'price',good:id,priceMinor:parseMoney(amounts['price:'+id]??'')},'Fiyat kaydedildi.')}>Fiyat koy</button>
        {c.prices[id]!==undefined&&<button className="account-secondary" disabled={busy} onClick={()=>act({kind:'price',good:id,priceMinor:null},'Satıştan çekildi.')}>Satıştan çek</button>}</span>
    </li>)}</ul></>}

    {buyable.length>0&&<><h3>{retail?'Rafa mal al':'Girdi al'}</h3>
    <small>Önce oyuncu şirketlerinin stoğundan, kalanı NPC üreticiden gelir. Taşıma mahalle mesafesine göre ödenir.</small>
    <ul className="company-payroll" aria-label="Satın alınabilen mallar">{buyable.map(id=>{const m=state.market.find(item=>item.good===id);
      return <li key={id} data-good={id}><span>{nameOf(id)} · NPC {money(goods[id].priceMinor)}{m?.bestPriceMinor?` · en ucuz oyuncu ${money(m.bestPriceMinor)}`:''} · {m?.sellers??0} satıcı · NPC payı %{Math.round((m?.npcShare??1)*100)}</span>
        <span className="bank-actions">{field('buy:'+id,'Adet')}<button className="account-primary" disabled={busy||!(Number(amounts['buy:'+id])>0)}
          onClick={()=>act({kind:'buy',good:id,quantity:Math.floor(Number(amounts['buy:'+id]))},`${nameOf(id)} alındı.`)}>Satın al</button></span></li>;})}</ul></>}

    <h3>Son sevkiyatlar</h3>
    <ul className="company-payroll" aria-label="Sevkiyatlar">{state.shipments.length?state.shipments.map(item=><li key={item.id}>
      {item.quantity} {nameOf(item.good)} {stars(item.quality)} · {item.seller} → {item.buyer} · {item.fromHood} → {item.toHood} · mal {money(item.goodsMinor)}{item.carryMinor?` · taşıma ${money(item.carryMinor)} (${item.carrier})`:''}
    </li>):<li>Henüz sevkiyat yok.</li>}</ul>
  </section>;
}
