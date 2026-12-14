import type {HomeInside,HomeZone} from '@life/shared';
import {barberFurniture,classDecor,classDesks,classSeats,decor,homeFinishes,homePieces,homePlans,pieceRect,officeFurniture,shelves,shower} from '@life/world-system';
import {dice,type Kit,type Pattern} from './kit';
import {picture,room,windowPane,type Room} from './interiors';
import type {PhotoKind} from './photo-props';

/**
 * Phase 3 rooms: the same plan (walkable floor, blocking furniture) dressed with the Blender furniture set.
 * Every neighbourhood picks one of several kinds per room (a supermarket, a corner shop or a green grocer; a classic,
 * modern or retro barber; ...) and its own accent colour, so no two shops are alike.
 */
export type RoomLook={style:number;tint:number;place:string};
const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0');
const put=(k:Kit,kind:string,x:number,z:number,ry=0,scale:number|[number,number,number]=1,color?:number)=>k.model(('in_'+kind) as PhotoKind,x,z,ry,0,scale,color);
const pick=<T,>(list:readonly T[],n:number)=>list[((n%list.length)+list.length)%list.length];
const tints=[0x3f7fb0,0x2f8f74,0xc4543f,0xd98a35,0x7a64a8,0x2b6f8a,0xb5456a,0x5f8a3a];
const pots=[0xb86b4b,0xe8e4da,0x2a2f33,0x24525c,0xd9b98a];
const plantAt=(k:Kit,x:number,z:number,n:number,scale=1)=>put(k,pick(['plant_a','plant_b','plant_c'],n),x,z,n*1.3,scale,pick(pots,n));

export function marketQ(look:RoomLook):Room {
  const s=look.style%3, tint=pick(tints,look.tint);
  const kind=[
    {name:'Süpermarket',floor:{color:0xf1dfb8,pat:'check' as Pattern},wall:0x67a6a0,trim:0x263746,shelf:'gondola_a',till:'checkout_a',cold:'fridge_a',aisles:[0x338f9b,0xeab657,0xca668b],sign:0x284451,walls:'plain' as Pattern},
    {name:'Bakkal',floor:{color:0x9a6a44,pat:'parquet' as Pattern},wall:0xe8d9b5,trim:0x5a3e2a,shelf:'gondola_b',till:'checkout_b',cold:'fridge_b',aisles:[0x7c2f2c,0x2f5f4f,0x7c2f2c],sign:0x5a3e2a,walls:'planks' as Pattern},
    {name:'Organik Manav',floor:{color:0xd6c09a,pat:'planks' as Pattern},wall:0xb9cfa6,trim:0x3f5a34,shelf:'gondola_c',till:'checkout_c',cold:'fridge_a',aisles:[0x6f9a4a,0xd98a35,0x6f9a4a],sign:0x3f5a34,walls:'plain' as Pattern},
  ][s];
  const aisleNames=[['Kuru Gıda','Hazır Gıda','Temel Gıda'],['Bakliyat','Kahvaltılık','Şarküteri'],['Meyve','Sebze','Yeşillik']][s];
  return room(11.4,9.4,kind.floor,kind.wall,kind.trim,3,k=>{
    shelves.slice(0,3).forEach(({x,z,w,d},n)=>{
      const color=s===0?kind.aisles[n]:tint, count=Math.max(1,Math.round(d/1.2)), seg=d/count;
      for(let i=0;i<count;i++) put(k,kind.shelf,x,z-d/2+(i+.5)*seg,0,[w/1.2,1,seg/1.2],color);
      const end=z+d/2;
      k.block(kind.aisles[n],x,1.78,end-.04,w,.26,.06,{bevel:.02});
      k.sign(aisleNames[n],x,1.82,end,w-.1,.19,hex(kind.aisles[n]));
    });
    const desk=shelves[3];put(k,kind.till,desk.x,desk.z,0,[desk.w/2,1,desk.d],tint);
    const cold=decor.market[0], doors=Math.round(cold.w/1.5);
    for(let i=0;i<doors;i++) put(k,kind.cold,cold.x-cold.w/2+(i+.5)*cold.w/doors,cold.z,0,[cold.w/doors/1.5,1,cold.d/.8],kind.sign);
    for(const x of [-3.2,0,3.2]) k.sign(x===0?'İÇECEK':'SOĞUK DOLAP',x,2.3,cold.z+.42,2,.19,hex(kind.sign));
    const green=decor.market[1];
    for(let i=0;i<6;i++) put(k,'produce',green.x,green.z-green.d/2+(i+.5)*green.d/6,0,[green.w/.8,1,green.d/6/.82]);
    put(k,'baskets',-1.9,3.9,0,1,s===1?0x7c2f2c:0xc23f3a);
    // §29 food: deli counter, drink crates and the bread rack (decor.market 2-4); they face into the shop.
    const [deli,drinks,bread]=decor.market.slice(2) as [typeof cold,typeof cold,typeof cold];
    put(k,'deli',deli.x,deli.z,-Math.PI/2);put(k,'drinks',drinks.x,drinks.z,-Math.PI/2);put(k,'bread_rack',bread.x,bread.z,Math.PI/2);
    if(s!==1) put(k,'trolley',-2.9,3.8,Math.PI/2,1,tint);
    plantAt(k,5.2,4.1,look.tint);
    if(s===2) {plantAt(k,-5.2,3.9,look.tint+1,1.2);plantAt(k,5.2,-3.2,look.tint+2);}
  },{north(k){k.block(kind.sign,0,2.35,.14,11.3,.55,.1);k.sign(`${kind.name} · ${look.place}`,0,2.62,.21,6,.42,hex(tint));},
    west(k){k.block(tint,0,2.3,.14,9,.5,.1);k.sign(s===2?'Yerel üretici':'Meyve · Sebze',0,2.55,.21,3,.4,hex(tint));for(const x of [-2.8,2.8]) windowPane(k,x,1.5,1.2,1,0xffffff);},
    east(k){windowPane(k,-2,1.6,1.6,1.2,0xffffff);k.box(tint,1.4,1.7,.12,1.6,1.1,.05);k.sign(['İndirim','Veresiye defteri','Taze hasat'][s],1.4,1.8,.16,1.4,.5,hex(tint));}},'south',kind.walls);
}

export function barberQ(look:RoomLook):Room {
  const s=look.style%3, tint=pick(tints,look.tint);
  const kind=[
    {name:'Berber',floor:{color:0x8a5a38,pat:'parquet' as Pattern},wall:0xe7dcc6,panel:0x24525c,trim:0x1c3f47,brass:0xc49a4a,seat:0x7c2f2c,chair:'barber_chair_a',station:'station_a',wait:'wait_a'},
    {name:'Kuaför',floor:{color:0xd9d9d4,pat:'tiles' as Pattern},wall:0xf2f0ec,panel:0x2a2f33,trim:0x2a2f33,brass:0xd5dbde,seat:tint,chair:'barber_chair_b',station:'station_b',wait:'wait_b'},
    {name:'Retro Berber',floor:{color:0xe9e4da,pat:'check' as Pattern},wall:0x9fc9c0,panel:0x2f6f6a,trim:0x2f3f3a,brass:0xc49a4a,seat:0xb5453a,chair:'barber_chair_c',station:'station_c',wait:'wait_a'},
  ][s];
  return room(8.9,7.4,kind.floor,kind.wall,kind.trim,2.9,k=>{
    for(const {x,z,w} of barberFurniture.slice(0,2)) put(k,kind.station,x,z,0,[w/2.2,1,1],s===1?0x2a2f33:kind.panel);
    for(const {x,z} of barberFurniture.slice(2,4)) put(k,kind.chair,x,z,Math.PI,1,kind.seat);
    const bench=barberFurniture[4];put(k,kind.wait,bench.x,bench.z,0,[bench.w/.96,1,bench.d/2],kind.seat);
    const [stand,sink]=decor.barber;
    put(k,'product_stand',stand.x,stand.z,Math.PI,[1,1,stand.d/2.2],kind.panel);
    put(k,'wash',sink.x,sink.z,0,[sink.w/1.3,1,1]);
    plantAt(k,-3.9,3.1,look.tint,1.1);plantAt(k,-3.9,-3.2,look.tint+1,.8);
    if(s===1) put(k,'floor_lamp_b',3.9,3.1); else put(k,'barber_pole',3.9,3.1,0,1,0xc4352f);
    const roll=dice(3+s);for(let i=0;i<16;i++) k.ball(0x3a2d24,-2.35+(roll()-.5)*2,0,-.2+roll()*.7,.07,.015,.04);
  },{north(k){
    k.block(kind.panel,0,.2,.1,8.8,1,.06,{pat:s===1?'plain':'planks'}).block(kind.brass,0,1.2,.12,8.8,.06,.08);
    for(const {x,w} of barberFurniture.slice(0,2)) {
      if(s===2) k.cyl(kind.brass,x,1.95,.13,.62,.08,{rx:Math.PI/2,seg:24}).cyl(0xb9d3da,x,1.95,.18,.56,.04,{rx:Math.PI/2,seg:24,pat:'glass'});
      else k.box(kind.brass,x,1.95,.13,w*.8,1.3,.08,{bevel:.03}).box(0xb9d3da,x,1.95,.17,w*.72,1.16,.04,{pat:'glass',bevel:.005});
      if(s===0) for(const side of [-1,1]) for(let i=0;i<4;i++) k.ball(0xffe3a4,x+side*w*.43,1.5+i*.3,.2,.06,.06,.06,{pat:'lamp'});
      if(s===1) k.box(0xfff3d6,x,2.68,.16,w*.7,.05,.06,{pat:'lamp'});
    }
    k.sign(`${look.place} ${kind.name}`,-.45,2.55,.2,1.6,.26,hex(s===1?tint:kind.seat));
  },west(k){k.block(kind.panel,0,.2,.1,7.3,1,.06,{pat:s===1?'plain':'planks'});picture(k,-1.9,1.9,.8,.6,0xd9c7a1,kind.seat);picture(k,-.9,1.95,.6,.8,0xa9c0c4,kind.panel);},
    east(k){k.block(kind.panel,0,.2,.1,7.3,1,.06,{pat:s===1?'plain':'planks'});windowPane(k,-1.8,1.9,1.4,1,kind.trim);picture(k,2.6,1.9,.7,.9,0xe7dcc6,kind.seat);}});
}

export function officeQ(look:RoomLook):Room {
  const s=look.style%3, tint=pick(tints,look.tint), frame=0x2a3c4a;
  const kind=[
    {name:'Ofis',floor:{color:0x6f8391,pat:'carpet' as Pattern},wall:0xe9edee,trim:0x33495a,desk:'desk_a',chair:'office_chair_b',low:'low_cab_a',sofa:'sofa_a',seat:tint},
    {name:'Büro',floor:{color:0x8a5a38,pat:'parquet' as Pattern},wall:0xe9e0cc,trim:0x5a3e2a,desk:'desk_b',chair:'office_chair_a',low:'low_cab_b',sofa:'sofa_b',seat:0x6b3d2a},
    {name:'Ortak Çalışma',floor:{color:0xc9c4bb,pat:'slabs' as Pattern},wall:0xf3efe6,trim:0x2a2f33,desk:'desk_c',chair:'office_chair_b',low:'low_cab_a',sofa:'sofa_a',seat:0xe58a3a},
  ][s];
  return room(11,11.2,kind.floor,kind.wall,kind.trim,3,k=>{
    officeFurniture.slice(0,3).forEach(({x,z,w,d})=>{
      put(k,kind.desk,x,z,0,[w/1.85,1,d/1.15],s===1?0x2f5a3f:tint);
      for(const o of s===1?[0]:[-.4,.4]) put(k,kind.chair,x+o,z+1.0,Math.PI,1,kind.seat);
    });
    officeFurniture.slice(3).forEach(({x,z,w,d})=>put(k,kind.low,x,z,0,[w/2,1,d/.92],s===1?0x5a3e2a:tint));
    const [printer,cabinet,sofa]=decor.office;
    put(k,'printer',printer.x,printer.z,0,[printer.w/.9,1,printer.d]);
    put(k,'filing',cabinet.x,cabinet.z,-Math.PI/2,[cabinet.d/2.6,1,cabinet.w],s===1?0x8a6a48:0x7b8c98);
    put(k,kind.sofa,sofa.x,sofa.z,0,[sofa.w/.9,1,sofa.d/2.2],s===1?0x7c2f2c:pick(tints,look.tint+3));
    put(k,'coffee_table',-3.6,3.6);put(k,'cooler',4.95,2.6);
    for(const [i,[x,z]] of [[4.9,4.8],[-4.9,1.8],[-2.9,-4.9],[4.9,1.4]].entries()) plantAt(k,x,z,look.tint+i,s===2?1.3:1.1);
    if(s===1) put(k,'floor_lamp_a',-4.9,-3.3);
  },{north(k){
    for(const x of [-3.3,0,3.3]) windowPane(k,x,1.6,2.3,1.5,s===1?0x5a3e2a:frame);
    k.sign(`${look.place} ${kind.name}`,0,2.68,.14,2.8,.4,hex(s===1?0x5a3e2a:tint));
  },west(k){k.box(0xffffff,-2.6,1.6,.12,2.6,1.4,.06).box(frame,-2.6,1.6,.1,2.75,1.55,.04);for(const [i,h] of [.4,.7,.55,.95,.8].entries()) k.box(pick(tints,look.tint+i),-3.5+i*.42,1.06+h/2,.16,.26,h,.02);picture(k,2.6,1.7,1.4,1,0xbcd0d6,kind.trim);},
    east(k){k.block(tint,3.2,.2,.1,3.6,2.8,.04);picture(k,3.2,1.7,1.6,1,0xf0e2c4,kind.trim);windowPane(k,-1.4,1.6,1.8,1.4,frame);}});
}

export function lodgingQ(look:RoomLook):Room {
  const s=look.style%3, tint=pick(tints,look.tint);
  const kind=[
    {floor:{color:0xc79a68,pat:'planks' as Pattern},wall:0xc9d6c4,trim:0xf4efe3,bed:'bed_a',wardrobe:'wardrobe_a',kitchen:'kitchen_a',walls:'plain' as Pattern,cabinet:0x4d6a63},
    {floor:{color:0xd8d2c8,pat:'tiles' as Pattern},wall:0xeeeae2,trim:0xd8d2c8,bed:'bed_b',wardrobe:'wardrobe_b',kitchen:'kitchen_b',walls:'plain' as Pattern,cabinet:0x2a2f33},
    {floor:{color:0x6b5a4b,pat:'planks' as Pattern},wall:0xb8705a,trim:0x2a2f33,bed:'bed_c',wardrobe:'wardrobe_a',kitchen:'kitchen_a',walls:'brick' as Pattern,cabinet:0x2a2f33},
  ][s];
  return room(7.3,6.9,kind.floor,kind.wall,kind.trim,2.8,k=>{
    put(k,kind.bed,-1.9,-1.8,0,1,tint);put(k,'nightstand',-2.95,-2.7);
    put(k,kind.wardrobe,2,-2,0,1,tint);
    const [kitchen,desk]=decor.lodging;
    put(k,kind.kitchen,kitchen.x,kitchen.z,0,[kitchen.w/.9,1,kitchen.d/1.6],kind.cabinet);
    put(k,'work_desk',desk.x,desk.z,0,[desk.w/1.2,1,desk.d/.6]);
    put(k,'school_chair_b',.35,-2.35,Math.PI,1,tint);
    k.block(0xbfd6da,shower.x,-.01,shower.z,1.5,.03,1.5,{pat:'check'}).block(0xf4f6f5,shower.x,0,shower.z,shower.w,.12,shower.d,{bevel:.05});
    k.box(0xcfe6ea,shower.x,1.05,shower.z-shower.d/2,shower.w,1.9,.04,{pat:'glass'}).box(0xb7c0c4,shower.x-shower.w/2,1.05,shower.z-shower.d/2,.05,2,.05);
    k.cyl(0xb7c0c4,shower.x+.48,.4,shower.z,.03,1.8,{seg:6}).box(0xb7c0c4,shower.x+.24,2.18,shower.z,.5,.04,.04).cyl(0xb7c0c4,shower.x,2.12,shower.z,.2,.04,{seg:18});
    k.block(pick(tints,look.tint+2),-.2,-.01,.6,2.2,.03,1.5,{pat:'carpet'}).block(0xe9dcc0,-.2,0,.6,1.9,.03,1.2,{pat:'carpet'});
    plantAt(k,3.2,2.9,look.tint,.9);plantAt(k,-3.2,2.9,look.tint+1,1.1);
    if(s>0) put(k,s===1?'floor_lamp_b':'floor_lamp_a',3.2,-.9);
  },{north(k){windowPane(k,.35,1.75,1.5,1.1,s===2?0x2a2f33:0xffffff,s===1?undefined:0xe0b184);picture(k,-1.9,1.8,.9,.6,0xe9dcc0,tint);},
    west(k){k.box(0xa87648,-.2,1.9,.22,1.6,.06,.3,{pat:'planks'});picture(k,2,1.7,.7,.9,0xf0e2c4,tint);},
    east(k){k.box(0xd7e8ea,-.45,1.2,.1,1.9,2.2,.04,{pat:'check'});k.cyl(0x8d6a48,1.8,1.7,.12,.36,.05,{rx:Math.PI/2,seg:24}).cyl(0xcfe1e8,1.8,1.7,.16,.31,.03,{rx:Math.PI/2,seg:24,pat:'glass'});}},'south',kind.walls);
}

/**
 * §31: the inside of a flat, a house or a villa. The plan (walls, kitchen, bathroom) is the same for every property of a
 * type; the style and colours follow the property, and the owner's furniture is placed on top (see the furnishing step).
 */
export function homeQ(zone:HomeZone,look:RoomLook,inside?:HomeInside&{selected?:string}):Room {
  const plan=homePlans[zone], s=look.style%3, tint=pick(tints,look.tint);
  const base=[
    {floor:{color:0xc79a68,pat:'parquet' as Pattern},wall:0xe9e1d0,trim:0xf4efe3,kitchen:'kitchen_a',walls:'plain' as Pattern,cabinet:0x4d6a63,partition:0xe9e1d0},
    {floor:{color:0xd8d2c8,pat:'tiles' as Pattern},wall:0xeeeae2,trim:0x2a2f33,kitchen:'kitchen_b',walls:'plain' as Pattern,cabinet:0x2a2f33,partition:0xdcd6cc},
    {floor:{color:0x8a6a4b,pat:'planks' as Pattern},wall:0xc98a6a,trim:0x2a2f33,kitchen:'kitchen_a',walls:'brick' as Pattern,cabinet:0x5a3e2a,partition:0xd9b99a},
  ][s];
  // The owner's choice of wall colour and floor, if any, over the style of the building.
  const wall=inside&&homeFinishes.walls[inside.wall], floor=inside&&homeFinishes.floors[inside.floor];
  const kind={...base,wall:wall??base.wall,partition:wall??base.partition,
    floor:floor?{color:floor==='carpet'?pick(tints,look.tint+3):floor==='tiles'||floor==='check'?0xe4ddd2:floor==='slabs'?0xf1eee8:base.floor.color,pat:floor as Pattern}:base.floor};
  return room(plan.size.w,plan.size.d,kind.floor,kind.wall,kind.trim,2.8,k=>{
    for(const piece of inside?.pieces??[]) {
      const spec=homePieces[piece.item], rect=pieceRect(piece);
      if(!spec) continue;
      if(piece.slot===inside!.selected) k.block(0x2fd0b4,rect.x,.004,rect.z,rect.w+.24,.02,rect.d+.24);
      if(!spec.model) {   // a shower cabin: tray, glass and the head
        k.block(0xf4f6f5,rect.x,0,rect.z,rect.w,.12,rect.d,{bevel:.05}).box(0xcfe6ea,rect.x,1.05,rect.z-rect.d/2,rect.w,1.9,.04,{pat:'glass'}).cyl(0xb7c0c4,rect.x,2.12,rect.z,.2,.04,{seg:18});
        continue;
      }
      put(k,spec.model,rect.x,rect.z,piece.rot*Math.PI/2,spec.scale??1,piece.item.startsWith('royal_')?0x6d2236:piece.item==='sofa'||piece.item==='bed'||piece.item==='wardrobe'?tint:piece.item==='kitchen_set'?kind.cabinet:undefined);
    }
    for(const w of plan.walls) k.block(kind.partition,w.x,0,w.z,w.w,2.6,w.d,{bevel:.01});
    const kitchen=plan.kitchen;
    put(k,kind.kitchen,kitchen.x,kitchen.z,Math.PI/2,[kitchen.d/.9,1,kitchen.w/1.6],kind.cabinet);
    const bath=plan.bath;
    k.block(0xbfd6da,bath.x,-.01,bath.z,bath.w+.4,.03,bath.d+.4,{pat:'check'}).block(0xf4f6f5,bath.x,0,bath.z,bath.w,.12,bath.d,{bevel:.05});
    k.box(0xcfe6ea,bath.x,1.05,bath.z+bath.d/2,bath.w,1.9,.04,{pat:'glass'}).cyl(0xb7c0c4,bath.x,2.12,bath.z,.2,.04,{seg:18});
    const hall=plan.rooms[0];
    k.block(pick(tints,look.tint+2),hall.x,-.01,hall.z,2.6,.03,1.8,{pat:'carpet'});
    plantAt(k,plan.edge.x-.5,plan.edge.z-.5,look.tint,1);
    if(zone!=='apartment') plantAt(k,-plan.edge.x+.5,plan.edge.z-.5,look.tint+1,1.2);
  },{north(k){windowPane(k,0,1.7,1.6,1.1,s===2?0x2a2f33:0xffffff,s===1?undefined:0xe0b184);if(zone==='villa') for(const x of [-4,4]) windowPane(k,x,1.7,1.4,1.1,0xffffff);},
    west(k){windowPane(k,0,1.7,1.3,1,0xffffff);picture(k,2,1.7,.8,.6,0xf0e2c4,tint);},
    east(k){windowPane(k,0,1.7,1.3,1,0xffffff);picture(k,-2,1.7,.9,.6,0xbcd0d6,tint);}},'south',kind.walls);
}

/** Classroom furniture by kind: the plan and the wall look stay in interiors.ts. */
export function classFurniture(k:Kit,kind:'school'|'university'|'police'|'jobs',seat:number,trim:number,look:RoomLook) {
  const desk=kind==='school'||kind==='jobs'?'class_desk_a':'class_desk_b', chair=kind==='university'?'office_chair_a':kind==='jobs'?'school_chair_b':'school_chair_a';
  for(const [i,{x,z}] of classDesks.entries()) {put(k,desk,x,z,0,1,trim);const s=classSeats[i];put(k,chair,s.x,s.z,Math.PI,1,seat);}
  const [teacher,left]=classDecor;
  put(k,'teacher_desk',teacher.x,teacher.z,0,[teacher.w/2.2,1,teacher.d/.8],trim);
  put(k,'bookshelf',left.x,left.z,0,[left.w/.9,1,left.d/2.2],trim);
  plantAt(k,-5,4.4,look.tint,1.1);plantAt(k,5,4.4,look.tint+1,1.1);plantAt(k,5,-.6,look.tint+2,.9);
}
