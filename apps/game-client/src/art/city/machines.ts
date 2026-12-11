import * as T from 'three';
import {Kit} from '../kit';
import {vehicleKinds} from '../photo-props';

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
  const id=(vehicleKinds as readonly string[]).includes(kind)?kind:'car';
  k.model(`vh_${id}` as never,0,0,0,0,1,color);
}
export const isNewVehicle=(kind:string)=>['suv','sports','pickup','electric','minibus','fire','garbage','tanker','jeep','motorbike','scooter','hatch','cabrio','limo','mixer','camper','tractor'].includes(kind);
/** A machine as its own object, for things that move. */
export function machine(draw:(k:Kit)=>void) {const k=new Kit(99);draw(k);const holder=new T.Group();holder.add(k.build());return holder;}
