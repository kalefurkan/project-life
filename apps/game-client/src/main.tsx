import {ChatPanel} from './chat';
import {cityChatRules} from '@life/game-config';
import type {CityChatMessage} from '@life/shared';
import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {create} from 'zustand';
import {brand,marketTasks,needActivities,rules,topColor,tr} from '@life/game-config';
import {activitySpots,buildings,park,doors,portals,constructionPoints,starterLodging,courierArrivalRadius,courierDestinations} from '@life/world-system';
import {initial,type Controls,type SceneState} from './scene-state';
import {AccountDialog,loadAccount,request} from './account';
import {createPresence,setInputSettle} from './presence';
import {createMoveNet} from './move-net';
import type {connectCity as ConnectCity,Remote} from './city';
import {formatBalance,LifePanel,useLife} from './life';
import {nearActivity,Needs,NeedsPanel} from './needs';
import {activeQuest,ProfilePanel,useCalendar,useProfile} from './profile';
import {CompanyPanel,useCompany} from './company';
import type {AccountSession,ActivityKind,CharacterProfile,Point,PresenceReply} from '@life/shared';
import './style.css';
import {PwaStatus} from './pwa';

const pagesPreview=import.meta.env.MODE==='pages';
const useWorld=create<SceneState>(()=>initial);
const compass=[['↑',0,-1],['←',-1,0],['↓',0,1],['→',1,0]] as const;

function Map({expanded=false,target}:{expanded?:boolean;target?:Point}) {
  const {position,zone}=useWorld();
  if(zone==='ihlamur') return <svg viewBox="-7 -6 14 12" role="img" aria-label="Ihlamur haritası" className={expanded?'map large-map':'map'}>
    <rect x="-7" y="-6" width="14" height="12" fill="#dce3c8"/>
    <rect x="-5" y="-5" width="10" height="2" rx=".25" fill="#a9bdad"/>
    <text x="0" y="-3.65" textAnchor="middle" fontSize=".85" fill="#243c34">İstasyon</text>
    <text x="0" y="5.7" textAnchor="middle" fontSize=".85" fill="#243c34">Çınar bağlantısı</text>
    <circle cx={position.x} cy={position.z} r=".33" fill="#eea853" stroke="#fff7e8" strokeWidth=".13"/>
  </svg>;
  return <svg viewBox="-24 -20 48 40" role="img" aria-label={tr.map} className={expanded?'map large-map':'map'}>
    <rect x="-24" y="-20" width="48" height="40" fill="#dce3c8"/>
    <path d="M-24 3H24M8 -20V20" stroke="#a9bdad" strokeWidth="3.7"/>
    <rect x={park.x-park.w/2} y={park.z-park.d/2} width={park.w} height={park.d} rx="1" fill="#a2bf89"/>
    {buildings.map(b=><g key={b.id}>
      <rect x={b.x-b.w/2} y={b.z-b.d/2} width={b.w} height={b.d} rx=".8" fill={b.id==='market'?'#407968':'#bcc6af'}/>
      {expanded&&<text x={b.x} y={b.z+.55} textAnchor="middle" fontSize="1.55" fill={b.id==='market'?'white':'#243c34'}>{b.name}</text>}
    </g>)}
    {zone==='district'&&<circle cx={position.x} cy={position.z} r="1.05" fill="#eea853" stroke="#fff7e8" strokeWidth=".44"/>}
    {zone!=='district'&&<circle cx={zone==='market'?doors.district.x:zone==='barber'?doors.barberDistrict.x:portals[zone].outside.x} cy={zone==='market'?doors.district.z:zone==='barber'?doors.barberDistrict.z:portals[zone].outside.z} r="1.05" fill="#eea853" stroke="#fff7e8" strokeWidth=".44"/>}
    {target&&<path aria-label="Teslimat adresi" d={`M${target.x} ${target.z-1.65}l1.65 1.65-1.65 1.65-1.65-1.65Z`}
      fill="#d88532" stroke="#fff7e8" strokeWidth=".4"/>}
    <text x="19.5" y="-16" textAnchor="middle" fontSize="2.25" fontWeight="bold" fill="#334d42">K</text>
  </svg>;
}

function Game({character,onAccount,onOutfit}:{character:CharacterProfile|null;onAccount:()=>void;onOutfit:(outfit:string)=>void}) {
  const life=useLife(character?.id);
  const balance=character ? life.state?.balanceMinor : rules.startCash*100;
  const name=character?.name ?? 'Deniz Kaya';
  const avatarColor=topColor(character?.outfit);
  const canvas=useRef<HTMLDivElement>(null);
  const controls=useRef<Controls>({direction:{x:0,z:0},sprint:false,interact:false,zoom:0,rotate:false});
  const {zone,ready,nearby,nearbyPortal,visited,position,fps,clock,others}=useWorld();
  const calendar=useCalendar(!pagesPreview);
  const profile=useProfile(character?.id,life.state?.revision,zone,life.reload,onOutfit);
  const quest=activeQuest(profile.state);
  const near=character?nearActivity(zone,position):undefined;
  const reloadLife=useRef(life.reload);
  reloadLife.current=life.reload;
  const age=profile.state?.age??character?.age??rules.startAge;
  const delivery=life.state?.courierDelivery;
  const destination=courierDestinations.find(address=>address.id===delivery?.destinationId);
  const target=destination?.point;
  const buildJob=life.state?.constructionJob;
  const carrying=Boolean(buildJob?.carryReadyAt);
  const siteTarget=carrying?constructionPoints.staging:constructionPoints.depot;
  const siteNear=(point:Point)=>zone==='district'&&Math.hypot(position.x-point.x,position.z-point.z)<=constructionPoints.reach;
  const nearDepot=siteNear(constructionPoints.depot);
  const nearStage=siteNear(constructionPoints.staging);
  const mapTarget=target??(buildJob?siteTarget:undefined);
  const arrived=Boolean(zone==='district'&&target&&Math.hypot(position.x-target.x,position.z-target.z)<=courierArrivalRadius);
  const [panel,setPanel]=useState<'map'|'bag'|'help'|'shop'|'bank'|'work'|'courier'|'barber'|'construction'|'office'|'company'|'chat'|'profile'|'needs'|null>(null);
  const cityChat=useRef<ReturnType<typeof ConnectCity>|undefined>(undefined);
  const [chatMessages,setChatMessages]=useState<CityChatMessage[]>([]);
  const [chatError,setChatError]=useState('');
  const [chatConnected,setChatConnected]=useState(false);
  const company=useCompany(panel==='company',Boolean(character),life.reload);
  const [error,setError]=useState(false);
  const [mounted,setMounted]=useState(false);
  const riding=mounted&&Boolean(delivery)&&zone==='district';
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const abort=new AbortController();
    useWorld.setState(initial);
    let presence:ReturnType<typeof createPresence>|undefined;
    let city:ReturnType<typeof ConnectCity>|undefined;
    let disposeNet:(()=>void)|undefined;
    (async()=>{
      // A registered character starts where the server last saw it; guests and the static preview stay local.
      const online=Boolean(character)&&!pagesPreview;
      const saved=online?await request<PresenceReply>('presence',{signal:abort.signal}).catch(()=>undefined):undefined;
      if(abort.signal.aborted) return;
      const {mountScene}=await import('./scene');
      if(abort.signal.aborted) return;
      await mountScene(canvas.current!,controls.current,state=>useWorld.setState(state),abort.signal,avatarColor,
        saved&&{zone:saved.zone,x:saved.x,z:saved.z},character?.customization);
      if(abort.signal.aborted||!online||!saved) return;
      const net=createMoveNet(controls.current);
      // Test hook: lets browser tests check that client prediction and the server's simulation agree.
      if(import.meta.env.DEV) Object.assign(window,{__moveNet:net.stats,__controls:controls.current});
      if(character) {
        // The room client only loads for signed-in characters, so guests and the static preview stay light.
        const {connectCity}=await import('./city');
        if(abort.signal.aborted) return;
        const remotes=new globalThis.Map<string,Remote>();
        controls.current.remotes=remotes;
        // While connected to the room the server simulates the character from the input stream;
        // the HTTP position reports below are only the fallback for when the room is unavailable.
        city=connectCity(character.id,remotes,{onRoom:room=>{
          if(abort.signal.aborted) return;
          setChatConnected(Boolean(room));
          setChatMessages([]);
          if(room) {net.attach(room);setInputSettle(net.settle);}
          else {net.detach();setInputSettle(undefined);}
        },onChat:message=>setChatMessages(current=>[...current,message].slice(-cityChatRules.historyLimit)),
          onNeeds:()=>reloadLife.current(),onChatError:setChatError});
        cityChat.current=city;
        disposeNet=()=>{net.detach();setInputSettle(undefined);controls.current.onTick=undefined;};
      }
      controls.current.onPortal=(portal,direction,before,after)=>{
        if(net.attached) net.portal(portal,direction,before,after);
        else presence?.portal(portal,direction,before);
      };
      presence=createPresence(()=>net.attached?undefined:controls.current.pose?.(),fix=>{
        if(import.meta.env.DEV) console.warn('Sunucu konumu düzeltti:',fix.reason);
        controls.current.correction=fix;
      },saved);
    })().catch(err=>{ if(!abort.signal.aborted){console.error(err);setError(true);} });
    return ()=>{abort.abort();presence?.stop();city?.stop();cityChat.current=undefined;disposeNet?.();controls.current.remotes=undefined;controls.current.onPortal=undefined;};
  },[avatarColor,character?.id]);
  useEffect(()=>{
    if(panel) dialog.current?.showModal();
    else dialog.current?.close();
  },[panel]);
  useEffect(()=>{controls.current.courierTarget=mapTarget;},[mapTarget]);
  useEffect(()=>{controls.current.carrying=carrying;},[carrying]);
  useEffect(()=>{controls.current.riding=riding;},[riding]);
  useEffect(()=>{if(!delivery||zone!=='district') setMounted(false);},[delivery?.id,zone]);
  function toggleBike() {
    if(!delivery||zone!=='district') return;
    if(riding) controls.current.navigate=position;
    controls.current.riding=!riding;
    setMounted(!riding);
  }
  function walkToSite() {
    if(zone!=='district') return;
    controls.current.navigate=siteTarget;
    setPanel(null);
  }
  function walkToActivity(kind:ActivityKind) {
    const spot=activitySpots[kind];
    // From the street an indoor spot means walking to its door first.
    if(zone===spot.zone) controls.current.navigate={x:spot.x,z:spot.z};
    else if(zone==='district'&&spot.zone==='lodging') controls.current.navigate=starterLodging;
    else return;
    setPanel(null);
  }
  function walkToOffice() {
    if(zone!=='district') return;
    controls.current.navigate=portals.office.outside;
    setPanel(null);
  }
  function walkToAddress() {
    if(!target || zone!=='district') return;
    setMounted(true);
    controls.current.riding=true;
    controls.current.navigate=target;
    setPanel(null);
  }
  function capture(event:ReactPointerEvent<HTMLButtonElement>) {event.currentTarget.setPointerCapture(event.pointerId);}
  return <main
    data-registered={Boolean(character)} data-riding={riding} data-carrying={carrying} data-zone={zone} data-x={position.x.toFixed(3)} data-z={position.z.toFixed(3)} data-fps={fps} data-others={others}>
    <div className="world" ref={canvas}/>
    <PwaStatus/>
    <header className="topbar">
      <div className="brand"><span>{brand.mark}</span><div>{brand.name}<small>{pagesPreview?'OYUN ÖNİZLEMESİ':character?'KAYITLI KARAKTER':'MİSAFİR'}</small></div></div>
      <div className="location"><span className="dot"/> {zone==='district'?brand.district:zone==='market'?'Çınar Market':zone==='barber'?'Çınar Berberi':zone==='ihlamur'?'Ihlamur İstasyon Meydanı':zone==='lodging'?'Geçici konaklama':'Çınar Ofis'}</div>
      <div className="top-info"><time aria-label="Oyun saati" title={calendar&&`Oyun günü ${calendar.day}`}>{calendar?.time??clock}</time><div className="wallet" aria-label={balance===undefined?'Cüzdan yükleniyor':`${formatBalance(balance)} oyun parası`}>{character
        ? <button className="wallet-button" onClick={()=>setPanel('bank')} aria-label="Bankayı aç"><span>₺</span> {balance===undefined?'…':formatBalance(balance)}</button>
        : <><span>₺</span> {balance===undefined?'…':formatBalance(balance)}</>}</div></div>
    </header>
    <section className="player" aria-label="Karakter profili">
      <div className="portrait" aria-hidden="true" style={{background:'#'+avatarColor.toString(16)}}>{name.slice(0,1).toLocaleUpperCase('tr')}</div>
      <div><strong>{name}</strong><small>{age} yaş · {profile.state?.retired?'Emekli':'Mahalle sakini'}</small></div>
    </section>
    <div className="status-stack">
    {life.state&&<Needs state={life.state} onOpen={()=>setPanel('needs')}/>}
    <section className="mission" aria-live="polite">
      <span className="mission-icon">{delivery||buildJob||life.state?.officeShift||quest?.ready?'◆':visited?'✓':'◇'}</span>
      <div><strong>{delivery?'Paket teslimatı':buildJob?'Şantiye işi':life.state?.officeShift?'Ofis vardiyası':character&&profile.state?quest?.title??'Başlangıç görevleri tamam':visited?'İlk ziyaret tamamlandı':tr.objective}</strong><small>{destination?destination.name:buildJob?(carrying?'Malzemeyi yerleştirme alanına götür.':'Sıradaki malzeme için depoya git.'):life.state?.officeShift?'Belgeleri sırayla doğru klasörlere yerleştir.':character&&profile.state?quest?(quest.ready?'Ödülün hazır. Görevleri aç.':quest.hint):'Mahallede kendi yolunu seç.':visited?tr.done:tr.visit}</small>{character&&<button className="mission-open" onClick={()=>setPanel('profile')}>Profil ve görevler</button>}</div>
    </section>
    </div>
    <aside className="map-card">
      <button className="map-button" onClick={()=>setPanel('map')} aria-label="Haritayı aç"><Map target={mapTarget}/><span>Harita <b>↗</b></span></button>
    </aside>
    <div className="camera-tools" aria-label="Kamera">
      <button aria-label="Yakınlaştır" onClick={()=>controls.current.zoom+=.17}>+</button>
      <button aria-label="Uzaklaştır" onClick={()=>controls.current.zoom-=.17}>−</button>
      <button aria-label="Kamerayı döndür" onClick={()=>controls.current.rotate=true}>↻</button>
    </div>
    <div className="play-controls">
      <div className="dpad" aria-label="Yön kontrolleri">
        {compass.map(([arrow,x,z],i)=><button key={arrow} aria-label={['Yukarı','Sol','Aşağı','Sağ'][i]} onPointerDown={e=>{capture(e);controls.current.direction={x,z};}} onLostPointerCapture={()=>controls.current.direction={x:0,z:0}}>{arrow}</button>)}
      </div>
      <div className="action">
        {near&&<button className="courier-action" onClick={()=>setPanel('needs')}>{needActivities[near].name}</button>}
        {zone==='barber'&&<button className="shop-button" onClick={()=>setPanel('barber')}>Müşteri koltuğu</button>}
        {zone==='market'&&<button className="shop-button" onClick={()=>setPanel('shop')}>Alışveriş</button>}
        {zone==='district'&&delivery&&<button className="courier-action" onClick={()=>setPanel('courier')}>
          {arrived?'Teslimat noktası':'Kurye rotası'}</button>}
        {zone==='district'&&(nearDepot||nearStage||buildJob)&&<button className="courier-action" onClick={()=>setPanel('construction')}>Şantiye</button>}
        {zone==='office'&&<button className="courier-action" onClick={()=>setPanel('office')}>Ofis vardiyası</button>}
        {!riding&&!carrying&&<button className="run" aria-label="Koş" onPointerDown={e=>{capture(e);controls.current.sprint=true;}} onLostPointerCapture={()=>controls.current.sprint=false}>Koş</button>}
        <button className="interact" disabled={!nearby} onClick={()=>{controls.current.interact=true;}}><kbd>E</kbd>{nearby?(zone==='ihlamur'?'Çınar’a git':zone!=='district'?'Dışarı çık':nearbyPortal==='barber'?'Berbere gir':nearbyPortal==='ihlamur'?'Ihlamur’a git':nearbyPortal==='lodging'?'Konaklamaya gir':nearbyPortal==='office'?'Ofise gir':'Markete gir'):tr.interact}</button>
      </div>
    </div>
    <footer>
      <button onClick={()=>setPanel('help')}><span aria-hidden="true">?</span> Kontroller</button>
      <button onClick={()=>setPanel('bag')}><span aria-hidden="true">▣</span> Çanta</button>
      {!pagesPreview&&<button onClick={()=>setPanel('company')}><span aria-hidden="true">▤</span> Şirket</button>}
      {!pagesPreview&&character&&<button onClick={()=>setPanel('chat')}>Sohbet</button>}
      {!pagesPreview&&<button onClick={onAccount}><span aria-hidden="true">◉</span> {character?'Hesabım':'Hesap'}</button>}
    </footer>
    {!ready&&<div className="loading" role="status">{error?'3D dünya açılamadı. WebGL 2 desteğini kontrol edip sayfayı yenile.':'Mahalle yükleniyor…'}</div>}
    <dialog ref={dialog} onCancel={()=>setPanel(null)} onClose={()=>setPanel(null)}>
      {panel&&<><div className="dialog-head"><h2>{panel==='map'?tr.map:panel==='bag'?'Çanta':panel==='shop'?'Çınar Market':panel==='bank'?'Çınar Bankası':panel==='courier'?'Kurye siparişi':panel==='barber'?'Berber hizmeti':panel==='construction'?'Şantiye işi':panel==='office'?'Ofis vardiyası':panel==='chat'?'Sohbet':panel==='profile'?'Profil ve görevler':panel==='needs'?'İhtiyaçlar':panel==='company'?'Şirket ve iş ilanları':panel==='work'?(life.state?.marketShift?marketTasks[life.state.marketShift.task].name:'Market kariyeri'):'Kontroller'}</h2><button onClick={()=>setPanel(null)} aria-label="Kapat">×</button></div>
      {panel==='needs'?<NeedsPanel life={life} near={near} zone={zone} onWalk={walkToActivity}/>:panel==='profile'?<ProfilePanel profile={profile} name={name} day={calendar?.day}/>:panel==='chat'?<ChatPanel adult={age>=cityChatRules.generalMinAge} messages={chatMessages} connected={chatConnected} error={chatError} send={(channel,phrase)=>{
        setChatError(cityChat.current?.sendChat(channel,phrase)?'':'Şehir odasına bağlantı kesildi.');
      }}/>:panel==='company'?<CompanyPanel company={company} registered={Boolean(character)}/>:panel==='map'?<><Map expanded target={mapTarget}/>{zone==='district'&&<>{character&&<button className="account-secondary map-travel" onClick={()=>{controls.current.navigate=starterLodging;setPanel(null);}}>Geçici konaklamaya yürü</button>}<button className="account-secondary map-travel" onClick={()=>{controls.current.navigate=portals.ihlamur.outside;setPanel(null);}}>Ihlamur bağlantısına yürü</button><button className="account-secondary map-travel" onClick={walkToSite}>{buildJob?'Şantiye hedefine yürü':'Şantiyeye yürü'}</button><button className="account-secondary map-travel" onClick={walkToOffice}>Ofise yürü</button></>}</>:(panel==='shop'||panel==='bank'||panel==='work'||panel==='courier'||panel==='barber'||panel==='construction'||panel==='office'||(panel==='bag'&&character))?<LifePanel life={life} view={panel} registered={Boolean(character)} onWork={()=>setPanel('work')} onCourier={()=>setPanel('courier')} canWalk={zone==='district'} arrived={arrived} onRoute={walkToAddress} riding={riding} onToggleBike={toggleBike} nearDepot={nearDepot} nearStage={nearStage} onSiteRoute={walkToSite}/>:panel==='bag'?<ul><li>Kimlik kartı</li><li>Akıllı telefon</li><li>Temel kıyafetler</li></ul>:<ul><li>WASD, yön tuşları veya D-pad ile yürü.</li>{pagesPreview&&<li>Bu önizlemede mahalleyi gezebilir ve dükkânlara girebilirsin. Hesap ve meslekler yerel oyun sunucusunu gerektirir.</li>}<li>Varış noktasına tıkla veya dokun.</li><li>E tuşu veya etkileşim düğmesiyle dükkânlara gir ve çık.</li><li>Shift veya Koş düğmesiyle koş.</li><li>Tekerlek, iki parmak veya + / − ile yakınlaştır.</li><li>R veya ↻ ile kamerayı döndür.</li></ul>}</>}
    </dialog>
  </main>;
}
function App() {
  const [session,setSession]=useState<AccountSession|null>(null);
  const [accountOpen,setAccountOpen]=useState(false);
  const sessionRestore=useRef<AbortController|null>(null);
  useEffect(()=>{
    if(pagesPreview) return;
    const abort=new AbortController();
    sessionRestore.current=abort;
    loadAccount(abort.signal).then(value=>{
      if(!abort.signal.aborted) setSession(value);
    }).catch(()=>{ /* The guest world is available without the account service. */ });
    return ()=>abort.abort();
  },[]);

  return <>
    <Game key={session?.character?.id ?? 'guest'} character={session?.character ?? null} onAccount={()=>setAccountOpen(true)}
      onOutfit={outfit=>setSession(current=>current?.character?{...current,character:{...current.character,outfit}}:current)}/>
    {accountOpen&&<AccountDialog session={session} onSession={value=>{sessionRestore.current?.abort();setSession(value);}} onDismiss={()=>setAccountOpen(false)}/>}
  </>;
}

createRoot(document.getElementById('root')!).render(<App/>);
