import {GovernmentPanel} from './government';
import {PropertyPanel} from './property';
import {ConstructionPanel} from './construction-site';
import {ChatPanel} from './chat';
import {useSocialWaiting} from './friends';
import {installSound,play} from './sound';
import {installLifecycle,installShell,registerPush} from './platform';
import {MuteButton} from './sound-settings';
import {HelpPanel,SettingsPanel} from './settings';
import {t,type TextKey,t as tt} from './i18n';
import {HudButton,useHud} from './hud';
import {applySettings,cityChatRules,propertyTypes,fuelTanks,type OwnableModel,type Settings} from '@life/game-config';
import type {CityChatMessage} from '@life/shared';
import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent as ReactPointerEvent,useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import {create} from 'zustand';
import {shiftRules,professions,onTrack,courses,educationRules,institutions,skillRules,skills,type SkillId,brand,campuses,type CampusId,needActivities,rules,topColor,tr} from '@life/game-config';
import {applyLayers,isHome,seatNear,distance,lotsOf,activityAt,courierOf,doorsOf,gatesOf,hoodOf,hops,isOutdoor,passage,siteOf,specOf,spotOf,stationOf,walkRoute,wayTo,workplaces,workRooms,activitySpots,classSeats,portals,courierArrivalRadius} from '@life/world-system';
import {nearestFree} from '@life/game-engine';
import {useHoods} from './hoods';
import {Openings} from './openings';
import {initial,type Controls,type SceneState} from './scene-state';
import {AccountDialog,loadAccount,request,submitAccount} from './account';
import {createPresence,setInputSettle} from './presence';
import {createMoveNet,type MoveNet,type VehicleRequest} from './move-net';
import {nearGarage,useGarage,vehicleProblem,vehicleSpots} from './garage';
import {GaragePanel} from './garage-panel';
import type {connectCity as ConnectCity,Remote,RoomVehicle} from './city';
import {Spot,type SpotPlace,type Timed} from './spot';
import {EducationPanel,useEducation} from './education';
import {ContractsPanel} from './contracts-panel';
import {MiniPanel} from './mini';
import {useWork,CareerPanel,WorkPanel} from './work';
import {PolicePanel} from './police';
import {MilitaryPanel} from './military';
import {SkillsPanel,useSkills} from './skills';
import {formatBalance,LifePanel,useLife,type Step} from './life';
import {Hotspots} from './hotspots';
import {borderSpots,closing,companyDesk,hotspotsFor} from './world-actions';
import {nearActivity,Needs,NeedsPanel,needsAttention} from './needs';
import {activeQuest,ProfilePanel,useCalendar,useProfile} from './profile';
import {CompanyPanel,useCompany} from './company';
import type {WorkZone,AccountSession,ActivityKind,CharacterProfile,HomeInside,HomeKey,HoodZone,MunicipalImprovement,Passage,PlotStage,Point,PresenceReply,Zone} from '@life/shared';
import {CityMap,CityPlan,travelProblem} from './map';
import {HomeEditor} from './home-editor';
import {CalendarApp,NewsApp,NoticesApp,PhoneHome,PremiumApp,RequestsApp,ShoppingApp,TaxiApp,type Notice,type PhoneApp} from './phone';
import {ElectionsPanel} from './elections';
import {Icon,type IconName} from './icons';
import '@fontsource-variable/plus-jakarta-sans';
import './style.css';
import {PwaStatus} from './pwa';

const pagesPreview=import.meta.env.MODE==='pages';
const useWorld=create<SceneState>(()=>initial);
const compass=[['↑',0,-1],['←',-1,0],['↓',0,1],['→',1,0]] as const;
const panelIcons:Record<string,IconName>={contracts:'story',requests:'bag',map:'map',bag:'bag',help:'help',bank:'wallet',work:'flag',courier:'pin',barber:'hair',construction:'company',office:'story',company:'company',chat:'chat',profile:'account',needs:'needs',skills:'bolt',education:'story',career:'flag',jobs:'flag',mini:'flag',garage:'pin',openings:'bolt',property:'pin',build:'company',state:'flag',police:'flag',military:'flag',settings:'account',phone:'phone',friends:'heart',elections:'check',news:'story',shopping:'bag',taxi:'car',calendar:'clock',notices:'bell',premium:'star'};
/** §34: what the phone's apps are called, also at the head of their screens. */
const appNames:Record<string,string>=Object.fromEntries((['phone','friends','contracts','elections','news','shopping','taxi','calendar','notices','premium','requests','settings','help'] as const).map(id=>[id,t(`app.${id}`)]));
/** §35: on a wide screen with a mouse the map, the needs and the task stay out; elsewhere they fold behind their logos. */
const wideScreen='(min-width:1000px) and (min-height:600px) and (pointer:fine)';
function useWide() {
  return useSyncExternalStore(change=>{const media=matchMedia(wideScreen);media.addEventListener('change',change);return ()=>media.removeEventListener('change',change);},()=>matchMedia(wideScreen).matches);
}

function Game({character,onAccount,onOutfit}:{character:CharacterProfile|null;onAccount:()=>void;onOutfit:(outfit:string)=>void}) {
  const life=useLife(character?.id);
  // §31: the homes this character may enter (own, rented, invited); asked again when it changes neighbourhood.
  const [homes,setHomes]=useState<HomeKey[]>([]);
  const loadHomes=()=>request<{homes:HomeKey[]}>('property/homes').then(value=>setHomes(value.homes)).catch(()=>undefined);
  const balance=character ? life.state?.balanceMinor : rules.startCash*100;
  const name=character?.name ?? 'Deniz Kaya';
  const avatarColor=topColor(character?.outfit);
  const canvas=useRef<HTMLDivElement>(null);
  const controls=useRef<Controls>({direction:{x:0,z:0},sprint:false,interact:false,zoom:0,rotate:false});
  const {zone,origin,place,ready,visited,position,fps,clock,others,speed,far}=useWorld();
  // §31: the inside of the home the character stands in; the scene draws it and the owner may rearrange it.
  const [inside,setInside]=useState<HomeInside>(), [arranging,setArranging]=useState(false);
  const loadInside=()=>isHome(zone)&&place?request<HomeInside>('property/home?id='+encodeURIComponent(place)).then(value=>{setInside(value);}).catch(()=>setInside(undefined)):Promise.resolve(setInside(undefined));
  useEffect(()=>{void loadInside();setArranging(false);},[zone,place]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{controls.current.home=inside&&{...inside,selected:arranging?controls.current.home?.selected??inside.pieces[0]?.slot:undefined};},[inside,arranging]);
  useEffect(()=>{if(character&&isOutdoor(zone)) void loadHomes();},[character?.id,zone]); // eslint-disable-line react-hooks/exhaustive-deps
  const here=hoodOf(zone,origin);
  // §18: the building plots of the neighbourhood in view; checked again every little while, and after every construction step.
  const [plotTick,setPlotTick]=useState(0), [plots,setPlots]=useState<PlotStage[]>([]);
  useEffect(()=>{
    if(pagesPreview) return;
    const abort=new AbortController();
    const load=()=>request<PlotStage[]>('construction/plots?hood='+origin,{signal:abort.signal}).then(list=>{controls.current.plots={hood:origin,list};setPlots(list);}).catch(()=>undefined);
    void load();
    const timer=setInterval(load,15_000);
    return ()=>{abort.abort();clearInterval(timer);};
  },[origin,plotTick]);
  const [improvementTick,setImprovementTick]=useState(0);
  useEffect(()=>{
    if(pagesPreview) return;
    const abort=new AbortController();
    const load=()=>request<MunicipalImprovement[]>('government/improvements?hood='+origin,{signal:abort.signal})
      .then(list=>{if(!abort.signal.aborted) controls.current.improvements={hood:origin,list};}).catch(()=>undefined);
    void load();
    const timer=setInterval(load,10_000);
    return ()=>{abort.abort();clearInterval(timer);};
  },[origin,improvementTick]);
  const calendar=useCalendar(!pagesPreview);
  const profile=useProfile(character?.id,life.state?.revision,zone,life.reload,onOutfit);
  const quest=activeQuest(profile.state);
  const near=character?nearActivity(zone,position):undefined;
  const reloadLife=useRef(life.reload);
  reloadLife.current=life.reload;
  const age=profile.state?.age??character?.age??rules.startAge;
  const delivery=life.state?.courierDelivery;
  const destination=delivery&&courierOf(delivery.hood).find(address=>address.id===delivery.destinationId);
  const target=destination?.point;
  const buildJob=life.state?.constructionJob;
  const carrying=Boolean(buildJob?.carryReadyAt);
  const siteHood=buildJob?.hood??here, site=siteOf(siteHood), siteTarget=carrying?site.staging:site.depot;
  const work=useWork(character?.id,life.reload);
  const post=work.state?.employment&&professions[work.state.employment.profession], duty=work.state?.duty;
  const onShift=work.state?.shift, dutyPlace=duty&&post&&spotOf(post.workplace,post.duties[duty.task].steps[duty.step].spot,here);
  const shiftTime=onShift?`${onShift.worked.toLocaleString('tr-TR',{maximumFractionDigits:1})}/${shiftRules.hours} saat · ${onShift.duties} görev`:'';
  const aim:{zone:Zone;point:Point}|undefined=target?{zone:delivery!.hood,point:target}:buildJob?{zone:buildJob.hood,point:siteTarget}:dutyPlace?{zone:dutyPlace.zone,point:dutyPlace.spot.stand}:undefined;
  // Work in another neighbourhood first leads to the metro.
  const mapTarget=aim&&(aim.zone===zone?aim.point:isOutdoor(zone)?wayTo({zone,origin},aim.zone)?.point:undefined);
  const [panel,setPanel]=useState<'map'|'bag'|'help'|'bank'|'work'|'courier'|'barber'|'construction'|'office'|'company'|'chat'|'profile'|'needs'|'skills'|'education'|'jobs'|'career'|'mini'|'openings'|'property'|'build'|'state'|'police'|'military'|'garage'|'phone'|'friends'|'contracts'|'elections'|'news'|'shopping'|'taxi'|'calendar'|'notices'|'premium'|'requests'|'settings'|null>(null);
  const cityChat=useRef<ReturnType<typeof ConnectCity>|undefined>(undefined);
  const [chatMessages,setChatMessages]=useState<CityChatMessage[]>([]);
  const [chatError,setChatError]=useState('');
  const socialWaiting=useSocialWaiting(!pagesPreview&&Boolean(character),panel==='chat');
  const [chatConnected,setChatConnected]=useState(false);
  const skillData=useSkills(character?.id,life.state?.revision,panel==='skills',life.reload);
  const education=useEducation(character?.id,life.state?.revision,panel==='education',life.reload);
  const mySeat=classSeats[parseInt(character?.id.slice(-2)??'0',16)%classSeats.length];
  const inLesson=Boolean(education.state?.lesson);
  useEffect(()=>{controls.current.lesson=inLesson?mySeat:undefined;},[inLesson,mySeat]);
  const [note,setNote]=useState('');
  const hud=useHud();
  const wide=useWide();
  const [premium,setPremium]=useState<number>();
  const [unread,setUnread]=useState(0);
  // §39: the kept notifications; the count on the phone's icon.
  useEffect(()=>{
    if(!character||pagesPreview) return;
    const read=()=>void request<{unread:number}>('notices').then(value=>setUnread(value.unread)).catch(()=>undefined);
    read();const timer=window.setInterval(read,60_000);
    return ()=>window.clearInterval(timer);
  },[character?.id]);
  useEffect(()=>{if(character&&!pagesPreview) request<{balance:number}>('premium').then(value=>setPremium(value.balance)).catch(()=>undefined);},[character?.id]);
  // A panel that opens takes the screen; whatever a logo had unfolded folds back.
  useEffect(()=>{if(panel) hud.setOpen(null);},[panel]);
  // §34: what was opened from the phone stays inside the phone, with a way back to the apps.
  const [inPhone,setInPhone]=useState(false);
  useEffect(()=>{if(!panel) setInPhone(false);},[panel]);
  const openPhone=()=>{setInPhone(true);setPanel('phone');};
  const [past,setPast]=useState<{text:string;at:string}[]>([]);
  useEffect(()=>{if(note) setPast(list=>[{text:note,at:new Date().toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})},...list].slice(0,20));},[note]);
  // A job that starts shows its card by itself.
  const busyWith=duty?'duty':work.state?.shift?'shift':delivery?'delivery':buildJob?'build':life.state?.officeShift?'office':'';
  useEffect(()=>{if(busyWith) hud.setOpen('tasks');},[busyWith]);
  // §44: the phone rings for something new, a finished task has its own tune and a door is heard on the way through.
  useEffect(()=>installSound(),[]);
  // §43: the phone shell (background, network, status bar) and the device token for notifications.
  useEffect(()=>{installShell();const off=installLifecycle();if(character) void registerPush((token,platform)=>submitAccount('push/token',{token,platform}));return off;},[Boolean(character)]);
  const waited=useRef(0), task=useRef(''), room=useRef(zone);
  useEffect(()=>{if(socialWaiting>waited.current) play('notify');waited.current=socialWaiting;},[socialWaiting]);
  useEffect(()=>{const now=quest?.ready?quest.id:'';if(now&&now!==task.current) play('done');task.current=now;},[quest?.id,quest?.ready]);
  useEffect(()=>{if(room.current!==zone&&!(isOutdoor(room.current)&&isOutdoor(zone))) play(zone==='market'||room.current==='market'?'doorGlass':'door');room.current=zone;},[zone]);
  const hoods=useHoods(character?.id,life.state?.revision,names=>setNote(n=>n||`Yeni mahalle açıldı: ${names}`));
  // A character may already be where the list has not arrived yet.
  const hoodOpen=(id:HoodZone)=>id===here||hoods.open(id);
  const open=life.state?.activity, lesson=education.state?.lesson, study=skillData.state?.study;
  const campus=lesson&&institutions[courses[lesson.course].institution].campus;
  const over=(kind:ActivityKind):SpotPlace=>{if(kind==='sit') return {zone,x:position.x,z:position.z,y:2.6};const spot=activityAt(kind,zone)??activitySpots[kind];return {zone:spot.zone,x:spot.x,z:spot.z,y:3};};
  const timed:Timed|undefined=open?{id:open.id,label:needActivities[open.kind].name,readyAt:open.readyAt,seconds:needActivities[open.kind].seconds,here:open.kind==='sit'?Boolean(seatNear(zone,position,inside?.pieces)):near===open.kind,busy:life.busy,
      finish:()=>life.activity({kind:'finish',id:open.id}),cancel:()=>life.activity({kind:'cancel',id:open.id}),done:`${needActivities[open.kind].name}: tamamlandı`}
    :lesson?{id:lesson.id,label:courses[lesson.course].name,readyAt:lesson.readyAt,seconds:educationRules.lessonSeconds,here:zone===campus,busy:education.busy,
      finish:()=>education.act({kind:'finish_lesson',id:lesson.id}),cancel:()=>education.act({kind:'cancel_lesson',id:lesson.id}),done:'Ders tamamlandı'}
    :study?{id:study.id,label:skills[study.skill as SkillId].name+' çalışması',readyAt:study.readyAt,seconds:skillRules.study.seconds,here:zone==='lodging',busy:skillData.busy,
      finish:()=>skillData.act({kind:'finish_study',id:study.id}),cancel:()=>skillData.act({kind:'cancel_study',id:study.id}),done:'Çalışma tamamlandı'}:undefined;
  const [step,setStep]=useState<{id:string;readyAt:string;zone:Zone}&Step>();
  const finished=closing(life,zone);
  // A short job comes first, then whatever else is running.
  const running:Timed|undefined=step?{id:step.id,label:step.label,readyAt:step.readyAt,seconds:step.seconds,here:true,busy:false,done:step.done,
    finish:async()=>{const problem=await step.run();setStep(undefined);return problem;},cancel:async()=>{setStep(undefined);return '';}}:timed??finished;
  const spotPlace:SpotPlace|undefined=step?step.at?{zone:step.zone,x:step.at.x,z:step.at.z,y:step.y??2.6}:{zone,y:3}:open?over(open.kind):running&&{zone,y:3};
  function perform(next:Step) {
    setPanel(null);
    if(timed) {setNote('Önce süren işi bitir.');return;}
    if(riding) {setMounted(false);controls.current.riding=false;}
    setStep({...next,id:crypto.randomUUID(),zone,readyAt:new Date(Date.now()+next.seconds*1000).toISOString()});
  }
  useEffect(()=>{
    // Moving away drops a short job; nothing has been asked from the server yet.
    controls.current.onManual=()=>{controls.current.dropErrand?.();journey.current=undefined;setStep(undefined);};
    return ()=>{controls.current.onManual=undefined;};
  },[]);
  const studying=Boolean(study);
  useLayoutEffect(()=>{
    controls.current.step=step?{pose:step.pose,prop:step.prop,face:step.face}:studying?{pose:'read',prop:'paper'}:undefined;
    cityChat.current?.gesture(step?[step.pose,step.prop].filter(Boolean).join(':'):studying?'read:paper':'');
  },[step?.id,studying]);
  useEffect(()=>{if(step&&step.zone!==zone) setStep(undefined);},[zone,step]);
  const company=useCompany(panel==='company'||panel==='openings'||zone==='office'||zone.startsWith('w_'),Boolean(character),life.reload);
  const [error,setError]=useState(false);
  const [portrait,setPortrait]=useState<string>();
  const [replaced,setReplaced]=useState(false);
  const [wholeMap,setWholeMap]=useState(false);
  const [mounted,setMounted]=useState(false);
  const riding=mounted&&Boolean(delivery)&&isOutdoor(zone);
  const dialog=useRef<HTMLDialogElement>(null);
  function ride() {
    if(!target||zone!==delivery?.hood) return;
    setMounted(true);
    controls.current.riding=true;
    controls.current.navigate=target;
  }
  function bike(on:boolean) {
    if(riding) controls.current.navigate=controls.current.pose?.().position??position;
    controls.current.riding=on;
    setMounted(on);
  }
  const net=useRef<MoveNet|undefined>(undefined);
  const garage=useGarage(character?.id,Boolean(nearGarage(zone,position)));
  const [boarding,setBoarding]=useState(false);
  const [,setVehicleChanges]=useState(0);   // the vehicles live outside React state
  const driving=controls.current.driving?.id;
  controls.current.me=character?.id;
  const carried=Boolean(character&&[...controls.current.vehicles?.values()??[]].some(v=>v.riders.split(',').includes(character.id)));
  async function upkeep(kind:'refuel'|'service',id:string) {
    try {await submitAccount('garage/action',{kind,id});setNote(kind==='refuel'?'Depo dolduruldu.':'Araç bakımdan çıktı.');await Promise.all([garage.load(),life.reload()]);}
    catch(error) {setNote(error instanceof Error?error.message:'İşlem tamamlanamadı.');}
  }
  async function vehicle(order:VehicleRequest) {
    if(boarding) return;
    if(timed||step) {setNote('Önce süren işi bitir.');return;}
    setBoarding(true);
    bike(false);
    controls.current.waiting=true;
    const problem=await (net.current?.vehicle(order)??Promise.resolve('VEHICLE_FAILED'));
    // The vehicle itself arrives with the next picture of the city.
    for(let i=0;i<20&&controls.current.driving&&!controls.current.vehicles?.has(controls.current.driving.id);i++) await new Promise(resolve=>window.setTimeout(resolve,50));
    controls.current.waiting=false;
    setBoarding(false);
    if(problem) {setNote(vehicleProblem(problem));return;}
    if(order.action==='take') life.reload();
  }
  const presenceRef=useRef<ReturnType<typeof createPresence>|undefined>(undefined);
  const [traveling,setTraveling]=useState(false);
  /** Into another neighbourhood. The server decides and takes the fare; guests walk through a local copy of the city. */
  async function travel(way:Passage) {
    // Doors are crossed on the spot (scene.ts); only a home's door asks the server first, which home it is.
    const home=way.kind==='enter'&&way.place?way:undefined;
    if(traveling||way.kind==='exit'||(way.kind==='enter'&&!home)) return;
    if(timed||step) {setNote('Önce süren işi bitir.');return;}
    if(way.kind!=='enter'&&!hoodOpen(way.to)) {journey.current=undefined;setNote(`${specOf[way.to].name}: ${hoods.note(way.to)}`);return;}
    setPanel(null);setTraveling(true);bike(false);
    const here=controls.current.pose!(), from={zone:here.zone,origin:here.origin,...here.position};
    let problem='';
    if(net.current?.attached) {
      controls.current.waiting=true;
      problem=await net.current.travel(way);
      controls.current.waiting=false;
    } else if(presenceRef.current) {
      const reply=await presenceRef.current.portal(way,here);
      problem=!reply?'FAILED':reply.accepted?'':reply.reason??'FAILED';
      if(reply?.accepted) controls.current.correction=reply;
    } else {
      const passed=passage(from,way,0,Boolean(driving));
      if('reason' in passed) problem=passed.reason; else controls.current.correction=passed;
    }
    setTraveling(false);
    if(way.kind==='enter') {setNote(problem?travelProblem(problem):'');if(problem==='HOME_CLOSED') void loadHomes();return;}
    if(problem) {journey.current=undefined;if(problem==='LOCKED') void hoods.load();}
    setNote(problem?travelProblem(problem):`${specOf[way.to].name} · ${specOf[way.to].about}`);
    if(!problem&&way.kind!=='gate'&&character) life.reload();
  }
  /** Where the character is heading through other neighbourhoods. */
  const journey=useRef<{hood:HoodZone;to:Zone;at?:Point}|undefined>(undefined);
  /** Walks on towards the goal: to the next border, or to the place itself once the neighbourhood is reached. */
  function walkOn() {
    const aimed=journey.current;
    if(!aimed) return;
    const pose=controls.current.pose!();
    if(!isOutdoor(pose.zone)) {controls.current.navigate=portals[pose.zone].inside;return;}
    if(pose.zone===aimed.hood) {
      journey.current=undefined;
      const door=isOutdoor(aimed.to)?undefined:doorsOf(pose.zone).find(d=>d.room===aimed.to)?.at;
      controls.current.navigate=nearestFree(pose.zone,door??aimed.at??pose.position);
      return;
    }
    const next=walkRoute(pose.zone,aimed.hood,hoodOpen)?.[0], gate=next&&gatesOf(pose.zone).filter(g=>g.to===next).sort((a,b)=>distance(pose.position,a.at)-distance(pose.position,b.at))[0];
    if(gate) controls.current.navigate=gate.at; else journey.current=undefined;
  }
  /** Through the streets into another neighbourhood. */
  function walkInto(hoodTo:HoodZone,to:Zone,at?:Point) {
    if(carried) {setNote('Yürümek için önce araçtan in.');return;}
    if(driving) {setNote('Araçtayken yolu kendin izle: mahalle sınırında yeşil tabelalar var.');return;}
    if(!hoodOpen(hoodTo)) {setNote(`${specOf[hoodTo].name}: ${hoods.note(hoodTo)}`);return;}
    const route=walkRoute(here,hoodTo,hoodOpen);
    if(!route) {setNote(`${specOf[hoodTo].name} yolundaki mahalleler kilitli. Metro ya da taksi kullan.`);return;}
    setPanel(null);
    journey.current={hood:hoodTo,to,at};
    setNote(route.length?`${specOf[hoodTo].name} yolunda: ${route.length} mahalle sınırı var.`:'');
    walkOn();
  }
  /** Walks to a place, or along the first part of the way when it lies in another zone. */
  function go(to:Zone,at?:Point) {
    setPanel(null);journey.current=undefined;
    const way=wayTo({zone,origin},to);
    if(!way) {if(at) controls.current.navigate=at;return;}
    if(way.hood&&!hoodOpen(way.hood)) {setNote(`${specOf[way.hood].name}: ${hoods.note(way.hood)}`);return;}
    // The next neighbourhood is a walk away; the metro leads further.
    if(way.hood&&hops(here,way.hood)===1&&walkRoute(here,way.hood,hoodOpen)) {walkInto(way.hood,to,at);return;}
    controls.current.navigate=way.point;
    if(way.hood) setNote(`Burası ${specOf[way.hood].name} mahallesinde. Metroya binmek için durağa yürüyorsun.`);
  }
  /** A place on the small map or on the whole-city view was touched. */
  function walkTo(id:HoodZone,at:Point) {
    setPanel(null);
    if(driving||carried) {setNote('Yürümek için önce araçtan in.');return;}
    controls.current.onManual?.();
    if(!isOutdoor(zone)) {
      if(id!==here) {setNote('Yola çıkmak için önce dışarı çık.');return;}
      journey.current={hood:id,to:id,at};walkOn();return;
    }
    if(id===zone) controls.current.navigate=nearestFree(id,at); else walkInto(id,id,at);
  }
  useEffect(()=>{if(journey.current) {const timer=window.setTimeout(walkOn,60);return ()=>window.clearTimeout(timer);}},[zone]);
  useEffect(()=>{
    controls.current.hoods={open:hoodOpen,note:hoods.note};
    controls.current.onHood=(id,point)=>walkTo(id,point);
    controls.current.onBorder=to=>void travel({kind:'gate',to});
  });
  const vehicles=ready&&!running&&chatConnected?vehicleSpots({zone,position,character,garage:garage.state,vehicles:controls.current.vehicles,driving,balance:life.state?.balanceMinor,busy:boarding,act:order=>void vehicle(order),gallery:()=>setPanel('garage'),upkeep:(kind,id)=>void upkeep(kind,id)}):[];
  const driven=driving?controls.current.vehicles?.get(driving):undefined;
  const tank=driven&&driven.fuel>=0?Math.round(driven.fuel/fuelTanks[driven.model as OwnableModel].range*100):undefined;
  const spots=running||!ready?[]:carried?vehicles:driving?[...vehicles,...isOutdoor(zone)?borderSpots(zone,position,way=>void travel(way),true,hoodOpen):[]]:[...vehicles,...hotspotsFor({homes,homePieces:inside?.pieces,fridge:inside&&{id:inside.id,stock:inside.fridge,keeper:inside.canEdit,act:async command=>{await submitAccount('property/action',command);await loadInside();life.reload();}},zone,origin,position,hoodOpen,travel:way=>void travel(way),metro:()=>setPanel('map'),character,life,company,education:education.state,work,seat:mySeat,riding,target,perform,note:setNote,
    enter:()=>{controls.current.interact=true;},open:setPanel,account:onAccount,bike,ride,
    startLesson:course=>{controls.current.navigate=mySeat;void education.act({kind:'start_lesson',course}).then(setNote);}}),
    // §18: a button over each building plot; the work itself is done from the construction panel while standing here.
    ...(isOutdoor(zone)&&zone===origin&&character?lotsOf(origin).map(lot=>{
      const plot=plots.find(item=>item.id===lot.id), site=plot?.status==='active';
      return {id:'plot:'+lot.id,title:site?`Şantiye · Arsa ${lot.n}`:plot?.status==='built'?`Arsa ${lot.n} · bina`:`Arsa ${lot.n}`,at:{x:lot.x,z:lot.z},y:3,
        stand:{x:lot.x,z:lot.z+lot.d/2+1},reach:lot.w/2+1,
        options:[{id:'open',label:site?'Şantiye işleri':'Tapu bilgisi',run:()=>setPanel(site?'build':'property')}]};
    }):[])];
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
      controls.current.onPortrait=setPortrait;
      if(import.meta.env.DEV) Object.assign(window,{__controls:controls.current});
      const {mountScene}=await import('./scene');
      if(abort.signal.aborted) return;
      await mountScene(canvas.current!,controls.current,state=>useWorld.setState(state),abort.signal,avatarColor,
        saved&&{zone:saved.zone,x:saved.x,z:saved.z,origin:saved.origin,place:saved.place},character?{...character.customization,age:String(age)}:undefined);
      if(abort.signal.aborted||!online||!saved) return;
      const net_=createMoveNet(controls.current);net.current=net_;
      // Steps taken before the room listens would be undone by its first answer, so the character waits for it (briefly).
      controls.current.waiting=true;
      const ready=()=>{if(!taken) controls.current.waiting=false;};
      let taken=false;
      const giveUp=window.setTimeout(ready,4000);
      // Test hook: lets browser tests check that client prediction and the server's simulation agree.
      if(import.meta.env.DEV) Object.assign(window,{__moveNet:net_.stats,__controls:controls.current});
      if(character) {
        // The room client only loads for signed-in characters, so guests and the static preview stay light.
        const {connectCity}=await import('./city');
        if(abort.signal.aborted) return;
        const remotes=new Map<string,Remote>();
        controls.current.remotes=remotes;
        const fleet=new Map<string,RoomVehicle>();
        controls.current.vehicles=fleet;
        // While connected to the room the server simulates the character from the input stream;
        // the HTTP position reports below are only the fallback for when the room is unavailable.
        city=connectCity(character.id,remotes,fleet,{onRoom:room=>{
          if(abort.signal.aborted) return;
          setChatConnected(Boolean(room));
          setChatMessages([]);
          if(room) {net_.attach(room);setInputSettle(net_.settle);ready();}
          else {net_.detach();setInputSettle(undefined);}
        },onVehicles:()=>setVehicleChanges(count=>count+1),onChat:message=>setChatMessages(current=>[...current,message].slice(-cityChatRules.historyLimit)),
          onNeeds:()=>reloadLife.current(),onReplaced:()=>{taken=true;controls.current.waiting=true;presence?.stop();setReplaced(true);},onChatError:setChatError});
        cityChat.current=city;
        disposeNet=()=>{window.clearTimeout(giveUp);controls.current.waiting=false;net_.detach();net.current=undefined;setInputSettle(undefined);controls.current.onTick=undefined;};
      }
      controls.current.onPortal=(way,before,after)=>{
        if(net_.attached) net_.portal(way,before,after);
        else void presence?.portal(way,before);
      };
      presence=createPresence(()=>net_.attached?undefined:controls.current.pose?.(),fix=>{
        if(import.meta.env.DEV) console.warn('Sunucu konumu düzeltti:',fix.reason);
        controls.current.correction=fix;
      },saved);
      presenceRef.current=presence;
    })().catch(err=>{ if(!abort.signal.aborted){console.error(err);setError(true);} });
    return ()=>{abort.abort();presence?.stop();presenceRef.current=undefined;city?.stop();cityChat.current=undefined;disposeNet?.();controls.current.remotes=undefined;controls.current.vehicles=undefined;controls.current.driving=undefined;controls.current.onPortal=undefined;};
  },[avatarColor,character?.id]);
  useEffect(()=>{
    if(panel) dialog.current?.showModal();
    else dialog.current?.close();
  },[panel]);
  useEffect(()=>{controls.current.courierTarget=mapTarget;},[mapTarget]);
  // Both change in the same commit, before the next frame: the load sets the walking speed on the client and the server.
  useLayoutEffect(()=>{controls.current.carrying=carrying;controls.current.hold=life.busy;},[carrying,life.busy]);
  useEffect(()=>{controls.current.riding=riding;},[riding]);
  useEffect(()=>{controls.current.uniform=onShift&&post?post.uniform:undefined;},[onShift?.id,post]);
  useEffect(()=>{controls.current.activity=life.state?.activity?.kind;},[life.state?.activity?.kind]);
  const shift=life.state?.marketShift, papers=life.state?.officeShift;
  const holding=shift&&shift.placed<shift.stock.length?shift.task==='shelf_stock'?'box' as const:'paper' as const:papers&&papers.completed<papers.documents.length?'paper' as const:delivery&&!riding?'box' as const:undefined;
  useEffect(()=>{controls.current.holding=holding;},[holding]);
  useEffect(()=>{
    const [hour,minute]=calendar?.time.split(':').map(Number)??[];
    controls.current.minutes=hour===undefined?undefined:hour*60+minute;
    // Development only: ?saat=13 pins the light, so art changes can be compared at one hour.
    const pinned=import.meta.env.DEV?Number(new URLSearchParams(location.search).get('saat')??NaN):NaN;
    if(!Number.isNaN(pinned)) controls.current.minutes=pinned*60;
  },[calendar?.time]);
  useEffect(()=>{if(!delivery||!isOutdoor(zone)) setMounted(false);},[delivery?.id,zone]);
  const walkToSite=()=>go(siteHood,siteTarget);
  function walkToActivity(kind:ActivityKind) {
    if(kind==='sit') return;   // seats are everywhere: the needs panel only points at the fixed places
    const spot=activityAt(kind,zone);
    if(spot) go(zone,spot); else go(activitySpots[kind].zone);
  }
  const walkToOffice=()=>go('office');
  const walkToDesk=()=>go('office',companyDesk.stand);
  const walkToHall=()=>go('w_hall');
  function capture(event:ReactPointerEvent<HTMLButtonElement>) {event.currentTarget.setPointerCapture(event.pointerId);}
  const openings={profile:profile.state,education:education.state,work:work.state,company:company.state,age,here,hoodOpen,onProfile:()=>setPanel('profile'),onEducation:()=>setPanel('education'),onJobs:()=>setPanel('jobs'),onCompany:()=>setPanel('company'),
    onExpand:()=>setPanel('openings'),onSide:(zoneTo:Zone,at?:Point)=>go(zoneTo,at),site:siteOf(here).depot};
  const app=(id:NonNullable<typeof panel>,icon:IconName,badge?:number):PhoneApp=>({id,label:t(`app.${id}` as TextKey),icon,badge,run:()=>setPanel(id)});
  const online=!pagesPreview, signed=online&&Boolean(character);
  const apps:PhoneApp[]=[
    ...signed?[app('bank','wallet'),app('jobs','flag'),app('chat','chat',socialWaiting),app('friends','heart'),app('contracts','story')]:[],
    app('map','map'),
    ...signed?[app('property','pin')]:[],
    ...online?[app('company','company')]:[],
    ...signed?[app('state','flag'),app('elections','check'),app('news','story'),app('education','story'),app('shopping','bag'),app('taxi','car')]:[],
    app('bag','bag'),
    ...signed?[app('calendar','clock'),app('notices','bell',unread||undefined),app('premium','star'),app('requests','bag'),app('profile','account'),app('skills','bolt'),app('build','company')]:[],
    app('settings','account'),app('help','help'),
    ...online?[{id:'account',label:t(character?'app.account':'app.signIn'),icon:'account' as const,run:()=>{setPanel(null);onAccount();}}]:[],
  ];
  const notices:Notice[]=[
    ...socialWaiting?[{text:`${socialWaiting} yeni mesaj veya istek var.`,action:'Aç',run:()=>setPanel('friends')}]:[],
    ...life.state&&needsAttention(life.state)?[{text:'Bir ihtiyacın azaldı.',action:'Bak',run:()=>setPanel('needs')}]:[],
    ...quest?.ready?[{text:`Görev ödülü hazır: ${quest.title}`,action:'Aç',run:()=>setPanel('profile')}]:[],
  ];
  return <main
    data-far={far} data-doing={Boolean(running)} data-registered={Boolean(character)} data-riding={riding} data-driving={Boolean(driving)} data-passenger={carried} data-carrying={carrying} data-zone={zone} data-x={position.x.toFixed(3)} data-z={position.z.toFixed(3)} data-fps={fps} data-others={others}>
    <div className="world" ref={canvas}/>
    <PwaStatus/>
    <Hotspots controls={controls} zone={zone} position={position} spots={spots}/>
    <Spot controls={controls} place={spotPlace} task={running} note={note} onNote={setNote}/>
    {replaced&&<div className="loading replaced" role="alertdialog" aria-label={tt('s3421315')}>
      <strong>{tt('s13e57d0')}</strong>
      <span>{tt('s975a6cf')}</span>
      <button className="replaced-button" autoFocus onClick={()=>location.reload()}>Burada oyna</button>
    </div>}
    <header className="topbar">
      <section className="player" aria-label={tt('sff0fac6')}>
        <div className="portrait" aria-hidden="true" style={{background:'#'+avatarColor.toString(16).padStart(6,'0')}}>{portrait?<img src={portrait} alt=""/>:name.slice(0,1).toLocaleUpperCase('tr')}</div>
        <div><strong>{name}</strong><small>{age} yaş · {profile.state?.retired?profile.state.retiredAs??'Emekli':post?onTrack(post,work.state!.progress[post.id]?.track).career[work.state!.progress[post.id]?.rank??0].name:character?'Mahalle sakini':pagesPreview?'Önizleme':'Misafir'}</small></div>
      </section>
      <div className="location"><Icon name="pin"/><span>{isOutdoor(zone)?zone==='district'?brand.district:`${specOf[zone].name} · ${specOf[zone].theme}`:zone==='market'?(origin==='district'?'Çınar Market':'Market'):zone==='barber'?(origin==='district'?'Çınar Berberi':'Berber'):zone==='lodging'?'Geçici konaklama':isHome(zone)?propertyTypes[zone].name:zone in campuses?campuses[zone as CampusId].room:zone in workRooms?workRooms[zone as WorkZone].name:origin==='district'?'Çınar Ofis':'Ofis'}{!isOutdoor(zone)&&origin!=='district'&&' · '+specOf[origin].name}</span></div>
      <div className="top-info"><div className="clock"><Icon name="clock"/><time aria-label={tt('s046e339')} title={calendar&&`Oyun günü ${calendar.day}`}>{calendar?.time??clock}</time></div><div className="wallet" aria-label={balance===undefined?'Cüzdan yükleniyor':`${formatBalance(balance)} oyun parası`}>{character
        ? <button className="wallet-button" onClick={()=>setPanel('bank')} aria-label={tt('s776d99b')}><span>₺</span> {balance===undefined?'…':formatBalance(balance)}</button>
        : <><span>₺</span> {balance===undefined?'…':formatBalance(balance)}</>}</div>
        {premium!==undefined&&<button type="button" className="wallet premium" aria-label={`${t('hud.premium')}: ${premium}`} title={t('hud.premium')} onClick={()=>setPanel('premium')}><span>★</span> {premium}</button>}</div>
    </header>
    <nav className="hud-rail hud-left" aria-label={t('hud.menu')}>
      <button type="button" className="hud-button" aria-label={t('hud.phone')} title={t('hud.phone')} aria-haspopup="dialog" onClick={event=>{event.currentTarget.blur();openPhone();}}>
        <Icon name="phone"/>{socialWaiting?<i className="nav-badge" aria-hidden="true">{socialWaiting}</i>:null}
      </button>
      {!wide&&life.state&&<HudButton id="needs" icon="heart" label={t('hud.needs')} hud={hud} alert={needsAttention(life.state)}/>}
      {!wide&&<HudButton id="tasks" icon="flag" label={t('hud.tasks')} hud={hud} alert={Boolean(quest?.ready||busyWith)}/>}
      {character&&!pagesPreview&&<HudButton id="openings" icon="bolt" label={t('hud.openings')} hud={hud}/>}
      <button type="button" className="hud-button" aria-label={t('hud.bag')} title={t('hud.bag')} aria-haspopup="dialog" onClick={event=>{event.currentTarget.blur();setPanel('bag');}}><Icon name="bag"/></button>
      {notices.length>0&&<button type="button" className="hud-button" aria-label={t('hud.notices')} title={t('hud.notices')} aria-haspopup="dialog" onClick={event=>{event.currentTarget.blur();setPanel('notices');}}><Icon name="bell"/><i className="nav-badge" aria-hidden="true">{notices.length}</i></button>}
    </nav>
    <div className="status-stack">
    {(wide||hud.open==='needs')&&life.state&&<Needs state={life.state} onOpen={()=>setPanel('needs')}/>}
    <section className="mission" aria-live="polite" data-folded={!wide&&hud.open!=='tasks'}>
      <span className="mission-icon"><Icon name={delivery?'pin':buildJob||life.state?.officeShift||quest?.ready?'bolt':visited?'check':'flag'}/></span>
      <div><strong>{duty&&post?post.duties[duty.task].name:onShift&&post?`Vardiya · ${post.name}`:delivery?'Paket teslimatı':buildJob?'Şantiye işi':life.state?.officeShift?'Ofis vardiyası':character&&profile.state?quest?.title??'Başlangıç görevleri tamam':visited?'İlk ziyaret tamamlandı':tr.objective}</strong><small>{duty&&post?post.duties[duty.task].steps[duty.step]?.label+' · '+(dutyPlace&&isOutdoor(dutyPlace.zone)?specOf[dutyPlace.zone].name:workplaces[post.workplace].name):onShift?shiftTime:destination?destination.name:buildJob?(carrying?'Malzemeyi yerleştirme alanına götür.':'Sıradaki malzeme için depoya git.'):life.state?.officeShift?'Belgeleri sırayla doğru klasörlere yerleştir.':character&&profile.state?quest?(quest.ready?'Ödülün hazır. Görevleri aç.':quest.hint):'Mahallede kendi yolunu seç.':visited?tr.done:tr.visit}</small>{character&&<button className="mission-open" onClick={()=>setPanel('profile')}>Profil ve görevler</button>}{onShift&&post?.id==='police'&&<button className="mission-open" onClick={()=>setPanel('police')}>Devriye ve olaylar</button>}{onShift&&post?.id==='soldier'&&<button className="mission-open" onClick={()=>setPanel('military')}>Kışla görevleri</button>}</div>
    </section>
    {hud.open==='openings'&&character&&!pagesPreview&&<Openings compact {...openings}/>}
    </div>
    <nav className="hud-rail hud-right" aria-label={t('hud.view')}>
      {!wide&&<HudButton id="map" icon="map" label={t('hud.map')} hud={hud}/>}
      <HudButton id="camera" icon="camera" label={t('hud.camera')} hud={hud}/>
      <MuteButton/>
    </nav>
    {(wide||hud.open==='map')&&<aside className="map-card">
      <CityMap plots={plots} target={mapTarget} state={{zone,origin,position}} open={hoodOpen} whole={wholeMap} onPick={walkTo}/>
      <div className="map-row"><button className="map-button" onClick={()=>setPanel('map')} aria-label={tt('s40ddf71')}><span>Harita <Icon name="map"/></span></button><button className="map-city" aria-label={tt('s0030c6c')} aria-pressed={wholeMap} onClick={()=>setWholeMap(!wholeMap)}>Kent</button></div>
    </aside>}
    {hud.open==='camera'&&<div className="camera-tools" aria-label={tt('s83008f4')}>
      <button aria-label={tt('s3741157')} onClick={()=>controls.current.zoom+=.17}><Icon name="plus"/></button>
      <button aria-label={tt('sb3ea112')} onClick={()=>controls.current.zoom-=.17}><Icon name="minus"/></button>
      {isOutdoor(zone)&&<button aria-label={far?'Karaktere dön':'Bütün kenti göster'} aria-pressed={far} onClick={()=>controls.current.overview=!far}><Icon name={far?'pin':'map'}/></button>}
      <button aria-label={tt('s87749b7')} onClick={()=>controls.current.rotate=true}><Icon name="rotate"/></button>
    </div>}
    <div className="play-controls">
      <div className="dpad" aria-label={tt('s716b270')}>
        {compass.map(([arrow,x,z],i)=><button key={arrow} aria-label={['Yukarı','Sol','Aşağı','Sağ'][i]} onPointerDown={e=>{capture(e);controls.current.direction={x,z};}} onLostPointerCapture={()=>controls.current.direction={x:0,z:0}}>{arrow}</button>)}
      </div>
      {arranging&&inside&&<HomeEditor home={inside} step={(dx,dz)=>controls.current.screenStep?.(dx,dz)??{x:dx,z:dz}}
        onSelect={slot=>{if(controls.current.home) controls.current.home={...controls.current.home,selected:slot};}} onChange={loadInside} onClose={()=>setArranging(false)}/>}
      {inside?.canEdit&&!arranging&&<button type="button" className="home-arrange" onClick={()=>setArranging(true)}>Evi düzenle</button>}
      <div className="action">
        {driving&&<><output className="speed" aria-label={tt('s425657d')}>{Math.round(speed*3.6)} km/sa</output>
          {tank!==undefined&&<output className="speed" aria-label={driven!.model==='electric'?'Batarya':'Depo'}>{tank?`${driven!.model==='electric'?'Batarya':'Depo'} %${tank}`:`${driven!.model==='electric'?'Şarj':'Yakıt'} bitti · otoparka git`}</output>}
          {driven?.service===0&&<output className="speed" aria-label={tt('sef4865c')}>{tt('s16066c5')}</output>}
          <span className="drive-help">{tt('sd7a3f98')}</span>
          <button className="run" aria-label={tt('sb6d0db5')} onPointerDown={e=>{capture(e);controls.current.pedal=-1;}} onLostPointerCapture={()=>controls.current.pedal=0}>Fren</button>
          <button className="run" aria-label={tt('s6438720')} onPointerDown={e=>{capture(e);controls.current.pedal=1;}} onLostPointerCapture={()=>controls.current.pedal=0}>Gaz</button></>}
        {/* §30: the touch twin of the E key: the nearest door or spot; pale when there is nothing to use. */}
        <button className="run act" aria-label={tt('s181013b')} disabled={!driving&&!spots.some(spot=>spot.options.some(option=>!(option as {disabled?:boolean}).disabled))}
          onClick={()=>{const world=controls.current;if(!world.onAct?.()) world.interact=true;}}>Etkileşim</button>
        {!riding&&!carrying&&!driving&&!carried&&<button className="run" aria-label={tt('s2a2569f')} onPointerDown={e=>{capture(e);controls.current.sprint=true;}} onLostPointerCapture={()=>controls.current.sprint=false}>Koş</button>}
      </div>
    </div>
    {!ready&&<Loading error={error}/>}
    <dialog ref={dialog} className={inPhone?'phone-dialog':panel==='map'?'map-dialog':''} onCancel={()=>setPanel(null)} onClose={()=>setPanel(null)}>
      {panel&&<><div className="dialog-head">{inPhone&&panel!=='phone'&&<button className="phone-back" onClick={()=>setPanel('phone')} aria-label={tt('s690f3bc')}><Icon name="back"/></button>}<i className="dialog-icon"><Icon name={panelIcons[panel]}/></i><h2>{appNames[panel]??(panel==='map'?tr.map:panel==='garage'?'Galeri ve garaj':panel==='bag'?'Çanta':panel==='bank'?'Çınar Bankası':panel==='courier'?'Kurye':panel==='barber'?'Berber hizmeti':panel==='construction'?'Şantiye işi':panel==='office'?'Ofis vardiyası':panel==='chat'?'Sohbet':panel==='profile'?'Profil ve görevler':panel==='needs'?'İhtiyaçlar':panel==='skills'?'Beceriler':panel==='education'?'Eğitim':panel==='jobs'?'Meslekler':panel==='career'?'Kariyer ağacı':panel==='police'?'Polis görevleri':panel==='military'?'Kışla görevleri':panel==='mini'?'Mini görev':panel==='openings'?'Açık fırsatlar':panel==='property'?'Tapu ve mülkler':panel==='build'?'İnşaat ve müteahhitlik':panel==='state'?'Devlet ve yönetim':panel==='company'?'Şirket ve iş ilanları':panel==='work'?'Market kariyeri':t('app.help'))}</h2><button onClick={()=>setPanel(null)} aria-label={tt('s9e6ecd5')}><Icon name="close"/></button></div>
      {panel==='settings'?<SettingsPanel onAccount={pagesPreview?undefined:()=>{setPanel(null);onAccount();}}/>:panel==='phone'?<PhoneHome apps={apps} time={calendar?.time??clock}/>:panel==='contracts'?<ContractsPanel/>:panel==='elections'?<ElectionsPanel/>:panel==='requests'?<RequestsApp onDone={()=>life.reload()}/>:panel==='news'?<NewsApp/>:panel==='shopping'?<ShoppingApp onGo={to=>go(to)}/>:panel==='taxi'?<TaxiApp here={here} outside={isOutdoor(zone)} driving={Boolean(driving)||carried} busy={traveling} balance={balance} open={hoodOpen} onRide={to=>{setPanel(null);void travel({kind:'taxi',to});}}/>:panel==='calendar'?<CalendarApp game={calendar}/>:panel==='notices'?<NoticesApp now={notices} past={past} onRead={()=>setUnread(0)} onPaid={()=>life.reload()}/>:panel==='premium'?<PremiumApp onChange={setPremium}/>:panel==='garage'?<GaragePanel garage={garage.state} balance={life.state?.balanceMinor??0} reload={garage.load} onTraded={life.reload}/>:panel==='state'&&character?<GovernmentPanel onWalk={(hood,at)=>{setPanel(null);go(hood,at);}} onMunicipalDelivery={()=>setImprovementTick(tick=>tick+1)} character={character.id} onBalanceChange={life.reload}/>:panel==='property'?<PropertyPanel hood={isOutdoor(zone)?zone:'district'} onChange={life.reload} onBuild={()=>setPanel('build')}/>:panel==='build'?<ConstructionPanel onChange={()=>{life.reload();setPlotTick(value=>value+1);}} onWalk={(hood,at)=>{setPanel(null);go(hood,at);}}/>:panel==='openings'?<Openings {...openings}/>:panel==='mini'&&duty?<MiniPanel work={work} duty={duty} onDone={text=>{setNote(text);setPanel(null);}}/>:panel==='career'?<CareerPanel work={work} zone={zone}/>:panel==='military'?<MilitaryPanel zone={zone} onWalk={()=>{setPanel(null);const to=workplaces.barracks;go(to.zone,Object.values(to.spots)[0].stand);}}/>:panel==='police'?<PolicePanel zone={zone} here={position} onWalk={(hood,at)=>{setPanel(null);go(hood,at);}}/>:panel==='jobs'?<WorkPanel work={work} zone={zone} age={age} onWalk={id=>{if(id==='street') {const spot=spotOf('street',Object.keys(workplaces.street.spots)[0],here);go(spot.zone,spot.spot.stand);} else {const to=workplaces[id];go(to.zone,Object.values(to.spots)[0].stand);}}} onJobs={()=>{go('jobs');}}/>:panel==='education'?<EducationPanel onStarted={()=>setPanel(null)} data={education} zone={zone} age={age} onWalk={campus=>{go(campus);}} onSit={()=>{controls.current.navigate=mySeat;}}/>:panel==='skills'?<SkillsPanel onStarted={()=>setPanel(null)} data={skillData} zone={zone} onWalk={()=>go('lodging')}/>:panel==='needs'?<NeedsPanel onStarted={()=>setPanel(null)} life={life} near={near} zone={zone} onWalk={walkToActivity}/>:panel==='profile'?<ProfilePanel profile={profile} name={name} day={calendar?.day} onEducation={()=>setPanel('education')} onJobs={()=>setPanel('jobs')}/>:panel==='chat'||panel==='friends'?<ChatPanel key={panel} view={panel} area={isOutdoor(zone)?zone:origin} onWalk={(to,at)=>{setPanel(null);go(to,at);}} self={character?.id??''} adult={age>=cityChatRules.generalMinAge} messages={chatMessages} connected={chatConnected} error={chatError} send={(channel,line)=>{
        setChatError(cityChat.current?.sendChat(channel,line)?'':'Şehir odasına bağlantı kesildi.');
      }}/>:panel==='company'?<CompanyPanel company={company} registered={Boolean(character)} perform={perform} onDesk={walkToDesk} zone={zone} onHall={walkToHall} onWork={()=>setPanel('work')}/>:panel==='map'?<>
        <h3 className="map-title">{specOf[isOutdoor(zone)?zone:origin].name} {specOf[isOutdoor(zone)?zone:origin].growth?'gelişim alanı':'mahallesi'}</h3>
        <CityMap plots={plots} expanded target={mapTarget} state={{zone,origin,position}} open={hoodOpen} note={hoods.note} onPick={walkTo}/>
        {isOutdoor(zone)&&<>{character&&<button className="account-secondary map-travel" onClick={()=>go('lodging')}>Geçici konaklamaya yürü</button>}{character&&<button className="account-secondary map-travel" onClick={()=>setPanel('education')}>Eğitim kurumları</button>}<button className="account-secondary map-travel" onClick={walkToSite}>{buildJob?'Şantiye hedefine yürü':'Şantiyeye yürü'}</button><button className="account-secondary map-travel" onClick={walkToOffice}>{tt('sb9f28f6')}</button></>}
        <CityPlan zone={zone} origin={origin} position={position} driving={Boolean(driving)} busy={traveling} balance={balance} goal={aim&&wayTo({zone,origin},aim.zone)?.hood} hoods={hoods.state} open={hoodOpen} onWalkTo={id=>walkTo(id,stationOf(id))} onTravel={way=>void travel(way)} onWalk={point=>{controls.current.navigate=point;setPanel(null);}}/>
      </>:(panel==='bank'||panel==='work'||panel==='courier'||panel==='barber'||panel==='construction'||panel==='office'||(panel==='bag'&&character))?<LifePanel life={life} view={panel} registered={Boolean(character)} perform={perform}/>:panel==='bag'?<ul><li>{tt('s5aa752e')}</li><li>{tt('s8b75f04')}</li><li>{tt('sf165b36')}</li></ul>:<HelpPanel preview={pagesPreview}/>}</>}
    </dialog>
  </main>;
}
function Loading({error=false}:{error?:boolean}) {
  return <div className="loading" role="status"><div className="brand"><span>{brand.mark}</span>{brand.name}</div>{!error&&<i className="loading-bar"/>}{error?'3D dünya açılamadı. WebGL 2 desteğini kontrol edip sayfayı yenile.':'Mahalle yükleniyor…'}</div>;
}
function App() {
  const [session,setSession]=useState<AccountSession|null>(null);
  // The world is built once, after it is known whose character it belongs to.
  const [known,setKnown]=useState(pagesPreview);
  const [accountOpen,setAccountOpen]=useState(false);
  const sessionRestore=useRef<AbortController|null>(null);
  useEffect(()=>{
    if(pagesPreview) return;
    const abort=new AbortController();
    const patience=window.setTimeout(()=>setKnown(true),3000);
    sessionRestore.current=abort;
    loadAccount(abort.signal).then(value=>{
      if(!abort.signal.aborted) setSession(value);
    }).catch(()=>{ /* The guest world is available without the account service. */ }).finally(()=>{
      if(!abort.signal.aborted) setKnown(true);
    });
    return ()=>{window.clearTimeout(patience);abort.abort();};
  },[]);

  if(!known) return <main><Loading/></main>;
  return <>
    <Game key={session?.character?.id ?? 'guest'} character={session?.character ?? null} onAccount={()=>setAccountOpen(true)}
      onOutfit={outfit=>setSession(current=>current?.character?{...current,character:{...current.character,outfit}}:current)}/>
    {accountOpen&&<AccountDialog session={session} onSession={value=>{sessionRestore.current?.abort();setSession(value);}} onDismiss={()=>setAccountOpen(false)}/>}
  </>;
}

// §40: prices and switches changed from the panel, read once before the first screen.
// §41: and the map as the editor left it.
Promise.all([request<Settings>('settings').then(applySettings),request<Parameters<typeof applyLayers>[0]>('map').then(applyLayers)]).catch(()=>undefined).finally(()=>createRoot(document.getElementById('root')!).render(<App/>));
