import * as T from 'three';
import {activitySpots,barberFurniture,classDecor,classDesks,classSeats,decor,edges,officeFurniture,shelves,shower} from '@life/world-system';
import {dice,Kit,type Pattern} from './kit';
import {bench,bush,busStop,bin,flowers,lamp,tree} from './props';

/** A room whose walls step aside when they would stand between the camera and the player. */
export type Room={group:T.Group;size:[number,number];face:(toCamera:T.Vector3)=>void;outdoor?:boolean};
type Wall=(k:Kit,length:number)=>void;
export function room(w:number,d:number,floor:{color:number;pat:Pattern},wall:number,skirting:number,height:number,fill:(k:Kit)=>void,walls:{north?:Wall;west?:Wall;east?:Wall;south?:Wall}={},doorSide='south',pattern:Pattern='plain',k=new Kit(60)):Room {
  const group=new T.Group();
  k.box(floor.color,0,-.1,0,w+.3,.2,d+.3,{pat:floor.pat,bevel:0});k.box(0x3a3f44,0,-.45,0,w+.5,.5,d+.5);
  fill(k);
  const sides=[['north',w,0,-d/2-.1,0],['south',w,0,d/2+.1,Math.PI],['west',d,-w/2-.1,0,Math.PI/2],['east',d,w/2+.1,0,-Math.PI/2]] as const;
  const tall=sides.map(([name,length,x,z,ry])=>{
    const q=new Kit(60), doorway=name===doorSide;
    const gap=doorway?1.7:0;
    for(const s of doorway?[-1,1]:[0]) {
      const part=doorway?(length-gap)/2:length, at=s*(gap/2+part/2);
      k.at(x,0,z,ry,()=>{k.block(skirting,at,0,0,part+(doorway?0:.36),.22,.2);});
      q.at(x,0,z,ry,()=>{q.block(wall,at,.2,0,part+(doorway?0:.36),height-.2,.18,{pat:pattern,bevel:.01}).block(skirting,at,height-.02,0,part+(doorway?0:.36),.08,.24).block(skirting,at,.2,.1,part,.1,.06);});
    }
    if(doorway) {
      q.at(x,0,z,ry,()=>{q.block(wall,0,2.3,0,gap,height-2.3,.18,{pat:pattern});for(const s of [-1,1]) q.block(skirting,s*gap/2,0,0,.14,2.35,.26);q.block(skirting,0,2.26,0,gap+.28,.14,.26);});
      k.at(x,0,z,ry,()=>k.block(0x5b4a3c,0,-.02,.55,1.5,.05,.8,{pat:'carpet'}));
    }
    q.at(x,0,z,ry,()=>walls[name]?.(q,length));
    const mesh=q.build();group.add(mesh);
    return {mesh,normal:new T.Vector3(Math.sin(ry),0,Math.cos(ry))};
  });
  group.add(k.build());
  return {group,size:[w,d],face(toCamera){for(const t of tall) t.mesh.visible=t.normal.dot(toCamera)>-.12;}};
}
export const windowPane=(k:Kit,x:number,y:number,w:number,h:number,frame:number,curtain?:number)=>{
  k.box(frame,x,y,.11,w+.18,h+.18,.08).box(0xbfe0ee,x,y,.14,w,h,.06,{pat:'lamp',bevel:.005}).box(frame,x,y,.18,.05,h,.04).box(frame,x,y,.18,w,.05,.04);
  if(curtain!==undefined) {for(const s of [-1,1]) for(let i=0;i<3;i++) k.box(curtain,x+s*(w/2+.02-i*.11),y-.1,.22+(i%2)*.04,.13,h+.5,.07);k.cyl(0x6b5a4b,x-w/2-.3,y+h/2+.1,.26,.03,w+.6,{rz:-Math.PI/2,seg:6});}
};
export const picture=(k:Kit,x:number,y:number,w:number,h:number,a:number,b:number)=>{k.box(0x4a3a2c,x,y,.11,w+.12,h+.12,.06).box(a,x,y,.14,w,h,.05).box(b,x-w*.1,y-h*.16,.17,w*.6,h*.4,.02).ball(0xf6e6b8,x+w*.22,y+h*.2,.17,h*.13,h*.13,.02);};
export const plant=(k:Kit,x:number,z:number,s=1,pot=0xb86b4b)=>{k.cyl(pot,x,0,z,.2*s,.42*s,{top:1.25}).cyl(0x4d3d2e,x,.4*s,z,.22*s,.03);for(let i=0;i<9;i++) {const a=i*2.4;k.ball([0x4f8a4b,0x5f9c53,0x437a44][i%3],x+Math.cos(a)*.22*s,(.6+i*.09)*s,z+Math.sin(a)*.22*s,.13*s,.26*s,.13*s,{pat:'leaves',rz:Math.cos(a)*.5,rx:-Math.sin(a)*.5});}};
export const chair=(k:Kit,x:number,z:number,ry:number,seat:number,leg=0x2f363b)=>k.at(x,0,z,ry,()=>{k.block(seat,0,.46,0,.5,.09,.5,{bevel:.04}).box(seat,0,.84,-.24,.48,.56,.08,{bevel:.04,rx:-.1}).cyl(leg,0,.08,0,.04,.4);for(let i=0;i<5;i++) k.box(leg,Math.cos(i*1.257)*.16,.06,Math.sin(i*1.257)*.16,.34,.05,.05,{ry:-i*1.257});});
const rug=(k:Kit,x:number,z:number,w:number,d:number,a:number,b:number)=>{k.block(a,x,-.01,z,w,.03,d,{pat:'carpet'}).block(b,x,0,z,w-.3,.03,d-.3,{pat:'carpet'}).block(a,x,.01,z,w-.6,.03,d-.6,{pat:'carpet'});};

export function market():Room {
  const roll=dice(19), goods=[0xd8503f,0xe9a93b,0x4f9a63,0x3f7fb0,0xb75286,0xefe7d6,0x7b4fa0,0xe77a35];
  return room(11.4,9.4,{color:0xe9e6dd,pat:'check'},0xf3efe4,0x2b8a67,3,k=>{
    // Aisle shelves, stocked on three levels from both sides.
    shelves.slice(0,3).forEach(({x,z,w,d},n)=>{
      k.block(0xd9dcd9,x,0,z,w,.16,d).block(0xc9cdca,x,.16,z,.1,1.5,d);
      for(let level=0;level<3;level++) {
        const y=.2+level*.48;
        k.block(0xf0f1ee,x,y-.04,z,w,.05,d).block(goods[(n*3+level)%8],x,y-.05,z,w+.03,.07,d+.01);
        for(const s of [-1,1]) for(let i=0;i<Math.floor(d/.3);i++) {
          const c=goods[Math.floor(roll()*8)],pz=z-d/2+.2+i*.3,px=x+s*(w/2-.18),h=.22+roll()*.14;
          if((i+level)%3===0) k.cyl(c,px,y,pz,.09,h,{seg:8}); else k.block(c,px,y,pz,.2,h,.22,{bevel:.02});
        }
      }
      k.block(0x2b8a67,x,1.66,z,w+.04,.1,d+.04);
    });
    // Checkout.
    const desk=shelves[3];
    k.block(0x2b8a67,desk.x,0,desk.z,desk.w,.82,desk.d,{bevel:.06}).block(0x3a4146,desk.x-.2,.82,desk.z,1.4,.07,.6).block(0xf3efe4,desk.x,.8,desk.z,desk.w+.1,.06,desk.d+.08);
    k.block(0x2c3338,desk.x+.6,.86,desk.z,.4,.1,.34).box(0x2c3338,desk.x+.6,1.14,desk.z+.04,.36,.28,.06,{rx:-.3}).box(0x9fd6c2,desk.x+.6,1.15,desk.z-.0,.3,.22,.05,{rx:-.3,pat:'screen'});
    for(const [i,c] of [0xd8503f,0xe9a93b,0x4f9a63].entries()) k.block(c,desk.x-.7+i*.26,.88,desk.z+.1,.18,.2,.16);
    k.cyl(0xc9cdca,desk.x+.9,0,desk.z-.7,.03,1.6,{seg:6}).box(0xe9a93b,desk.x+.9,1.7,desk.z-.7,.5,.32,.06);
    // Chilled wall.
    const cold=decor.market[0];
    k.block(0xdfe6e8,cold.x,0,cold.z,cold.w,2.15,cold.d,{bevel:.04});
    for(let i=0;i<7;i++) {
      const x=cold.x-cold.w/2+.8+i*1.5;
      k.box(0xcdeaf2,x,1.1,cold.z+.4,1.36,1.8,.05,{pat:'lamp'});
      for(let l=0;l<4;l++) {k.box(0xffffff,x,.36+l*.45,cold.z+.43,1.3,.04,.1);for(let b=0;b<6;b++) k.cyl(goods[(i+l*2+b%2)%8],x-.52+b*.21,.39+l*.45,cold.z+.45,.07,.28,{seg:7});}
      k.box(0x98a5aa,x+.6,1.1,cold.z+.52,.04,.7,.06);
    }
    // Produce wall: tilted crates.
    const green=decor.market[1];
    k.block(0x9b7148,green.x,0,green.z,green.w,.55,green.d,{pat:'planks'});
    for(let i=0;i<6;i++) {
      const z=green.z-green.d/2+.45+i*.82;k.box(0xb98a56,green.x,.72,z,.78,.22,.7,{rz:-.3,pat:'planks'});
      const c=[0xd8443a,0xe8953a,0x6fa544,0xe9c84a,0x8a4a8f,0xb9d06a][i];
      for(let f=0;f<12;f++) k.ball(c,green.x-.26+(f%4)*.18,.92-(f%4)*.055,z-.2+Math.floor(f/4)*.2,.105);
    }
    // Baskets and a trolley by the door.
    for(let i=0;i<4;i++) k.block(0xc23f3a,-1.9,i*.12,3.9,.6,.16,.42,{bevel:.05});
    k.block(0xa7b1b6,-2.9,.4,3.8,.5,.4,.8).block(0x6e7a80,-2.9,.2,3.8,.44,.06,.8);
    plant(k,5.2,4.1,1);k.block(0xe9a93b,2.2,0,4.2,.9,.3,.5).block(0xd8503f,2.2,.3,4.2,.7,.3,.4);
  },{north(k){k.block(0x2b8a67,0,2.3,.14,11.3,.6,.1);k.sign('Çınar Market · Taze ve günlük',0,2.6,.21,6,.44,'#2b8a67');},
    west(k){k.block(0x7fae55,0,2.3,.14,9,.6,.1);k.sign('Meyve · Sebze',0,2.6,.21,3,.44,'#7fae55');for(const x of [-2.8,2.8]) windowPane(k,x,1.5,1.2,1,0xffffff);},
    east(k){windowPane(k,-2,1.6,1.6,1.2,0xffffff);k.box(0xe9a93b,1.4,1.7,.12,1.6,1.1,.05);k.sign('İndirim',1.4,1.8,.16,1.4,.5,'#c23f3a');}});
}

export function barbershop():Room {
  const leather=0x7c2f2c, chrome=0xc5ccd0, teal=0x24525c, brass=0xc49a4a;
  return room(8.9,7.4,{color:0x8a5a38,pat:'parquet'},0xe7dcc6,0x1c3f47,2.9,k=>{
    for(const {x,z,w,d} of barberFurniture.slice(0,2)) {
      k.block(0x3a2a20,x,0,z,w,.9,d,{pat:'planks'}).block(0xe9e4da,x,.9,z,w+.1,.08,d+.08,{bevel:.03});
      for(const [i,c] of [0x3f7fb0,0xd8503f,0x4f9a63,0xe9c84a,0xffffff].entries()) k.cyl(c,x-w*.36+i*.2,.98,z-.12,.05,.2+(i%3)*.07,{seg:8}).cyl(brass,x-w*.36+i*.2,1.18+(i%3)*.07,z-.12,.03,.06,{seg:6});
      k.ball(0xe9e4da,x+w*.28,.98,z+.06,.26,.08,.2).cyl(chrome,x+w*.28,.98,z-.2,.03,.24,{seg:6});
      for(const o of [-.5,0,.5]) k.box(brass,x+o,.5,z+d/2+.02,.2,.04,.04);
    }
    for(const {x,z} of barberFurniture.slice(2,4)) {
      k.cyl(chrome,x,0,z,.46,.08,{seg:24,top:.9}).cyl(chrome,x,.08,z,.11,.4).block(0x2a2f33,x,.46,z,.74,.08,.74);
      k.box(leather,x,.62,z,.74,.2,.74,{bevel:.08}).box(leather,x,1.02,z+.36,.7,.72,.18,{bevel:.08,rx:.14}).box(leather,x,1.48,z+.44,.36,.2,.14,{bevel:.06});
      for(const s of [-.43,.43]) k.box(chrome,x+s,.72,z,.06,.3,.1).box(leather,x+s,.88,z,.12,.09,.62,{bevel:.03});
      k.box(chrome,x,.24,z-.62,.06,.06,.5,{rx:.4}).box(chrome,x,.14,z-.8,.5,.04,.24);
    }
    const bench0=barberFurniture[4];
    k.block(0x3a2a20,bench0.x,0,bench0.z,bench0.w,.34,bench0.d,{pat:'planks'});for(const s of [-.5,.5]) k.box(leather,bench0.x+.06,.44,bench0.z+s,bench0.w-.1,.2,.96,{bevel:.08});k.box(leather,bench0.x-.4,.82,bench0.z,.2,.7,bench0.d,{bevel:.08});
    const [stand,sink]=decor.barber;
    k.block(0x3a2a20,stand.x,0,stand.z,stand.w,1.9,stand.d,{pat:'planks'});for(let l=0;l<4;l++) {k.box(0x5a4332,stand.x-.2,.3+l*.45,stand.z,.5,.04,stand.d-.15);for(let i=0;i<7;i++) k.cyl([0xd8503f,0xe9c84a,0x3f7fb0,0xffffff][(i+l)%4],stand.x-.3,.32+l*.45,stand.z-.9+i*.3,.06,.24,{seg:7});}
    k.block(0xf2f2ee,sink.x,0,sink.z,sink.w,.85,sink.d,{bevel:.08}).ball(0xd7e6ea,sink.x,.88,sink.z+.05,.4,.1,.22).cyl(chrome,sink.x,.85,sink.z-.2,.03,.4,{seg:6}).box(chrome,sink.x,1.24,sink.z-.08,.05,.05,.28);
    rug(k,0,2.2,3,1.4,0x7c2f2c,0xd9c7a1);plant(k,-3.9,3.1,1.1,0x24525c);plant(k,-3.9,-3.2,.8,0x24525c);
    k.cyl(brass,3.9,0,3.1,.04,1.8,{seg:8}).cyl(brass,3.9,0,3.1,.24,.05);for(let i=0;i<5;i++) k.ball(brass,3.9+Math.cos(i*1.26)*.16,1.75,3.1+Math.sin(i*1.26)*.16,.05);
    k.box(0x2f5f9f,3.9+.12,1.4,3.1,.16,.7,.3,{bevel:.06});
    // Cut hair on the floor by the chairs.
    const roll=dice(3);for(let i=0;i<16;i++) k.ball(0x3a2d24,-2.35+(roll()-.5)*2,.0,-.2+roll()*.7,.07,.015,.04);
  },{north(k){
    k.block(teal,0,.2,.1,8.8,1,.06,{pat:'planks'}).block(brass,0,1.2,.12,8.8,.06,.08);
    for(const {x,w} of barberFurniture.slice(0,2)) {
      k.box(brass,x,1.95,.13,w*.8,1.3,.08,{bevel:.03}).box(0xb9d3da,x,1.95,.17,w*.72,1.16,.04,{pat:'glass',bevel:.005});
      for(const s of [-1,1]) for(let i=0;i<4;i++) k.ball(0xffe3a4,x+s*w*.43,1.5+i*.3,.2,.06,.06,.06,{pat:'lamp'});
    }
    k.sign('Çınar Berberi',-.45,2.5,.2,1.1,.26,'#7c2f2c');
  },west(k){k.block(teal,0,.2,.1,7.3,1,.06,{pat:'planks'}).block(brass,0,1.2,.12,7.3,.06,.08);picture(k,-1.9,1.9,.8,.6,0xd9c7a1,0x7c2f2c);picture(k,-.9,1.95,.6,.8,0xa9c0c4,0x24525c);k.cyl(0x3a2a20,1,1.96,.12,.34,.08,{rx:Math.PI/2,seg:22}).cyl(0xfff7e6,1,1.96,.17,.28,.04,{rx:Math.PI/2,seg:22}).box(0x222222,1,2.05,.22,.03,.2,.02).box(0x222222,1.07,1.96,.22,.16,.03,.02);},
    east(k){k.block(teal,0,.2,.1,7.3,1,.06,{pat:'planks'});windowPane(k,-1.8,1.9,1.4,1,0x1c3f47);picture(k,2.6,1.9,.7,.9,0xe7dcc6,0x7c2f2c);}});
}

export function officeInterior():Room {
  const frame=0x2a3c4a;
  return room(11,11.2,{color:0x6f8391,pat:'carpet'},0xe9edee,0x33495a,3,k=>{
    for(let i=0;i<5;i++) k.block(0x5f7382,-4.4+i*2.2,-.02,0,.06,.03,11,{pat:'flat'});
    officeFurniture.slice(0,3).forEach(({x,z,w,d})=>{
      k.block(0xe8ddcb,x,.72,z,w,.07,d,{bevel:.02,pat:'planks'});for(const s of [-.8,.8]) {k.block(frame,x+s,0,z,.06,.72,d-.2);}
      k.block(frame,x,.3,z-d/2+.08,w-.2,.42,.05);
      for(const s of [-.38,.38]) {k.block(0x20282e,x+s,.79,z-.2,.2,.04,.16).block(0x20282e,x+s,.8,z-.22,.04,.22,.04).box(0x20282e,x+s,1.18,z-.2,.68,.42,.05).box(0x7fc0d8,x+s,1.18,z-.17,.62,.36,.02,{pat:'screen'});}
      k.block(0xf2f2f0,x,.79,z+.2,.5,.03,.18).block(0xf2f2f0,x+.42,.79,z+.2,.1,.03,.15).cyl(0xd8503f,x-.7,.79,z+.25,.06,.14,{seg:10});
      for(let i=0;i<3;i++) k.block(0xffffff,x+.68,.79+i*.02,z+.1,.3,.02,.4,{ry:i*.1});
      chair(k,x,z+1.0,Math.PI,[0x2f7f78,0xd9773f,0x3f6fa0][Math.round(x/3)+1]);
    });
    officeFurniture.slice(3).forEach(({x,z,w,d},n)=>{
      k.block(0xc9b394,x,0,z,w,.72,d,{pat:'planks'}).block(0xf0e9dc,x,.72,z,w+.06,.05,d+.06);
      for(let i=0;i<3;i++) {const c=[0xd8703f,0x4f9a7b,0xe0b84a][(i+n)%3];k.block(c,x-.62+i*.62,.78,z,.42,.26,.5,{bevel:.02}).box(0xffffff,x-.62+i*.62,.92,z+.26,.22,.1,.02).block(0xffffff,x-.62+i*.62,.98,z,.34,.1,.4);}
      for(let i=0;i<3;i++) k.box(0x8c7657,x-.62+i*.62,.36,z+d/2+.01,.5,.5,.03).box(frame,x-.62+i*.62,.46,z+d/2+.04,.2,.04,.03);
    });
    const [printer,cabinet,sofa]=decor.office;
    k.block(0xe6e9ea,printer.x,0,printer.z,printer.w,.8,printer.d,{bevel:.05}).block(0x3a444b,printer.x,.8,printer.z,printer.w-.1,.3,printer.d-.1,{bevel:.05}).box(0xffffff,printer.x+.2,1.14,printer.z,.4,.02,.5).box(0x8fd6b0,printer.x+.46,.95,printer.z+.3,.02,.12,.2,{pat:'screen'});
    k.block(0x7b8c98,cabinet.x,0,cabinet.z,cabinet.w,1.9,cabinet.d,{pat:'metal'});for(let r=0;r<4;r++) for(let c=0;c<3;c++) {k.box(0x8d9eaa,cabinet.x-cabinet.w/2-.01,.28+r*.45,cabinet.z-.86+c*.86,.04,.4,.8).box(0x2a3c4a,cabinet.x-cabinet.w/2-.05,.34+r*.45,cabinet.z-.86+c*.86,.04,.04,.26);}
    k.block(0x35655f,sofa.x-.05,.1,sofa.z,.9,.34,sofa.d,{bevel:.1}).box(0x35655f,sofa.x-.38,.66,sofa.z,.24,.6,sofa.d,{bevel:.1});for(const s of [-1,1]) k.box(0x35655f,sofa.x,.5,sofa.z+s*(sofa.d/2-.12),.9,.4,.24,{bevel:.1});
    k.box(0xe0b84a,sofa.x-.14,.6,sofa.z-.5,.16,.4,.4,{bevel:.07,rz:.3});
    k.cyl(0xe8ddcb,-3.6,.4,3.6,.5,.05,{seg:22}).cyl(frame,-3.6,0,3.6,.05,.4);k.block(0x3f6fa0,-3.65,.45,3.5,.3,.03,.22);
    // Glass meeting booth in the corner, low enough to see over.
    k.block(frame,4.9,0,-.2,1,.06,.06).box(0xa9ccd6,4.9,.7,-2.1,1,1.2,.05,{pat:'glass'});
    plant(k,4.9,4.8,1.3,0xe8e4da);plant(k,-4.9,1.8,1,0xe8e4da);plant(k,-2.9,-4.9,1.1,0xe8e4da);plant(k,4.9,1.4,1,0xe8e4da);
    k.cyl(0xd9eef4,4.95,0,2.6,.2,.9,{seg:12}).cyl(0x9fd0e2,4.95,.9,2.6,.19,.5,{seg:12,pat:'glass'});
  },{north(k){
    for(const x of [-3.3,0,3.3]) windowPane(k,x,1.6,2.3,1.5,frame);
    k.sign('Çınar Ofis',0,2.68,.14,2.6,.4,'#33495a');
  },west(k){k.box(0xffffff,-2.6,1.6,.12,2.6,1.4,.06).box(frame,-2.6,1.6,.1,2.75,1.55,.04);for(const [i,h] of [.4,.7,.55,.95,.8].entries()) k.box([0x2f7f78,0xd9773f,0x3f6fa0,0xe0b84a,0x8c5a9e][i],-3.5+i*.42,1.06+h/2,.16,.26,h,.02);picture(k,2.6,1.7,1.4,1,0xbcd0d6,0x33495a);},
    east(k){k.block(0x2f7f78,3.2,.2,.1,3.6,2.8,.04);picture(k,3.2,1.7,1.6,1,0xf0e2c4,0xd9773f);windowPane(k,-1.4,1.6,1.8,1.4,frame);}});
}

export function lodgingInterior():Room {
  const oak=0xa87648;
  return room(7.3,6.9,{color:0xc79a68,pat:'planks'},0xc9d6c4,0xf4efe3,2.8,k=>{
    // Bed with folded blanket and two pillows.
    k.block(oak,-1.9,0,-1.8,1.45,.3,2.2,{pat:'planks'}).box(oak,-1.9,.62,-2.86,1.5,1,.1,{pat:'planks',bevel:.05}).box(0xf6f1e6,-1.9,.42,-1.8,1.36,.26,2.1,{bevel:.1});
    k.box(0x3f6f8c,-1.9,.53,-1.4,1.44,.14,1.35,{bevel:.06,pat:'carpet'}).box(0xe9dcc0,-1.9,.58,-2.04,1.44,.1,.28,{bevel:.04,pat:'carpet'}).box(0xffffff,-2.2,.64,-2.5,.58,.2,.4,{bevel:.09,rx:-.12}).box(0xffffff,-1.6,.64,-2.5,.58,.2,.4,{bevel:.09,rx:-.12});
    k.block(oak,-2.95,0,-2.7,.5,.5,.5,{pat:'planks'}).cyl(0x6f5a42,-2.95,.5,-2.7,.09,.18).cyl(0xffe6b0,-2.95,.66,-2.7,.2,.26,{top:.65,pat:'lamp'});
    // Wardrobe.
    k.block(0x8d6a48,2,0,-2,1.5,.1,.8).block(0xb58a5e,2,.1,-2,1.5,1.9,.8,{pat:'planks',bevel:.03});for(const s of [-.38,.38]) k.box(0xc79a6c,2+s,1.05,-1.58,.68,1.7,.04,{pat:'planks'}).box(0x3a2c20,2+s*.16,1.05,-1.54,.04,.3,.04);
    k.block(0x7b5a3c,1.8,2,-2,.6,.28,.4,{bevel:.06}).block(0x3f6f8c,2.4,2,-2,.4,.2,.4);
    const [kitchen,desk]=decor.lodging;
    k.block(0x4d6a63,kitchen.x,0,kitchen.z,kitchen.w,.82,kitchen.d,{bevel:.03}).block(0xe9e4da,kitchen.x,.82,kitchen.z,kitchen.w+.06,.07,kitchen.d+.04);
    for(const s of [-.2,.2]) k.cyl(0x22292d,kitchen.x+s*.8,.88,kitchen.z-.45,.14,.03,{seg:14});k.cyl(0xc0473c,kitchen.x-.14,.91,kitchen.z-.45,.15,.18,{seg:14});k.ball(0xc6d0d4,kitchen.x,.9,kitchen.z+.4,.26,.06,.22).cyl(0xc6d0d4,kitchen.x-.26,.88,kitchen.z+.4,.03,.3,{seg:6});
    for(const s of [-.4,.4]) k.box(0x587770,kitchen.x+.46,.42,kitchen.z+s,.03,.66,.7).box(0xd2ac62,kitchen.x+.49,.66,kitchen.z+s,.03,.04,.24);
    k.block(oak,desk.x,.68,desk.z,desk.w,.06,desk.d,{pat:'planks'});for(const s of [-.52,.52]) k.block(oak,desk.x+s,0,desk.z,.06,.68,.5);k.block(0x26303a,desk.x,.74,desk.z,.5,.03,.34).box(0x26303a,desk.x,.92,desk.z-.16,.5,.34,.03,{rx:-.2}).box(0x8fc3dd,desk.x,.92,desk.z-.14,.44,.28,.02,{rx:-.2,pat:'screen'});
    for(const [i,c] of [0xd8503f,0x2f7f78,0xe0b84a].entries()) k.block(c,desk.x+.42+i*.06,.74,desk.z-.1,.05,.24,.18);
    // Shower corner: tiles, tray, glass, rain head.
    k.block(0xbfd6da,shower.x,-.01,shower.z,1.5,.03,1.5,{pat:'check'}).block(0xf4f6f5,shower.x,0,shower.z,shower.w,.12,shower.d,{bevel:.05}).cyl(0x98a5aa,shower.x,.11,shower.z,.06,.02,{seg:10});
    k.box(0xcfe6ea,shower.x,1.05,shower.z-shower.d/2,shower.w,1.9,.04,{pat:'glass'}).box(0xb7c0c4,shower.x-shower.w/2,1.05,shower.z-shower.d/2,.05,2,.05);
    k.cyl(0xb7c0c4,shower.x+.48,.4,shower.z,.03,1.8,{seg:6}).box(0xb7c0c4,shower.x+.24,2.18,shower.z,.5,.04,.04).cyl(0xb7c0c4,shower.x,2.12,shower.z,.2,.04,{seg:18});
    k.box(0xe58a6a,shower.x+.45,.9,shower.z+.36,.1,.2,.1).cyl(0x3f7fb0,shower.x+.45,.8,shower.z+.2,.04,.22,{seg:7});
    rug(k,-.2,.6,2.2,1.5,0xb4543f,0xe9dcc0);rug(k,1.55,.4,.8,.8,0x3f7f8c,0xcfe6ea);
    chair(k,.35,-2.35,Math.PI,0x3f6f8c,0x6f5a42);plant(k,3.2,2.9,.9);plant(k,-3.2,2.9,1.1,0x4d6a63);
    k.box(0x4a4f55,-.5,.05,2.95,.4,.1,.2).box(0xd1c6ab,-.2,.05,2.95,.12,.1,.28).box(0xd1c6ab,-.04,.05,2.95,.12,.1,.28);
  },{north(k){windowPane(k,.35,1.75,1.5,1.1,0xffffff,0xe0b184);picture(k,-1.9,1.8,.9,.6,0xe9dcc0,0x3f6f8c);},
    west(k){k.box(0xa87648,-.2,1.9,.22,1.6,.06,.3,{pat:'planks'});for(const [i,c] of [0xd8503f,0xe9e4da,0x4f9a63,0xe0b84a].entries()) k.cyl(c,-.7+i*.32,1.93,.22,.08,.2,{seg:8});k.box(0xe9efe9,-1.2,1.2,.1,1.7,.7,.03,{pat:'check'});picture(k,2,1.7,.7,.9,0xf0e2c4,0xb4543f);},
    east(k){k.box(0xd7e8ea,-.45,1.2,.1,1.9,2.2,.04,{pat:'check'});k.cyl(0x8d6a48,1.8,1.7,.12,.36,.05,{rx:Math.PI/2,seg:24}).cyl(0xcfe1e8,1.8,1.7,.16,.31,.03,{rx:Math.PI/2,seg:24,pat:'glass'});}});
}

export function ihlamurSquare():Room {
  const k=new Kit(), {x:ex,z:ez}=edges.ihlamur;
  for(const x of [-1,1]) for(const z of [-1,1]) k.flat(0x7fa556,x*16,-.02,z*14,32,28,{pat:'grass'});
  k.flat(0xcbb898,0,.03,.4,ex*2+1,ez*2-1,{pat:'slabs'}).flat(0xa57f5f,0,.035,2,4.4,.4,{pat:'slabs'}).cyl(0xb98f72,0,.01,2,2.2,.03,{seg:30}).cyl(0xdfcfb1,0,.02,2,1.8,.03,{seg:30});
  // Station hall with a clock gable and a long platform roof.
  k.block(0xb9674b,0,0,-4,10,2.9,2,{pat:'brick'}).block(0xf0e4cd,0,0,-4,10.1,.5,2.1,{pat:'stone'}).block(0xf0e4cd,0,2.75,-4,10.3,.22,2.3);
  k.at(0,0,-4,Math.PI/2,()=>{k.gable(0xb9674b,0,2.95,0,2.2,1.2,10,{pat:'brick'});for(const s of [-1,1]) k.box(0x4b5f66,s*.72,3.42,0,1.9,.14,10.7,{rz:-s*.83,pat:'tiles'});});
  k.block(0xf0e4cd,0,0,-2.95,2.6,3.7,.3).gable(0xf0e4cd,0,3.7,-2.95,2.9,.9,.4).cyl(0x3b4a50,0,3.3,-2.76,.42,.06,{rx:Math.PI/2,seg:24}).cyl(0xfff7e6,0,3.3,-2.72,.36,.06,{rx:Math.PI/2,seg:24,pat:'lamp'});
  for(const x of [-3.9,-2.4,2.4,3.9]) k.box(0xf0e4cd,x,1.45,-2.98,1,1.7,.1).box(0x7fa9bd,x,1.45,-2.94,.8,1.5,.1,{pat:'glass'});
  k.box(0x33463f,0,1.15,-2.78,1.4,2.2,.1).box(0x7fa9bd,0,1.35,-2.74,1.1,1.5,.08,{pat:'glass'});k.sign('Ihlamur İstasyonu',0,2.6,-2.76,2.5,.4,'#33463f');
  for(const x of [-4.4,-1.6,1.6,4.4]) k.cyl(0x33463f,x,0,-1.9,.07,2.5,{seg:8});k.block(0x4b5f66,0,2.5,-2.3,10.4,.12,1.4,{pat:'sheet'});
  // Rails behind the hall.
  k.flat(0x8b857a,0,.02,-7.4,44,2.4,{pat:'asphalt'});for(let i=0;i<44;i++) k.block(0x5f4a38,-21.5+i,.02,-7.4,.26,.08,1.9);for(const z of [-.55,.55]) k.block(0x8f999e,0,.1,-7.4+z,44,.1,.09,{pat:'metal'});
  k.cyl(0x8a7f6c,-4,0,-.5,1,.36,{seg:20}).cyl(0x4d3d2e,-4,.3,-.5,.9,.08,{seg:20,pat:'soil'});tree(k,-4,-.5,1);
  const kiosk=decor.ihlamur[0];
  k.block(0x2f7f78,kiosk.x,0,kiosk.z,kiosk.w,1.1,kiosk.d,{pat:'planks'}).block(0xf0e4cd,kiosk.x,1.1,kiosk.z,kiosk.w+.2,.08,kiosk.d+.2);for(const a of [-.7,.7]) for(const b of [-.5,.5]) k.block(0xf0e4cd,kiosk.x+a,1.1,kiosk.z+b,.08,1.2,.08);
  k.block(0xc9803c,kiosk.x,2.3,kiosk.z,kiosk.w+.6,.14,kiosk.d+.6).sign('Büfe',kiosk.x,2.1,kiosk.z+.66,1,.3,'#c9803c');
  for(const [i,c] of [0xd8503f,0xe9a93b,0x4f9a63].entries()) k.block(c,kiosk.x-.4+i*.4,1.18,kiosk.z+.3,.24,.2,.2);
  bench(k,-6.1,2.2,Math.PI/2);bench(k,6.1,2.2,-Math.PI/2);bench(k,-2.2,-1.4,0);bin(k,6,.6);
  flowers(k,-6,4.9,1.4,.9,9);flowers(k,6,4.9,1.4,.9,12);lamp(k,-6.3,.4,0);lamp(k,6.3,3.6,Math.PI);busStop(k,0,7.4,Math.PI,'Çınar Hattı');
  const roll=dice(21);
  for(let i=0;i<60;i++) {const a=roll()*6.28,r=10+roll()*16,x=Math.cos(a)*r,z=Math.sin(a)*r*.9;if(Math.abs(z+7.4)<2||Math.abs(x)<8&&Math.abs(z)<7.6) continue;if(i%3) tree(k,x,z,i+40); else bush(k,x,z,i);}
  // Houses beyond the square.
  for(const [x,z,c] of [[-13,-2,0xe2b77a],[-13,5,0x8fb3a8],[13.4,-2.4,0xd8938a],[13.4,5,0xe7ddd0]] as const) {
    k.block(c,x,0,z,4.4,3,4.6).at(x,0,z,0,()=>{k.gable(c,0,3,0,4.4,1.6,4.5);for(const s of [-1,1]) k.box(0x9c4c3b,s*1.22,3.82,0,2.9,.15,5.2,{rz:-s*.63,pat:'tiles'});
      for(const [ry,out] of [[0,2.3],[Math.PI/2,2.2],[-Math.PI/2,2.2],[Math.PI,2.3]]) k.at(0,0,0,ry,()=>{for(const px of [-1.1,1.1]) k.box(0xfaf4e6,px,1.6,out,1,1.2,.1).box(0x7fa9bd,px,1.6,out+.04,.8,1,.1,{pat:'glass'});});});
  }
  const group=new T.Group();group.add(k.build());
  return {group,size:[80,70],outdoor:true,face(){/* open air */}};
}
/** Where the body rests during an indoor or outdoor activity: seat height and facing. */
export const restPoses={
  sleep:{x:-1.9,y:.62,z:-1.75,ry:0},shower:{x:shower.x,y:.12,z:shower.z,ry:-Math.PI/2},
  sport:{x:activitySpots.sport.x,y:.06,z:activitySpots.sport.z-1.1,ry:0},
  rest:{x:activitySpots.rest.x-.3,y:.02,z:activitySpots.rest.z,ry:Math.PI/2},
  social:{x:activitySpots.social.x,y:.06,z:activitySpots.social.z,ry:Math.PI*.75},
} as const;
/** The four teaching rooms share one plan; colours, wall signs and shelves tell them apart. */
const campusLooks={
  school:{title:'Çınar Okulu',board:0x2f5b46,wall:0xf2e6c8,trim:0x9a6a3c,seat:0xd98a35,floor:0xc79a68,accent:0xe0b84a},
  university:{title:'Çınar Üniversitesi',board:0xf6f7f8,wall:0xe9e6ef,trim:0x5b4a7d,seat:0x7a64a8,floor:0x9a6f4c,accent:0x7a64a8},
  police:{title:'Akademi dersliği',board:0xf6f7f8,wall:0xdfe6ec,trim:0x2c4a73,seat:0x34588f,floor:0x7f8c96,accent:0x34588f},
  jobs:{title:'Meslek kursları',board:0xf6f7f8,wall:0xe7efe6,trim:0x2b6f5a,seat:0x2f8f74,floor:0x9aa6a0,accent:0xe58a3a},
};
export function classroom(kind:keyof typeof campusLooks):Room {
  const c=campusLooks[kind], white=c.board===0xf6f7f8;
  return room(11.2,10,{color:c.floor,pat:kind==='police'||kind==='jobs'?'check':'parquet'},c.wall,c.trim,3,k=>{
    const [teacher,left,right]=classDecor;
    for(const [i,{x,z,w,d}] of classDesks.entries()) {
      k.block(0xe3c799,x,.7,z,w,.06,d,{bevel:.02,pat:'planks'});
      for(const s of [-.62,.62]) for(const t of [-.26,.26]) k.block(0x4a545b,x+s,0,z+t,.05,.7,.05);
      k.block([0xd8503f,0x3f7fb0,0x4f9a63][i%3],x-.35,.76,z,.26,.05,.34).block(0xffffff,x+.15,.76,z+.04,.3,.02,.4,{ry:.1});
      if(kind==='university'||kind==='jobs') k.block(0x2a3238,x+.15,.78,z-.08,.42,.03,.3).box(0x2a3238,x+.15,.95,z-.22,.42,.3,.03,{rx:-.2}).box(0x8fc3dd,x+.15,.95,z-.2,.37,.24,.02,{rx:-.2,pat:'screen'});
      const seat=classSeats[i];chair(k,seat.x,seat.z,Math.PI,c.seat);
    }
    k.block(c.trim,teacher.x,0,teacher.z,teacher.w,.74,teacher.d,{pat:'planks'}).block(0xe9dfca,teacher.x,.74,teacher.z,teacher.w+.1,.06,teacher.d+.08);
    k.ball(0xd8443a,teacher.x-.7,.88,teacher.z+.1,.1).block(0x3f7fb0,teacher.x+.5,.8,teacher.z,.4,.12,.3).block(0xe9a93b,teacher.x+.5,.92,teacher.z,.34,.08,.28,{ry:.2});
    k.block(c.trim,left.x,0,left.z,left.w,1.8,left.d,{pat:'planks'});
    for(let l=0;l<3;l++) for(let i=0;i<8;i++) k.block([0xd8503f,0xe9a93b,0x4f9a63,0x3f7fb0,0x8c5a9e][(i+l*2)%5],left.x+.4,.2+l*.55,left.z-.85+i*.24,.2,.36+(i%3)*.05,.17);
    k.block(0x8d9ba3,right.x,0,right.z,right.w,1,right.d,{pat:'metal'});
    if(kind==='school') k.cyl(0x6b4a2f,right.x,1,right.z,.16,.1).ball(0x4f93c4,right.x,1.4,right.z,.3).ball(0x69a857,right.x+.12,1.45,right.z+.16,.16);
    else if(kind==='university') for(const [i,color] of [0x5fb6d3,0x8fd06a,0xd8503f].entries()) k.cyl(color,right.x,1,right.z-.5+i*.5,.12,.34,{top:.4,pat:'glass'});
    else if(kind==='police') k.block(0x24446e,right.x,1,right.z-.3,.5,.22,.5,{bevel:.1}).block(0x46583a,right.x,1,right.z+.4,.5,.22,.5,{bevel:.1});
    else k.ball(0xf2c230,right.x,1.1,right.z-.4,.26,.2,.3).cyl(0x3a444b,right.x,1.1,right.z+.4,.3,.12,{rx:Math.PI/2}).cyl(0xc9cdca,right.x,1.1,right.z+.4,.14,.16,{rx:Math.PI/2});
    rug(k,0,-2.2,4,1,c.accent,c.wall);plant(k,-5,4.4,1.1);plant(k,5,4.4,1.1);plant(k,5,-.6,.9);
  },{north(k){
    k.box(c.trim,0,1.65,.11,5.2,1.7,.07).box(c.board,0,1.65,.16,5,1.5,.05).block(c.trim,0,.78,.2,5,.06,.14);
    const ink=white?[0xd8503f,0x3f7fb0,0x4f9a63]:[0xf2efe4,0xf6d77a,0xf2efe4];
    for(let i=0;i<3;i++) k.box(ink[i],-1.7+i*.2,2.1-i*.3,.2,1.2-i*.2,.05,.02);
    if(kind==='jobs') k.cyl(0xd8503f,1.5,1.7,.18,.4,.04,{rx:Math.PI/2}).cyl(c.board,1.5,1.7,.2,.3,.04,{rx:Math.PI/2});
    else for(const [i,h] of [.4,.8,.6].entries()) k.box(ink[i],1+i*.4,1.2+h/2,.2,.26,h,.02);
    k.sign(c.title,0,2.72,.2,4,.4,'#'+c.trim.toString(16).padStart(6,'0'));
  },west(k){for(const x of [-2.6,.6,3.4]) windowPane(k,x,1.75,1.7,1.2,0xffffff);},
    east(k){picture(k,-3,1.8,1.1,.8,0xbcd0d6,c.accent);picture(k,2,1.8,.8,1.1,0xf0e2c4,c.trim);
      if(kind==='police'||kind==='university') {k.cyl(0xc49a4a,0,1.9,.14,.36,.06,{rx:Math.PI/2,seg:8}).cyl(c.accent,0,1.9,.19,.22,.05,{rx:Math.PI/2,seg:20});}}});
}
