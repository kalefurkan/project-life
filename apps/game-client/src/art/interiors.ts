import * as T from 'three';
import {activitySpots,classDecor,shower} from '@life/world-system';
import {Kit,type Pattern} from './kit';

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
export function classroom(kind:keyof typeof campusLooks,furnish:(k:Kit,seat:number,trim:number)=>void,place='Çınar'):Room {
  const c=campusLooks[kind], white=c.board===0xf6f7f8;
  return room(11.2,10,{color:c.floor,pat:kind==='police'||kind==='jobs'?'check':'parquet'},c.wall,c.trim,3,k=>{
    const right=classDecor[2];
    furnish(k,c.seat,c.trim);
    k.block(0x8d9ba3,right.x,0,right.z,right.w,1,right.d,{pat:'metal'});
    if(kind==='school') k.cyl(0x6b4a2f,right.x,1,right.z,.16,.1).ball(0x4f93c4,right.x,1.4,right.z,.3).ball(0x69a857,right.x+.12,1.45,right.z+.16,.16);
    else if(kind==='university') for(const [i,color] of [0x5fb6d3,0x8fd06a,0xd8503f].entries()) k.cyl(color,right.x,1,right.z-.5+i*.5,.12,.34,{top:.4,pat:'glass'});
    else if(kind==='police') k.block(0x24446e,right.x,1,right.z-.3,.5,.22,.5,{bevel:.1}).block(0x46583a,right.x,1,right.z+.4,.5,.22,.5,{bevel:.1});
    else k.ball(0xf2c230,right.x,1.1,right.z-.4,.26,.2,.3).cyl(0x3a444b,right.x,1.1,right.z+.4,.3,.12,{rx:Math.PI/2}).cyl(0xc9cdca,right.x,1.1,right.z+.4,.14,.16,{rx:Math.PI/2});
    rug(k,0,-2.2,4,1,c.accent,c.wall);
  },{north(k){
    k.box(c.trim,0,1.65,.11,5.2,1.7,.07).box(c.board,0,1.65,.16,5,1.5,.05).block(c.trim,0,.78,.2,5,.06,.14);
    const ink=white?[0xd8503f,0x3f7fb0,0x4f9a63]:[0xf2efe4,0xf6d77a,0xf2efe4];
    for(let i=0;i<3;i++) k.box(ink[i],-1.7+i*.2,2.1-i*.3,.2,1.2-i*.2,.05,.02);
    if(kind==='jobs') k.cyl(0xd8503f,1.5,1.7,.18,.4,.04,{rx:Math.PI/2}).cyl(c.board,1.5,1.7,.2,.3,.04,{rx:Math.PI/2});
    else for(const [i,h] of [.4,.8,.6].entries()) k.box(ink[i],1+i*.4,1.2+h/2,.2,.26,h,.02);
    k.sign(c.title.replace('Çınar',place),0,2.72,.2,4,.4,'#'+c.trim.toString(16).padStart(6,'0'));
  },west(k){for(const x of [-2.6,.6,3.4]) windowPane(k,x,1.75,1.7,1.2,0xffffff);},
    east(k){picture(k,-3,1.8,1.1,.8,0xbcd0d6,c.accent);picture(k,2,1.8,.8,1.1,0xf0e2c4,c.trim);
      if(kind==='police'||kind==='university') {k.cyl(0xc49a4a,0,1.9,.14,.36,.06,{rx:Math.PI/2,seg:8}).cyl(c.accent,0,1.9,.19,.22,.05,{rx:Math.PI/2,seg:20});}}});
}
