import {useEffect,useState} from 'react';
import {driveModels,financeRules,fiscalCharge,fuelTanks,ownershipRules,refuelCost,serviceDue,serviceRules,vehiclePrices,type DriveModelId,type OwnableModel} from '@life/game-config';
import type {GarageCommand,GarageState} from '@life/shared';
import {submitAccount} from './account';
import {formatBalance} from './life';
import {t as tt} from './i18n';

const lira=(minor:number)=>'₺ '+formatBalance(minor);

/** §32: the gallery and the character's own vehicles. Opened at a car park. */
export function GaragePanel({garage,balance,reload,onTraded}:{garage?:GarageState;balance:number;reload:()=>Promise<unknown>;onTraded:()=>void}) {
  const [busy,setBusy]=useState(false), [message,setMessage]=useState(''), [days,setDays]=useState(0);
  useEffect(()=>{void reload();},[reload]);
  async function send(command:GarageCommand,done:string) {
    setBusy(true);setMessage('');
    try {await submitAccount('garage/action',command);setMessage(done);await reload();onTraded();}
    catch(error) {setMessage(error instanceof Error?error.message:'İşlem tamamlanamadı.');}
    finally {setBusy(false);}
  }
  if(!garage) return <p className="account-description">Garaj yükleniyor…</p>;
  return <>
    <h3>Araçlarım ({garage.owned.length}/{ownershipRules.maxOwned})</h3>
    {!garage.owned.length&&<p className="account-description">{tt('sd72722b')}</p>}
    {garage.owned.map(car=>{
      const value=car.model==='cabrio'?0:Math.round(vehiclePrices[car.model as OwnableModel]*ownershipRules.resale);
      const model=car.model as OwnableModel, cost=refuelCost(model,car.fuelM), fill=cost+fiscalCharge(cost,garage.vehicleTaxBps);
      const upkeep=serviceRules[model].priceMinor, check=upkeep+fiscalCharge(upkeep,garage.vehicleTaxBps);
      const electric=model==='electric', level=Math.round(car.fuelM/fuelTanks[model].range*100);
      return <div className="product-row" key={car.id}>
        <div><strong>{driveModels[car.model as DriveModelId].name} · {car.plate}</strong><small>{electric?'Batarya':'Depo'} %{level} · {car.serviceM?`Bakıma ${(car.serviceM/1000).toFixed(1).replace('.',',')} km`:'Bakımı gecikti, yavaş gidiyor'} · {car.financed?'Taşıt kredisi sürüyor':`İkinci el değeri ${lira(value)}`}</small></div>
        {cost>0&&<button className="account-primary" aria-label={`${car.plate} ${electric?'şarj et':'doldur'}`} disabled={busy||balance<fill} onClick={()=>send({kind:'refuel',id:car.id},`${car.plate} ${electric?'şarj edildi':'dolduruldu'}.`)}>{electric?'Şarj et':'Doldur'} {lira(fill)}</button>}
        {serviceDue(model,car.serviceM)&&<button className="account-primary" aria-label={`${car.plate} bakım yaptır`} disabled={busy||balance<check} onClick={()=>send({kind:'service',id:car.id},`${car.plate} bakımdan çıktı.`)}>Bakım {lira(check)}</button>}
        <button className="account-secondary" aria-label={`${car.plate} sat`} disabled={busy||car.financed} onClick={()=>send({kind:'sell',id:car.id},`${car.plate} satıldı.`)}>Sat</button>
      </div>;
    })}
    <h3>{tt('s55ff234')}</h3>
    <label className="garage-pay">Ödeme<select value={days} onChange={event=>setDays(Number(event.target.value))}>
      <option value={0}>{tt('s66edaf5')}</option>
      {financeRules.loans.vehicle.days.map(value=><option key={value} value={value}>%{ownershipRules.downShare*100} peşinat, {value} gün taşıt kredisi</option>)}
    </select></label>
    {days>0&&<p className="account-description">Kredi limitin {lira(garage.loanLimitMinor)}; son günlerdeki gelirine göre belirlenir.</p>}
    {(Object.keys(vehiclePrices) as OwnableModel[]).filter(model=>model!=='cabrio').map(model=>{
      const info=driveModels[model], total=vehiclePrices[model]+fiscalCharge(vehiclePrices[model],garage.vehicleTaxBps);
      const down=days?Math.ceil(total*ownershipRules.downShare):total, licensed=!info.document||garage.documents.includes(info.document);
      const tooSmall=days>0&&total-down<financeRules.loans.vehicle.minMinor, overLimit=days>0&&total-down>garage.loanLimitMinor;
      const why=!licensed?'Ehliyet gerekli':tooSmall?'Bu tutar için kredi açılmaz':overLimit?'Kredi limitin yetmiyor':balance<down?'Cüzdanında para yetmiyor':'';
      return <div className="product-row" key={model}>
        <div><strong>{info.name}</strong><small>{lira(total)}{days?` · peşinat ${lira(down)}`:''} · en çok {Math.round(info.max*3.6)} km/sa{why?` · ${why}`:''}</small></div>
        <button className="account-primary" aria-label={`${info.name} satın al`} disabled={busy||Boolean(why)} onClick={()=>send({kind:'buy',model,...days?{loanDays:days}:{}},`${info.name} garajında.`)}>Satın al</button>
      </div>;
    })}
    {message&&<p className="account-message" role="status">{message}</p>}
  </>;
}
