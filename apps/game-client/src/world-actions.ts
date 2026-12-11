import {fiscalCharge,propertyTypes} from '@life/game-config';
import {companyTradeRules,companyVehicles,type VehicleId,miniNames,miniOf,shiftOf,shiftRules,professionRules,professions,barberStyles,barberTools,campuses,companyShiftRules,constructionMaterials,courses,educationRules,institutions,marketProducts,marketShelves,marketTasks,needActivities,officeDocuments,officeTasks,stepSeconds,taskSkill,type CampusId,type Gesture,type Prop} from '@life/game-config';
import type {ActivityKind,CharacterProfile,EducationState,HomeKey,HoodZone,PlaceActivity,LifeState,Passage,Point,RoomZone,WorkZone,Zone} from '@life/shared';
import {courierArrivalRadius,hoodOf,siteOf,spotOf,workplaces,workRooms,activityAt,activitySpots,distance,doorsOf,homeDoorOf,pieceRect,isHome,seatReach,seatsOf,type HomePiece,gatesOf,isOutdoor,portals,specOf,stationOf,travelRules} from '@life/world-system';
import type {Hotspot,Option} from './hotspots';
import {eating,formatBalance,itemName,type JobView,type Perform,type Step,type useLife} from './life';
import type {useCompany} from './company';
import {stepLook,type useWork} from './work';

type Place={at:Point;stand:Point};
export const shelfPlaces:Record<(typeof marketShelves)[number]['id'],Place>={
  drinks:{at:{x:1.75,z:-4.1},stand:{x:1.75,z:-3.4}},
  produce:{at:{x:-5.1,z:.6},stand:{x:-4.7,z:1.95}},
  'ready-meals':{at:{x:0,z:-.6},stand:{x:0,z:.3}},
};
const checkout:Place={at:{x:4,z:3},stand:{x:2.4,z:3}};
const chair:Place={at:{x:-2.35,z:-1.25},stand:{x:-1.2,z:-1.25}};
const officeDesk:Place={at:{x:0,z:-1.4},stand:{x:0,z:-.35}};
export const companyDesk:Place={at:{x:3,z:-1.4},stand:{x:3,z:-.35}};
const cabinets:Place[]=[-3,0,3].map(x=>({at:{x,z:1.5},stand:{x,z:2.4}}));
const teacher:Place={at:{x:0,z:-3.5},stand:{x:0,z:-2.6}};
const study:Place={at:{x:.35,z:-3},stand:{x:.35,z:-2.2}};
const kitchen:Place={at:{x:-3.05,z:1.2},stand:{x:-2.15,z:1.2}};

const doorNames:Partial<Record<Zone,string>>={market:'Markete gir',barber:'Berbere gir',lodging:'Konaklamaya gir',office:'Ofise gir'};
const nearDistrict=4.5;

export type World={
  /** §31: homes this character may enter; they open from the housing door of their own neighbourhood. */
  homes:HomeKey[];
  /** §31: the furniture of the home the character is in; its sofa and table are seats. */
  homePieces?:HomePiece[];
  /** §31: the home's fridge and what to do after it changed (reload the life state and the home). */
  fridge?:{id:string;stock:{sku:string;quantity:number}[];keeper:boolean;act:(command:{kind:'fridge_put'|'fridge_eat';id:string;sku:string})=>Promise<void>};
  zone:Zone;origin:HoodZone;hoodOpen:(id:HoodZone)=>boolean;travel:(way:Passage)=>void;metro:()=>void;position:Point;character:CharacterProfile|null;life:ReturnType<typeof useLife>;company:ReturnType<typeof useCompany>;education?:EducationState;work:ReturnType<typeof useWork>;
  seat:Point;riding:boolean;target?:Point;perform:Perform;note:(text:string)=>void;enter:()=>void;
  open:(panel:JobView|'skills'|'education'|'jobs'|'career'|'mini'|'company')=>void;account:()=>void;bike:(on:boolean)=>void;ride:()=>void;startLesson:(course:string)=>void;
};

/** The roads that lead into the next neighbourhoods; they work on foot and in a vehicle. */
export function borderSpots(zone:HoodZone,position:Point,travel:(way:Passage)=>void,driving=false,open:(id:HoodZone)=>boolean=()=>true):Hotspot[] {
  return gatesOf(zone).filter(gate=>distance(position,gate.at)<(driving?9:7)).map(gate=>({id:'gate-'+gate.to,at:gate.at,stand:gate.at,reach:travelRules.gateReach+(driving?1.8:0),y:3,
    options:[{id:'go',label:open(gate.to)?`${specOf[gate.to].name} mahallesine geç`:`${specOf[gate.to].name} kilitli`,run:()=>travel({kind:'gate',to:gate.to})}]}));
}
/** Everything that can be used where the character is now. */
export function hotspotsFor(w:World):Hotspot[] {
  const {zone,position,life,perform}=w, state=life.state, list:Hotspot[]=[];
  const near=(point:Point,range=nearDistrict)=>!isOutdoor(zone)||distance(position,point)<=range;
  const blocked=life.busy||Boolean(life.pending);
  const step=(label:string,seconds:number,pose:Gesture,place:Place|undefined,run:()=>Promise<string>,done:Step['done'],prop?:Prop)=>()=>
    perform({label,seconds,pose,prop,at:place?.at,face:place?.at,run,done});
  const info=(view:JobView,label:string):Option=>({id:'info',label,run:()=>w.open(view)});

  // Doors, borders and the metro.
  if(isOutdoor(zone)) {
    // §31: a home opens from the housing door (or, for a flat on a plot, the front of that plot).
    const homeDoors=w.homes.filter(home=>home.hood===zone).map(home=>({home,at:homeDoorOf(zone as HoodZone,home.id)})).filter(item=>item.at&&near(item.at));
    const homeOption=({home}:{home:HomeKey})=>({id:'home-'+home.id,label:home.role==='guest'?`${home.host??'Ev sahibi'} evine gir · ${home.lot}`:`Evime gir · ${propertyTypes[home.type].name}, ${home.lot}`,
      run:()=>w.travel({kind:'enter',room:home.type,place:home.id})});
    const sameSpot=(a:Point,b:Point)=>distance(a,b)<.05;
    for(const {room,at} of doorsOf(zone)) if(near(at)) list.push({id:'door-'+room,at,stand:at,reach:1.5,y:2.6,options:[{id:'go',label:doorNames[room]??(room in campuses?`${campuses[room as CampusId].name}: içeri gir`:`${workRooms[room as WorkZone].name}: içeri gir`),run:w.enter},
      ...homeDoors.filter(item=>sameSpot(item.at!,at)).map(homeOption)]});
    for(const item of homeDoors) if(!doorsOf(zone).some(d=>sameSpot(d.at,item.at!)))
      list.push({id:'home-'+item.home.id,at:item.at!,stand:item.at!,reach:1.5,y:2.6,options:[homeOption(item)]});
    list.push(...borderSpots(zone,position,w.travel,false,w.hoodOpen));
    const stop=stationOf(zone);
    // The job centre: every neighbourhood has the same notice board beside its station.
    const board=spotOf('street','jobs',zone as HoodZone).spot;
    if(near(board.at,6)) list.push({id:'jobcenter',at:board.at,stand:board.stand,reach:1.6,y:2.9,options:[{id:'go',label:'İş bulma merkezi · ilanlar',run:()=>w.open('company')}]});
    if(near(stop,6)) list.push({id:'metro',at:stop,stand:stop,reach:travelRules.stationReach,y:3.6,options:[{id:'go',label:`Metroya bin · ₺ ${formatBalance(travelRules.metroMinor)}`,run:w.metro}]});
  } else list.push({id:'door',at:portals[zone as RoomZone].inside,stand:portals[zone as RoomZone].inside,reach:1.5,y:1.6,options:[{id:'go',label:'Dışarı çık',run:w.enter}]});

  if(!w.character) {
    if(zone==='market') list.push({id:'guest',...checkout,options:[{id:'go',label:'Alışveriş için hesap aç',run:w.account}]});
    if(zone==='barber') list.push({id:'guest',...chair,options:[{id:'go',label:'Çalışmak için hesap aç',run:w.account}]});
    if(zone==='office') list.push({id:'guest',...officeDesk,options:[{id:'go',label:'Çalışmak için hesap aç',run:w.account}]});
    return list;
  }
  if(!state) return list;
  if(life.pending&&life.error&&!life.busy) list.push({id:'retry',y:3.2,options:[{id:'go',label:'İşlemi yeniden dene',run:()=>void life.retry().then(w.note)}]});

  for(const kind of Object.keys(activitySpots) as PlaceActivity[]) {
    const spot=activityAt(kind,zone);
    if(spot&&near(spot)) list.push({id:'need-'+kind,at:spot,stand:spot,reach:spot.reach,y:2.4,options:[{id:'go',label:needActivities[kind].name,disabled:blocked,run:()=>void life.activity({kind:'start',activity:kind}).then(w.note)}]});
  }
  // §31: chairs, café tables and, at home, the sofa and the dining table.
  // Only the two closest, so a café full of chairs does not fill the screen with buttons.
  if(!isOutdoor(zone)) for(const seat of [...seatsOf(zone,w.homePieces)].sort((p,q)=>distance(position,p.stand)-distance(position,q.stand)).slice(0,2))
    list.push({id:'seat-'+seat.id,at:seat.at,stand:seat.stand,reach:seatReach-.2,y:1.6,options:[{id:'go',label:'Otur',disabled:blocked,run:()=>void life.activity({kind:'start',activity:'sit'}).then(w.note)}]});
  const lastPay=(receipt:{payMinor:number;xp:number}|null|undefined,label:string)=>receipt?`${label} · ₺ ${formatBalance(receipt.payMinor)} · +${receipt.xp} XP`:label;

  if(zone==='market') {
    const shift=state.marketShift, next=shift?.stock[shift.placed];
    for(const shelf of marketShelves) {
      const place=shelfPlaces[shelf.id], product=marketProducts.find(item=>item.sku===shelf.sku)!;
      if(!shift) list.push({id:'shelf-'+shelf.id,...place,options:[{id:'buy',label:`${product.name} · ₺ ${formatBalance(product.priceMinor)}`,aria:`${product.name} satın al`,disabled:blocked,
        run:step(`${product.name} alınıyor`,stepSeconds.buy,'hand',place,()=>life.act({kind:'buy',sku:product.sku}),`${product.name} çantana eklendi · −₺ ${formatBalance(product.priceMinor)}`,product.sku as Prop)}]});
      else if(next&&shift.task==='shelf_stock') list.push({id:'shelf-'+shelf.id,...place,options:[{id:'stock',label:shelf.name,disabled:blocked,
        run:step(`${itemName(next)} yerleştiriliyor`,stepSeconds.stock,'stock',place,()=>life.act({kind:'place_stock',shiftId:shift.id,sku:next as 'water',shelf:shelf.id}),`${itemName(next)} rafa yerleşti`,next as Prop)}]});
      else if(next===shelf.sku&&shift.task==='price_check') list.push({id:'shelf-'+shelf.id,...place,title:`${itemName(next)} etiketi`,options:[
        ...shift.priceChoices.map(price=>({id:'price-'+price,label:`₺ ${formatBalance(price)}`,disabled:blocked,
          run:step('Etiket kontrol ediliyor',stepSeconds.price,'read',place,()=>life.act({kind:'check_price',shiftId:shift.id,sku:next as 'water',priceMinor:price}),'Etiket doğru','paper')})),
        info('work','Katalog')]});
    }
    if(next) list.push({id:'holding',y:3.1,title:shift!.task==='shelf_stock'?`Elindeki ürün: ${itemName(next)}`:`Sıradaki etiket: ${itemName(next)}`,options:[]});
    const locked=state.marketXp<marketTasks.price_check.minXp||state.taskLevels.trade<taskSkill.price_check.level;
    list.push({id:'checkout',...checkout,title:'Kasa',options:[
      ...(shift||state.courierDelivery?[]:[
        {id:'stock',label:marketTasks.shelf_stock.name,disabled:blocked,run:step('Koli alınıyor',stepSeconds.pick,'pick',checkout,()=>life.act({kind:'start_work'}),'Koliyi doğru raflara yerleştir','box')},
        {id:'price',label:marketTasks.price_check.name,disabled:blocked||locked,run:step('Katalog alınıyor',stepSeconds.greet,'hand',checkout,()=>life.act({kind:'start_work',task:'price_check'}),'Raflardaki etiketleri kontrol et','paper')},
        {id:'parcel',label:'Paketi al',disabled:blocked,run:step('Paket alınıyor',stepSeconds.parcel,'pick',checkout,()=>life.act({kind:'accept_delivery'}),'Paket sende. Dışarı çıkıp adrese götür','box')},
        info('courier','Kurye bilgisi')]),
      info('work','Market kariyeri')]});
  }

  if(zone==='barber') {
    const service=state.barberService, style=barberStyles.find(entry=>entry.id===service?.styleId);
    const tool=barberTools.find(entry=>entry.id===service?.steps[service.completedSteps]);
    const options:Option[]=!service?[{id:'greet',label:'Müşteriyi karşıla',disabled:blocked,run:step('Müşteri karşılanıyor',stepSeconds.greet,'talk',chair,()=>life.act({kind:'accept_haircut'}),'Müşteri koltukta')},info('barber','Berber bilgisi')]
      :!service.styleSelected?barberStyles.map(entry=>({id:entry.id,label:entry.name,disabled:blocked,run:step('Model seçiliyor',stepSeconds.greet,'read',chair,()=>life.act({kind:'choose_haircut',serviceId:service.id,choice:entry.id}),`${entry.name} seçildi`)}))
      :tool?barberTools.map(entry=>({id:entry.id,label:entry.name,disabled:blocked,run:step(`${entry.name} kullanılıyor`,stepSeconds.cut,'cut',chair,()=>life.act({kind:'cut_hair',serviceId:service.id,choice:entry.id}),'Bu aşama tamam',entry.id)})):[];
    list.push({id:'chair',...chair,title:!service?'Müşteri koltuğu':!service.styleSelected?`${style?.customer} · NPC: “${style?.brief}”`:tool?.instruction??'Kesim tamam',options});
  }

  if(zone==='office') {
    const shift=state.officeShift, document=officeDocuments.find(item=>item.id===shift?.documents[shift.completed]);
    if(!shift) list.push({id:'desk',...officeDesk,title:'Çalışma masası',options:[
      ...(Object.keys(officeTasks) as (keyof typeof officeTasks)[]).map(id=>{
        const task=officeTasks[id], locked='minXp' in task&&(state.officeXp<task.minXp||state.taskLevels.computer<taskSkill.file_records.level);
        return {id,label:task.name,disabled:blocked||locked,run:step('Belgeler hazırlanıyor',stepSeconds.greet,'type',officeDesk,()=>life.act({kind:'start_office',task:id}),'Belgeleri doğru dolaplara yerleştir')};
      }),info('office','Ofis bilgisi')]});
    else {
      const used=new Set<string>([...Object.values(officeTasks[shift.task].folders),'administration']);
      const folders=[...new Map(officeDocuments.filter(item=>used.has(item.folder)).map(item=>[item.folder,item.folderName])).entries()];
      if(document) {
        folders.forEach(([folder,name],index)=>{const place=cabinets[index];list.push({id:'cabinet-'+index,...place,options:[{id:folder,label:name,disabled:blocked,
          run:step(`${document.name} dosyalanıyor`,stepSeconds.document,'stock',place,()=>life.act({kind:'process_document',shiftId:shift.id,document:document.id,folder:folder as 'finance'}),`${document.name} dosyalandı`,'paper')}]});});
        list.push({id:'holding',y:3.1,title:`Elindeki belge: ${document.name}`,options:[]});
      }
    }
    const work=w.company.state;
    if(work?.employment&&!shift) {
      const open=work.shift, task=open&&companyShiftRules.tasks[open.completedSteps];
      const wait=open?Math.max(0,(Date.parse(open.readyAt)-Date.now())/1000):0;
      list.push({id:'company',...companyDesk,title:task?task.name:'Şirket masası',options:task
        ?Object.entries(companyShiftRules.folders).map(([choice,name])=>({id:choice,label:name,disabled:w.company.busy,
          run:step('Kayıt hazırlanıyor',Math.max(stepSeconds.company,wait+.3),'type',companyDesk,()=>w.company.act({kind:'work_shift',shiftId:open!.id,step:open!.completedSteps,choice}),'Kayıt gönderildi')}))
        :[...(work.career.canRequest?[{id:'promote',label:`Terfi iste · ${work.career.nextRank!.name}`,disabled:w.company.busy,run:step('Terfi görüşmesi',4,'talk',companyDesk,()=>w.company.act({kind:'request_promotion'}),'İstek şirket sahibine iletildi')}]:[]),
          {id:'start',label:work.canStartShift?'Şirket vardiyasına başla':'Yeni vardiya sonraki oyun gününde',disabled:w.company.busy||!work.canStartShift,
          run:step('Bilgisayar açılıyor',stepSeconds.companyStart,'type',companyDesk,()=>w.company.act({kind:'start_shift'}),'Kayıtları doğru klasöre gönder')}]});
    }
  }

  if(zone==='lodging') {
    list.push({id:'study',...study,options:[{id:'go',label:'Ders çalış',run:()=>w.open('skills')}]});
    const food=marketProducts.filter(product=>state.inventory.some(item=>item.sku===product.sku));
    list.push({id:'kitchen',...kitchen,title:food.length?'Mutfak':'Mutfak: çantanda yiyecek yok',options:food.map(product=>({id:product.sku,label:product.sku==='water'?'Su iç':`${product.name} ye`,disabled:blocked,
      run:()=>perform({...eating(product.sku,life),face:kitchen.at})}))});
  }

  // §31: the fridge in a home's kitchen: food from the bag goes in (keeper), anyone who may be here eats from it.
  const kitchenSet=w.homePieces?.find(piece=>piece.item==='kitchen_set'), fridge=w.fridge;
  if(isHome(zone)&&kitchenSet&&fridge) {
    const at=pieceRect(kitchenSet), stand={x:at.x+(kitchenSet.rot%2?(at.w/2+.6)*(w.position.x<at.x?-1:1):0),z:at.z+(kitchenSet.rot%2?0:(at.d/2+.6)*(w.position.z<at.z?-1:1))};
    const stored=marketProducts.filter(product=>fridge.stock.some(item=>item.sku===product.sku));
    const keepable=fridge.keeper?marketProducts.filter(product=>state.inventory.some(item=>item.sku===product.sku)):[];
    const eat=(sku:string)=>{const base=eating(sku,life);return perform({...base,face:at,run:async()=>{try {await fridge.act({kind:'fridge_eat',id:fridge.id,sku});return '';} catch(error) {return error instanceof Error?error.message:'Yapılamadı.';}}});};
    list.push({id:'fridge',at,stand,reach:1.4,y:1.9,title:stored.length||keepable.length?'Buzdolabı':'Buzdolabı boş',options:[
      ...stored.map(product=>({id:'eat-'+product.sku,label:`${product.sku==='water'?'Su iç':`${product.name} ye`} · buzdolabında ${fridge.stock.find(item=>item.sku===product.sku)!.quantity}`,disabled:blocked,run:()=>eat(product.sku)})),
      ...keepable.map(product=>({id:'put-'+product.sku,label:`${product.name} buzdolabına koy`,disabled:blocked,run:()=>void fridge.act({kind:'fridge_put',id:fridge.id,sku:product.sku}).then(()=>w.note(`${product.name} buzdolabına kondu`)).catch(error=>w.note(error instanceof Error?error.message:'Yapılamadı.'))}))]});
  }

  if(zone in campuses) {
    const study=w.education, id=study&&!study.exam&&!study.lesson?Object.keys(study.courses).find(key=>{
      const mine=study.courses[key];
      return mine?.enrolled&&institutions[courses[key].institution].campus===zone&&!study.documents.some(item=>item.id===key)&&(mine.lessons<courses[key].lessons||mine.failed)&&mine.today<courses[key].perDay;
    }):undefined;
    if(id) list.push({id:'seat',at:w.seat,stand:w.seat,reach:.5,y:1.8,title:courses[id].name,options:[{id:'go',label:`Derse gir · ${educationRules.lessonSeconds} sn`,run:()=>w.startLesson(id)}]});
    list.push({id:'teacher',...teacher,options:[{id:'go',label:'Eğitimler',run:()=>w.open('education')}]});
  }

  if(zone==='jobs') list.push({id:'jobs',at:{x:5,z:-3.6},stand:{x:3.9,z:-3.6},options:[{id:'go',label:'Meslekler',run:()=>w.open('jobs')}]});
  // Professions: the engine only reads data, so every post works the same way.
  const post=w.work.state, mine=post?.employment&&professions[post.employment.profession], place=mine&&workplaces[mine.workplace];
  const duty=post?.duty, type=duty&&mine?.duties[duty.task], now=type?.steps[duty!.step], target=now&&mine&&spotOf(mine.workplace,now.spot,hoodOf(zone,w.origin));
  if(post&&mine&&duty&&type&&now&&target?.zone===zone) {
    const spot=target.spot, wait=Math.max(0,(Date.parse(duty.readyAt)-Date.now())/1000), last=duty.step===type.steps.length-1;
    const mini=miniOf(mine,duty.task,duty.step,key=>spotOf(mine.workplace,key,hoodOf(zone,w.origin)).spot.kind);
    list.push({id:'duty',at:spot.at,stand:spot.stand,reach:professionRules.reach,guide:true,title:`${type.name} · ${duty.step+1}/${type.steps.length}`,options:[{id:'go',label:now.label,disabled:w.work.busy,
      run:()=>perform({label:now.label,seconds:Math.max(professionRules.stepSeconds,wait+.3),...stepLook(mine,spot.kind),at:spot.at,face:spot.at,
        run:async()=>{
          if(!mini) return w.work.act({kind:'do_step',id:duty.id,step:duty.step});
          const problem=await w.work.act({kind:'open_mini',id:duty.id});
          if(!problem) w.open('mini');
          return problem;
        },done:()=>{const done=w.work.latest()?.lastDuty;return mini?miniNames[mini]:last&&done?`${type.name} tamamlandı · +${done.xp} XP`:'Sıradaki adıma geç';}})}]});
  } else if(post&&mine&&place&&!duty&&(mine.workplace==='street'?isOutdoor(zone):place.zone===zone)) {
    const street=mine.workplace==='street'?spotOf('street',mine.duties[0].steps[0].spot.includes('.')?Object.keys(place.spots)[0]:mine.duties[0].steps[0].spot,hoodOf(zone,w.origin)).spot:undefined;
    const first=place.spots[mine.duties[0].steps[0].spot], spot=street??(first&&(first.zone??zone)===zone?first:Object.values(place.spots).find(s=>(s.zone??zone)===zone)!), shift=post.shift, over=shift&&shift.duties+shift.failed>=professionRules.dutiesPerDay;
    const pause=shift?.nextDutyAt?Math.max(0,Math.ceil((Date.parse(shift.nextDutyAt)-Date.now())/1000)):0;
    const times=shiftOf(mine,post.contract?.shift), open=post.hour>=times.from&&post.hour<=times.to-shiftRules.lastStart;
    const career=post.career, next=career&&mine.career[career.rank+1], ready=next?.mode==='employer'&&!career?.pending&&career!.criteria.every(item=>item.ok);
    const promotion=[...(ready?[{id:'promote',label:`Terfi iste · ${next!.name}`,disabled:w.work.busy,
      run:()=>perform({label:'Terfi görüşmesi',seconds:4,pose:'talk',prop:'paper',at:spot.at,face:spot.at,run:()=>w.work.act({kind:'promote'}),done:'İstek işverene iletildi'})}]:[]),
      {id:'career',label:career?.pending?'Terfi isteği inceleniyor':'Kariyer ağacı',run:()=>w.open('career')}];
    if(near(spot.stand)) list.push({id:'duty',at:spot.at,stand:spot.stand,reach:professionRules.reach,title:shift?`Vardiya · ${shift.worked.toLocaleString('tr-TR',{maximumFractionDigits:1})}/${shiftRules.hours} saat`:mine.career[post.progress[mine.id]?.rank??0].name,
      options:shift?[
        {id:'go',label:over?'Görevler bitti':pause?`Sıradaki görev · ${pause} sn`:`Görev al · ${shift.duties+shift.failed}/${professionRules.dutiesPerDay}`,disabled:w.work.busy||Boolean(over)||pause>0,
          run:()=>perform({label:'Görev alınıyor',seconds:1.5,pose:'read',prop:'paper',at:spot.at,face:spot.at,run:()=>w.work.act({kind:'start_duty'}),done:'Görev başladı'})},
        {id:'end',label:'Vardiyayı bitir',disabled:w.work.busy,run:()=>perform({label:'Vardiya kapanıyor',seconds:1.5,pose:'hand',prop:'paper',at:spot.at,face:spot.at,run:()=>w.work.act({kind:'end_shift'}),
          done:()=>{const r=w.work.latest()?.receipt;return r?`Maaş ödendi · ₺ ${formatBalance(r.payMinor+r.bonusMinor)}`:'Vardiya bitti';}})},
      ]:[{id:'go',label:post.shiftToday?'Bugünkü vardiya bitti':open?'Vardiyaya başla':`Vardiya: ${times.name}`,disabled:w.work.busy||post.shiftToday,
          run:()=>perform({label:'Vardiya başlıyor',seconds:2,pose:'read',prop:'paper',at:spot.at,face:spot.at,run:()=>w.work.act({kind:'start_shift'}),done:'Vardiya başladı'})},
        ...promotion,{id:'info',label:'İş sözleşmesi',run:()=>w.open('jobs')}]});
  } else if(zone in workRooms) {
    const first=Object.values(workRooms[zone as WorkZone].spots)[1];
    list.push({id:'posts',at:first.at,stand:first.stand,reach:1.3,options:[{id:'go',label:'Buradaki meslekler',run:()=>w.open('jobs')}]});
  }

  // The owner's company in the city: papers at the town hall, vehicles at the gallery, goods at its own premises.
  const firm=w.company.state, mineFirm=firm?.company;
  if(firm&&zone==='w_hall') {
    const spot=workRooms.w_hall.spots.counter;
    list.push({id:'registry',at:spot.at,stand:spot.stand,reach:1.3,options:[{id:'go',label:mineFirm?'Şirket işlemleri ve ihaleler':'Şirket kuruluşu',run:()=>w.open('company')}]});
  }
  // A logistics lead or a director buys for the employer too.
  if((mineFirm||firm?.desk?.powers.includes('buy_vehicle'))&&zone==='w_gallery') {
    const spot=workRooms.w_gallery.spots.showroom;
    list.push({id:'vehicles',at:spot.at,stand:spot.stand,reach:1.3,title:'Şirket aracı',options:(Object.keys(companyVehicles) as VehicleId[]).map(id=>{
      const model=companyVehicles[id], price=model.priceMinor+fiscalCharge(model.priceMinor,firm!.vehicleTaxBps);
      return {id,label:`${model.name} · ₺ ${formatBalance(price)}`,disabled:w.company.busy||(mineFirm??firm!.desk!.company).withdrawableMinor<price,
        run:step('Araç sözleşmesi imzalanıyor',3,'hand',spot,()=>w.company.act({kind:'buy_vehicle',model:id}),`${model.name} şirketin oldu`,'paper')};
    })});
  }
  const site=mineFirm?.business.sites.find(item=>workplaces[item.site]?.zone===zone);
  if(mineFirm&&site&&zone in workRooms) {
    const spot=Object.values(workRooms[zone as WorkZone].spots).at(-1)!, {trade}=mineFirm, quantity=Math.min(trade.stock,trade.demandRemaining);
    list.push({id:'firm',at:spot.at,stand:spot.stand,reach:1.3,title:`${mineFirm.name} · ${site.main?'Merkez':'Şube'}`,options:[
      {id:'make',label:`Üret · ${companyTradeRules.batchSize} paket`,disabled:w.company.busy||trade.stock+companyTradeRules.batchSize>trade.stockLimit||mineFirm.withdrawableMinor<trade.batchCostMinor,
        run:step(`${trade.product} hazırlanıyor`,stepSeconds.produce,'stock',spot,()=>w.company.act({kind:'produce_goods'}),`${companyTradeRules.batchSize} paket üretildi`,'box')},
      {id:'sell',label:quantity?`Sat · ${quantity} paket`:'Satılacak paket yok',disabled:w.company.busy||!quantity,run:step('Paketler satılıyor',stepSeconds.sell,'hand',spot,()=>w.company.act({kind:'sell_goods'}),`${quantity} paket satıldı`,'box')},
      {id:'open',label:'Şirketi yönet',run:()=>w.open('company')}]});
  }

  if(isOutdoor(zone)) {
    const job=state.constructionJob, {depot,staging,reach}=siteOf(zone);
    if(job) {
      if(job.hood===zone) {
      const carrying=Boolean(job.carryReadyAt), material=constructionMaterials.find(item=>item.id===job.materials[job.placed]), spot=carrying?staging:depot;
      const wait=carrying?Math.max(0,(Date.parse(job.carryReadyAt!)-Date.now())/1000):0, place={at:spot,stand:spot};
      if(material) list.push({id:carrying?'staging':'depot',...place,reach,guide:true,title:material.name,options:[carrying
        ?{id:'place',label:'Malzemeyi yerleştir',disabled:blocked,run:step(`${material.name} yerleştiriliyor`,Math.max(stepSeconds.place,wait+.3),'pick',place,()=>life.act({kind:'place_material',jobId:job.id,material:material.id}),
          ()=>life.latest()?.constructionJob?`${material.name} yerleşti`:lastPay(life.latest()?.constructionReceipt,'Şantiye işi tamamlandı'))}
        :{id:'pick',label:'Malzemeyi al',disabled:blocked,run:step(`${material.name} alınıyor`,stepSeconds.pick,'pick',place,()=>life.act({kind:'pick_material',jobId:job.id,material:material.id}),'Yerleştirme alanına götür')}]});
      }
    } else if(near(depot)) list.push({id:'site',at:depot,stand:depot,reach,title:'Şantiye',options:[
      {id:'start',label:'Şantiye işine başla',disabled:blocked,run:step('İş alınıyor',stepSeconds.greet,'talk',undefined,()=>life.act({kind:'start_construction'}),'İlk malzemeyi depodan al')},info('construction','Şantiye bilgisi')]});
    const delivery=state.courierDelivery;
    if(delivery&&w.target&&delivery.hood===zone) {
      const place={at:w.target,stand:w.target}, wait=Math.max(0,(Date.parse(delivery.readyAt)-Date.now())/1000);
      const arrived=distance(position,w.target)<=courierArrivalRadius;
      list.push({id:'deliver',...place,reach:courierArrivalRadius,guide:true,y:2.4,options:[{id:'go',label:'Paketi teslim et',disabled:blocked,run:()=>{
        w.bike(false);
        step('Paket teslim ediliyor',Math.max(stepSeconds.deliver,wait+.3),'hand',undefined,()=>life.act({kind:'finish_delivery',deliveryId:delivery.id,destinationId:delivery.destinationId}),()=>lastPay(life.latest()?.courierReceipt,'Paket teslim edildi'),'box')();
      }}]});
      if(!arrived) list.push({id:'bike',y:3.3,options:[{id:'go',label:w.riding?'Motosikletten in':'Motosikletle git',run:()=>w.riding?w.bike(false):w.ride()}]});
    }
  }
  return list;
}

/** The last part of a job: all steps are done and only the time of the job is left. */
export function closing(life:ReturnType<typeof useLife>,zone:Zone) {
  const state=life.state;
  if(!state||life.pending) return undefined;
  const pay=(receipt:{payMinor:number;xp:number}|null|undefined,label:string)=>receipt?`${label} tamamlandı · ₺ ${formatBalance(receipt.payMinor)} · +${receipt.xp} XP`:`${label} tamamlandı`;
  const {marketShift:shift,barberService:service,officeShift:office}=state;
  if(shift&&shift.placed===shift.stock.length) return {id:shift.id,label:'Raflar kontrol ediliyor',readyAt:shift.readyAt,seconds:marketTasks[shift.task].seconds,here:zone==='market',busy:life.busy,
    finish:()=>life.act({kind:'finish_work',shiftId:shift.id}),done:()=>pay(life.latest()?.marketHistory[0],marketTasks[shift.task].name)};
  if(service&&service.completedSteps===service.steps.length) {
    const name=barberStyles.find(entry=>entry.id===service.styleId)?.name??'Kesim';
    return {id:service.id,label:'Saç toparlanıyor',readyAt:service.readyAt,seconds:6,here:zone==='barber',busy:life.busy,
      finish:()=>life.act({kind:'finish_haircut',serviceId:service.id}),done:()=>pay(life.latest()?.barberReceipt,name)};
  }
  if(office&&office.completed===office.documents.length) return {id:office.id,label:'Vardiya kapanıyor',readyAt:office.readyAt,seconds:officeTasks[office.task].seconds,here:zone==='office',busy:life.busy,
    finish:()=>life.act({kind:'finish_office',shiftId:office.id}),done:()=>pay(life.latest()?.officeReceipt,officeTasks[office.task].name)};
  return undefined;
}
