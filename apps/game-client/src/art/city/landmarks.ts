import * as T from 'three';
import {type Hood,type Item} from '@life/world-system';
import {bench,crate,fence,flowers} from '../props';
import {parasol} from '../buildings';
import {dice,Kit,world} from '../kit';
import {airliner,baggage,cargoship,container,fishboat,helicopter,machine,propplane,tractor,trainCar,vehicle,yacht} from './machines';

const steel=0x9aa7ad, dark=0x2a3238, white=0xf4f5f3, stone=0xcfc4af;
export type Moving=(time:number,dt:number)=>void;
type Draw=(k:Kit,i:Item,stage:Stage)=>void;
/** Moving parts are separate objects; everything else goes into the big meshes of the neighbourhood. */
export type Stage={group:T.Group;moving:Moving[];hood:Hood};
const spin=(stage:Stage,x:number,y:number,z:number,ry:number,draw:(k:Kit)=>void,axis:'x'|'y'|'z',speed:number)=>{
  const outer=new T.Group(),part=machine(draw);outer.position.set(x,y,z);outer.rotation.y=ry;outer.add(part);stage.group.add(outer);stage.moving.push((_,dt)=>{part.rotation[axis]+=dt*speed;});return part;
};
const bob=(stage:Stage,x:number,z:number,ry:number,seed:number,draw:(k:Kit)=>void)=>{const m=machine(draw);m.position.set(x,0,z);m.rotation.y=ry;stage.group.add(m);stage.moving.push(time=>{m.position.y=Math.sin(time*.9+seed)*.09;m.rotation.z=Math.sin(time*.7+seed*2)*.025;});};
const ring=(k:Kit,color:number,x:number,y:number,z:number,r:number,t:number,o={})=>k.add(new T.TorusGeometry(r,t,8,36),color,x,y,z,1,1,1,o);
const water=(k:Kit,x:number,y:number,z:number,w:number,d:number,c=0x3f9fb3)=>k.flat(c,x,y,z,w,d,{pat:'water'});
const lattice=(k:Kit,color:number,x:number,z:number,w:number,d:number,h:number)=>{for(const a of [-1,1]) for(const b of [-1,1]) k.block(color,x+a*w/2,0,z+b*d/2,.28,h,.28);for(let y=1.5;y<h;y+=3) {for(const b of [-1,1]) k.box(color,x,y,z+b*d/2,Math.hypot(w,3),.14,.14,{rz:Math.atan2(3,w)*(b>0?1:-1)});k.box(color,x,y+1.4,z-d/2,w,.14,.14).box(color,x,y+1.4,z+d/2,w,.14,.14);}};

export const landmarks:Record<string,Draw>={
  park(k,i) {
    k.flat(0x7fab54,i.x,.03,i.z,i.w,i.d,{pat:'grass'}).flat(0xdcc59b,i.x,.05,i.z,i.w,1.4,{pat:'plain'}).flat(0xdcc59b,i.x,.052,i.z,1.4,i.d,{pat:'plain'}).cyl(0xdcc59b,i.x,.02,i.z,1.9,.04,{seg:28});
    for(const x of [-1,1]) {flowers(k,i.x+x*i.w*.28,i.z-i.d*.25,2,.8,i.seed%90+x);bench(k,i.x+x*2.6,i.z-1.2,0);bench(k,i.x+x*2.6,i.z+1.2,Math.PI);}
    k.flat(0xe6cf9a,i.x+i.w*.28,.035,i.z+i.d*.28,3,2,{pat:'plain'}).block(0xd9672f,i.x+i.w*.28,.6,i.z+i.d*.28,.6,.08,1.8,{rx:.4}).block(0x2f6f9f,i.x+i.w*.28,0,i.z+i.d*.28-.8,.6,1.1,.1);
  },
  square(k,i) {k.flat(0xd9c7a9,i.x,.05,i.z,i.w,i.d,{pat:'slabs'});for(const s of [-1,1]) k.flat(0xb98f72,i.x,.055,i.z+s*(i.d/2-.4),i.w-.6,.35,{pat:'slabs'}).flat(0xb98f72,i.x+s*(i.w/2-.4),.056,i.z,.35,i.d-.6,{pat:'slabs'});for(const s of [-1,1]) bench(k,i.x+s*(i.w/2-1.6),i.z,s>0?-Math.PI/2:Math.PI/2);},
  fountain(k,i,stage) {
    k.cyl(stone,i.x,0,i.z,1.75,.16,{seg:30}).cyl(0xe6dcc8,i.x,.1,i.z,1.6,.45,{seg:30}).cyl(0x58b1c0,i.x,.5,i.z,1.4,.07,{seg:30,pat:'water'}).cyl(0xe6dcc8,i.x,.4,i.z,.24,1.1).cyl(0xe6dcc8,i.x,1.2,i.z,.3,.24,{seg:24,top:2.6}).ball(0xe6dcc8,i.x,1.8,i.z,.2);
    const jets=machine(q=>{for(let n=0;n<10;n++) {const a=n*.628;q.ball(0xd9f3fa,Math.cos(a)*.9,1,Math.sin(a)*.9,.07,.3,.07);}q.ball(0xd9f3fa,0,2.1,0,.1,.45,.1);});jets.position.set(i.x,0,i.z);stage.group.add(jets);stage.moving.push(t=>{jets.scale.y=1+Math.sin(t*5)*.12;jets.rotation.y=t*.4;});
  },
  monument(k,i) {k.block(stone,i.x,0,i.z,3.4,.4,3.4,{pat:'slabs'}).block(0xe3d8c2,i.x,.4,i.z,2,1.5,2,{pat:'stone'}).block(0xe3d8c2,i.x,1.9,i.z,1.1,4,1.1,{pat:'stone'}).ball(0xd2ac62,i.x,6.2,i.z,.42,.42,.42,{fine:true});for(const a of [0,1,2,3]) k.at(i.x,0,i.z,a*Math.PI/2,()=>k.box(0xd2ac62,0,1.2,1.03,1,.6,.04));},
  lake(k,i) {
    const roll=dice(i.seed);for(let n=0;n<34;n++) {const a=n/34*Math.PI*2;k.ball([0x9c968a,0xb0a99b,0x8a867d][n%3],i.x+Math.cos(a)*i.w/2,.04,i.z+Math.sin(a)*i.d/2,.3+roll()*.25,.22,.3);}
    const round=new T.CircleGeometry(1,40).rotateX(-Math.PI/2);k.add(round,0xd9c79a,i.x,.045,i.z,i.w/2+.4,1,i.d/2+.4).add(round,0x4aa3b5,i.x,.06,i.z,i.w/2,1,i.d/2,{pat:'water'});
    for(let n=0;n<8;n++) k.cyl(0x5f9c53,i.x+(roll()-.5)*i.w*.6,.06,i.z+(roll()-.5)*i.d*.6,.24,.03,{seg:10});
  },
  parking(k,i) {k.flat(0x586167,i.x,.045,i.z,i.w,i.d,{pat:'asphalt'});for(let x=i.x-i.w/2+.5;x<i.x+i.w/2;x+=3) k.flat(0xf1e6c8,x,.05,i.z-i.d/2+2.6,.1,4.4,{pat:'flat'});},
  field(k,i) {k.block(0x6b4a30,i.x,-.02,i.z,i.w,.1,i.d,{pat:'soil'});const roll=dice(i.seed),type=i.seed%3;for(let z=-i.d/2+.5;z<i.d/2;z+=1) for(let x=-i.w/2+.4;x<i.w/2;x+=.9) if(type===0) k.cyl(0xd9b34a,i.x+x,0,i.z+z,.09,.7+roll()*.2,{seg:5,pat:'leaves'});else if(type===1) k.ball(0x6f9a4b,i.x+x,.2,i.z+z,.28,.24,.28,{pat:'leaves'});else if(roll()>.3) k.ball(roll()>.6?0xd9702f:0x5f8f4e,i.x+x,.16,i.z+z,.2,.17,.2,{pat:'leaves'});},
  vineyard(k,i) {k.block(0x8a6a4a,i.x,-.02,i.z,i.w,.08,i.d,{pat:'soil'});for(let z=-i.d/2+.8;z<i.d/2;z+=1.7) {for(let x=-i.w/2+.5;x<=i.w/2;x+=2.2) k.block(0x7a5233,i.x+x,0,i.z+z,.1,1.2,.1);k.box(0x9aa5aa,i.x,1.1,i.z+z,i.w-.8,.03,.03);for(let x=-i.w/2+.7;x<i.w/2;x+=.8) {k.ball(0x5f8f3c,i.x+x,.85,i.z+z,.42,.36,.3,{pat:'leaves'});k.ball(0x5a3a7a,i.x+x,.5,i.z+z+.2,.12,.18,.12);}}},
  // Airport.
  runway(k,i) {k.flat(0x4a5257,i.x,.03,i.z,i.w,i.d,{pat:'asphalt'});for(let x=-i.w/2+3;x<i.w/2;x+=5) k.flat(0xf4efe2,i.x+x,.045,i.z,2.6,.24,{pat:'flat'});for(const e of [-1,1]) for(let n=0;n<6;n++) k.flat(0xf4efe2,i.x+e*(i.w/2-3),.046,i.z-i.d/2+1.4+n*1.25,3,.5,{pat:'flat'});for(let x=-i.w/2+1;x<i.w/2;x+=4) for(const s of [-1,1]) k.ball(0xffe9b8,i.x+x,.12,i.z+s*i.d/2,.12,.12,.12,{pat:'lamp'});},
  apron(k,i) {k.flat(0x8a9296,i.x,.02,i.z,i.w,i.d,{pat:'asphalt'});for(const x of [-18,10]) k.flat(0xe8b13a,i.x+x,.04,i.z+.5,.2,i.d-2,{pat:'flat'});k.flat(0xe8b13a,i.x,.041,i.z-i.d/2+3,i.w,.2,{pat:'flat'});},
  terminal(k,i) {
    k.block(0xdfe4e6,i.x,0,i.z,i.w,i.h-2,i.d,{pat:'metal'});for(const f of [-1,1]) k.box(0x86b2c8,i.x,2.6,i.z+f*(i.d/2+.02),i.w-2,4.2,.1,{pat:'glass',bevel:.01});
    for(let x=-i.w/2+1;x<=i.w/2;x+=2) for(const f of [-1,1]) k.block(white,i.x+x,0,i.z+f*(i.d/2+.06),.14,i.h-2,.2);
    // A roof like a wing.
    for(let n=0;n<9;n++) {const x=(n-4)*i.w/9;k.box(0xf4f6f7,i.x+x,i.h-1.5+Math.cos(n*.8)*.5,i.z,i.w/9+.2,.35,i.d+3,{rz:Math.sin(n*.8)*.12});}
    k.box(0x22364c,i.x,i.h-2.4,i.z+i.d/2+.2,10,1,.2).sign('GÖKKAPI HAVAALANI',i.x,i.h-2.4,i.z+i.d/2+.32,9.6,.8,'#22364c');k.block(0x24323c,i.x,0,i.z+i.d/2,3,2.6,.2).box(0x86b2c8,i.x,1.3,i.z+i.d/2+.12,2.6,2.3,.06,{pat:'glass'});
    for(const x of [-14,14]) {k.block(steel,i.x+x,1.9,i.z-i.d/2-2.5,1.8,1.9,5,{pat:'sheet'}).cyl(steel,i.x+x,0,i.z-i.d/2-4,.22,2);}
  },
  controltower(k,i,stage) {k.cyl(0xe6e9ea,i.x,0,i.z,1.9,i.h-4,{top:.72,seg:18}).cyl(0xb4bdc2,i.x,i.h-4,i.z,2,.8,{top:1.35,seg:18}).cyl(0x6f9fc0,i.x,i.h-3.2,i.z,2.7,1.7,{top:1.12,seg:18,pat:'glass'}).cyl(white,i.x,i.h-1.5,i.z,3.1,.4,{seg:18}).cyl(0xd9534a,i.x,i.h-1.1,i.z,.12,2.4,{seg:6}).block(0xc3ccd1,i.x,0,i.z,4.8,2.4,4.8,{pat:'metal'});spin(stage,i.x,i.h-.5,i.z,0,q=>{q.box(0xd9dee1,0,0,0,2.2,.7,.14).box(dark,0,-.3,0,.1,.6,.1);},'y',1.6);},
  hangarhall(k,i) {k.block(0x9fb0b8,i.x,0,i.z,i.w,3.4,i.d,{pat:'sheet'});for(let n=0;n<8;n++) {const a=(n+.5)/8*Math.PI;k.box(0x7f929c,i.x+Math.cos(a)*i.w*.48,3.2+Math.sin(a)*(i.h-3.6),i.z,i.w*.22,.2,i.d+.3,{rz:a-Math.PI/2,pat:'sheet'});}k.block(0x3b4a54,i.x,0,i.z-i.d/2-.04,i.w-2.4,4.4,.2,{pat:'sheet'}).block(0xe8b13a,i.x,4.4,i.z-i.d/2-.08,i.w-2,.3,.2);},
  airliner(k,i) {k.at(i.x,0,i.z,Math.PI/2,()=>airliner(k,i.x<0?0xc93a4a:0x2a6fb0,1.05));},
  propplane(k,i) {k.at(i.x,0,i.z,Math.PI/2+.4,()=>propplane(k,0xe0a23a));},
  helicopter(k,i,stage) {k.at(i.x,.1,i.z,.4,()=>helicopter(k,stage.hood.theme==='Sağlık'?0xd8423f:0x5b6a42));spin(stage,i.x+.1,2.6,i.z,0,q=>{for(const r of [0,Math.PI/2]) q.box(dark,0,0,0,6.4,.05,.28,{ry:r});},'y',stage.hood.theme==='Sağlık'?3:0);},
  helipad(k,i) {k.flat(0x6d777c,i.x,.04,i.z,i.w,i.d,{pat:'asphalt'}).cyl(0xf4f6f5,i.x,.03,i.z,3.6,.03,{seg:36}).cyl(0x6d777c,i.x,.04,i.z,3.3,.03,{seg:36});for(const x of [-.9,.9]) k.flat(0xf4f6f5,i.x+x,.08,i.z,.4,2.6);k.flat(0xf4f6f5,i.x,.081,i.z,1.8,.4);},
  baggage(k,i) {k.at(i.x,0,i.z,0,()=>baggage(k));},
  fueltruck(k,i) {k.at(i.x,0,i.z,Math.PI/2,()=>vehicle(k,0xe0a23a,'tanker'));},
  // Energy.
  reservoir(k,i) {water(k,i.x,.5,i.z,i.w+20,i.d+6,0x3a8fae);},
  damwall(k,i) {for(let n=0;n<13;n++) {const x=(n-6)*7;k.block(0xb9b4a8,i.x+x,0,i.z,7.05,i.h,3.4,{pat:'stone'}).box(0xa59f92,i.x+x,i.h*.42,i.z+2,7.05,i.h*.95,.8,{rx:-.32,pat:'stone'}).block(0xd8d2c4,i.x+x,i.h,i.z-1.4,7,.9,.3);}for(const x of [-21,0,21]) {k.block(0x8b867a,i.x+x,i.h,i.z,2.6,2.2,3,{pat:'stone'}).box(0xd9f3fa,i.x+x,3,i.z+2.6,3,6.4,.3,{rx:-.3,pat:'water'}).ball(0xe9f7fb,i.x+x,.2,i.z+4,2,.5,1);}},
  powerhouse(k,i) {k.block(0xc9c2b2,i.x,0,i.z,i.w,i.h,i.d,{pat:'stone'}).block(0x59656e,i.x,i.h,i.z,i.w+.4,.3,i.d+.4);for(let n=0;n<5;n++) k.box(0x86aebf,i.x-6+n*3,i.h*.55,i.z+i.d/2+.03,1.8,2.6,.1,{pat:'glass'});k.sign('HES',i.x,i.h-.5,i.z+i.d/2+.1,2,.5,'#2f6f9f');},
  substation(k,i) {k.flat(0x9c968a,i.x,.04,i.z,i.w,i.d,{pat:'asphalt'});for(const x of [-5,-1.6,1.8,5]) k.block(steel,i.x+x,0,i.z,1.6,1.5,1.4,{pat:'sheet'}).cyl(0x8f4f3e,i.x+x,1.5,i.z,.1,1,{seg:8}).ball(white,i.x+x,2.6,i.z,.16);fence(k,i.x,i.z+i.d/2,i.w,'x',0x9aa5aa);fence(k,i.x,i.z-i.d/2,i.w,'x',0x9aa5aa);},
  windmill(k,i,stage) {k.cyl(white,i.x,0,i.z,.62,i.h-2,{top:.5,seg:16}).box(white,i.x,i.h-1.8,i.z,1,1,2.2,{bevel:.2});spin(stage,i.x,i.h-1.8,i.z+1.25,0,q=>{q.ball(white,0,0,0,.45);for(let n=0;n<3;n++) {const a=n*2.094;q.box(white,Math.cos(a)*2.9,Math.sin(a)*2.9,0,5.6,.5,.12,{rz:a});}},'z',1.2+i.seed%5*.1);},
  solar(k,i) {for(let r=0;r<2;r++) for(let n=0;n<4;n++) {const x=i.x-i.w/2+1.5+n*3,z=i.z-1.2+r*2.6;k.cyl(steel,x,0,z,.08,.9,{seg:6}).box(0x22405e,x,1,z,2.7,.08,1.7,{rx:.5,pat:'glass'}).box(white,x,.98,z,2.8,.05,1.8,{rx:.5});}},
  // Mine.
  headframe(k,i,stage) {lattice(k,0x7a4f3a,i.x,i.z,3.2,3.2,i.h-2);k.block(0x9aa7ad,i.x,i.h-2,i.z,4.2,.4,4.2).gable(0x59626a,i.x,i.h,i.z,4.4,1.4,4.4,{pat:'sheet'}).block(0x3a3030,i.x,0,i.z,2.2,2.4,2.2,{pat:'planks'});for(const x of [-.9,.9]) spin(stage,i.x+x,i.h-.9,i.z+1.4,0,q=>{ring(q,dark,0,0,0,.8,.1);for(let n=0;n<4;n++) q.box(dark,0,0,0,1.5,.07,.07,{rz:n*Math.PI/4});},'z',x*2);},
  conveyor(k,i) {k.box(0x6c7a82,i.x,2,i.z,i.w+1,.3,1.2,{rz:.4}).box(0x2f2b28,i.x,2.2,i.z,i.w+1,.12,.9,{rz:.4});for(const x of [-2.4,0,2.4]) k.block(steel,i.x+x,0,i.z,.2,1.8+x*.4,.9);k.cyl(0x2f2b28,i.x+i.w/2+.5,0,i.z,2,1.8,{top:.05,seg:12,pat:'soil'});},
  minecart(k,i) {for(const z of [-.5,.5]) k.box(steel,i.x,.08,i.z+z,12,.08,.08);for(let n=0;n<14;n++) k.box(0x5f4a38,i.x-6+n*.9,.04,i.z,.2,.06,1.5);k.block(0x7a5233,i.x,.35,i.z,1.8,.8,1.2,{pat:'planks'}).ball(0x2f2b28,i.x,1.2,i.z,.8,.35,.5);for(const x of [-.6,.6]) for(const z of [-.55,.55]) k.cyl(dark,i.x+x,.16,i.z+z,.2,.1,{rx:Math.PI/2});},
  spoil(k,i) {k.cyl(0x6b5a4b,i.x-2,0,i.z,i.d*.45,3.6,{top:.2,seg:14,pat:'soil'}).cyl(0x7a6858,i.x+4,0,i.z+.5,i.d*.36,2.6,{top:.2,seg:12,pat:'soil'}).cyl(0x4a4038,i.x+1,0,i.z-1.4,i.d*.3,2,{top:.2,seg:12,pat:'soil'});},
  // Farm.
  tractor(k,i) {k.at(i.x,0,i.z,0,()=>tractor(k));},
  pen(k,i) {k.flat(0xb8a070,i.x,.03,i.z,i.w,i.d,{pat:'soil'});for(const s of [-1,1]) {fence(k,i.x,i.z+s*i.d/2,i.w,'x',0xb08a5c);fence(k,i.x+s*i.w/2,i.z,i.d,'z',0xb08a5c);}for(const [x,z,c] of [[-1.6,0,0xf4f0e6],[.2,.6,0x6b4a35],[1.6,-.5,0xf4f0e6]]) {k.box(c,i.x+x,.62,i.z+z,1.1,.6,.55,{bevel:.14}).box(c,i.x+x+.65,.85,i.z+z,.4,.36,.34,{bevel:.1});for(const a of [-.36,.36]) for(const b of [-.18,.18]) k.block(0x3a3030,i.x+x+a,0,i.z+z+b,.12,.4,.12);}},
  // Railway.
  rails(k,i,stage) {
    for(const z of [-1.6,1.6]) {k.flat(0x8b857a,i.x,.02,i.z+z,i.w+24,2.4,{pat:'asphalt'});for(let n=0;n<118;n++) k.block(0x5f4a38,i.x-57+n*.97,.02,i.z+z,.26,.08,1.9);for(const r of [-.55,.55]) k.block(0x8f999e,i.x,.1,i.z+z+r,i.w+24,.1,.09,{pat:'metal'});}
    for(let x=-40;x<=40;x+=16) k.cyl(0x46525a,i.x+x,0,i.z-3.4,.1,4.6,{seg:8}).box(0x46525a,i.x+x,4.4,i.z-2,.08,.08,3);k.box(dark,i.x,4.1,i.z-1.6,i.w,.03,.03);
    const train=machine(q=>{for(let n=0;n<4;n++) q.at(-n*8.9,0,0,0,()=>trainCar(q,n===0,0x2f6f78));});train.position.set(0,.12,i.z-1.6);stage.group.add(train);
    // It comes in, waits at the platform and goes on.
    stage.moving.push(t=>{const u=t%44,ease=(a:number)=>a*a;train.position.x=u<10?14-ease((10-u)/10)*95:u<22?14:14+ease((u-22)/10)*115;train.visible=u<32;});
  },
  platform(k,i) {k.block(0xbdb6a8,i.x,0,i.z,i.w,.4,i.d,{pat:'slabs'}).flat(0xe8d27a,i.x,.41,i.z-i.d/2+.3,i.w,.3);for(let x=-i.w/2+3;x<i.w/2;x+=6) k.cyl(0x33463f,i.x+x,.4,i.z,.08,2.8,{seg:8});k.block(0x4b5f66,i.x,3.1,i.z,i.w-2,.16,i.d+.6,{pat:'sheet'});for(const x of [-12,12]) k.sign('Ihlamur',i.x+x,2.7,i.z+i.d/2,2.6,.44,'#33463f');for(const x of [-20,-6,6,20]) k.at(i.x+x,.4,i.z,0,()=>bench(k,0,0,0));},
  stationhall(k,i) {
    k.block(0xb9674b,i.x,0,i.z,i.w,4.2,i.d,{pat:'brick'}).block(0xf0e4cd,i.x,0,i.z,i.w+.1,.6,i.d+.1,{pat:'stone'}).block(0xf0e4cd,i.x,4,i.z,i.w+.3,.25,i.d+.3);k.at(i.x,0,i.z,Math.PI/2,()=>{k.gable(0xb9674b,0,4.2,0,i.d,2,i.w,{pat:'brick'});for(const s of [-1,1]) k.box(0x4b5f66,s*i.d*.27,5.2,0,i.d*.62,.16,i.w+.7,{rz:-s*Math.atan2(2,i.d/2),pat:'tiles'});});
    k.block(0xf0e4cd,i.x,0,i.z+i.d/2,4,5.6,.5).gable(0xf0e4cd,i.x,5.6,i.z+i.d/2,4.4,1.3,.6).cyl(0xfff7e6,i.x,4.8-.04,i.z+i.d/2+.3,.6,.08,{rx:Math.PI/2,seg:24,pat:'lamp'});k.box(dark,i.x,5,i.z+i.d/2+.4,.06,.36,.02).box(dark,i.x+.12,4.82,i.z+i.d/2+.4,.28,.06,.02);
    for(const x of [-7.6,-5,5,7.6]) for(const f of [-1,1]) k.box(0xf0e4cd,i.x+x,2.2,i.z+f*(i.d/2+.02),1.5,2.4,.1).box(0x7fa9bd,i.x+x,2.2,i.z+f*(i.d/2+.06),1.25,2.1,.08,{pat:'glass'});k.box(0x33463f,i.x,1.3,i.z+i.d/2+.3,1.8,2.5,.1).sign('Ihlamur Garı',i.x,3.5,i.z+i.d/2+.28,3,.55,'#33463f');
  },
  watertower(k,i) {lattice(k,0x7a4f3a,i.x,i.z,2.6,2.6,i.h-4);k.cyl(0x9b7148,i.x,i.h-4,i.z,2,2.8,{seg:18,pat:'planks'}).cyl(0x59626a,i.x,i.h-1.2,i.z,2.2,1.2,{top:.05,seg:18});},
  signalbox(k,i) {k.block(0xb9674b,i.x,0,i.z,3.4,3,3.4,{pat:'brick'}).block(0xf0e4cd,i.x,3,i.z,3.8,1.8,3.8).box(0x7fa9bd,i.x,3.9,i.z,3.86,1.1,3.86,{pat:'glass'}).gable(0x4b5f66,i.x,4.8,i.z,4.2,1.2,4.2,{pat:'tiles'});},
  trainstop(k,i) {for(const x of [-6,6]) k.block(0x2f7f78,i.x+x,0,i.z,1.2,1.8,.6).box(0xdfeef5,i.x+x,1.2,i.z+.32,.8,.6,.03,{pat:'screen'});k.block(0x6f9a52,i.x,0,i.z,6,.5,.9,{pat:'leaves'});},
  // Sport and culture.
  pitch(k,i) {
    // Artificial turf with lines, goals, a fence and four floodlights.
    k.flat(0x4f9a46,i.x,.06,i.z,i.w,i.d,{pat:'grass'});
    for(const s of [-1,1]) k.flat(white,i.x+s*(i.w/2-.15),.07,i.z,.12,i.d-.2,{pat:'flat'}).flat(white,i.x,.07,i.z+s*(i.d/2-.15),i.w-.2,.12,{pat:'flat'});
    k.flat(white,i.x,.071,i.z,.1,i.d-.3,{pat:'flat'});k.cyl(white,i.x,.06,i.z,1.2,.02,{seg:24}).cyl(0x4f9a46,i.x,.065,i.z,1.08,.02,{seg:24});
    for(const s of [-1,1]) {const gx=i.x+s*(i.w/2-.3);k.block(white,gx,0,i.z-1.1,.08,1.2,.08).block(white,gx,0,i.z+1.1,.08,1.2,.08).block(white,gx,1.15,i.z,.08,.08,2.3);}
    for(const s of [-1,1]) {k.box(0x3d4a50,i.x,1.3,i.z+s*(i.d/2+.35),i.w+.8,2.6,.04,{pat:'check'});k.box(0x3d4a50,i.x+s*(i.w/2+.4),1.3,i.z,.04,2.6,i.d+.8,{pat:'check'});}
    for(const x of [-1,1]) for(const z of [-1,1]) k.cyl(steel,i.x+x*(i.w/2+.3),0,i.z+z*(i.d/2+.3),.08,5.2,{seg:8}).box(0xffe9b8,i.x+x*(i.w/2+.3),5.2,i.z+z*(i.d/2+.3),.8,.4,.2,{pat:'lamp'});
  },
  court(k,i) {
    const kind=i.name??'basket', ground=kind==='tennis'?0x3f7fb0:kind==='volley'?0xe2b46a:0xc4684a, w=i.w,d=i.d;
    k.flat(0x8f9a95,i.x,.055,i.z,w+.6,d+.6,{pat:'slabs'}).flat(ground,i.x,.06,i.z,w,d,{pat:'flat'});
    for(const s of [-1,1]) k.flat(white,i.x+s*(w/2-.1),.07,i.z,.08,d-.1,{pat:'flat'}).flat(white,i.x,.07,i.z+s*(d/2-.1),w-.1,.08,{pat:'flat'});
    if(kind==='basket') {
      k.flat(white,i.x,.071,i.z,.08,d-.2,{pat:'flat'});
      for(const s of [-1,1]) {const hx=i.x+s*(w/2-.4);k.cyl(steel,hx,0,i.z,.07,2.9,{seg:8}).box(white,hx-s*.12,2.9,i.z,.06,.8,1.1).cyl(0xe0602f,hx-s*.45,2.65,i.z,.22,.03,{seg:14});}
    } else {
      // A net across the middle on two posts.
      k.cyl(steel,i.x,0,i.z-d/2+.1,.05,kind==='volley'?2.4:1.1,{seg:8}).cyl(steel,i.x,0,i.z+d/2-.1,.05,kind==='volley'?2.4:1.1,{seg:8});
      k.box(0xf2f2ee,i.x,kind==='volley'?2.15:.85,i.z,.04,kind==='volley'?.6:.5,d-.2,{pat:'check'});
    }
    for(const s of [-1,1]) k.box(0x3d4a50,i.x,1.1,i.z+s*(d/2+.3),w+.6,2.2,.04,{pat:'check'});
  },
  stadium(k,i) {
    k.flat(0x5f9a4b,i.x,.06,i.z,i.w*.62,i.d*.56,{pat:'grass'});for(const s of [-1,1]) k.flat(0xf4f6f5,i.x+s*i.w*.3,.08,i.z,.14,i.d*.52).flat(0xf4f6f5,i.x,.08,i.z+s*i.d*.26,i.w*.6,.14);k.flat(0xf4f6f5,i.x,.081,i.z,.14,i.d*.52).cyl(0xf4f6f5,i.x,.06,i.z,2.2,.03,{seg:30}).cyl(0x5f9a4b,i.x,.065,i.z,2.05,.03,{seg:30});
    for(let r=0;r<5;r++) for(const s of [-1,1]) {k.block([0x2f6f9f,0xe9e4da][r%2],i.x,.0,i.z+s*(i.d*.31+r*i.d*.04),i.w*.72,.8+r*.95,i.d*.042).block([0xe9e4da,0x2f6f9f][r%2],i.x+s*(i.w*.34+r*i.w*.034),0,i.z,i.w*.036,.8+r*.95,i.d*.6);}
    for(const x of [-1,1]) for(const z of [-1,1]) {k.cyl(steel,i.x+x*i.w*.47,0,i.z+z*i.d*.47,.2,i.h+4,{seg:8}).box(white,i.x+x*i.w*.47,i.h+4,i.z+z*i.d*.47,2,1.4,.3,{ry:Math.atan2(-x,-z)}).box(0xffe9b8,i.x+x*i.w*.465,i.h+4,i.z+z*i.d*.465,1.8,1.2,.34,{ry:Math.atan2(-x,-z),pat:'lamp'});}
    k.box(0x22364c,i.x,5.2,i.z+i.d*.49,8,1.4,.3).sign('ZAFER STADI',i.x,5.2,i.z+i.d*.49+.18,7.6,1.1,'#22364c').box(dark,i.x-i.w*.44,6.6,i.z,.3,2.4,6).box(0x9fe8ff,i.x-i.w*.44+.17,6.6,i.z,.05,2,5.4,{pat:'screen'});
  },
  ferris(k,i,stage) {
    for(const s of [-1,1]) for(const a of [-1,1]) k.box(0x2f6f9f,i.x+a*1.8,i.h*.27,i.z+s*1.1,.24,i.h*.6,.24,{rz:a*.5});
    const wheel=spin(stage,i.x,i.h*.54,i.z,0,q=>{for(const z of [-.7,.7]) {ring(q,0xd9534a,0,0,z,5.4,.12);for(let n=0;n<8;n++) q.box(white,0,0,z,10.8,.1,.1,{rz:n*Math.PI/8});}q.cyl(dark,0,-1,0,.35,2,{rx:Math.PI/2});for(let n=0;n<32;n++) {const a=n*.196;q.ball(0xffe9b8,Math.cos(a)*5.4,Math.sin(a)*5.4,.85,.1,.1,.1,{pat:'lamp'});}},'z',.22);
    for(let n=0;n<10;n++) {const cabin=machine(q=>{q.box([0xe8b13a,0x2f8f86,0xd9534a,0x8c5a9e,0x4f8fd0][n%5],0,-.75,0,1.1,1,1.1,{bevel:.2}).box(0x9cc3d1,0,-.6,0,1.14,.45,1.14,{pat:'glass'});});stage.group.add(cabin);stage.moving.push(()=>{const a=wheel.rotation.z+n*.628;cabin.position.set(i.x+Math.cos(a)*5.4,i.h*.54+Math.sin(a)*5.4,i.z);});}
  },
  carousel(k,i,stage) {k.cyl(0xc9803c,i.x,0,i.z,2.5,.25,{seg:24});spin(stage,i.x,0,i.z,0,q=>{q.cyl(0xf4efe2,0,.25,0,.4,2.6).cyl(0xd9534a,0,2.8,0,2.7,1.2,{top:.05,seg:16}).cyl(0xe8b13a,0,2.65,0,2.7,.2,{seg:16});for(let n=0;n<7;n++) {const a=n*.9,x=Math.cos(a)*1.8,z=Math.sin(a)*1.8;q.cyl(0xd2ac62,x,.25,z,.04,2.4,{seg:6}).box([white,0x6b4a35,0xe8c15e][n%3],x,1,z,.8,.36,.3,{ry:-a+Math.PI/2,bevel:.1});}},'y',.6);},
  bazaar(k,i) {k.block(0xd9c8a6,i.x,0,i.z,i.w,3.6,i.d,{pat:'stone'}).block(0xcdb894,i.x,3.5,i.z,i.w+.3,.3,i.d+.3);const nx=Math.round(i.w/3),nz=Math.max(1,Math.round(i.d/3.4));for(let a=0;a<nx;a++) for(let b=0;b<nz;b++) k.ball(0x7f93a0,i.x+(a-(nx-1)/2)*i.w/nx,3.7,i.z+(b-(nz-1)/2)*i.d/nz,1.2,1.1,1.2,{fine:true}).ball(0xd2ac62,i.x+(a-(nx-1)/2)*i.w/nx,4.9,i.z+(b-(nz-1)/2)*i.d/nz,.14);for(const f of [-1,1]) for(let a=0;a<nx;a++) {const x=i.x+(a-(nx-1)/2)*i.w/nx;k.block(0x4c3526,x,0,i.z+f*i.d/2,1.5,2.4,.14,{pat:'planks'}).cyl(0xcdb894,x,2.3-.1,i.z+f*(i.d/2),.78,.2,{rx:Math.PI/2,seg:16});}k.sign('KAPALI ÇARŞI',i.x,3.1,i.z+i.d/2+.12,4,.5,'#7a3b2c');},
  // Coast.
  pier(k,i) {k.box(0x9a6a3f,i.x,.2,i.z,i.w,.16,i.d,{pat:'planks'});for(let z=-i.d/2+.5;z<i.d/2;z+=2.6) for(const s of [-1,1]) k.cyl(0x6f4b2d,i.x+s*i.w/2,-.6,i.z+z,.16,1.6,{seg:8});},
  promenade(k,i) {k.flat(0xd9c7a9,i.x,.045,i.z,i.w,i.d,{pat:'slabs'});for(let x=-i.w/2+2;x<i.w/2;x+=4.5) bench(k,i.x+x,i.z+i.d/2-.6,Math.PI);},
  sand(k,i) {k.flat(0xe8d5a0,i.x,.03,i.z+.5,i.w,i.d+2,{pat:'plain'});},
  sunbed(k,i) {k.at(i.x,0,i.z,0,()=>{parasol(k,0,0,[0xd9534a,0x2f8f86,0xe8b13a,0x2f6f9f][i.seed%4]);for(const s of [-1,1]) k.box(0xf6f1e4,s*.85,.28,.2,.6,.1,1.5).box(0xf6f1e4,s*.85,.5,-.6,.6,.1,.7,{rx:.7});});},
  beachbar(k,i) {k.block(0x9b7148,i.x,0,i.z,i.w,1.1,i.d,{pat:'planks'});for(const x of [-1,1]) for(const z of [-1,1]) k.cyl(0x7a5233,i.x+x*i.w*.48,0,i.z+z*i.d*.48,.1,2.6,{seg:6});k.cyl(0xc9a65a,i.x,2.5,i.z,3.2,1.3,{top:.3,seg:8,pat:'leaves'}).sign('Kumsal Büfe',i.x,2.3,i.z+i.d/2+.2,2.6,.4,'#c9803c');},
  nets(k,i) {for(let n=0;n<3;n++) k.ball([0x3f7f8a,0x4a8f6a,0x8a6a4a][n],i.x-1.2+n*1.2,.3,i.z,.8,.45,.7,{pat:'leaves'});for(let n=0;n<6;n++) k.ball(0xe88a3a,i.x-1.4+n*.56,.7,i.z+.3,.14);},
  icehouse(k,i) {k.block(0xdfeaf0,i.x,0,i.z,i.w,i.h,i.d,{pat:'planks'}).block(0x2f6f9f,i.x,i.h,i.z,i.w+.4,.2,i.d+.4).box(0x2f6f9f,i.x,1.2,i.z+i.d/2+.02,1.6,2.2,.1).sign('Balık Hali',i.x,2.9,i.z+i.d/2+.1,2.6,.45,'#2f6f9f');for(const x of [-1.6,1.6]) crate(k,i.x+x,0,i.z+i.d/2+.1,1.1);},
  fishboat(k,i,stage) {bob(stage,i.x,i.z,i.seed%2*Math.PI,i.seed%9,q=>fishboat(q,[0x2f6f9f,0xc4453c,0x2f8f86][i.seed%3]));void k;},
  yacht(k,i,stage) {bob(stage,i.x,i.z,i.seed%2*Math.PI,i.seed%9,q=>yacht(q,[0x2f6f9f,0xc4453c,0x22364c][i.seed%3]));void k;},
  cargoship(k,i,stage) {bob(stage,i.x,i.z,0,1,q=>cargoship(q,i.w));void k;},
  tanker(k,i,stage) {bob(stage,i.x,i.z,0,4,q=>cargoship(q,i.w,0x2f4658,true));void k;},
  containers(k,i) {for(let n=0;n<Math.round(i.h/2.4)+1;n++) container(k,i.x,n*1.5,i.z,[0xc4453c,0x2f6f9f,0xe0a23a,0x4f8f68,0x8c5a9e][(i.seed+n)%5]);},
  quaycrane(k,i,stage) {
    lattice(k,0xe0a23a,i.x,i.z,i.w-1,i.d-.6,i.h-4);k.box(0xe0a23a,i.x,i.h-3.4,i.z+3,1.1,.7,19).block(0xf4f5f3,i.x,i.h-3,i.z-1,2,1.6,2.4).box(0xe0a23a,i.x,i.h,i.z,.4,5,.4).box(dark,i.x,i.h-.8,i.z+5.5,.06,.06,11.6,{rx:.26});
    const trolley=machine(q=>{q.box(dark,0,-.2,0,1.6,.4,1.4).box(0x46525a,0,-3.6,0,.05,6.6,.05);container(q,0,-8.4,0,[0xc4453c,0x2f6f9f,0x4f8f68][i.seed%3]);});trolley.position.set(i.x,i.h-3.8,i.z);stage.group.add(trolley);
    // It carries containers between quay and ship.
    stage.moving.push(t=>{const u=Math.sin(t*.22+i.seed);trolley.position.z=i.z+5.4+u*5.6;trolley.position.y=i.h-3.8+(1-Math.abs(u))*1.2;});
  },
  hull(k,i,stage) {k.block(0x8a5a3a,i.x,-1,i.z,i.w*.8,3.4,i.d-1.4,{bevel:.4}).cyl(0x8a5a3a,i.x+i.w*.38,-1,i.z,(i.d-1.4)/2,3.4,{seg:20});for(let n=0;n<9;n++) k.box(0x6c4a30,i.x-i.w*.36+n*i.w*.09,2.8,i.z,.3,1.6,i.d-1.2);for(const s of [-1,1]) for(let n=0;n<6;n++) k.block(steel,i.x-i.w*.36+n*i.w*.15,-.6,i.z+s*(i.d/2-.2),.14,6,.14);for(const s of [-1,1]) k.box(0x8d6a45,i.x,3,i.z+s*(i.d/2-.2),i.w*.8,.1,.7,{pat:'planks'});
    // Welding sparks.
    const spark=machine(q=>q.ball(0xdff4ff,0,0,0,.2,.2,.2,{pat:'lamp'}));spark.position.set(i.x-3,1.6,i.z-i.d/2+.4);stage.group.add(spark);stage.moving.push(t=>{spark.visible=Math.sin(t*31)*Math.sin(t*2.3)>.2;});},
  gantry(k,i,stage) {for(const s of [-1,1]) {lattice(k,0xc4453c,i.x+s*i.w*.45,i.z,1,i.d-.6,i.h-2);}k.box(0xc4453c,i.x,i.h-1.4,i.z,i.w+2,1,1.4);const hook=machine(q=>{q.box(dark,0,-.4,0,1.2,.6,1).box(0x46525a,0,-3.4,0,.06,5.6,.06).box(0x7a858b,0,-6.2,0,2.6,.2,1.4);});hook.position.set(i.x,i.h-2,i.z);stage.group.add(hook);stage.moving.push(t=>{hook.position.x=i.x+Math.sin(t*.35+i.x)*i.w*.28;});},
  plates(k,i) {for(let n=0;n<5;n++) k.block(0x7a858b,i.x,n*.14,i.z,3-n*.1,.12,1.6,{pat:'metal'});},
  lighthouse(k,i,stage) {k.block(0xe3d5b8,i.x,0,i.z,4.6,2.2,4.6,{pat:'stone'});for(let n=0;n<5;n++) k.cyl(n%2?0xc93a3a:white,i.x,2.2+n*2.2,i.z,1.5-n*.12,2.2,{top:.92,seg:20});k.cyl(dark,i.x,13.2,i.z,1.5,.3,{seg:20}).cyl(0xffe9b8,i.x,13.5,i.z,.75,1.6,{seg:14,pat:'lamp'}).cyl(0xc93a3a,i.x,15.1,i.z,1.1,1.1,{top:.05,seg:14});const beam=spin(stage,i.x,14.3,i.z,0,q=>{q.box(0xfff3cf,3,0,0,6,.3,.3,{pat:'lamp'});},'y',.9);stage.moving.push(()=>{beam.visible=world.uNight.value>.25;});},
  rocks(k,i) {for(let n=0;n<5;n++) k.ball([0x8a867d,0x9c968a,0x77726a][n%3],i.x+(n-2)*.8,.3,i.z+(n%2)-.5,.8,.7,.8);},
};
/** A plane takes off and another lands, boats cross the bay and a blimp drifts over the stadium. */
export function ambient(stage:Stage) {
  const {theme,sea}=stage.hood;
  if(theme==='Havaalanı') {
    const plane=machine(k=>airliner(k,0x2f8f86,.95));stage.group.add(plane);
    stage.moving.push(t=>{const u=t%38,lift=Math.max(0,u-9);plane.visible=u<17||u>24;
      if(u<17) {plane.position.set(-40+u*u*.72,.05+lift*lift*.34,-29);plane.rotation.set(0,0,Math.min(.28,lift*.07));}
      else if(u>24) {const v=u-24,left=14-v;plane.position.set(38-v*(left>0?5.2:0)*.98,Math.max(0,(6-v))**2*.5+.05,-29);plane.rotation.set(0,Math.PI,v<6?.06:0);}});
  }
  if(sea) for(const [z,speed,kind] of [[34,2.2,0],[43,1.3,1],[29.5,3,2]] as const) {
    const boat=machine(k=>{if(kind===1) cargoship(k,26,0x3f5f7a);else k.at(0,0,0,Math.PI/2,()=>kind?fishboat(k,0xc4453c):yacht(k));});
    stage.group.add(boat);const dir=kind===2?-1:1;boat.rotation.y=dir>0?0:Math.PI;
    stage.moving.push(t=>{boat.position.set(dir*(((t*speed+z*7)%150)-75),Math.sin(t+z)*.1,(theme==='Liman'||theme==='Tersane')&&z<36?z+9:z);});
  }
  if(theme==='Spor') {const blimp=machine(k=>{k.ball(0xf4f5f3,0,0,0,4.2,1.5,1.5,{fine:true}).box(0xd9534a,0,0,0,3,1.2,3.02,{bevel:.5}).box(dark,0,-1.6,0,1.4,.5,.6);});stage.group.add(blimp);stage.moving.push(t=>{blimp.position.set(Math.cos(t*.07)*28,19,Math.sin(t*.07)*20);blimp.rotation.y=-t*.07-Math.PI/2;});}
}
