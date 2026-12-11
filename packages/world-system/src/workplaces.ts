import type {HoodZone,Point,Rect,WorkZone,Zone} from '@life/shared';
import {hood} from './hoods.ts';

/** Furniture of the work rooms: how much floor it takes. Flat things (0) can be walked over. */
export const furniture:Record<string,[w:number,d:number]>={
  table:[1.6,1.1],counter:[2,.8],desk:[1.8,.8],computer:[1.8,.8],shelf:[2.2,.6],sink:[1.8,.7],stove:[1.8,.8],floor:[0,0],coffee:[2,.8],pastry:[2,.8],parcels:[1.8,1.2],van:[3.4,1.7],truck:[3.8,1.8],
  bed:[1.4,2.1],luggage:[1.5,.9],keys:[1.6,.4],gate:[2,.4],safe:[1.8,.9],meeting:[2.4,1.3],car:[3.3,1.6],lift:[3.4,1.7],tyres:[1.8,1],panel:[1.4,.5],bench:[2,.9],pipes:[1.8,.7],saw:[1.8,.9],
  paint:[2.2,.4],weld:[1.8,.9],hvac:[2,.4],sewing:[1.6,.8],press:[2,1.3],conveyor:[3,.9],crates:[2,1.1],forklift:[2.2,1.2],dough:[2,.9],oven:[2,1.1],materials:[2.2,1.3],mixer:[1.8,1.4],wall:[2.6,.5],
  formwork:[1.6,1.2],plans:[1.8,.9],rebar:[2.4,.9],excavator:[3.2,1.8],crane:[1.4,1.4],drawing:[1.8,.9],server:[1.6,.7],lectern:[1,.6],court:[2.8,.9],lab:[2,.8],pharmacy:[2.2,.6],taxi:[3.3,1.6],
  bus:[3.9,1.8],wash:[2,.5],train:[4,1.8],signal:[.5,.5],track:[0,0],plane:[3.8,2.2],ship:[3.8,1.9],containers:[2.4,1.4],boat:[3,1.4],field:[0,0],seedlings:[2.2,.9],tractor:[2.6,1.5],animals:[2.2,1.4],
  lamp:[1.6,.5],seam:[2.4,.8],cart:[2,1.2],timber:[2.2,.8],tools:[2.2,.6],planter:[2,.9],radio:[1.6,.8],patrol:[3.3,1.6],flag:[.5,.5],course:[2.6,.6],map:[2,.4],engine:[3.8,1.8],hose:[1.2,.6],ladder:[1,.6],podium:[1.2,.7],ballot:[1.2,.6],booth:[1,1],posters:[2.4,.4],
};
/** `zone` is set when the work happens out in a neighbourhood instead of in the work room. */
export type WorkSpot={kind:string;at:Point;stand:Point;zone?:Zone};
export type Look='shop'|'kitchen'|'office'|'clinic'|'hall'|'yard'|'garage'|'mine';
export type WorkRoom={name:string;outside:Point;look:Look;outdoor?:boolean;edge:Point;spots:Record<string,WorkSpot>};

const cols=[-4.4,0,4.4], pitch=3.8;
/** Rooms are laid out from a list of furniture: three in a row, each with its own place to stand. */
function room(name:string,outside:Point,look:Look,items:string):WorkRoom {
  const list=items.split(' ').map(item=>{const [key,kind=key]=item.split(':');return {key,kind};});
  const rows=Math.ceil(list.length/3), edge={x:7.3,z:(rows*pitch+2.6)/2};
  return {name,outside,look,edge,outdoor:look==='yard'||look==='mine',spots:Object.fromEntries(list.map(({key,kind},i)=>{
    const at={x:cols[i%3],z:-edge.z+1.5+Math.floor(i/3)*pitch}, d=furniture[kind][1];
    return [key,{kind,at,stand:{x:at.x,z:at.z+(d?d/2+.75:0)}}];
  }))};
}
const north=(x:number)=>({x,z:-18.6}), south=(x:number)=>({x,z:20.4});
export const workRooms:Record<WorkZone,WorkRoom>={
  w_restaurant:room('Restoran',{x:8,z:-24.3},'kitchen','prep:dough stove sink register:counter floor table table2:table'),
  w_cafe:room('Kafe',{x:-4,z:-24.3},'shop','coffee pastry register:counter table'),
  w_hotel:room('Çınar Oteli',{x:19,z:-24.6},'hall','keys computer phone:desk room:bed room2:bed luggage reception:counter'),
  w_hospital:room('Hastane',{x:-38,z:-24.5},'clinic','pharmacy lab exam:bed ward:bed ward2:bed desk:computer'),
  w_bank:room('Banka',{x:11,z:-7.5},'office','safe archive:shelf cameras:computer teller:counter desk meeting entrance:gate'),
  w_hall:room('Belediye',{x:-16.8,z:0},'hall','archive:shelf tools desk:computer meeting planter counter'),
  w_site:room('Şantiye sahası',{x:17.8,z:17.5},'yard','crane excavator truck materials mixer wall plans rebar formwork'),
  w_gallery:room('Araç Galerisi ve servis',{x:29.5,z:-9},'garage','lift tyres parts:shelf showroom:car desk:computer showroom2:car'),
  w_government:room('Kamu Yönetimi',{x:30.5,z:13},'hall','archive:shelf podium desk counter meeting ballot booth posters'),
  w_court:room('Adliye',{x:30.5,z:17},'hall','library:shelf bench:court archive:shelf lectern desk'),
  w_factory:room('Fabrika',{x:38,z:26.5},'garage','panel control:computer press conveyor crates forklift'),
  w_farm:room('Çiftlik',{x:-41,z:29.6},'yard','seedlings crates lab desk'),
  w_station:room('Polis karakolu',{x:-30,z:-12.4},'office','archive:shelf radio desk:computer patrol'),
  w_plaza:room('Çınar Plaza',{x:19.8,z:-.2},'office','archive:shelf server drawing computer meeting phone:desk'),
  w_workshop:room('Sanayi atölyesi',south(-16.3),'garage','panel pipes hvac bench saw weld sewing desk paint'),
  w_bakery:room('Fırın',south(-9.7),'kitchen','dough oven stove counter shelf'),
  w_depot:room('Kargo ve depo',south(-3.1),'garage','van truck shelf parcels desk:computer'),
  w_garage:room('Taksi ve otobüs garajı',south(10.1),'garage','bus taxi wash desk'),
  w_rail:room('Tren garı',south(16.7),'yard','desk radio tools'),
  w_airport:room('Havaalanı',north(-16.3),'yard','tower:computer desk radio'),
  w_port:room('Liman',north(-9.7),'yard','desk radio crates'),
  w_mine:room('Maden',north(-3.1),'mine','seam lamp tools'),
  w_fire:room('İtfaiye',north(3.5),'garage','engine hose ladder radio'),
  w_barracks:room('Kışla',north(16.7),'yard','flag course map radio gate'),
};
const out=(id:HoodZone,keys:string):Record<string,WorkSpot>=>Object.fromEntries(keys.split(' ').map(key=>[key,{...hood(id).spots[key],zone:id}]));
const outside:Record<string,Record<string,WorkSpot>>={airport:out('n_gokkapi','plane gatejob'),port:out('n_liman','crane ship containers boat'),mine:out('n_maden','cart timber'),rail:out('ihlamur','train signal track'),farm:out('n_harman','tractor animals field')};
const spot=(kind:string,x:number,z:number,sx:number,sz:number):WorkSpot=>({kind,at:{x,z},stand:{x:sx,z:sz}});
/** Work also happens in places that already exist: the market, the barber, the school and the streets. */
export const workplaces:Record<string,{name:string;zone:Zone;spots:Record<string,WorkSpot>}>={
  ...Object.fromEntries((Object.keys(workRooms) as WorkZone[]).map(zone=>[zone.slice(2),{name:workRooms[zone].name,zone,spots:{...workRooms[zone].spots,...outside[zone.slice(2)]}}])),
  market:{name:'Çınar Market',zone:'market',spots:{shelf:spot('shelf',0,-2,0,.3),checkout:spot('counter',4,3,2.4,3),fridge:spot('shelf',1.75,-4.1,1.75,-3.4)}},
  barber:{name:'Çınar Berberi',zone:'barber',spots:{chair:spot('chair',-2.35,-1.25,-1.2,-1.25),chair2:spot('chair',1.4,-1.25,.3,-1.25),mirror:spot('mirror',1.4,-2.9,2.6,-2.1),waiting:spot('desk',-3.65,1.5,-2.6,1.5)}},
  school:{name:'Okul',zone:'school',spots:{lectern:spot('lectern',0,-3.5,0,-2.6),board:spot('board',2.2,-4.8,2.2,-3.6),pupils:spot('table',0,-.9,0,-1.75)}},
  street:{name:'Mahalle sokakları',zone:'district',spots:{square:spot('floor',-5,-3,-5,-3),market:spot('floor',-8,-6,-8,-6),park:spot('floor',-2,9,-2,9),garden:spot('planter',-5,10,-5,10),parking:spot('car',28.9,-13,28.9,-13),booth:spot('desk',28.9,-5,28.9,-5),jobs:spot('floor',-2.4,-3,-2.4,-3)}},
};
/** Where a duty step is done: in the workplace itself, or in another one for `place.spot`. */
export function spotOf(workplace:string,key:string,here:HoodZone='district') {
  const [place,name]=key.includes('.')?key.split('.'):[workplace,key];
  const spot=workplaces[place].spots[name];
  // Street work is done in the streets of the neighbourhood the worker is in.
  if(place==='street'&&here!=='district') return {zone:here as Zone,spot:{kind:spot.kind,...hood(here).street[name]}};
  return {zone:spot.zone??workplaces[place].zone,spot};
}
export const roomSolid=(zone:WorkZone):Rect[]=>Object.values(workRooms[zone].spots).map(({kind,at})=>({...at,w:furniture[kind][0],d:furniture[kind][1]})).filter(item=>item.w>0);
