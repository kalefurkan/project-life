import * as T from 'three';
import {workRooms,type Look} from '@life/world-system';
import type {WorkZone} from '@life/shared';
import {Kit,type Pattern} from './kit';
import {room,chair,plant,picture,windowPane,type Room} from './interiors';
import {car,crate,fence,tree} from './props';
import {setReady,workKinds,type PhotoKind} from './photo-props';
import {vehicle as setVehicle} from './city/machines';

/** Lying cylinders are given by their middle, or by their left end when turned along x. */
class Tools extends Kit {
  override cyl(color:number,x:number,y:number,z:number,r:number,h:number,{lay,...o}:NonNullable<Parameters<Kit['cyl']>[6]>&{lay?:number}={}) {
    return lay?super.cyl(color,o.rz&&o.rz<0?x+h/2:x,y-h/2,z,r,h,o):super.cyl(color,x,y,z,r,h,o);
  }
}
const wood=0xb58a5e, steel=0x8d9ba3, dark=0x2a3238, white=0xf4f2ec;
const legs=(k:Kit,w:number,d:number,h:number,c=0x4a545b)=>{for(const x of [-1,1]) for(const z of [-1,1]) k.block(c,x*(w/2-.08),0,z*(d/2-.08),.06,h,.06);};
const top=(k:Kit,w:number,d:number,c=wood)=>{legs(k,w,d,.72);k.block(c,0,.72,0,w,.06,d,{bevel:.02,pat:'planks'});};
const cabinet=(k:Kit,w:number,d:number,c:number,lid=0xe9e4da)=>{k.block(c,0,0,0,w,.84,d,{bevel:.03}).block(lid,0,.84,0,w+.06,.06,d+.05);};
const screen=(k:Kit,x=0)=>{k.box(dark,x,1.05,-.16,.6,.4,.04).box(0x8fc3dd,x,1.05,-.135,.54,.34,.02,{pat:'screen'}).block(dark,x,.78,-.16,.08,.1,.08).block(dark,x,.78,.12,.5,.03,.18);};
const board=(k:Kit,w:number,c:number)=>{k.block(0x6b5a4b,0,.2,0,w,1.6,.1).box(c,0,1.1,.07,w-.16,1.3,.04);};
const rack=(k:Kit,w:number,d:number,colors:number[],h=1.8)=>{for(const x of [-1,1]) k.block(steel,x*(w/2-.04),0,0,.07,h,d);for(let l=0;l<3;l++) {k.block(steel,0,.14+l*.56,0,w,.05,d);for(let i=0;i<6;i++) k.block(colors[(i+l)%colors.length],-w/2+.26+i*(w-.4)/5.4,.19+l*.56,0,.24,.3+(i%3)*.05,d*.7,{bevel:.02});}};
const vehicle=(k:Kit,color:number,kind?:string)=>car(k,color,kind);
const colors=[0xd8503f,0xe9a93b,0x4f9a63,0x3f7fb0,0x8c5a9e];

/** One drawing per piece of work furniture, centred on its place. */
const draw:Record<string,(k:Tools,kind?:string)=>void>={
  table(k){top(k,1.6,1.1);for(const x of [-.4,.4]) k.cyl(white,x,.78,0,.17,.03,{seg:16}).cyl(0xe58a3a,x,.8,0,.1,.04,{seg:12});chair(k,0,-.85,0,0xb4543f);},
  counter(k){cabinet(k,2,.8,0x4d6a63);k.block(dark,-.5,.9,0,.42,.26,.34,{bevel:.04}).block(0xe9a93b,.5,.9,.1,.3,.06,.4);},
  desk(k){top(k,1.8,.8);k.block(white,-.2,.78,.08,.3,.02,.4).block(0x3f7fb0,.5,.78,0,.34,.12,.3).cyl(0xe9a93b,-.6,.78,-.1,.06,.16);chair(k,0,-.6,0,0x3a5068);},
  computer(k){top(k,1.8,.8,0xdfe3e2);screen(k);k.block(white,.6,.78,.1,.28,.02,.36);},
  shelf(k){rack(k,2.2,.6,colors);},
  sink(k){cabinet(k,1.8,.7,0x9fb3b8,0xc6d0d4);k.ball(0x7d8b91,0,.88,0,.36,.08,.24).cyl(0xc6d0d4,0,.9,-.24,.03,.34);for(let i=0;i<4;i++) k.cyl(white,.6,.9+i*.03,0,.15,.02,{seg:14});},
  stove(k){cabinet(k,1.8,.8,0x3a4046,0x22262a);for(const x of [-.5,.5]) {k.cyl(0x8a3a2a,x,.9,0,.22,.02,{seg:16}).cyl(steel,x,.92,0,.2,.2,{seg:16});}k.block(steel,0,2,-.1,1.8,.3,.8,{bevel:.06});},
  floor(k){k.block(0xe9c34a,0,0,0,.7,.02,.7).block(0x3a4046,0,.01,0,.56,.02,.56);},
  coffee(k){cabinet(k,2,.8,0x6b4a33);k.block(steel,-.4,.9,0,.8,.5,.5,{bevel:.05}).block(dark,-.4,1.1,.26,.5,.1,.06);for(let i=0;i<4;i++) k.cyl(white,.3+i*.17,.9,.1,.06,.1);},
  pastry(k){cabinet(k,2,.8,0x8d6a48);k.box(0xcfe6ea,0,1.15,0,1.9,.5,.7,{pat:'glass'});for(let i=0;i<5;i++) k.ball(0xd9a45a,-.7+i*.35,.96,.05,.13,.08,.13);},
  parcels(k){top(k,1.8,1.2);crate(k,-.4,.78,0,.55);crate(k,.4,.78,.1,.45);},
  van(k){k.block(0xe9e4da,-.3,.35,0,2.5,1.6,1.5,{bevel:.1}).block(0xe9e4da,1.15,.35,0,.9,.8,1.5,{bevel:.1}).box(0x3b5563,.95,1.4,0,.5,.5,1.36,{pat:'glass'}).box(0xe9a93b,-.4,1.1,0,2.2,.3,1.53);for(const x of [-.95,1]) for(const z of [-.72,.72]) k.cyl(dark,x,.32,z,.32,.2,{lay:1,rx:Math.PI/2,seg:16});crate(k,-1.7,0,.2,.4);},
  truck(k){vehicle(k,0xdd9a35,'truck');},
  bed(k){k.block(steel,0,.2,0,1.3,.14,2.05).box(white,0,.45,0,1.24,.24,2,{bevel:.08}).box(0x8fbfc9,0,.54,.35,1.28,.12,1.2,{bevel:.05}).box(white,0,.62,-.75,.8,.16,.4,{bevel:.07}).box(steel,0,.7,-1.02,1.3,.6,.06);},
  luggage(k){k.block(0xc49a4a,0,.1,0,1.5,.06,.9);for(const [x,c] of [[-.4,0x7a2f3d],[.05,0x2f7f78],[.5,0x3f7fb0]] as const) k.block(c,x,.16,0,.36,.7,.5,{bevel:.06});k.cyl(0xc49a4a,-.72,.1,-.4,.03,1.4).cyl(0xc49a4a,.72,.1,-.4,.03,1.4);},
  keys(k){board(k,1.6,0xe9dcc0);for(let i=0;i<8;i++) k.box(0xc49a4a,-.5+i%4*.33,1.4-Math.floor(i/4)*.45,.11,.08,.2,.03);},
  gate(k){for(const x of [-.9,.9]) k.block(steel,x,0,0,.14,2.1,.36);k.block(steel,0,2,0,2,.16,.36).box(0x4f9a63,0,2.08,.2,.4,.08,.03,{pat:'lamp'});},
  safe(k){k.block(0x566169,0,0,0,1.8,1.7,.9,{bevel:.06,pat:'metal'}).cyl(0xc49a4a,0,.9,.46,.3,.08,{lay:1,rx:Math.PI/2,seg:20}).box(dark,.6,1,.46,.2,.3,.05);},
  meeting(k){top(k,2.4,1.3,0x8d6a48);for(const x of [-.8,0,.8]) {k.block(white,x,.78,.2,.26,.02,.34);chair(k,x,-.95,0,0x3a5068);}},
  car(k){vehicle(k,0x2f6f9f);},
  lift(k){for(const x of [-1.1,1.1]) k.block(0xe0b84a,x,0,-.95,.2,2,.16);k.block(steel,0,0,0,3.2,.5,.5);k.at(0,.5,0,0,()=>vehicle(k,0xc4453c));},
  tyres(k){for(const [x,n] of [[-.55,4],[.1,3],[.65,2]] as const) for(let i=0;i<n;i++) k.cyl(dark,x,i*.22,0,.32,.2,{seg:18}).cyl(steel,x,i*.22+.01,0,.16,.2,{seg:12});},
  panel(k){k.block(0x9aa6a0,0,0,0,1.4,1.9,.5,{bevel:.04,pat:'metal'});for(let i=0;i<6;i++) k.box([0x4f9a63,0xd8503f,0xe9a93b][i%3],-.4+i%3*.4,1.45-Math.floor(i/3)*.4,.27,.16,.16,.04,{pat:'lamp'});k.box(0xe9c34a,0,.55,.27,.3,.26,.03);},
  bench(k){top(k,2,.9,0xa87648);k.block(0x9c4c3b,-.6,.78,0,.4,.22,.3).box(steel,.2,.82,.1,.5,.06,.1).box(0x7a5a3a,.6,.82,-.1,.1,.06,.5).block(steel,0,.2,0,1.8,.06,.7);},
  pipes(k){k.block(0xc9d6d4,0,0,-.26,1.8,1.7,.12,{pat:'check'});for(const [y,c] of [[.5,0xb86b4b],[.9,0x3f7fb0],[1.3,steel]] as const) k.cyl(c,-.85,y,-.1,.06,1.7,{lay:1,rz:-Math.PI/2,seg:10});k.cyl(0xd8503f,.2,.9,.02,.16,.05,{lay:1,rx:Math.PI/2,seg:14});},
  saw(k){cabinet(k,1.8,.9,0x566169,steel);k.cyl(0xe2e6e8,0,1.02,0,.3,.03,{lay:1,rx:Math.PI/2,seg:24}).block(wood,-.4,.9,.2,1,.06,.2,{pat:'planks'});},
  paint(k){board(k,2.2,0xe9dcc0);k.box(0x3f9a8a,-.4,1.1,.1,.9,1.2,.02);for(const [x,c] of [[.4,0xd8503f],[.7,0x3f7fb0],[1,0xe9a93b]] as const) k.cyl(c,x-.1,0,.35,.12,.26);},
  weld(k){cabinet(k,1.8,.9,0x4a545b,0x70797f);k.block(0xd86a2a,.5,.9,0,.5,.4,.4,{bevel:.05}).box(steel,-.3,1.1,0,.6,.06,.06).box(steel,-.3,1,0,.06,.4,.06).ball(0xffd98a,-.3,1.14,.04,.06);},
  hvac(k){k.block(0xe2e6e4,0,0,0,2,2,.14);k.block(white,0,1.4,.14,1.3,.4,.24,{bevel:.06}).box(dark,0,1.46,.28,1.1,.05,.02).cyl(0xb86b4b,.8,.2,.12,.04,1.3);},
  sewing(k){top(k,1.6,.8);k.block(dark,0,.78,0,.5,.1,.24).block(dark,.18,.88,0,.12,.24,.18).block(dark,0,1.08,0,.5,.1,.18).block(0xc05a6b,-.5,.78,0,.4,.04,.6);},
  press(k){k.block(0x3f7f78,0,0,0,2,.9,1.3,{bevel:.05}).block(0x3f7f78,-.7,.9,0,.4,1.1,1.1).block(0x3f7f78,.7,.9,0,.4,1.1,1.1).block(0x2f5f5a,0,1.8,0,2,.4,1.2,{bevel:.05}).block(steel,0,1.1,0,.7,.5,.7).box(0xe9c34a,0,.6,.67,1.6,.1,.02);},
  conveyor(k){k.block(steel,0,.5,0,3,.14,.9).block(dark,0,.64,0,2.96,.05,.7);for(const x of [-1.2,0,1.2]) k.block(steel,x,0,0,.1,.5,.8);for(const x of [-1,-.2,.7]) crate(k,x,.69,0,.4);},
  crates(k){crate(k,-.5,0,0,.95);crate(k,.5,0,0,.95);crate(k,0,.95,0,.7);},
  forklift(k){k.block(0xe9b23a,-.2,.25,0,1.3,.6,1,{bevel:.08}).block(dark,-.4,.85,0,.5,.2,.6);for(const x of [-.6,.3]) for(const z of [-.5,.5]) k.cyl(dark,x,.22,z,.22,.16,{lay:1,rx:Math.PI/2,seg:14});for(const z of [-.3,.3]) k.block(steel,.6,0,z,.1,1.8,.08).block(steel,.9,.1,z,.6,.06,.12);k.block(0xe9b23a,-.2,1.8,0,1.1,.08,.9);for(const z of [-.4,.4]) k.block(dark,-.6,.85,z,.06,.95,.06);},
  dough(k){cabinet(k,2,.9,0xa87648,0xe3c799);k.ball(0xf0dfb8,-.4,.96,0,.28,.14,.22).ball(0xf0dfb8,.2,.94,.1,.2,.1,.18).cyl(wood,.6,.96,-.1,.06,.6,{lay:1,rz:Math.PI/2,seg:10});},
  oven(k){k.block(0xa9573f,0,0,0,2,2,1.1,{pat:'brick'}).box(0xff9a3c,0,.95,.56,.9,.5,.03,{pat:'lamp'}).block(0x3a4046,0,.66,.58,1.2,.06,.16).block(0x6b4a3a,0,2,0,.5,.6,.5);},
  materials(k){for(let i=0;i<4;i++) k.block(0xcfc8b8,-.6,i*.16,0,.8,.15,.5,{bevel:.05});for(let i=0;i<5;i++) k.block(wood,.5,i*.1,-.2,1.1,.09,.3,{pat:'planks'});for(let i=0;i<3;i++) k.block(0xb9573f,.5,i*.2,.4,.9,.19,.4,{pat:'brick'});},
  mixer(k){k.block(0x4a545b,0,0,0,1.4,.2,.9);for(const x of [-.5,.5]) k.block(0x4a545b,x,.2,0,.1,.7,.1);k.cyl(0xe07f2d,-.35,1,0,.5,.8,{rz:-.9,top:.6,seg:18}).cyl(dark,.6,.28,.4,.24,.1,{lay:1,rx:Math.PI/2}).cyl(dark,.6,.28,-.4,.24,.1,{lay:1,rx:Math.PI/2});},
  wall(k){k.block(0xb9573f,-.5,0,0,1.6,1.2,.4,{pat:'brick'}).block(0xb9573f,.6,0,0,1.2,.7,.4,{pat:'brick'}).block(0xb9573f,.9,.7,.0,.4,.2,.3,{pat:'brick'});},
  formwork(k){for(const x of [-.5,.5]) k.block(wood,x,0,0,.08,1.8,1,{pat:'planks'});for(const z of [-.5,.5]) k.block(wood,0,0,z,1,1.8,.08,{pat:'planks'});for(const y of [.4,1,1.6]) k.block(0x7b5a3c,0,y,.56,1.3,.1,.06);},
  plans(k){top(k,1.8,.9,0xe3c799);k.block(0x3f7fb0,0,.78,0,1.1,.02,.7).block(white,0,.8,0,.9,.01,.5).cyl(white,.75,.82,0,.05,.6,{lay:1,rx:Math.PI/2}).ball(0xf0b62f,-.7,.86,0,.16,.12,.18);},
  rebar(k){for(const x of [-.9,.9]) k.block(0x4a545b,x,0,0,.12,.6,.8);for(let i=0;i<7;i++) k.cyl(0x8a5a44,-1.2,.64+(i%2)*.06,-.3+i*.1,.03,2.4,{lay:1,rz:-Math.PI/2,seg:6});},
  excavator(k){for(const z of [-.6,.6]) k.block(dark,-.3,0,z,1.9,.5,.4,{bevel:.18});k.block(0xe9b23a,-.4,.5,0,1.5,.6,1.2,{bevel:.1}).block(0xe9b23a,-.2,1.1,-.3,.7,.7,.6).box(0x7fa9bd,-.2,1.45,-.3,.72,.5,.62,{pat:'glass'});k.box(0xe9b23a,.7,1.5,.2,1.3,.2,.2,{rz:.6}).box(0xe9b23a,1.35,1.2,.2,1.3,.18,.18,{rz:-1}).block(0x4a545b,1.5,.2,.2,.5,.5,.6,{bevel:.1});},
  crane(k){k.block(0x8b857a,0,0,0,1.4,.3,1.4);for(let i=0;i<8;i++) k.block(0xe9b23a,0,.3+i*.6,0,.34,.55,.34);k.block(0xe9b23a,.7,5,0,3.2,.2,.3).block(0x8b857a,-.8,4.8,0,.6,.5,.5).cyl(dark,1.8,2,0,.02,3,{seg:5}).block(0x4a545b,1.8,1.8,0,.3,.3,.3);},
  drawing(k){legs(k,1.8,.9,.8);k.box(white,0,1,0,1.8,.05,1,{rx:.5}).box(0x3f7fb0,-.2,1.04,0,.9,.02,.5,{rx:.5}).block(wood,0,.76,.36,1.8,.06,.1);},
  server(k){k.block(dark,0,0,0,1.6,2,.7,{bevel:.03});for(let i=0;i<7;i++) {k.box(0x3a444b,0,.3+i*.26,.36,1.4,.18,.02);for(let j=0;j<4;j++) k.box([0x4f9a63,0x5fb6d3][j%2],-.5+j*.14,.3+i*.26,.38,.05,.05,.02,{pat:'lamp'});}},
  lectern(k){k.block(0x8d6a48,0,0,0,.9,1.05,.5,{pat:'planks',bevel:.04}).box(0x6b4a33,0,1.14,0,1,.06,.6,{rx:.25}).block(white,0,1.16,0,.4,.02,.3);},
  podium(k){draw.lectern(k);k.cyl(dark,.2,1.15,-.1,.02,.35).ball(dark,.2,1.52,-.1,.05);k.box(0xd8503f,0,.6,.27,.4,.4,.02);},
  court(k){k.block(0x6b4a33,0,0,0,2.8,1.1,.9,{pat:'planks',bevel:.04}).block(0x8d6a48,0,1.1,0,3,.08,1).block(wood,.6,1.18,0,.2,.06,.2).cyl(wood,.6,1.3,0,.07,.2,{lay:1,rz:Math.PI/2}).cyl(0xc49a4a,0,.6,.46,.28,.04,{lay:1,rx:Math.PI/2,seg:20});},
  lab(k){cabinet(k,2,.8,0xe2e8e8);for(const [x,c] of [[-.7,0x5fb6d3],[-.4,0x8fd06a],[-.1,0xd8503f]] as const) k.cyl(c,x,.9,0,.09,.26,{top:.5,pat:'glass'});k.block(dark,.5,.9,0,.3,.08,.34).cyl(dark,.5,.96,-.1,.04,.34).cyl(dark,.5,1.2,.02,.06,.26,{rx:.5});},
  pharmacy(k){rack(k,2.2,.6,[white,0x8fd0c0,0xe58a8a,0xbfd6f0]);k.box(0x4f9a63,0,1.95,0,.3,.1,.1).box(0x4f9a63,0,1.95,0,.1,.3,.1);},
  taxi(k){vehicle(k,0xf2c230,'taxi');},
  bus(k){k.at(0,0,0,0,()=>{k.block(0x3f8f7a,0,.4,0,3.8,1.9,1.7,{bevel:.16}).block(white,0,.85,0,3.83,.2,1.73);for(let i=0;i<3;i++) k.box(0x3b5563,-1.1+i*1.1,1.7,0,.95,.7,1.74,{pat:'glass'});for(const x of [-1.2,1.2]) for(const z of [-.8,.8]) k.cyl(dark,x,.36,z,.36,.2,{lay:1,rx:Math.PI/2,seg:14});});},
  wash(k){board(k,2,0xbfe0ee);k.cyl(0x3f7fb0,.6,.6,.2,.2,.1,{lay:1,rx:Math.PI/2,seg:16}).cyl(0x3a86a8,-.6,0,.4,.2,.34,{top:1.2});},
  train(k){k.block(dark,0,.3,0,4,.3,1.5).block(0xb4412f,0,.6,0,4,1.7,1.7,{bevel:.2}).block(0xf0e4cd,0,1,0,4.03,.2,1.73).box(0x3b5563,1.2,1.75,0,1.3,.6,1.74,{pat:'glass'}).box(0x3b5563,-.8,1.75,0,1.8,.6,1.74,{pat:'glass'});for(const x of [-1.3,-.4,.5,1.4]) for(const z of [-.7,.7]) k.cyl(dark,x,.3,z,.3,.14,{lay:1,rx:Math.PI/2,seg:14});k.block(0x8f999e,0,0,.7,4.6,.08,.1).block(0x8f999e,0,0,-.7,4.6,.08,.1);},
  signal(k){k.cyl(dark,0,0,0,.07,2.6).block(dark,0,2.3,0,.36,.8,.24,{bevel:.04}).ball(0xd8503f,0,2.9,.13,.1).ball(0x4f9a63,0,2.6,.13,.1);},
  track(k){for(let i=0;i<7;i++) k.block(0x5f4a38,-1.5+i*.5,0,0,.22,.05,1.5);for(const z of [-.55,.55]) k.block(0x8f999e,0,.05,z,3.4,.08,.08,{pat:'metal'});},
  plane(k){k.cyl(white,-1.9,1.1,0,.62,3.4,{lay:1,rz:-Math.PI/2,seg:18}).ball(white,1.5,1.1,0,.8,.62,.62).block(0x3f7fb0,-.1,.95,0,1,.1,4.2,{bevel:.04}).block(0x3f7fb0,-1.75,1.5,0,.5,1.1,.1).block(0x3f7fb0,-1.75,1.2,0,.5,.08,1.6).box(0x3b5563,1.65,1.35,0,.5,.25,.7,{pat:'glass'});for(let i=0;i<5;i++) k.box(0x3b5563,-1.2+i*.5,1.3,.6,.2,.2,.06,{pat:'glass'});for(const [x,z] of [[1.2,0],[-.4,.5],[-.4,-.5]]) k.cyl(dark,x,.2,z,.2,.14,{lay:1,rx:Math.PI/2}).cyl(steel,x,.2,z,.04,.5);},
  ship(k){k.block(0x27517a,0,0,0,3.8,1,1.8,{bevel:.3}).block(0xb4412f,0,0,0,3.6,.3,1.7,{bevel:.12}).block(0xc79a68,0,1,0,3.4,.06,1.5,{pat:'planks'}).block(white,-.8,1.06,0,1.2,1,1.1,{bevel:.06}).box(0x3b5563,-.8,1.7,0,1.23,.4,1.13,{pat:'glass'}).cyl(0xb4412f,-.9,2.06,0,.2,.5).cyl(wood,1,1.06,0,.05,2);},
  boat(k){k.block(0x3f9a8a,0,0,0,3,.6,1.2,{bevel:.28}).block(0xc79a68,0,.55,0,2.5,.06,.8,{pat:'planks'}).cyl(wood,.4,.6,0,.04,1.8).box(0xe9dcc0,.75,1.4,0,.7,1.2,.03).block(white,-.8,.6,0,.6,.5,.6,{bevel:.05});},
  containers(k){k.block(0xb4412f,0,0,0,2.4,1.1,1.2,{pat:'sheet'}).block(0x3f7fb0,-.1,1.1,0,2.2,1,1.2,{pat:'sheet'});},
  field(k){k.block(0x6b4a2f,0,-.01,0,3.4,.04,2.4,{pat:'soil'});for(let i=0;i<5;i++) for(let j=0;j<3;j++) if(j!==1) k.ball(0x5f9c53,-1.3+i*.65,.14,-.8+j*.8,.16,.18,.16,{pat:'leaves'});},
  seedlings(k){top(k,2.2,.9);for(let i=0;i<8;i++) k.cyl(0xb86b4b,-.8+i%4*.52,.78,-.2+Math.floor(i/4)*.4,.1,.14,{top:1.2}).ball(0x5f9c53,-.8+i%4*.52,1.02,-.2+Math.floor(i/4)*.4,.14,.16,.14,{pat:'leaves'});},
  tractor(k){k.block(0xc4453c,.4,.5,0,1.2,.5,.7,{bevel:.08}).block(0xc4453c,-.5,.5,0,.8,.4,1).block(dark,-.5,1.9,0,1,.08,1);for(const x of [-.9,-.1]) for(const z of [-.4,.4]) k.block(dark,x,.9,z,.06,1,.06);for(const z of [-.6,.6]) k.cyl(dark,-.6,.6,z,.6,.3,{lay:1,rx:Math.PI/2,seg:18}).cyl(0xe9c34a,-.6,.6,z,.28,.32,{lay:1,rx:Math.PI/2}).cyl(dark,.8,.32,z*.8,.32,.22,{lay:1,rx:Math.PI/2,seg:16});k.cyl(dark,.5,1,0,.05,.7);},
  animals(k){for(const [x,z,c] of [[-.6,-.2,0xf2efe6],[.6,.2,0x8a5a3c]] as const) {k.box(c,x,.75,z,1,.5,.5,{bevel:.14}).box(c,x+.6,.95,z,.36,.34,.3,{bevel:.1}).box(0xe0a9a0,x+.78,.88,z,.08,.2,.24);for(const a of [-.35,.35]) for(const b of [-.16,.16]) k.block(c,x+a,0,z+b,.12,.55,.12);k.box(dark,x-.1,.86,z+.22,.4,.26,.12,{bevel:.05});}fence(k,0,-.7,2.2,'x');},
  lamp(k){rack(k,1.6,.5,[0xf0b62f,0xe9c34a]);},
  seam(k){for(let i=0;i<9;i++) k.ball([0x3a3d40,0x2c2f33,0x4d5054][i%3],-1+i%5*.5,.4+Math.floor(i/5)*.7,-.1,.5,.5,.4);for(let i=0;i<4;i++) k.ball(0x8fd0e0,-.7+i*.45,.7+(i%2)*.4,.28,.09);},
  cart(k){for(const z of [-.45,.45]) k.block(0x8f999e,0,0,z,2.6,.08,.08);k.block(0x566169,0,.4,0,1.5,.7,1,{bevel:.06,pat:'metal'});for(const x of [-.5,.5]) for(const z of [-.45,.45]) k.cyl(dark,x,.24,z,.2,.1,{lay:1,rx:Math.PI/2});for(let i=0;i<6;i++) k.ball(0x2c2f33,-.5+i*.2,1.1,(i%2)*.4-.2,.24);},
  timber(k){for(let i=0;i<6;i++) k.cyl(0x8d6a48,-1.1,.12+Math.floor(i/3)*.24,-.26+i%3*.26,.12,2.2,{lay:1,rz:-Math.PI/2,seg:10});},
  tools(k){rack(k,2.2,.6,[0xd8503f,0x566169,0xe9a93b]);},
  planter(k){k.block(0x8d6a48,0,0,0,2,.5,.9,{pat:'planks'}).block(0x4d3d2e,0,.46,0,1.8,.06,.7,{pat:'soil'});for(let i=0;i<8;i++) k.ball(colors[i%5],-.8+i%4*.52,.72,-.18+Math.floor(i/4)*.36,.12).cyl(0x437a44,-.8+i%4*.52,.5,-.18+Math.floor(i/4)*.36,.02,.2);},
  radio(k){top(k,1.6,.8);k.block(dark,0,.78,0,.8,.4,.3,{bevel:.04}).box(0x8fd06a,-.15,1.02,.16,.3,.14,.02,{pat:'lamp'}).cyl(steel,.34,1.18,-.1,.015,.6);chair(k,0,-.6,0,0x3a5068);},
  patrol(k){vehicle(k,0xf2f4f6,'police');},
  flag(k){k.cyl(steel,0,0,0,.05,4).box(0xc8322f,.62,3.6,0,1.2,.75,.03,{pat:'flag'});},
  course(k){for(const x of [-1.1,0,1.1]) k.block(wood,x,0,0,.14,1.2,.14);k.block(wood,0,1.1,0,2.5,.12,.12,{pat:'planks'}).block(wood,0,.6,0,2.5,.12,.12,{pat:'planks'});},
  map(k){board(k,2,0xbcd69a);k.box(0xe9dcc0,-.3,1.2,.1,.5,.3,.02).box(0x5fb6d3,.5,.9,.1,.4,.4,.02).box(0xd8503f,.1,1.3,.1,.1,.1,.02);},
  engine(k){vehicle(k,0xc4352f,'truck');k.box(steel,-.7,2.35,0,2.8,.1,.5);},
  hose(k){k.cyl(0xd8503f,0,.6,0,.45,.3,{lay:1,rx:Math.PI/2,seg:22}).cyl(0xe9dcc0,0,.6,.02,.36,.34,{lay:1,rx:Math.PI/2,seg:22}).block(steel,0,0,-.2,.2,1.1,.12).cyl(0x3f7fb0,.5,0,.1,.16,.8);},
  ladder(k){for(const x of [-.3,.3]) k.box(0xc9a06a,x,1.2,0,.07,2.5,.07,{rx:-.18});for(let i=0;i<7;i++) k.box(0xc9a06a,0,.25+i*.32,.14-i*.06+.08,.6,.05,.05);},
};
const looks:Record<Look,{floor:{color:number;pat:Pattern};wall:number;trim:number;pattern?:Pattern}>={
  shop:{floor:{color:0xb98a5c,pat:'planks'},wall:0xf0e2cc,trim:0x8a5a3a},kitchen:{floor:{color:0xc9cfcc,pat:'check'},wall:0xf3efe2,trim:0xb4543f},
  office:{floor:{color:0x8796a3,pat:'carpet'},wall:0xe6ebee,trim:0x3f6fa8},clinic:{floor:{color:0xcfdcdc,pat:'check'},wall:0xeef5f4,trim:0x4fa39a},
  hall:{floor:{color:0xa9825c,pat:'parquet'},wall:0xeee6d8,trim:0x6b4a33},garage:{floor:{color:0x8d949a,pat:'slabs'},wall:0xcfd4d3,trim:0x566169,pattern:'sheet'},
  yard:{floor:{color:0xb3a68e,pat:'slabs'},wall:0,trim:0},mine:{floor:{color:0x5a5148,pat:'soil'},wall:0x5e574f,trim:0x7b5a3c,pattern:'stone'},
};
const stationSigns:Partial<Record<string,string>>={
  counter:'Servis',stove:'Sıcak hazırlık',coffee:'Kahve',oven:'Fırın',lab:'Laboratuvar',
  pharmacy:'İlaç dolabı',safe:'Kasa',server:'Sunucu',press:'Pres',conveyor:'Üretim hattı',
  sewing:'Dikim',lift:'Araç servisi',parcels:'Paket hazırlık',radio:'Telsiz',podium:'Kürsü',
  meeting:'Toplantı',sink:'Yıkama',
};
const stationColors:Record<Look,number>={
  shop:0xc58c51,kitchen:0xbd594e,office:0x527aab,clinic:0x52b9a9,
  hall:0xa98455,garage:0xd4a13f,yard:0xe2ad4b,mine:0xb79962,
};
/** The furniture determines the work area; coloured flooring and plates identify its use. */
function markWorkArea(k:Tools,look:Look,kind:string) {
  const label=stationSigns[kind];
  if(!label) return;
  const color=stationColors[look];
  k.flat(color,0,.014,0,2.8,2.1,{pat:look==='office'||look==='hall'?'carpet':'slabs'});
  if(look==='garage') for(const x of [-1.37,1.37]) k.flat(0xf2d477,x,.017,0,.09,2.16,{pat:'flat'});
  if(look==='clinic'&&kind==='bed') k.flat(0xe9f6e8,.85,.017,0,.1,2.16,{pat:'flat'});
  k.sign(label,0,.06,.94,1.28,.22,'#303943','#fff1d6',{rx:-Math.PI/2});
}

function dressStation(k:Tools,zone:WorkZone,look:Look,kind:string) {
  if(look==='clinic'&&kind==='bed') {
    // The pleated privacy curtain follows the bed's rear edge.
    for(let i=0;i<7;i++) k.block(i%2?0xc8e6df:0x91c5bc,(i-3)*.145,0,-.91,.135,1.63,.063);
    k.box(0x426c76,0,1.67,-.91,1.12,.065,.065);
  }
  if(zone==='w_plaza'&&(kind==='computer'||kind==='desk'||kind==='drawing')) {
    // Low partitions sit above the desk and leave the standing area open.
    k.block(0x425776,0,.78,-.36,1.58,.69,.08).box(0x8ca6bf,0,1.45,-.36,1.58,.07,.095);
    for(const x of [-.77,.77]) k.block(0x425776,x,.78,-.16,.08,.44,.48);
  }
  if(zone==='w_bank'&&kind==='counter') {
    for(const x of [-.78,.78]) k.block(0x397679,x,.87,.18,.065,.82,.07);
    k.box(0x79bac7,0,1.52,.18,1.6,.38,.045,{pat:'glass'});
    k.box(0x356977,0,1.73,.18,1.66,.055,.065);
  }
}

/** Phase 3: the Blender work set; vehicles come from the vehicle set. */
const onWheels:Record<string,[string,number]>={truck:['truck',0xdd9a35],car:['car',0x2f6f9f],taxi:['taxi',0xf2c230],patrol:['police',0xf2f4f6],engine:['fire',0xc4352f]};
function drawSet(k:Tools,kind:string) {
  const ride=onWheels[kind];
  if(ride) {setVehicle(k,ride[1],ride[0]);return;}
  if((workKinds as readonly string[]).includes(kind)) k.model(('wk_'+kind) as PhotoKind,0,0);
  else draw[kind](k);
  if(kind==='lift') k.at(0,.5,0,0,()=>setVehicle(k,0xc4453c,'car'));
}
/** Builds a work room from its data: the same list the server uses for walls and places. */
export function workRoom(zone:WorkZone):Room {
  const {name,edge,look,spots}=workRooms[zone], style=looks[look], w=edge.x*2, d=edge.z*2;
  const fill=(k:Tools)=>{for(const {kind,at} of Object.values(spots)) k.at(at.x,0,at.z,0,()=>{markWorkArea(k,look,kind);(setReady?drawSet:draw[kind])(k,kind);dressStation(k,zone,look,kind);});};
  if(look==='yard') {
    const k=new Tools();
    k.flat(0x7fa556,0,-.04,0,70,64,{pat:'grass'}).flat(style.floor.color,0,.02,0,w,d,{pat:style.floor.pat});
    if(zone==='w_port') k.flat(0x3f8fb5,0,0,-edge.z-9,70,18,{pat:'water'});
    if(zone==='w_airport'||zone==='w_rail') k.flat(0x7b7f82,0,0,-edge.z-5,70,7,{pat:'asphalt'});
    fence(k,0,-edge.z-.2,w,'x');fence(k,-edge.x-.2,0,d,'z');fence(k,edge.x+.2,0,d,'z');
    for(const s of [-1,1]) fence(k,s*(edge.x/2+.6),edge.z+.2,edge.x-1.2,'x');
    k.cyl(dark,2,0,edge.z-.2,.06,2.4).sign(name,2,2.2,edge.z-.12,2.4,.44,'#33463f');
    for(let i=0;i<22;i++) {const a=i*2.4,r=edge.x+4+(i%5)*3,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(z)>edge.z+2&&(z>0||zone!=='w_port'&&zone!=='w_airport'&&zone!=='w_rail')||Math.abs(x)>edge.x+2&&Math.abs(z)<edge.z) tree(k,x,z,i);}
    if(zone==='w_site') {
      k.flat(0x4e9e98,0,.023,0,w-.3,d-.3,{pat:'slabs'}).flat(0xd1aa72,0,.029,0,w-2,d-2,{pat:'soil'});
      for(const side of [-1,1]) {
        k.flat(0xffd16d,side*(edge.x-1.1),.035,0,.12,d-2,{pat:'flat'});
        k.flat(0xf2dfae,0,.035,side*(edge.z-1.1),w-2,.12,{pat:'flat'});
      }
    }
    fill(k);
    const group=new T.Group();group.add(k.build());
    return {group,size:[w,d],outdoor:true,face(){/* open air */}};
  }
  const tools=new Tools(60);
  return room(w,d,style.floor,style.wall,style.trim,3,()=>{
    if(zone==='w_restaurant') {
      tools.flat(0xb57551,0,.008,edge.z*.45,w-.4,edge.z*1.03,{pat:'parquet'});
      tools.flat(0xe2b477,0,.011,-edge.z*.065,w-.42,.13,{pat:'flat'});
    }
    if(zone==='w_bank') tools.flat(0xd1c2a1,0,.008,edge.z*.36,2.1,edge.z*1.22,{pat:'slabs'});
    fill(tools);
    if(look!=='mine') {
      if(setReady) for(const [i,x] of [-edge.x+.4,edge.x-.4].entries()) tools.model((['in_plant_a','in_plant_b','in_plant_c'] as const)[(name.length+i)%3],x,edge.z-.5,i,0,1,[0xb86b4b,0xe8e4da,0x2a2f33][(name.length+i)%3]);
      else {plant(tools,-edge.x+.4,edge.z-.5,1);plant(tools,edge.x-.4,edge.z-.5,1);}
    }
  },look==='mine'?{}:{
    north(k){k.sign(name,0,2.62,.2,4,.42,'#'+style.trim.toString(16).padStart(6,'0'));for(const x of [-4.8,4.8]) windowPane(k,x,1.8,1.6,1.1,0xffffff);},
    west(k){for(const x of [-edge.z/2,edge.z/2]) windowPane(k,x,1.8,1.6,1.1,0xffffff);},
    east(k,length){
      const accent=stationColors[look];
      k.block(accent,0,.92,.13,length-.32,.17,.085);
      if(look==='hall'||look==='office') {
        picture(k,-1.6,1.8,1.1,.8,0xbcd0d6,style.trim);
        picture(k,1.6,1.8,.8,1,0xf0e2c4,style.trim);
      } else if(look==='clinic') {
        k.box(0xfff8ef,0,1.85,.16,1.13,.86,.06)
          .box(accent,0,1.85,.21,.46,.15,.03).box(accent,0,1.85,.21,.15,.46,.038);
      } else if(look==='garage') {
        k.sign('Çalışma alanı',0,1.9,.2,2,.35,'#46505b');
      }
    },
  },'south',style.pattern,tools);
}
