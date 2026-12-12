import {useEffect,useState} from 'react';
import {moderationRules,type ReportReason} from '@life/game-config';
import type {ModerationCommand,ModerationState,EconomyReport,GameCalendar,GovernmentState,SupplyShare} from '@life/shared';
import {reasons} from './business';
import {formatBalance} from './life';
import {AccountError,request,submitAccount} from './account';

/** The manager's part of the account window. Other accounts get no answer from the server and see nothing. */
export function AdminPanel() {
  const [calendar,setCalendar]=useState<GameCalendar>();
  const [minutes,setMinutes]=useState('');
  const [paused,setPaused]=useState(false);
  const [note,setNote]=useState('');
  const show=(value:GameCalendar)=>{setCalendar(value);setMinutes(String(value.minutesPerDay));setPaused(value.paused);};
  useEffect(()=>{
    const abort=new AbortController();
    request<GameCalendar>('admin/calendar',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted) show(value);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[]);
  if(!calendar) return null;
  const value=Number(minutes), valid=value>=10&&value<=1440;
  return <section className="shift-task admin" aria-label="Yönetim paneli">
    <strong>Yönetim paneli · Oyun zamanı</strong>
    <label>Bir oyun günü kaç gerçek dakika?<input type="number" min={10} max={1440} value={minutes} onChange={event=>setMinutes(event.target.value)}/></label>
    <small>{valid?`8 oyun saati = ${(value/3).toLocaleString('tr-TR',{maximumFractionDigits:1})} gerçek dakika`:'10 ile 1440 arasında bir sayı yaz.'}</small>
    <label className="admin-check"><input type="checkbox" checked={paused} onChange={event=>setPaused(event.target.checked)}/> Zamanı durdur</label>
    <button type="button" className="account-primary" disabled={!valid} onClick={()=>submitAccount<GameCalendar>('admin/calendar',{minutesPerDay:value,paused}).then(next=>{show(next);setNote('Kaydedildi.');}).catch(()=>setNote('Kaydedilemedi.'))}>Kaydet</button>
    {note&&<small role="status">{note}</small>}
  </section>;
}

const lira=(minor:number|null)=>minor===null?'—':`₺ ${formatBalance(minor)}`;
const why=(reason:string)=>reasons[reason]??reason.replaceAll('_',' ');
/** §15: the economy read from the ledger, for managers only. Refreshes while open. */
export function EconomyPanel() {
  const [report,setReport]=useState<EconomyReport>();
  useEffect(()=>{
    const abort=new AbortController();
    const load=()=>request<EconomyReport>('admin/economy',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted) setReport(value);}).catch(()=>undefined);
    void load();
    const timer=window.setInterval(load,15000);
    return ()=>{abort.abort();window.clearInterval(timer);};
  },[]);
  if(!report) return null;
  const {day,taxMinor:tax,wealth}=report;
  return <section className="shift-task admin" aria-label="Ekonomi paneli">
    <strong>Yönetim paneli · Ekonomi</strong>
    <dl className="company-figures">
      <div><dt>Toplam para arzı</dt><dd>{lira(report.supplyMinor)}</dd></div>
      <div><dt>Günlük üretilen para</dt><dd>{lira(day.mintedMinor)}</dd></div>
      <div><dt>Günlük harcanan para</dt><dd>{lira(day.spentMinor)}</dd></div>
      <div><dt>Günlük fark</dt><dd className={day.netMinor>0?'warn':''}>{lira(day.netMinor)}{day.growthPercent!==null&&` · %${day.growthPercent}`}</dd></div>
      <div><dt>Ortalama ücret</dt><dd>{lira(report.averageWageMinor)}</dd></div>
      <div><dt>Ortalama mülk fiyatı</dt><dd>{lira(report.averagePropertyMinor)}</dd></div>
      <div><dt>Fiyat endeksi</dt><dd>{report.priceIndex??'—'}</dd></div>
      <div><dt>Şirket gelirleri (gün)</dt><dd>{lira(report.companyRevenueMinor)}</dd></div>
      <div><dt>Vergi geliri (gün)</dt><dd>{lira(tax.day)}</dd></div>
      <div><dt>Vergi geliri (toplam)</dt><dd>{lira(tax.total)} · KDV {lira(tax.vat)} · gelir {lira(tax.income)}</dd></div>
    </dl>
    <small>Fiyat endeksi 100 = şirket ürünlerinin alışılmış fiyatı. "Gün" son oyun günüdür. Para arzı karakterlerin, bankaların ve şirketlerin elindeki paradır.</small>
    <strong>Para girişleri</strong>
    <ul className="company-payroll" aria-label="Para girişleri">{report.sources.length?report.sources.map(item=><li key={item.reason}>{why(item.reason)} · {lira(item.amountMinor)}</li>):<li>Bugün giriş yok.</li>}</ul>
    <strong>Para çıkışları</strong>
    <ul className="company-payroll" aria-label="Para çıkışları">{report.sinks.length?report.sinks.map(item=><li key={item.reason}>{why(item.reason)} · {lira(item.amountMinor)}</li>):<li>Bugün çıkış yok.</li>}</ul>
    <strong>Oyuncu servet dağılımı · {wealth.people} karakter</strong>
    <small>Ortanca {lira(wealth.medianMinor)}{wealth.top10Percent!==null&&` · en zengin %10 servetin %${wealth.top10Percent}’ine sahip`}{wealth.gini!==null&&` · Gini ${wealth.gini}`}</small>
    <ul className="company-payroll" aria-label="Servet dağılımı">{wealth.brackets.map(item=><li key={item.label}>{item.label} · {item.people} kişi</li>)}</ul>
    <small>Premium para: {report.premiumIssued} satılan birim. Mağaza §36 ile açılacak.</small>
  </section>;
}

/** §19: how much of each purchase the NPC producers still fill. Empty means automatic. */
export function SupplyAdminPanel() {
  const [state,setState]=useState<SupplyShare>();
  const [value,setValue]=useState('');
  const [note,setNote]=useState('');
  const show=(next:SupplyShare)=>{setState(next);setValue(next.override===null?'':String(Math.round(next.override*100)));};
  useEffect(()=>{
    const abort=new AbortController();
    request<SupplyShare>('admin/supply',{signal:abort.signal}).then(next=>{if(!abort.signal.aborted) show(next);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[]);
  if(!state) return null;
  const n=Number(value), valid=value===''||(Number.isFinite(n)&&n>=0&&n<=100);
  return <section className="shift-task admin" aria-label="Tedarik paneli">
    <strong>Yönetim paneli · NPC üretici payı</strong>
    <label>NPC payı (%) · boş = otomatik<input type="number" min={0} max={100} value={value} placeholder="otomatik" onChange={event=>setValue(event.target.value)}/></label>
    <small>Otomatik: oyuncu üretici yokken %100, her üreticiyle %15 azalır, en az %20.</small>
    <button type="button" className="account-primary" disabled={!valid} onClick={()=>submitAccount<SupplyShare>('admin/supply',{npcShare:value===''?null:n/100}).then(next=>{show(next);setNote('Kaydedildi.');}).catch(()=>setNote('Kaydedilemedi.'))}>Kaydet</button>
    {note&&<small role="status">{note}</small>}
    <ul className="company-payroll" aria-label="Mal başına NPC payı">{state.goods.map(item=><li key={item.good}>{item.name} · {item.producers} oyuncu stoğu · NPC %{Math.round(item.share*100)}</li>)}</ul>
  </section>;
}

/** §20: a manager puts a character into an office, or hands it back to the NPC deputy. */
export function GovernmentAdminPanel() {
  const [state,setState]=useState<GovernmentState>();
  const [office,setOffice]=useState('president'), [name,setName]=useState(''), [note,setNote]=useState('');
  useEffect(()=>{
    const abort=new AbortController();
    request<GovernmentState>('government',{signal:abort.signal}).then(next=>{if(!abort.signal.aborted) setState(next);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[]);
  if(!state) return null;
  const save=(value:string|null)=>submitAccount<GovernmentState>('admin/government',{officeId:office,name:value})
    .then(next=>{setState(next);setNote(value?'Atandı.':'Makam NPC vekile bırakıldı.');}).catch(error=>setNote(error instanceof AccountError?error.message:'Kaydedilemedi.'));
  const now=state.offices.find(o=>o.id===office);
  return <section className="shift-task admin" aria-label="Makam atama">
    <strong>Yönetim paneli · Makam atama</strong>
    <label>Makam<select value={office} onChange={event=>setOffice(event.target.value)}>{state.offices.map(o=><option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
    <small>Şu an: {now?.holder?now.holder.name:`${now?.deputy} (NPC vekil)`}</small>
    <label>Karakter adı<input value={name} maxLength={60} onChange={event=>setName(event.target.value)}/></label>
    <div className="bank-actions">
      <button type="button" className="account-primary" disabled={!name.trim()} onClick={()=>void save(name.trim())}>Ata</button>
      <button type="button" className="account-secondary" onClick={()=>void save(null)}>NPC vekile bırak</button>
    </div>
    {note&&<small role="status">{note}</small>}
  </section>;
}

/** §33: reports from players and who is silenced. */
export function ModerationPanel() {
  const [state,setState]=useState<ModerationState>();
  const [note,setNote]=useState('');
  useEffect(()=>{
    const abort=new AbortController();
    request<ModerationState>('admin/moderation',{signal:abort.signal}).then(next=>{if(!abort.signal.aborted) setState(next);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[]);
  if(!state) return null;
  const act=(command:ModerationCommand,done:string)=>submitAccount<ModerationState>('admin/moderation',command).then(next=>{setState(next);setNote(done);})
    .catch(failure=>setNote(failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.'));
  return <section className="shift-task admin" aria-label="Moderasyon paneli">
    <strong>Yönetim paneli · Şikâyetler ({state.reports.length})</strong>
    {state.reports.map(item=><div className="shift-task" key={item.id} data-report={item.target}>
      <strong>{item.target} · {moderationRules.reasons[item.reason as ReportReason]??item.reason}</strong>
      <small>Şikâyet eden: {item.reporter} · {new Date(item.at).toLocaleString('tr-TR')} · bu oyuncu için {item.reporters} farklı kişi</small>
      {item.evidence.length?<ul className="company-payroll" aria-label="Kanıt mesajları">{item.evidence.map((line,index)=><li key={index}>{line.text}</li>)}</ul>:<small>Kayıtlı mesaj yok.</small>}
      <button type="button" className="account-secondary" onClick={()=>act({kind:'dismiss',report:item.id},'Şikâyet kapatıldı.')}>Yersiz, kapat</button>
      {moderationRules.muteHours.map(hours=><button type="button" className="account-secondary" key={hours} onClick={()=>act({kind:'mute',report:item.id,hours},`${item.target} susturuldu.`)}>{hours<24?`${hours} saat`:`${hours/24} gün`} sustur</button>)}
    </div>)}
    {state.muted.map(item=><div className="product-row" key={item.id}>
      <div><strong>{item.name}</strong><small>{new Date(item.until).toLocaleString('tr-TR')} tarihine kadar susturuldu{item.automatic?' (otomatik)':''}</small></div>
      <button type="button" className="account-secondary" aria-label={`${item.name} susturmasını kaldır`} onClick={()=>act({kind:'lift',character:item.id},'Susturma kaldırıldı.')}>Kaldır</button>
    </div>)}
    {note&&<small role="status">{note}</small>}
  </section>;
}
