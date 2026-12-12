import {useCallback,useEffect,useState} from 'react';
import {driveModels,driveRules,passengerSeats,fiscalCharge,fuelTanks,refuelCost,serviceDue,serviceRules,rentalModels,type DriveModelId,type OwnableModel} from '@life/game-config';
import {vehicleDistance} from '@life/game-engine';
import type {CharacterProfile,GarageState,Point,Zone} from '@life/shared';
import {distance,garagesOf,isOutdoor} from '@life/world-system';
import {request} from './account';
import type {RoomVehicle} from './city';
import type {Hotspot,Option} from './hotspots';
import {formatBalance} from './life';
import type {VehicleRequest} from './move-net';

const problems:Record<string,string>={
  DETAINED:'Gözaltındasın; süre dolana kadar araç kullanamazsın.',LICENCE_REQUIRED:'Bu aracı sürmek için ehliyetin yok. Ehliyeti sürücü kursundan alabilirsin.',INSUFFICIENT_FUNDS:'Kiralamak için paran yetmiyor.',VEHICLE_FOREIGN:'Bu araç başkasının.',
  VEHICLE_OUT:'Bu araç şu an dışarıda.',VEHICLE_TAKEN:'Bu araçta başka biri var.',CAR_CLOSED:'Sürücü yolcu almıyor.',SEATS_FULL:'Araçta boş koltuk kalmadı.',NOT_DRIVING:'Bunun için direksiyonda olmalısın.',VEHICLE_GONE:'Araç otoparka çekilmiş.',GARAGE_FULL:'Otoparkta boş yer yok, biraz sonra dene.',
  VEHICLE_MOVING:'İnmek için önce dur.',NO_ROOM:'Kapıyı açacak yer yok, aracı biraz ilerlet.',HANDS_FULL:'Önce taşıdığın malzemeyi bırak.',BUSY:'Önce süren işi bitir.',FAR:'Araca yaklaş.',WRONG_PLACE:'Araçlar yalnızca mahallede sürülür.',
};
export const vehicleProblem=(code:string)=>code&&(problems[code]??'Araç işlemi tamamlanamadı.');

export function useGarage(character:string|undefined,near:boolean) {
  const [state,setState]=useState<GarageState>();
  const load=useCallback(()=>request<GarageState>('garage').then(setState).catch(()=>undefined),[]);
  useEffect(()=>{if(character) void load();},[character,near,load]);
  return {state,load};
}

type World={zone:Zone;position:Point;character:CharacterProfile|null;garage?:GarageState;vehicles?:Map<string,RoomVehicle>;driving?:string;balance?:number;busy:boolean;act:(request:VehicleRequest)=>void;gallery:()=>void;upkeep:(kind:'refuel'|'service',id:string)=>void};
export const nearGarage=(zone:Zone,position:Point)=>isOutdoor(zone)?garagesOf(zone).find(g=>distance(g.stand,position)<6):undefined;

/** The buttons of vehicles and car parks. */
export function vehicleSpots(w:World):Hotspot[] {
  if(!w.character||!isOutdoor(w.zone)) return [];
  const seats=(v:RoomVehicle)=>passengerSeats[v.model as DriveModelId], taken=(v:RoomVehicle)=>v.riders.split(',').filter(Boolean);
  const seat=[...w.vehicles?.values()??[]].find(v=>taken(v).includes(w.character!.id));
  if(seat) return [{id:'leave-vehicle',at:undefined,stand:w.position,y:3.1,options:[{id:'go',label:'Araçtan in',disabled:w.busy,run:()=>w.act({action:'leave'})}]}];
  if(w.driving) {
    const options:Option[]=[{id:'go',label:'Araçtan in',disabled:w.busy,run:()=>w.act({action:'leave'})}];
    // At a car park the pump is within reach of the driver's seat.
    const car=w.vehicles?.get(w.driving);
    if(car&&car.fuel>=0&&car.owner===w.character.id&&nearGarage(w.zone,w.position)) {
      const model=car.model as OwnableModel, cost=refuelCost(model,car.fuel);
      // A splash that costs next to nothing is not worth a button.
      if(car.fuel<fuelTanks[model].range*.95&&w.garage) {
        const price=cost+fiscalCharge(cost,w.garage.vehicleTaxBps);
        options.push({id:'refuel',label:`${model==='electric'?'Şarj et':'Depoyu doldur'} · ₺ ${formatBalance(price)}`,disabled:w.busy||(w.balance??0)<price,run:()=>w.upkeep('refuel',car.id)});
      }
      if(serviceDue(model,car.service)&&w.garage) {
        const price=serviceRules[model].priceMinor+fiscalCharge(serviceRules[model].priceMinor,w.garage.vehicleTaxBps);
        options.push({id:'service',label:`Bakım yaptır · ₺ ${formatBalance(price)}`,disabled:w.busy||(w.balance??0)<price,run:()=>w.upkeep('service',car.id)});
      }
    }
    // §32: the doors stay shut for others until the driver opens them.
    if(car&&seats(car)) options.push(car.open?{id:'close',label:`Yolcu almayı kapat (${taken(car).length}/${seats(car)})`,disabled:w.busy,run:()=>w.act({action:'close'})}
      :{id:'open',label:'Yolcu al',disabled:w.busy,run:()=>w.act({action:'open'})});
    return [{id:'leave-vehicle',at:undefined,stand:w.position,y:3.1,options}];
  }
  const list:Hotspot[]=[], mine=(v:RoomVehicle)=>v.owner===w.character!.id||Boolean(w.garage?.company.some(item=>item.id===v.id));
  for(const v of w.vehicles?.values()??[]) {
    const model=driveModels[v.model as DriveModelId], body={x:v.x,z:v.z,h:v.h,length:model.length,width:model.width};
    if(v.zone!==w.zone||vehicleDistance(body,w.position)>5) continue;
    if(v.driver&&v.driver!==w.character.id&&v.open&&taken(v).length<seats(v))
      list.push({id:'ride-'+v.id,at:{x:v.x,z:v.z},y:2.2,stand:{x:v.x,z:v.z},reach:model.length/2+driveRules.boardReach,title:v.label||undefined,
        options:[{id:'go',label:`${model.name}: yolcu olarak bin`,disabled:w.busy,run:()=>w.act({action:'ride',vehicleId:v.id})}]});
    if(v.driver||!mine(v)) continue;
    // The door is where the character walks to; the bodywork itself is not in the way of people.
    list.push({id:'vehicle-'+v.id,at:{x:v.x,z:v.z},y:2.2,stand:{x:v.x,z:v.z},reach:model.length/2+driveRules.boardReach,title:v.label||undefined,
      options:[{id:'go',label:`${model.name}: bin`,disabled:w.busy,run:()=>w.act({action:'enter',vehicleId:v.id})}]});
  }
  const garage=nearGarage(w.zone,w.position);
  if(garage&&w.garage) {
    const allowed=(id:DriveModelId)=>{const {document}=driveModels[id];return !document||w.garage!.documents.includes(document);};
    const options:Option[]=rentalModels.map(id=>{
      const model=driveModels[id], price=model.feeMinor+fiscalCharge(model.feeMinor,w.garage!.vehicleTaxBps);
      return {id,label:`${model.name} · ${price?'₺ '+formatBalance(price):'ücretsiz'}${allowed(id)?'':' · ehliyet gerekli'}`,
        disabled:w.busy||!allowed(id)||(w.balance??0)<price,run:()=>w.act({action:'take',model:id,garage:garage.id})};
    });
    for(const item of w.garage.company) if(!w.vehicles?.has(item.id)) options.push({id:item.id,label:`${driveModels[item.model].name} · ${item.company}${allowed(item.model)?'':' · ehliyet gerekli'}`,
      disabled:w.busy||!allowed(item.model),run:()=>w.act({action:'take',vehicleId:item.id,garage:garage.id})});
    for(const car of w.garage.owned) if(!w.vehicles?.has(car.id)) options.push({id:car.id,label:`${driveModels[car.model as DriveModelId].name} · ${car.plate}${allowed(car.model as DriveModelId)?'':' · ehliyet gerekli'}`,
      disabled:w.busy||!allowed(car.model as DriveModelId),run:()=>w.act({action:'take',vehicleId:car.id,garage:garage.id})});
    options.push({id:'gallery',label:'Galeri ve garajım',disabled:w.busy,run:w.gallery});
    list.push({id:'garage',at:garage.stand,stand:garage.stand,reach:1.8,y:2.8,title:garage.name,options});
  }
  return list;
}
