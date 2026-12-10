import * as T from 'three';
import {Kit} from '../kit';
import {car} from '../props';
import {setReady,vehicleKinds} from '../photo-props';

/** Planes, ships, trains and heavy machines of the city package. They look along +x unless the comment says otherwise. */
const dark=0x22292e, glass=0x3b5563, white=0xf4f5f3, steel=0x9aa7ad;
const lying=(k:Kit,c:number,x:number,y:number,z:number,r:number,length:number,o:Parameters<Kit['cyl']>[6]={})=>k.cyl(c,x,y-length/2,z,r,length,{rz:Math.PI/2,seg:18,...o});
export function airliner(k:Kit,color:number,s=1) {
  const p=(n:number)=>n*s;
  lying(k,white,0,p(2),0,p(1.05),p(9.4)).ball(white,p(4.7),p(2),0,p(1.5),p(1.05),p(1.05),{fine:true}).cyl(white,p(-5.6),p(2.15)-p(1.1),0,p(1.05),p(2.2),{rz:Math.PI/2,top:.25,seg:18});
  k.box(glass,p(5.35),p(2.35),0,p(.8),p(.4),p(1.1),{pat:'glass',rz:-.35});
  for(const z of [-1,1]) {for(let i=0;i<14;i++) k.box(glass,p(3.6)-i*p(.55),p(2.25),z*p(1.02),p(.26),p(.26),p(.06),{bevel:0});k.box(color,0,p(1.75),z*p(1.03),p(9),p(.16),p(.06));
    // Swept wing, engine and tail plane on each side.
    k.box(0xdfe4e6,p(-.6),p(1.6),z*p(3.2),p(2.1),p(.16),p(5),{ry:z*.42});lying(k,color,p(.5),p(1),z*p(2.4),p(.48),p(1.6)).cyl(dark,p(1.31),p(1)-p(.03),z*p(2.4),p(.38),p(.06),{rz:Math.PI/2,seg:16});
    k.box(0xdfe4e6,p(-5.6),p(2.5),z*p(1.2),p(1.1),p(.12),p(2.2),{ry:z*.4});k.block(color,p(-1.7),p(1.6),z*p(5.4),p(.8),p(.7),p(.08));
    k.cyl(dark,p(-.9),p(.32)-p(.12),z*p(.9),p(.34),p(.24),{rx:Math.PI/2,seg:12});k.block(steel,p(-.9),p(.4),z*p(.9),p(.14),p(1),p(.14));}
  k.box(color,p(-5.8),p(3.9),0,p(1.5),p(2.6),p(.16),{rz:.35});k.block(steel,p(3.6),p(.3),0,p(.14),p(1),p(.14)).cyl(dark,p(3.6),p(.28)-p(.1),0,p(.28),p(.2),{rx:Math.PI/2,seg:12});
}
export function propplane(k:Kit,color:number) {
  lying(k,color,0,1.2,0,.5,3.2).ball(color,1.6,1.2,0,.6,.5,.5).cyl(color,-2.2,1.3-.6,0,.5,1.2,{rz:Math.PI/2,top:.3}).box(glass,.5,1.7,0,1.2,.5,.8,{pat:'glass',bevel:.15}).box(white,.4,1.95,0,1.1,.1,7).box(white,-2.6,1.4,0,.6,.08,2.2).box(color,-2.6,1.9,0,.6,1,.1);
  for(const z of [-.7,.7]) k.cyl(dark,.6,.25-.08,z,.26,.16,{rx:Math.PI/2}).block(steel,.6,.3,z,.08,.7,.08);k.cyl(dark,-2.4,.15-.06,0,.15,.12,{rx:Math.PI/2}).box(dark,2.25,1.2,0,.05,1.9,.14);
}
export function helicopter(k:Kit,color:number) {
  k.ball(color,.4,1.3,0,1.3,.85,.85,{fine:true}).box(glass,1.1,1.45,0,.7,.7,1.2,{pat:'glass',bevel:.2}).box(color,-1.9,1.5,0,2.8,.3,.3).box(color,-3.2,1.9,0,.5,.9,.1).block(steel,.2,2,0,.2,.5,.2);
  for(const z of [-.7,.7]) k.box(dark,.2,.16,z,2.6,.1,.1).block(steel,.8,.2,z,.08,.6,.08).block(steel,-.4,.2,z,.08,.6,.08);
}
export function cargoship(k:Kit,length:number,color=0x8f3f35,tank=false) {
  const l=length;
  k.block(color,-l*.04,-.6,0,l*.84,2.6,6,{bevel:.2}).cyl(color,l*.38,-.6,0,3.02,2.6,{seg:24}).block(0x2f3b44,-l*.04,1.95,0,l*.84,.14,5.6).block(white,-l*.4,2,0,l*.09,4.6,4.6,{bevel:.1});
  for(const y of [3.4,4.8]) k.box(glass,-l*.4+l*.046,y,0,.1,.6,4,{pat:'glass'});k.block(0xd3542f,-l*.43,6.6,0,l*.03,1.6,1.4).cyl(steel,l*.34,2,0,.1,3.4,{seg:6}).block(white,-l*.4,6.6,0,l*.1,.3,5.4);
  if(tank) for(let i=0;i<3;i++) k.ball(0xcfd6d9,-l*.2+i*l*.2,2.1,0,2.1,1.5,2.1,{fine:true});
  else {const n=Math.floor(l*.6/4.4);for(let i=0;i<n;i++) for(let r=0;r<2;r++) for(let y=0;y<1+(i*3+r)%3;y++) container(k,-l*.28+i*4.4,2.1+y*1.5,r*2.2-1.1,[0xc4453c,0x2f6f9f,0xe0a23a,0x4f8f68,0x8c5a9e][(i+r*2+y)%5]);}
}
export function container(k:Kit,x:number,y:number,z:number,color:number) {k.block(color,x,y,z,4,1.45,1.7,{pat:'sheet',bevel:.02});for(const e of [-2,2]) k.block(0x2a3238,x+e,y,z,.08,1.46,1.72,{bevel:0});}
/** Boats look along +z. */
export function yacht(k:Kit,color=0x2f6f9f) {k.block(white,0,-.3,-.4,1.8,1,3.6,{bevel:.2}).cyl(white,0,-.3,1.2,.9,1,{seg:16}).box(color,0,.35,-.4,1.84,.14,3.5).block(0xc9a06a,0,.7,-.4,1.5,.06,3.2,{pat:'planks'}).block(white,0,.7,-.8,1.1,.6,1.4,{bevel:.12}).box(glass,0,1,-.1,.9,.3,.1,{pat:'glass'}).cyl(0xd8dde0,0,.7,.3,.06,6.6,{seg:8}).box(0xd8dde0,0,1.6,-.7,.06,.06,2).box(0xf6f1e4,0,4,-.35,.03,4.4,.9,{rx:-.2});}
export function fishboat(k:Kit,color:number) {k.block(color,0,-.3,-.4,1.8,1.1,3.6,{bevel:.2}).cyl(color,0,-.3,1.3,.9,1.1,{seg:16}).box(white,0,.75,-.2,1.9,.12,3.9).block(white,0,.8,-1,1.2,1.3,1.1,{bevel:.06}).box(glass,0,1.65,-.42,.9,.4,.06,{pat:'glass'}).cyl(0x9a6a3f,0,.8,.9,.06,2.6,{seg:6}).box(0x9a6a3f,0,2.6,.2,.05,.05,1.6,{rx:.4});for(let i=0;i<4;i++) k.ball(0xe88a3a,-.5+i*.34,.95,.8+(i%2)*.3,.16);}
export function trainCar(k:Kit,engine:boolean,color=0x9d2f3a) {
  k.block(dark,0,.5,0,8.4,.4,1.9).block(color,0,.8,0,8.6,1.5,2.1,{bevel:.12,pat:'paint'}).block(0xf0e4cd,0,1.55,0,8.62,.75,2.12,{bevel:.1}).block(0x59626a,0,2.3,0,8.3,.35,1.9,{bevel:.14});
  for(let i=0;i<6;i++) k.box(glass,-3.2+i*1.28,1.9,0,.95,.55,2.16,{pat:'glass'});if(engine) k.box(glass,4.28,1.9,0,.12,.6,1.6,{pat:'glass'}).box(0xfff3cf,4.32,1.1,0,.06,.24,1.5,{pat:'lamp'});
  for(const x of [-3,-2,2,3]) for(const z of [-.72,.72]) k.cyl(dark,x,.42-.07,z,.38,.14,{rx:Math.PI/2,seg:14});
}
export function tractor(k:Kit,color=0x3f8f4a) {k.block(color,.5,.7,0,1.8,.7,.9,{bevel:.1,pat:'paint'}).block(color,-.8,.6,0,1,.8,1.2,{bevel:.1,pat:'paint'}).block(glass,-.7,1.4,0,1.1,.9,1.1,{pat:'glass'}).block(color,-.7,2.3,0,1.3,.12,1.3).cyl(dark,.9,1.4,.3,.06,.9,{seg:6});for(const z of [-.75,.75]) {k.cyl(dark,-.9,.75-.2,z,.75,.4,{rx:Math.PI/2,seg:18}).cyl(0xe0b84a,-.9,.75-.22,z,.36,.44,{rx:Math.PI/2});k.cyl(dark,1.1,.42-.13,z*.85,.42,.26,{rx:Math.PI/2,seg:16});}}
export function forklift(k:Kit) {k.block(0xe8a33b,-.3,.3,0,1.6,.8,1,{bevel:.08}).block(dark,-.3,1.1,0,.5,.3,.6).block(0xe8a33b,-.3,2.1,0,1.3,.08,1);for(const x of [.3,-.9]) for(const z of [-.45,.45]) k.block(dark,x,1.1,z,.07,1,.07);for(const z of [-.3,.3]) k.block(steel,.6,.1,z,.1,2.2,.1).block(steel,1.1,.12,z,1,.07,.14);for(const x of [-.8,.3]) for(const z of [-.5,.5]) k.cyl(dark,x,.28-.1,z,.28,.2,{rx:Math.PI/2});}
export function baggage(k:Kit) {k.block(0xe8e2d2,1.5,.35,0,1,.7,1,{bevel:.08}).block(glass,1.4,1.05,0,.6,.4,.8,{pat:'glass'});for(const x of [0,-1.5]) {k.block(steel,x,.4,0,1.3,.1,1);for(let i=0;i<5;i++) k.block([0xc4453c,0x2f6f9f,0x3a3f46,0xe0a23a,0x6b5a4b][i],x-.4+(i%3)*.4,.5+(i>2?.35:0),(i%2)*.4-.2,.36,.34,.4);}for(const x of [1.8,1.2,.3,-.3,-1.2,-1.8]) for(const z of [-.5,.5]) k.cyl(dark,x,.2-.06,z,.2,.12,{rx:Math.PI/2,seg:10});}
/** More road vehicles than the first set had. */
export function vehicle(k:Kit,color:number,kind:string) {
  // Phase 3: one model of the vehicle set per kind, painted with this car's colour.
  if(setReady) {const id=(vehicleKinds as readonly string[]).includes(kind)?kind:'car';k.model(`vh_${id}` as never,0,0,0,0,1,color);return;}
  const wheels=(xs:number[],half:number,r:number)=>{for(const x of xs) for(const z of [-half,half]) k.cyl(dark,x,r,z,r,.24,{rx:Math.PI/2,seg:14}).cyl(0xb9c2c7,x,r,z+(z>0?.12:-.1),r*.55,.22,{rx:Math.PI/2,seg:10});};
  const lights=(x:number,y:number,half:number)=>{for(const z of [-half,half]) k.box(0xfff3cf,x,y,z,.08,.18,.32,{pat:'lamp'}).box(0xc4352f,-x,y,z,.08,.18,.2);};
  if(kind==='suv') {k.block(color,0,.36,0,3.5,.7,1.7,{bevel:.12,pat:'paint'}).block(color,-.35,1.06,0,2.5,.62,1.58,{bevel:.14,pat:'paint'}).box(glass,-.35,1.36,0,2.3,.44,1.62,{pat:'glass',bevel:.1}).block(dark,-.35,1.68,0,2,.08,1.3);for(const z of [-.6,.6]) k.block(steel,-.35,1.74,z,1.9,.07,.07);lights(1.74,.78,.55);wheels([-1.1,1.1],.78,.4);}
  else if(kind==='sports') {k.block(color,0,.2,0,3.5,.42,1.6,{bevel:.16,pat:'paint'}).box(color,.9,.6,0,1.5,.18,1.4,{bevel:.08,rz:-.08,pat:'paint'}).box(glass,-.2,.82,0,1.6,.36,1.24,{pat:'glass',bevel:.16}).box(color,-.3,1,0,.9,.08,1.1).block(dark,-1.55,.8,0,.3,.06,1.6).block(dark,-1.5,.6,.5,.1,.22,.08).block(dark,-1.5,.6,-.5,.1,.22,.08);k.box(0xffffff,0,.64,0,3.3,.03,.2);lights(1.73,.46,.55);wheels([-1.1,1.15],.72,.34);}
  else if(kind==='pickup') {k.block(dark,0,.36,0,3.9,.18,1.5).block(color,0,.46,0,4,.5,1.7,{bevel:.1,pat:'paint'}).block(color,.4,.95,0,1.6,.68,1.56,{bevel:.14,pat:'paint'}).box(glass,.42,1.3,0,1.45,.42,1.6,{pat:'glass',bevel:.1});for(const z of [-.78,.78]) k.block(color,-1.2,.95,z,1.6,.3,.1);k.block(color,-1.97,.95,0,.08,.3,1.6).block(0x8d6a45,-1.2,.9,0,.9,.4,.8,{pat:'planks'});lights(1.98,.76,.55);wheels([-1.2,1.2],.78,.4);}
  else if(kind==='electric') {k.block(color,0,.28,0,3.2,.6,1.56,{bevel:.2,pat:'paint'}).box(color,-.05,1.02,0,2.4,.5,1.4,{bevel:.22,pat:'paint'}).box(glass,0,1.08,0,2.2,.4,1.44,{pat:'glass',bevel:.18}).box(0x9fe8ff,1.59,.66,0,.05,.07,1.2,{pat:'lamp'}).box(0xff6a5a,-1.59,.7,0,.05,.07,1.2,{pat:'lamp'});wheels([-1,1],.7,.35);}
  else if(kind==='minibus') {k.block(dark,0,.32,0,4.6,.2,1.7).block(color,-.1,.44,0,4.6,1.7,1.8,{bevel:.16,pat:'paint'});for(let i=0;i<4;i++) k.box(glass,-1.7+i*1,1.5,0,.8,.6,1.84,{pat:'glass'});k.box(glass,2.16,1.45,0,.2,.8,1.5,{pat:'glass'}).box(0xe8b13a,0,.95,0,4.62,.14,1.83);lights(2.2,.7,.6);wheels([-1.4,1.4],.82,.38);}
  else if(kind==='fire') {k.block(dark,0,.36,0,4.8,.22,1.7).block(0xc93a2f,-.7,.5,0,3.2,1.5,1.9,{bevel:.06}).block(0xc93a2f,1.6,.5,0,1.5,1.5,1.84,{bevel:.14}).box(glass,2.2,1.5,0,.3,.6,1.5,{pat:'glass'}).box(white,0,.85,0,4.8,.14,1.93).box(0x3d73e0,1.6,2.1,0,.3,.18,1.2,{pat:'lamp'});for(const z of [-.3,.3]) k.box(steel,-.4,2.12,z,4.2,.1,.08);for(let i=0;i<9;i++) k.box(steel,-2.3+i*.48,2.12,0,.06,.06,.6);wheels([-1.5,1.5],.86,.42);}
  else if(kind==='garbage') {k.block(dark,0,.36,0,4.6,.22,1.6).block(0x3f7f4a,-.8,.5,0,3,1.8,1.9,{bevel:.2}).block(white,1.5,.5,0,1.4,1.5,1.8,{bevel:.14}).box(glass,2.1,1.4,0,.2,.6,1.5,{pat:'glass'}).block(dark,-2.35,.5,0,.2,1.3,1.6);wheels([-1.4,1.5],.84,.4);}
  else if(kind==='tanker') {k.block(dark,0,.36,0,4.8,.2,1.6).cyl(0xd9dee1,-.7,1.35-1.7,0,.82,3.4,{rz:Math.PI/2,seg:20,pat:'metal'}).block(0xd98b34,1.7,.5,0,1.3,1.5,1.8,{bevel:.14}).box(glass,2.3,1.4,0,.14,.6,1.5,{pat:'glass'});wheels([-1.6,-.8,1.6],.82,.4);}
  else if(kind==='jeep') {k.block(color,0,.45,0,3.2,.6,1.6,{bevel:.08,pat:'paint'}).block(dark,-.3,1.05,0,1.4,.1,1.3).box(glass,.5,1.3,0,.08,.5,1.4,{pat:'glass',rz:.2}).block(color,-.6,1.75,0,1.7,.08,1.5).block(dark,-1.65,.6,0,.2,.7,.7);for(const x of [.1,-1.35]) for(const z of [-.7,.7]) k.block(dark,x,1.05,z,.07,.7,.07);lights(1.62,.75,.5);wheels([-1,1.05],.76,.42);}
  else if(kind==='motorbike'||kind==='scooter') {
    // Two wheels, a seat and a rider in a helmet; the courier scooter carries a box.
    for(const x of [-.7,.7]) k.cyl(dark,x,.32,0,.32,.14,{rx:Math.PI/2,seg:14}).cyl(steel,x,.32,0,.14,.16,{rx:Math.PI/2,seg:8});
    k.block(color,0,.4,0,1.2,.36,.34,{bevel:.1,pat:'paint'}).block(dark,-.2,.78,0,.7,.1,.3).block(steel,.62,.5,0,.06,.7,.06).block(dark,.62,1.18,0,.06,.06,.7);
    k.block(0x3a4a5a,-.15,.84,0,.34,.62,.42).ball(color===0xffffff?0x2f78b0:white,-.1,1.62,0,.34,.36,.34).box(0xfff3cf,.72,.82,0,.06,.12,.16,{pat:'lamp'});
    if(kind==='scooter') k.block(0xe0a23a,-.62,.7,0,.5,.5,.5,{pat:'sheet'});
  }
  else if(kind==='hatch') {k.block(color,0,.26,0,2.7,.5,1.46,{bevel:.16,pat:'paint'}).box(color,-.2,.86,0,1.7,.36,1.34,{bevel:.16,pat:'paint'}).box(glass,-.15,.9,0,1.6,.34,1.38,{pat:'glass',bevel:.14});lights(1.36,.58,.5);wheels([-.85,.85],.66,.31);}
  else if(kind==='cabrio') {k.block(color,0,.24,0,3.3,.5,1.54,{bevel:.18,pat:'paint'}).box(glass,.5,.92,0,.06,.34,1.3,{pat:'glass',rz:.35}).block(0x6b4a35,-.35,.74,0,1.3,.2,1.2).block(0x6b4a35,-.6,.74,0,.14,.5,1.2);lights(1.62,.56,.52);wheels([-1.05,1.05],.7,.33);}
  else if(kind==='limo') {k.block(color,0,.28,0,5.2,.52,1.6,{bevel:.14,pat:'paint'}).box(color,-.3,.9,0,3.8,.34,1.46,{bevel:.12,pat:'paint'}).box(glass,-.3,.98,0,3.7,.3,1.5,{pat:'glass',bevel:.1});lights(2.56,.6,.55);wheels([-1.9,1.8],.72,.34);}
  else if(kind==='mixer') {k.block(dark,0,.36,0,4.8,.22,1.7).block(0xe0a23a,1.7,.5,0,1.3,1.5,1.8,{bevel:.14}).box(glass,2.3,1.45,0,.14,.6,1.5,{pat:'glass'});k.cyl(0xe9e4da,-.7,1.6,0,.82,2.8,{rz:Math.PI/2+.22,seg:16,top:.6,pat:'metal'});for(let i=0;i<3;i++) k.box(0xe0a23a,-1.6+i*.9,1.65,0,.12,1.7,1.7,{rz:.22});wheels([-1.6,-.8,1.6],.82,.4);}
  else if(kind==='camper') {k.block(dark,0,.32,0,4.6,.2,1.7).block(white,-.3,.44,0,4,1.9,1.9,{bevel:.16}).block(color,1.75,.44,0,1,1.1,1.8,{bevel:.14,pat:'paint'}).box(glass,2.1,1.25,0,.3,.5,1.6,{pat:'glass',rz:.4}).box(color,-.3,1.1,0,4.02,.2,1.92).box(glass,-1,1.6,.96,.9,.5,.02,{pat:'glass'}).block(white,.9,2.34,0,.9,.3,1.6,{bevel:.1});lights(2.24,.7,.6);wheels([-1.3,1.4],.84,.38);}
  else if(kind==='tractor') {tractor(k,color);}
  else car(k,color,kind);
}
export const isNewVehicle=(kind:string)=>['suv','sports','pickup','electric','minibus','fire','garbage','tanker','jeep','motorbike','scooter','hatch','cabrio','limo','mixer','camper','tractor'].includes(kind);
/** A machine as its own object, for things that move. */
export function machine(draw:(k:Kit)=>void) {const k=new Kit(99);draw(k);const holder=new T.Group();holder.add(k.build());return holder;}
