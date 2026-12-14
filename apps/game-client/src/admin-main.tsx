/** §40: the management panel, a page of its own: no 3D scene, the same server and session. */
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {adminRoles,applySettings,brand,type AdminRole,type PanelSection} from '@life/game-config';
import type {PanelList,PanelMe,PanelSettings,PanelStatus} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {AdminPanel,EconomyPanel,GovernmentAdminPanel,ModerationPanel,SupplyAdminPanel} from './admin';
import {MapEditor} from './map-editor';
import './style.css';
import './admin.css';

const problems:Record<string,string>={NOT_FOUND:'Bulunamadı ya da yetkin yok.',OWN_ACCOUNT:'Kendi hesabında bu işlem yapılamaz.',HAS_ROLE:'Önce yönetici rolünü kaldır.',
  CONFIRM_MISMATCH:'E-posta eşleşmedi.',OWNS_COMPANY:'Açık şirketi olan hesap silinemez.',HOLDS_OFFICE:'Makam sahibi hesap silinemez; önce makamdan al.',
  INSUFFICIENT_FUNDS:'Cüzdanda bu kadar para yok.',WALLET_LIMIT:'Cüzdan sınırı aşılıyor.',NAME_TAKEN:'Bu ad kullanılıyor.',OUT_OF_RANGE:'Değer sınırların dışında.',
  INVALID_INPUT:'Girdi geçersiz.',ACCOUNT_SUSPENDED:'Bu hesap askıya alınmış.',INVALID_CREDENTIALS:'E-posta veya parola yanlış.'};
const say=(error:unknown)=>error instanceof AccountError?problems[error.code]??error.code:'İşlem tamamlanamadı.';

type Act=(body:object)=>Promise<void>;
/** One form per action; asking happens on the page, so nothing runs on a single click of the list. */
type Form={label:string;fields:{name:string;label:string;type?:'number'|'select';options?:[string,string][]}[];body:(id:string,values:Record<string,string>)=>object;danger?:boolean;superOnly?:boolean;section:PanelSection};
const forms:Record<string,Form[]>={
  players:[
    {label:'Askıya al',section:'players',fields:[{name:'reason',label:'Gerekçe'}],body:(user,v)=>({kind:'suspend',user,reason:v.reason??''})},
    {label:'Askıyı kaldır',section:'players',fields:[],body:user=>({kind:'unsuspend',user})},
    {label:'Rol ver',section:'players',superOnly:true,fields:[{name:'role',label:'Rol',type:'select',options:[['','Rolü kaldır'],...Object.entries(adminRoles)]}],body:(user,v)=>({kind:'role',user,role:v.role||null})},
    {label:'Kalıcı olarak sil',section:'players',superOnly:true,danger:true,fields:[{name:'confirm',label:'Geri alınamaz. Onay için hesabın e-postasını yaz'}],body:(user,v)=>({kind:'erase',user,confirm:v.confirm??''})},
  ],
  characters:[
    {label:'Adını değiştir',section:'characters',fields:[{name:'name',label:'Yeni ad'}],body:(character,v)=>({kind:'rename',character,name:(v.name??'').trim()})},
    {label:'Para düzelt',section:'money',fields:[{name:'amount',label:'Tutar (₺, eksi ise geri alır)',type:'number'},{name:'reason',label:'Gerekçe'}],
      body:(character,v)=>({kind:'money',character,amountMinor:Math.round(Number(v.amount)*100),reason:v.reason??''})},
  ],
  events:[{label:'İptal et',section:'events',fields:[],body:event=>({kind:'cancel_event',event})}],
  npc:[{label:'NPC çalışanları çıkar',section:'npc',fields:[],body:company=>({kind:'dismiss_npc',company})}],
};

function List({name,me,act,version}:{name:string;me:PanelMe;act:Act;version:number}) {
  const [data,setData]=useState<PanelList>(),[q,setQ]=useState(''),[page,setPage]=useState(0),[row,setRow]=useState<PanelList['rows'][number]>();
  useEffect(()=>{
    const abort=new AbortController();
    request<PanelList>(`panel/list/${name}?q=${encodeURIComponent(q)}&page=${page}`,{signal:abort.signal}).then(next=>{if(!abort.signal.aborted) setData(next);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[name,q,page,version]);
  const open=(forms[name]??[]).filter(form=>me.sections.some(item=>item.id===form.section&&item.edit)&&(!form.superOnly||me.role==='super'));
  return <>
    <label className="panel-search">Ara<input type="search" value={q} onChange={event=>{setQ(event.target.value);setPage(0);setRow(undefined);}}/></label>
    {!data?<p role="status">Yükleniyor…</p>:!data.rows.length?<p>Kayıt yok.</p>:<div className="panel-table"><table>
      <thead><tr>{data.columns.map(column=><th key={column}>{column}</th>)}{open.length>0&&<th/>}</tr></thead>
      <tbody>{data.rows.map(item=><tr key={item.id} aria-selected={row?.id===item.id}>{item.cells.map((cell,index)=><td key={index}>{cell}</td>)}
        {open.length>0&&<td><button type="button" onClick={()=>setRow(item)}>Seç</button></td>}</tr>)}</tbody>
    </table></div>}
    {data&&(page>0||data.more)&&<p><button type="button" disabled={!page} onClick={()=>setPage(page-1)}>Önceki</button> {page+1}. sayfa <button type="button" disabled={!data.more} onClick={()=>setPage(page+1)}>Sonraki</button></p>}
    {row&&<section className="panel-actions" aria-label="Seçili kayıt">
      <h3>{row.cells[0]}</h3>
      {open.map(form=><form key={form.label+row.id} className={form.danger?'panel-danger':undefined} onSubmit={event=>{
        event.preventDefault();
        const values=Object.fromEntries(new FormData(event.currentTarget)) as Record<string,string>;
        void act(form.body(row.id,values));
      }}>
        {form.fields.map(field=><label key={field.name}>{field.label}
          {field.type==='select'?<select name={field.name}>{field.options!.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
            :<input name={field.name} type={field.type??'text'} step={field.type==='number'?'0.01':undefined} required/>}</label>)}
        <button type="submit">{form.label}</button>
      </form>)}
    </section>}
  </>;
}

function Settings({section,edit,act,version}:{section:PanelSection;edit:boolean;act:Act;version:number}) {
  const [data,setData]=useState<PanelSettings>();
  useEffect(()=>{
    const abort=new AbortController();
    request<PanelSettings>('panel/settings',{signal:abort.signal}).then(next=>{if(!abort.signal.aborted) setData(next);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[section,version]);
  const numbers=data?.numbers.filter(item=>item.section===section)??[], switches=data?.switches.filter(item=>item.section===section)??[];
  // Stored amounts are in kuruş; everything else is shown as it is.
  return <>
    {numbers.length>0&&<div className="panel-table"><table><thead><tr><th>Ayar</th><th>Varsayılan</th><th>Sınır</th><th>Geçerli değer</th></tr></thead>
      <tbody>{numbers.map(item=><tr key={item.key}><td>{item.label}</td><td>{item.initial}</td><td>{item.min} – {item.max}</td><td>
        <form className="panel-inline" key={`${item.key}:${item.value}`} onSubmit={event=>{event.preventDefault();void act({kind:'setting',key:item.key,value:Number(new FormData(event.currentTarget).get('value'))});}}>
          <input name="value" aria-label={item.label} type="number" min={item.min} max={item.max} defaultValue={item.value??item.initial} disabled={!edit} required/>
          {edit&&<button type="submit">Kaydet</button>}
          {edit&&item.value!==null&&<button type="button" onClick={()=>void act({kind:'setting',key:item.key,value:null})}>Varsayılana dön</button>}
        </form></td></tr>)}</tbody></table></div>}
    {numbers.length>0&&<p><small>Para tutarları kuruş olarak yazılır (₺ 1 = 100).</small></p>}
    {switches.length>0&&<ul className="panel-switches">{switches.map(item=><li key={item.key}><label>
      <input type="checkbox" checked={!item.off} disabled={!edit} onChange={event=>void act({kind:'setting',key:item.key,value:event.target.checked?null:false})}/> {item.label}</label></li>)}</ul>}
  </>;
}

type Rate={id:string;name:string;min:number;max:number;rate:number};
function Taxes({edit,act,version}:{edit:boolean;act:Act;version:number}) {
  const [rates,setRates]=useState<Rate[]>([]);
  useEffect(()=>{request<Rate[]>('panel/taxes').then(setRates).catch(()=>undefined);},[version]);
  return <><p>Ulusal oranlar, baz puan (100 = %1). Değişiklik ertesi oyun günü geçerli olur.</p>
    <ul className="panel-switches">{rates.map(item=><li key={item.id}><form className="panel-inline" key={`${item.id}:${item.rate}`} onSubmit={event=>{event.preventDefault();void act({kind:'tax',tax:item.id,rate:Number(new FormData(event.currentTarget).get('rate'))});}}>
      <span>{item.name} ({item.min}–{item.max})</span><input name="rate" aria-label={item.name} type="number" min={item.min} max={item.max} defaultValue={item.rate} disabled={!edit}/>
      {edit&&<button type="submit">Kaydet</button>}</form></li>)}</ul></>;
}

const statusNames:Record<string,string>={uptimeSeconds:'Çalışma süresi (sn)',memoryMb:'Bellek (MB)',online:'Şehirdeki karakter',databaseMb:'Veritabanı (MB)',databaseMs:'Veritabanı yanıtı (ms)',
  migrations:'Uygulanan migration',connections:'Açık bağlantı',waiting:'Bağlantı bekleyen',accounts:'Hesap',newDay:'Yeni (24 saat)',newWeek:'Yeni (7 gün)',activeDay:'Giriş yapan (24 saat)',
  activeWeek:'Giriş yapan (7 gün)',suspended:'Askıdaki',characters:'Karakter',companies:'Açık şirket',openReports:'Bekleyen şikâyet'};
function Status({part}:{part:'server'|'players'}) {
  const [data,setData]=useState<PanelStatus>();
  useEffect(()=>{
    const load=()=>request<PanelStatus>('panel/status').then(setData).catch(()=>undefined);
    void load();const timer=setInterval(load,10_000);return ()=>clearInterval(timer);
  },[]);
  return <dl className="panel-facts">{Object.entries(data?.[part]??{}).map(([key,value])=><div key={key}><dt>{statusNames[key]??key}</dt><dd>{value??'—'}</dd></div>)}</dl>;
}

function Section({id,me,act,version}:{id:PanelSection;me:PanelMe;act:Act;version:number}) {
  const edit=me.sections.some(item=>item.id===id&&item.edit);
  const list=(name:string)=><List name={name} me={me} act={act} version={version}/>;
  const settings=<Settings section={id} edit={edit} act={act} version={version}/>;
  switch(id) {
    case 'status': return <Status part="server"/>;
    case 'analytics': return <Status part="players"/>;
    case 'players': return <>{list(id)}<h3>Aynı ağdan açılan hesaplar (son 30 gün, 3 ve üstü)</h3><p><small>Aynı ev ya da okul da olabilir; karar yöneticinindir.</small></p>{list('networks')}</>;
    case 'characters': case 'companies': case 'properties': case 'events': case 'audit': return list(id);
    case 'money': return <p>Para düzeltme “Karakterler” bölümünde, seçili karakterin altındadır. Her düzeltme deftere ve denetim kaydına yazılır.</p>;
    case 'reports': return <ModerationPanel/>;
    case 'jobs': case 'skills': case 'premium': case 'tasks': return settings;
    case 'map': return <><MapEditor edit={edit}/><h3>Aç/kapa ve değerler</h3>{settings}</>;
    case 'npc': return <>{settings}<h3>NPC çalışanlar</h3>{list('npc')}</>;
    case 'economy': return <><EconomyPanel/><SupplyAdminPanel/>{settings}</>;
    case 'taxes': return <Taxes edit={edit} act={act} version={version}/>;
    case 'government': return <><AdminPanel/><GovernmentAdminPanel/></>;
  }
}

function Panel() {
  const [me,setMe]=useState<PanelMe|null>(),[current,setCurrent]=useState<PanelSection>('status'),[note,setNote]=useState(''),[version,setVersion]=useState(0),[error,setError]=useState('');
  const load=useCallback(()=>{request<PanelMe>('panel/me').then(setMe).catch(()=>setMe(null));},[]);
  useEffect(()=>{load();request<Record<string,number|false>>('settings').then(applySettings).catch(()=>undefined);},[load]);
  const act:Act=useCallback(body=>submitAccount('panel/action',body).then(()=>{setNote('Kaydedildi.');setVersion(value=>value+1);}).catch(problem=>setNote(say(problem))),[]);
  const signIn=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    const form=Object.fromEntries(new FormData(event.currentTarget));
    submitAccount('login',form).then(()=>{setError('');load();}).catch(problem=>setError(say(problem)));
  };
  if(me===undefined) return <p role="status">Yükleniyor…</p>;
  if(!me) return <main className="panel-login"><h1>{brand.name} · Yönetim</h1>
    <form onSubmit={signIn}><label>E-posta<input name="email" type="email" autoComplete="username" required/></label>
      <label>Parola<input name="password" type="password" autoComplete="current-password" required/></label>
      <button type="submit">Giriş yap</button>{error&&<p role="alert">{error}</p>}</form>
    <p><small>Yalnız yönetici rolü olan hesaplar paneli açabilir.</small></p></main>;
  const section=me.sections.find(item=>item.id===current)??me.sections[0]!;
  return <div className="panel">
    <nav aria-label="Bölümler"><h1>Yönetim</h1><small>{adminRoles[me.role as AdminRole]}</small>
      {me.sections.map(item=><button type="button" key={item.id} aria-current={item.id===section.id} onClick={()=>{setCurrent(item.id as PanelSection);setNote('');}}>{item.name}</button>)}
      <a href={import.meta.env.BASE_URL}>Oyuna dön</a></nav>
    <main><h2>{section.name}</h2>{note&&<p role="status" className="panel-note">{note}</p>}
      <Section key={section.id} id={section.id as PanelSection} me={me} act={act} version={version}/></main>
  </div>;
}

createRoot(document.getElementById('panel')!).render(<Panel/>);
