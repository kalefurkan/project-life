import {useEffect,useState} from 'react';
import {achievements,premiumItems,premiumRules,storePromotion,storeProducts} from '@life/game-config';
import {fareOf,hoodIds,specOf} from '@life/world-system';
import type {GoalState,HoodZone,NewsItem,NoticeState,NpcRequestState,SocialState,Zone} from '@life/shared';
import {request,submitAccount} from './account';
import {Icon,type IconName} from './icons';
import {formatBalance} from './life';

/** §34: the character's phone. Every app opens the screen the game already has, under the rules it already has. */
export type PhoneApp={id:string;label:string;icon:IconName;badge?:number;run:()=>void};

export function PhoneHome({apps,time}:{apps:PhoneApp[];time:string}) {
  return <div className="phone-home">
    <p className="phone-time">{time}</p>
    <ul>{apps.map(app=><li key={app.id}>
      <button type="button" aria-label={app.label} onClick={app.run}>
        <span className="phone-icon" data-app={app.id}><Icon name={app.icon}/>{app.badge?<i className="nav-badge" aria-hidden="true">{app.badge}</i>:null}</span>
        <small>{app.label}</small>
      </button>
    </li>)}</ul>
  </div>;
}

/** The same taxi the city plan offers: from the street, on foot, for the fare. */
export function TaxiApp({here,outside,driving,busy,balance,open,onRide}:{here:HoodZone;outside:boolean;driving:boolean;busy:boolean;balance?:number;open:(id:HoodZone)=>boolean;onRide:(to:HoodZone)=>void}) {
  const blocked=!outside?'Taksi çağırmak için önce dışarı çık.':driving?'Araçtayken taksi çağrılmaz.':'';
  const reachable=hoodIds.filter(id=>id!==here&&open(id));
  return <section className="company-form" aria-label="Taksi">
    <p>{blocked||(reachable.length?'Nereye gidiyorsun? Ücret bankadan ödenir.':'Taksiyle gidebileceğin başka açık mahalle yok. Mahalleler gelişimine göre açılır; kilit şartları haritada yazar.')}</p>
    <ul className="phone-list">{reachable.map(id=>{
      const fare=fareOf('taxi',here,id);
      return <li key={id}><span><b>{specOf[id].name}</b><small>₺ {formatBalance(fare)}</small></span>
        <button type="button" className="account-secondary" aria-label={`${specOf[id].name} için taksi çağır`} disabled={Boolean(blocked)||busy||(balance??0)<fare} onClick={()=>onRide(id)}>Çağır</button></li>;
    })}</ul>
  </section>;
}

export function ShoppingApp({onGo}:{onGo:(zone:Zone)=>void}) {
  const shops:[Zone,string,string][]=[['market','Market','Yiyecek ve içecek'],['barber','Berber','Saç ve bakım hizmeti'],['jobs','İş bulma panosu','İlanlar istasyonun yanında']];
  return <section className="company-form" aria-label="Alışveriş">
    <p>Alışveriş dükkânda yapılır; buradan yolunu tutarsın.</p>
    <ul className="phone-list">{shops.map(([zone,name,about])=><li key={zone}><span><b>{name}</b><small>{about}</small></span>
      <button type="button" className="account-secondary" aria-label={`${name}: yürü`} onClick={()=>onGo(zone)}>Yürü</button></li>)}</ul>
  </section>;
}

const offices:Record<string,string>={mayor_yayla:'Yayla',mayor_tepeli:'Tepeli',mayor_merkez:'Merkez',mayor_kiyi:'Kıyı'};
const taxes:Record<string,string>={income:'Gelir vergisi',corporate:'Kurumlar vergisi',property:'Emlak vergisi',sales:'Satış vergisi',vehicle:'Araç vergisi',business_licence:'Ruhsat bedeli'};
const places:Record<string,string>={national:'ülke geneli',yayla:'Yayla',tepeli:'Tepeli',merkez:'Merkez',kiyi:'Kıyı'};
function headline(item:NewsItem) {
  if(item.kind==='sponsor') return `Sponsorlu: ${item.subject}`;
  if(item.kind==='mayor') return item.subject?`${offices[item.detail]} belediye başkanlığını ${item.subject} kazandı.`:`${offices[item.detail]} belediye seçiminde kazanan çıkmadı.`;
  if(item.kind==='presidency') return item.subject==='elected'?'Devlet başkanlığı seçimi sonuçlandı.':'Devlet başkanlığı seçiminde kazanan çıkmadı.';
  if(item.kind==='project') return `Belediye işi teslim edildi: ${item.subject}`;
  const [kind,scope]=item.subject.split(':');
  return `${taxes[kind!]} (${places[scope!]}) %${(Number(item.detail)/100).toLocaleString('tr-TR')} oldu.`;
}
const when=(at:string)=>new Date(at).toLocaleString('tr-TR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});

function useLoaded<T>(path:string) {
  const [data,setData]=useState<T>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const abort=new AbortController();
    request<T>(path,{signal:abort.signal}).then(setData).catch(()=>{if(!abort.signal.aborted) setFailed(true);});
    return ()=>abort.abort();
  },[path]);
  return {data,failed};
}

export function NewsApp() {
  const {data,failed}=useLoaded<{items:NewsItem[]}>('news');
  if(!data) return <p>{failed?'Haberler alınamadı.':'Yükleniyor…'}</p>;
  if(!data.items.length) return <p>Henüz haber yok. Seçim sonuçları, vergi değişiklikleri ve teslim edilen belediye işleri burada görünür.</p>;
  return <ul className="phone-list">{data.items.map((item,n)=><li key={n}><span><b>{headline(item)}</b><small>{when(item.at)}</small></span></li>)}</ul>;
}

type Schedule={votingStartsAt:string;votingEndsAt:string};
const elections=[['elections/municipal','Belediye başkanlığı oylaması'],['elections/municipal/council','Belediye meclisi oylaması'],['elections/parliament','Milletvekili oylaması'],['elections/presidency','Devlet başkanlığı oylaması']] as const;

export function CalendarApp({game}:{game?:{day:number;time:string}}) {
  const social=useLoaded<SocialState>('social');
  const [votes,setVotes]=useState<{name:string;at:string}[]>([]);
  useEffect(()=>{
    let live=true;
    void Promise.all(elections.map(([path,name])=>request<Schedule>(path).then(s=>({name,at:s.votingStartsAt})).catch(()=>undefined)))
      .then(found=>{if(live) setVotes(found.filter(Boolean) as {name:string;at:string}[]);});
    return ()=>{live=false;};
  },[]);
  const mine=social.data?.events.filter(event=>event.mine||event.going)??[];
  const rows=[...mine.map(event=>({name:event.title,at:event.startsAt})),...votes].sort((a,b)=>a.at.localeCompare(b.at));
  return <section className="company-form" aria-label="Takvim">
    {game&&<p>Oyun günü <b>{game.day}</b>, saat {game.time}.</p>}
    {rows.length?<ul className="phone-list">{rows.map(row=><li key={row.name+row.at}><span><b>{row.name}</b><small>{when(row.at)}</small></span></li>)}</ul>
      :<p>Takviminde bir şey yok. Katıldığın etkinlikler ve seçim günleri burada görünür.</p>}
  </section>;
}

/** §37: the day's small requests from NPC townspeople. */
export function RequestsApp({onDone}:{onDone:()=>void}) {
  const [state,setState]=useState<NpcRequestState>();
  const [note,setNote]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{request<NpcRequestState>('npc/requests').then(setState).catch(()=>setNote('İstekler alınamadı.'));},[]);
  async function claim(id:string) {
    setBusy(true);setNote('');
    try {setState(await submitAccount<NpcRequestState>('npc/requests/claim',{requestId:id}));setNote('Teşekkürler! Ödül cüzdanında.');onDone();}
    catch(failure) {setNote(failure instanceof Error?failure.message:'İşlem tamamlanamadı.');}
    finally {setBusy(false);}
  }
  return <section className="company-form" aria-label="NPC istekleri">
    <p>Mahallelinin (NPC) bugünkü küçük istekleri. Her gün yenilenir.</p>
    {note&&<p role="status">{note}</p>}
    <ul className="phone-list">{state?.requests.map(item=><li key={item.id}><span><b>NPC · {item.npcName}</b><small>{item.text} Ödül ₺ {formatBalance(item.rewardMinor)}</small></span>
      {item.done?<small>Tamamlandı</small>:<button type="button" className="account-secondary" aria-label={`${item.npcName} isteğini teslim et`} disabled={busy} onClick={()=>void claim(item.id)}>Teslim et</button>}</li>)}</ul>
  </section>;
}

export type Notice={text:string;action?:string;run?:()=>void};
function noticeText(item:NoticeState['items'][number]) {
  switch(item.kind) {
    case 'application': return `İlanına yeni başvuru: ${item.subject}`;
    case 'hired': return `${item.subject} seni işe aldı.`;
    case 'rejected': return `${item.subject} başvurunu reddetti.`;
    case 'friend_request': return `${item.subject} arkadaşlık isteği gönderdi.`;
    case 'friend_accepted': return `${item.subject} arkadaşlık isteğini kabul etti.`;
    case 'citation': return 'Hakkında polis tutanağı düzenlendi.';
    default: return `Başarım: ${achievements[item.subject as keyof typeof achievements]?.name??item.subject}`;
  }
}

/** §45: the goals of the day and the week. A closed goal is only gone; nothing is taken away. */
function GoalsList({onPaid}:{onPaid:()=>void}) {
  const [state,setState]=useState<GoalState>();
  const load=()=>request<GoalState>('goals').then(setState).catch(()=>undefined);
  useEffect(()=>{void load();},[]);
  if(!state) return null;
  const claim=(id:string)=>void submitAccount<GoalState>('goals/claim',{goal:id}).then(next=>{setState(next);onPaid();}).catch(()=>void load());
  const group=(period:'day'|'week',title:string,ends:string)=><>
    <h3 className="map-title">{title}</h3>
    <ul className="phone-list" aria-label={title}>{state.goals.filter(goal=>goal.period===period).map(goal=><li key={goal.id}>
      <span><b>{goal.title}</b><small>{goal.progress}/{goal.target} · ödül {formatBalance(goal.rewardMinor)}</small></span>
      {goal.claimed?<small>Alındı</small>:<button type="button" className="account-secondary" disabled={goal.progress<goal.target} onClick={()=>claim(goal.id)}>Ödülü al</button>}</li>)}</ul>
    <small>Kapanış: {new Date(ends).toLocaleString('tr-TR',{weekday:'long',hour:'2-digit',minute:'2-digit'})}. Kaçırılan hedef yalnız kapanır, hiçbir şey kaybolmaz.</small></>;
  return <section aria-label="Hedefler">{group('day','Günlük hedefler',state.endsDay)}{group('week','Haftalık hedefler',state.endsWeek)}</section>;
}

export function NoticesApp({now,past,onRead,onPaid}:{now:Notice[];past:{text:string;at:string}[];onRead?:()=>void;onPaid?:()=>void}) {
  const [kept,setKept]=useState<NoticeState>();
  // Opening the list reads it; what was new stays marked for this look.
  useEffect(()=>{
    request<NoticeState>('notices').then(state=>{
      setKept(state);
      if(state.unread) void submitAccount('notices/read').then(()=>onRead?.()).catch(()=>undefined);
    }).catch(()=>undefined);
  },[]);
  return <section className="company-form" aria-label="Bildirimler">
    <GoalsList onPaid={()=>{onPaid?.();request<NoticeState>('notices').then(setKept).catch(()=>undefined);}}/>
    {now.length>0&&<ul className="phone-list">{now.map(item=><li key={item.text}><span><b>{item.text}</b></span>
      {item.run&&<button type="button" className="account-secondary" onClick={item.run}>{item.action}</button>}</li>)}</ul>}
    {kept&&kept.items.length>0&&<ul className="phone-list" aria-label="Bildirim geçmişi">{kept.items.map(item=><li key={item.id}><span>{item.read?noticeText(item):<b>{noticeText(item)}</b>}<small>{when(item.at)}</small></span></li>)}</ul>}
    {past.length>0&&<><h3 className="map-title">Bu oturumda</h3><ul className="phone-list">{past.map((item,n)=><li key={n}><span>{item.text}<small>{item.at}</small></span></li>)}</ul></>}
    {!now.length&&!past.length&&kept&&!kept.items.length&&<p>Yeni bildirim yok.</p>}
    {kept&&<><h3 className="map-title">Başarımlar {kept.earned.length}/{Object.keys(achievements).length}</h3>
      <ul className="phone-list" aria-label="Başarımlar">{Object.entries(achievements).map(([id,item])=><li key={id}><span><b>{item.name}</b><small>{item.about}</small></span>
        <small>{kept.earned.includes(id)?'Kazanıldı':'—'}</small></li>)}</ul></>}
  </section>;
}

type CompanyExtra={company:null|{name:string;advertUntil:string|null;listings:{id:string;title:string;featuredUntil:string|null}[];
  report:null|{lines:{reason:string;amountMinor:number}[];staff:{name:string;position:string;wageMinor:number}[]}}};
const reasonNames:Record<string,string>={company_capital:'Kuruluş sermayesi',company_funding:'Sahibin koyduğu para',company_withdrawal:'Sahibin çektiği para',payroll:'Maaşlar',
  company_production:'Üretim gideri',company_sale:'Satış',company_advert:'Reklam',company_licence:'Ruhsat',company_site:'İşyeri',company_vehicle:'Araç',company_property:'Mülk',
  company_purchase:'Alım',supply_purchase:'Mal alışverişi',supply_carry:'Taşıma',corporate_tax:'Kurumlar vergisi',vat:'KDV',tender_payment:'İhale ödemesi',construction_payment:'İnşaat ödemesi'};
const lira=(minor:number)=>`₺ ${(minor/100).toLocaleString('tr-TR',{maximumFractionDigits:2})}`;

function CompanyExtras({onSpend}:{onSpend:()=>void}) {
  const [extra,setExtra]=useState<CompanyExtra>();
  const [note,setNote]=useState('');
  useEffect(()=>{request<CompanyExtra>('premium/company').then(setExtra).catch(()=>setNote('Şirket bilgisi alınamadı.'));},[]);
  const company=extra?.company;
  if(!company) return note?<p role="status">{note}</p>:null;
  async function promote(body:{kind:'listing'|'advert';listingId?:string}) {
    try {setExtra(await submitAccount<CompanyExtra>('premium/promote',body));setNote('Öne çıkarıldı.');onSpend();}
    catch(failure) {setNote(failure instanceof Error?failure.message:'İşlem tamamlanamadı.');}
  }
  return <>
    <h3>{company.name}</h3>
    <ul className="phone-list">
      <li><span><b>Haberlerde sponsorlu tanıtım</b><small>★ {storePromotion.advertStars} · {storePromotion.days} gün</small></span>
        {company.advertUntil?<small>{when(company.advertUntil)} tarihine kadar</small>:<button type="button" className="account-secondary" onClick={()=>void promote({kind:'advert'})}>Yayınla</button>}</li>
      {company.listings.map(item=><li key={item.id}><span><b>İlan: {item.title}</b><small>★ {storePromotion.listingStars} · {storePromotion.days} gün</small></span>
        {item.featuredUntil?<small>Öne çıkarıldı</small>:<button type="button" className="account-secondary" aria-label={`${item.title} ilanını öne çıkar`} onClick={()=>void promote({kind:'listing',listingId:item.id})}>Öne çıkar</button>}</li>)}
    </ul>
    <h3>Gelişmiş finans raporu (son 30 gün)</h3>
    {!company.report?<p>Rapor ve çalışan özeti Premium üyelikle açılır.</p>:<>
      <ul className="phone-list">{company.report.lines.map((line,n)=><li key={n}><span><b>{reasonNames[line.reason]??line.reason}</b></span><small>{lira(line.amountMinor)}</small></li>)}</ul>
      <p>Çalışan: {company.report.staff.length} · Vardiya başına toplam maaş {lira(company.report.staff.reduce((sum,item)=>sum+item.wageMinor,0))}</p>
      <ul className="phone-list">{company.report.staff.map(item=><li key={item.name}><span><b>{item.name}</b><small>{item.position}</small></span><small>{lira(item.wageMinor)}</small></li>)}</ul>
    </>}
    {note&&<p role="status">{note}</p>}
  </>;
}

type Store={items:string[];balance:number;memberUntil:string|null;purchasesOpen:boolean};
export function PremiumApp({onChange}:{onChange:(balance:number)=>void}) {
  const [store,setStore]=useState<Store>();
  const [note,setNote]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{request<Store>('premium').then(setStore).catch(()=>setNote('Mağaza bilgisi alınamadı.'));},[]);
  async function buy(product:string,name:string) {
    setBusy(true);
    try {
      const next=await submitAccount<Store>('premium/purchase',{product,receipt:'test-'+crypto.randomUUID()});
      setStore(next);onChange(next.balance);setNote(`${name} hesabına eklendi.`);
    } catch(failure) {setNote(failure instanceof Error?failure.message:'Satın alma tamamlanamadı.');}
    setBusy(false);
  }
  async function spend(item:string,name:string) {
    setBusy(true);
    try {
      const next=await submitAccount<Store>('premium/buy',{item});
      setStore(next);onChange(next.balance);setNote(`${name} artık senin.`);
    } catch(failure) {setNote(failure instanceof Error?failure.message:'Satın alma tamamlanamadı.');}
    setBusy(false);
  }
  const bonus=premiumRules.bonus, percent=(rate:number)=>`%${Math.round(rate*100)}`;
  return <section className="company-form" aria-label="Premium mağaza">
    {store?<p>Bakiyen: <b>★ {store.balance}</b>{store.memberUntil&&<> · Üyelik {when(store.memberUntil)} tarihine kadar</>}</p>:<p>Yükleniyor…</p>}
    <p>Üyelik: iş deneyimi ve beceri +{percent(bonus.experience)}, ders {percent(bonus.education)}, şantiye {percent(bonus.construction)}, üretim {percent(bonus.production)} daha hızlı. Oy, makam, rütbe ve oyun parası satılmaz.</p>
    {store&&!store.purchasesOpen&&<p>Mağaza şu an kapalı.</p>}
    {store?.purchasesOpen&&<p><small>Test mağazası: gerçek para alınmaz.</small></p>}
    <ul className="phone-list">{storeProducts.map(item=><li key={item.id}><span><b>{item.name}</b><small>{item.price}</small></span>
      <button type="button" className="account-secondary" aria-label={`${item.name} satın al`} disabled={busy||!store?.purchasesOpen} onClick={()=>void buy(item.id,item.name)}>Satın al</button></li>)}</ul>
    <CompanyExtras onSpend={()=>request<Store>('premium').then(next=>{setStore(next);onChange(next.balance);}).catch(()=>{})}/>
    <h3>Yıldızla alınanlar</h3>
    <ul className="phone-list">{premiumItems.map(item=><li key={item.id}><span><b>{item.name}</b><small>★ {item.stars}</small></span>
      {store?.items.includes(item.id)?<small>Senin</small>
        :<button type="button" className="account-secondary" aria-label={`${item.name} al`} disabled={busy||!store||store.balance<item.stars} onClick={()=>void spend(item.id,item.name)}>Al</button>}</li>)}</ul>
    {note&&<p role="status">{note}</p>}
  </section>;
}
