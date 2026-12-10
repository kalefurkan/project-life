import * as T from 'three';
import {buildingKinds,hood,hoodEdge,plotEdge,reservesMunicipalGround,seaStart,specOf,type Hood,type Opening} from '@life/world-system';
import type {HoodZone} from '@life/shared';
import {parasol} from '../buildings';
import {bakeShade,dice,Kit} from '../kit';
import {bench,bin,bush,cat,crate,flowers,hydrant,jobBoard,lamp,rock,tree} from '../props';
import {setReady} from '../photo-props';
import {glowPools} from '../district';
import {house,paint} from './houses';
import {streets} from '../streets';
import {fit,modelFor,newCity,place,signOf,type Placement} from '../city-q';
import {ambient,landmarks,type Moving} from './landmarks';
import {vehicle} from './machines';

const grounds={grass:0x8fb35a,dry:0xb3a271,sand:0xd9c894,paving:0x9fae72};
/** A tree model that suits the climate of the place. */
const treeIndex=(woods:Hood['woods'],i:number)=>woods==='pine'?i*7+3:i;
/** Draws one whole neighbourhood from its plan. */
export function neighbourhood(id:HoodZone) {
  const h=hood(id), k=new Kit(), {x:ex,z:ez}=hoodEdge, W=plotEdge.x*2, D=plotEdge.z*2, ground=grounds[h.ground??'grass'], roll=dice(h.col*31+h.row*7+5);
  const isWorking=industrial.includes(h.theme), isRural=rural.includes(h.theme);
  const pavement=h.sea?0xd2b9a2:isWorking?0xb8b6af:isRural?0xd2b58a:0xd9c4a0;
  const accents=h.sea?[0x277f88,0xefb65a]:isWorking?[0x496d82,0xf0ab49]:isRural?[0x758951,0xb66a48]:[0x8b618e,0x269b85];
  const bottom=h.sea?seaStart+.8:plotEdge.z, top=-plotEdge.z, pattern=h.ground==='sand'?'plain' as const:'grass' as const;
  for(let a=0;a<7;a++) for(let b=0;b<6;b++) {const d=(bottom-top)/6;k.flat(ground,(a-3)*W/7,-.02,top+d*(b+.5),W/7,d,{pat:pattern});}
  if(h.sea) {
    for(let a=0;a<7;a++) k.flat(0x3f9fb3,(a-3)*W/7,-.25,(seaStart+plotEdge.z)/2,W/7,plotEdge.z-seaStart,{pat:'water'});
    if(h.theme==='Plaj') for(let a=0;a<6;a++) k.flat(0xe8d5a0,(a-2.5)*20,.01,seaStart+.4,20,3,{pat:'plain'});
    else {k.flat(0xcfc4af,0,.04,seaStart-.8,W,2.4,{pat:'slabs'});for(let a=0;a<14;a++) k.block(0xb9b4a8,(a-6.5)*8.3,-1,seaStart+.6,8.3,1.15,.8,{pat:'stone'});
      if(h.theme!=='Burun') for(let a=0;a<20;a++) k.cyl(0x46525a,(a-9.5)*4.6,.1,seaStart+.4,.16,.5,{seg:8});}
  }
  // Roads: pavement, asphalt, middle line, kerb and crossings.
  if(newCity) streets(k,h.roads,{pavement,extend:()=>0});
  for(const r of h.roads) {
    const x=r.along==='x',length=r.length,n=Math.ceil(length/16);
    if(!newCity) {
    for(let a=0;a<n;a++) {
      const o=((a+.5)/n-.5)*length;
      for(const s of [-1,1]) {const off=s*(r.width/2+.75);k.flat(pavement,r.x+(x?o:off),x?.05:.052,r.z+(x?off:o),x?length/n:1.5,x?1.5:length/n,{pat:'stone'});}
      k.flat(0x5e5a56,r.x+(x?o:0),x?.07:.074,r.z+(x?0:o),x?length/n:r.width,x?r.width:length/n,{pat:'asphalt'});
    }
    const crossing=(px:number,pz:number,extra:number)=>h.roads.some(q=>q!==r&&(q.along==='x'?Math.abs(pz-q.z)<q.width/2+extra&&Math.abs(px-q.x)<q.length/2:Math.abs(px-q.x)<q.width/2+extra&&Math.abs(pz-q.z)<q.length/2));
    for(let o=-length/2+1;o<length/2;o+=2.4) {
      const px=r.x+(x?o:0),pz=r.z+(x?0:o);
      if(crossing(px,pz,1.6)) continue;
      k.flat(0xf1e6c8,px,.08,pz,x?1.15:.1,x?.1:1.15,{pat:'flat'});
      for(const s of [-1,1]) k.box(0xc9c3b6,px+(x?0:s*(r.width/2+.06)),.06,pz+(x?s*(r.width/2+.06):0),x?2.4:.16,.12,x?.16:2.4,{bevel:.02});
    }
    }
    for(const q of h.roads) if(q.along!==r.along&&Math.abs((x?q.x-r.x:q.z-r.z))<r.length/2&&Math.abs((x?r.z-q.z:r.x-q.x))<q.length/2+1) for(const s of [-1,1]) {
      const at=s*(q.width/2+1.1);if(x?Math.abs(q.x+at)>ex:r.z+Math.abs(r.length/2)<q.z+at) continue;
      for(let a=0;a<7;a++) {const o=(a+.5)*.6-2.1;k.flat(0xf4efe2,x?q.x+at:r.x+o,.086,x?r.z+o:q.z+at,x?1.3:.34,x?.34:1.3,{pat:'flat'});}
    }
  }
  paveOpenings(k,h.openings,hoodEdge);
  const stage={group:new T.Group(),moving:[] as Moving[],hood:h};
  // Phase 3 pilot (`?city=new`): the city building set replaces procedural houses, workplaces and some landmarks.
  const swaps:Placement[]=[];
  for(const item of h.items) {
    const model=newCity?modelFor(item):undefined;
    if(model) {
      const r=dice(item.seed), pick=<T>(l:readonly T[])=>l[Math.floor(r()*l.length)], group=/shop|mall/.test(item.kind)?paint.shop:/tower|twin|spire|office|lab/.test(item.kind)?paint.tower:/works|warehouse|silo/.test(item.kind)?paint.works:/stone/.test(item.kind)?paint.stone:paint.home;
      const scale=fit(model,item), sg=signOf(model);
      swaps.push({model,x:item.x,z:item.z,face:item.face,scale,style:{wall:pick(group),pat:'plain',trim:pick([0xffffff,0xf3e6d2,0xfaf4e8]),frame:pick([0x5a3a28,0x2f5a4a,0x3d5a6e,0x6b3a2a]),roof:/row|villa|cottage|cabin|stone|barn|barracks|icehouse|beachbar/.test(item.kind)||item.room==='w_farm'?pick(paint.roof):pick([0x5f676c,0x6f777c,0x4f5a60]),sign:pick(paint.sign)}});
      if(sg&&item.name) k.at(item.x,0,item.z,[0,Math.PI/2,Math.PI,-Math.PI/2][item.face]!,()=>{k.sign(item.name!,0,sg.z*scale[1],item.d/2+sg.out*scale[2]+.01,sg.w*scale[0],sg.h*scale[1],swaps[swaps.length-1]!.style!.sign as string);});
      continue;
    }
    if(buildingKinds[item.kind]) house(k,item,id==='n_altinkopru');
    else if(item.kind==='station') station(k,item.x,item.z,h.name,accents[0]);
    else landmarks[item.kind]?.(k,item,stage);
  }
  ambient(stage);
  // Hub: paving, car park and the corner for sport and rest.
  const {sport,social,rest}=h.places,g=h.garage;
  const hubX=(sport.x+rest.x)/2+.6, hubZ=rest.z-3, hubWidth=rest.x-sport.x+4.6;
  k.flat(pavement,hubX,.04,hubZ,hubWidth,8.6,{pat:'slabs'});
  for(const side of [-1,1]) {
    k.flat(accents[0],hubX,.042,hubZ+side*4.05,hubWidth,.25,{pat:'slabs'});
    k.flat(accents[1],hubX+side*(hubWidth/2-.25),.043,hubZ,.24,8.1,{pat:'slabs'});
  }
  for(const b of g.bays) {k.flat(0x67625c,b.x,.052,b.z,4.9,2.4,{pat:'asphalt'});for(const s of [-1,1]) k.flat(0xf1e6c8,b.x+s*2.4,.056,b.z,.09,2.4,{pat:'flat'});}
  k.cyl(0x33463f,g.sign.x,0,g.sign.z+.4,.07,2.3,{seg:8}).block(0x2a5fa8,g.sign.x,0,g.sign.z+.1,.6,1.1,.4,{bevel:.06});for(const ry of [0,Math.PI]) k.at(g.sign.x,0,g.sign.z+.4,ry,()=>{k.sign('P · '+g.name,0,2.2,.09,3,.42,'#2a5fa8');});
  k.cyl(0xc4684a,sport.x,.02,sport.z,1.5,.05,{seg:26});for(const s of [-1,1]) k.cyl(0x2f5f7c,sport.x+s*.9,0,sport.z-1.1,.07,2.5,{seg:8});k.cyl(0xd8dde0,sport.x,1.46,sport.z-1.1,.045,1.9,{rz:-Math.PI/2,seg:8});
  parasol(k,social.x-1.1,social.z-.9,accents[0],0xffedcc);k.cyl(0xe9e2d4,social.x-1.1,.7,social.z-.9,.5,.06,{seg:18});bench(k,rest.x-.35,rest.z,Math.PI/2);bin(k,rest.x+1.2,rest.z+1);
  // Where the building job stores and lays its material.
  const {depot,staging}=h.site;
  k.block(0x8d6a45,depot.x,0,depot.z-1.3,.9,.14,1.2,{pat:'planks'});crate(k,depot.x,.14,depot.z-1.6);crate(k,depot.x,.14,depot.z-1);
  k.flat(0xe8b13a,staging.x,.06,staging.z,1.9,1.6,{pat:'flat'}).flat(0x5e5a56,staging.x,.065,staging.z,1.7,1.4,{pat:'asphalt'});
  const palms=['Plaj','Marina','Villa','Burun'].includes(h.theme), rocky=['Orman','Dağ','Maden','Burun'].includes(h.theme);
  h.trees.forEach(({x,z},i)=>{tree(k,x,z,treeIndex(h.woods,i+Math.floor(roll()*5)),palms&&i%3===0);if(rocky&&setReady&&i%5===2) rock(k,x+.9,z-.6,i);});
  h.lamps.forEach(([x,z,ry])=>lamp(k,x,z,ry));
  jobBoard(k,h.street.jobs.at.x,h.street.jobs.at.z-1,0);
  h.lamps.forEach(([x,z,ry],i)=>{if(i%3===1) cat(k,x+Math.sin(ry+1)*.55,z+Math.cos(ry+1)*.55,ry+i,i);});
  h.cars.forEach(c=>k.at(c.x,.06,c.z,c.ry,()=>vehicle(k,c.color,c.kind)));
  for(const d of h.doors) k.flat(0xcdbfa8,d.at.x,.047,d.at.z,2,1.8,{pat:'slabs'});
  for(const gate of h.gates) {
    // A sign bridge over the road tells which neighbourhood comes next.
    const across=gate.side%2===0,x=across?gate.at.x:Math.sign(gate.at.x)*(ex-.5),z=across?Math.sign(gate.at.z)*(ez-.5):gate.at.z;
    if(setReady) k.model('cx_gantry',x,z,across?0:Math.PI/2);
    else {for(const s of [-1,1]) k.cyl(0x46525a,x+(across?s*3.4:0),0,z+(across?0:s*3.4),.12,4.6,{seg:8});k.box(0x46525a,x,4.5,z,across?7:.2,.2,across?.2:7);}
    k.at(x,4,z,[Math.PI,-Math.PI/2,0,Math.PI/2][gate.side],()=>{k.box(0x1f5f4c,0,0,0,5,.95,.14).sign(specOf[gate.to].name,0,0,.09,4.8,.8,'#1f5f4c');});
  }
  // Bushes and the horizon: woods, hills or the skyline of the next blocks.
  const busy=(x:number,z:number)=>h.items.some(i=>Math.abs(i.x-x)<i.w/2+1.2&&Math.abs(i.z-z)<i.d/2+1.2)||h.roads.some(r=>r.along==='x'?Math.abs(z-r.z)<4.6:Math.abs(x-r.x)<4.6)||[...h.doors.map(d=>d.at),...Object.values(h.spots).map(s=>s.stand),...Object.values(h.places),depot,staging,...h.garage.bays,h.station,h.garage.sign,...h.cars].some(p=>Math.hypot(p.x-x,p.z-z)<3.4)||h.sea&&z>seaStart-3;
  for(let i=0;i<460;i++) {const x=(roll()-.5)*88,z=(roll()-.5)*72;if(!busy(x,z)&&!reservesMunicipalGround(id,x,z)) detail(k,h,x,z,i,roll);}
  const skyline=['Metropol','Teknopark','Plaza'].includes(h.theme), walls=[0x52687a,0x3f5566,0x6d7f8b,0x8e9aa2,0xb5a78f];
  for(let i=0;i<100;i++) {
    const side=i%4,t=roll()*2-1,out=.8+roll()*4.2,x=side<2?t*(ex+5):(side===2?-1:1)*(ex+out),z=side<2?(side?1:-1)*(ez+out):t*(ez+5);
    if(h.openings.some(o=>{const along=o.side%2?z:x;return [z>ez-2,x>ex-2,z<-ez+2,x<-ex+2][o.side]&&(o.kind==='bridge'||along>o.from-(o.kind==='viaduct'?10:2)&&along<o.to+(o.kind==='viaduct'?10:2));})||h.sea&&z>seaStart-2||h.cutNorth&&z<-ez+2) continue;
    if(skyline&&i%3===0) {const high=8+roll()*12;k.block(walls[i%5],x,0,z,5,high,5,{pat:'glass'}).block(0x46535c,x,high,z,5.2,.4,5.2);for(let y=0;y<high-1;y+=2) k.block(0x46535c,x,y,z,5.14,.3,5.14);for(const ox of [-2.5,0,2.5]) for(const oz of [-2.5,0,2.5]) if(ox||oz) k.block(0x46535c,x+ox,0,z+oz,.26,high,.26);} else if(!(h.woods==='few'&&i%2)) tree(k,x,z,treeIndex(h.woods,i+300));
  }
  stage.group.add(k.build(),glowPools(h.lamps));
  if(swaps.length) void place(stage.group,swaps);
  const shade=bakeShade([...h.items.filter(i=>!i.flat&&i.kind!=='reservoir'&&i.kind!=='sunbed').map(i=>({...i,soft:2.4})),...h.trees.map(t=>({...t,w:.9,d:.9,soft:1.6})),...h.lamps.map(([x,z])=>({x,z,w:.25,d:.25,soft:.5}))],112,96);
  return {group:stage.group,shade,tick(time:number,dt:number) {for(const move of stage.moving) move(time,dt);}};
}
/** The road goes on over the border strip to the next neighbourhood. */
export function paveOpenings(k:Kit,list:Opening[],edge:{x:number;z:number}) {
  // A side with a bridge has a canal along its whole border strip.
  for(const side of new Set(list.filter(o=>o.kind==='bridge').map(o=>o.side))) {
    const across=side%2===0, sign=side<2?1:-1, inner=across?edge.z:edge.x, outer=across?plotEdge.z:plotEdge.x, mid=(inner+outer)/2*sign, long=outer-inner-.6, span=(across?plotEdge.x:plotEdge.z)*2;
    k.flat(0x3f86a8,across?0:mid,.03,across?mid:0,across?span:long,across?long:span,{pat:'flat'});
    for(const s of [-1,1]) k.block(0x9c968a,across?0:mid+s*long/2,0,across?mid+s*long/2:0,across?span:.3,.25,across?.3:span,{pat:'stone'});
  }
  for(const o of list) {
    const across=o.side%2===0, sign=o.side<2?1:-1, inner=across?edge.z:edge.x, outer=across?plotEdge.z:plotEdge.x, mid=(inner+outer)/2*sign, long=outer-inner, wide=o.to-o.from, c=(o.from+o.to)/2;
    // (u: along the border, v: across it) → world x/z.
    const at=(u:number,v:number):[number,number]=>across?[u,v]:[v,u], size=(u:number,v:number):[number,number]=>across?[u,v]:[v,u];
    const road=o.to-o.from-1, edgeV=outer*sign;
    if(o.kind==='bridge') {
      // Water runs along the border under a deck with railings.
      const [dx,dz]=at(c,mid),[dw,dd]=size(wide,long+.4);k.block(0xb9b2a4,dx,0,dz,dw,.12,dd,{pat:'slabs'});
      for(const s of [-1,1]) {const [rx,rz]=at(c+s*(wide/2-.15),mid),[rw,rd]=size(.18,long);k.block(0x7f8a90,rx,.12,rz,rw,.9,rd,{pat:'metal'});}
    } else {
      const [px,pz]=at(c,mid),[pw,pd]=size(wide,long);k.flat(0xcdbfa8,px,.053,pz,pw,pd,{pat:'slabs'});
    }
    const [ax,az]=at(c,mid),[aw,ad]=size(road,long);k.flat(0x5e5a56,ax,.072+(o.kind==='bridge'?(setReady?.09:.06):0),az,aw,ad,{pat:'asphalt'});
    // Phase 3: tunnel, bridge and viaduct are models of the crossing set (tools/generators/city-crossing.py).
    const ry=[0,Math.PI/2,Math.PI,-Math.PI/2][o.side];
    if(setReady&&o.kind!=='road') {
      const [mx,mz]=o.kind==='tunnel'?at(c,inner*sign+sign*4.5):at(c,mid);
      k.model(o.kind==='tunnel'?'cx_tunnel':o.kind==='bridge'?'cx_bridge':'cx_viaduct',mx,mz,ry);
      continue;
    }
    if(o.kind==='tunnel') {
      // A stone portal at the border with the hill above it.
      for(const s of [-1,1]) {const [sx,sz]=at(c+s*(road/2+.6),edgeV-sign*.6),[sw,sd]=size(1.2,1.2);k.block(0x8c8478,sx,0,sz,sw,4.6,sd,{pat:'stone'});}
      const [tx,tz]=at(c,edgeV-sign*.6),[tw,td]=size(road+2.4,1.4);k.block(0x8c8478,tx,4.6,tz,tw,1.1,td,{pat:'stone'});
      const [hx,hz]=at(c,edgeV+sign*.4),[hw,hd]=size(road+8,2.2);k.block(0x5f8a4a,hx,5.7,hz,hw,2.2,hd);
      const [ix,iz]=at(c,edgeV-sign*.05),[iw,id]=size(road,.1);k.box(0x1d2226,ix,2.3,iz,iw,4.6,id);
    }
    if(o.kind==='viaduct') {
      // A raised road runs along the border high above this crossing, on piers in the closed strip.
      // Only over the crossing itself, so it never runs into the buildings beside the border.
      const span=wide+3;
      const [vx,vz]=at(c,mid),[vw,vd]=size(span,4.2);k.block(0xbfc3c4,vx,6.2,vz,vw,.6,vd,{pat:'metal'});
      for(const s of [-1,1]) {const [ex,ez]=at(c,mid+s*2.2),[ew,ed]=size(span,.2);k.block(0x7f8a90,ex,6.8,ez,ew,.7,ed,{pat:'metal'});}
      for(const s of [-1,1]) {const [qx,qz]=at(c+s*(span/2-.7),mid),[qw,qd]=size(1.4,2.4);k.block(0xa9adae,qx,0,qz,qw,6.2,qd,{pat:'stone'});}
      // A footbridge: at each end a flight of steps runs down beside the border to the pavement.
      const steps=14, run=7, rise=6.2/steps;
      for(const s of [-1,1]) for(let i=0;i<steps;i++) {
        const u=c+s*(span/2+(i+.5)*run/steps), [tx,tz]=at(u,mid),[tw,td]=size(run/steps+.02,2.2);
        k.block(0xbfc3c4,tx,0,tz,tw,6.2-i*rise,td,{pat:'stone'});
      }
      for(const s of [-1,1]) for(const side of [-1,1]) {
        const [rx,rz]=at(c+s*(span/2+run/2),mid+side*1.1),[rw,rd]=size(run,.12);k.block(0x7f8a90,rx,3.4,rz,rw,.12,rd,{pat:'metal'});
      }
    }
  }
}
function station(k:Kit,x:number,z:number,name:string,accent:number) {
  k.block(accent,x,0,z,3.6,.16,2.4,{pat:'slabs'}).block(0xe6e9ea,x,0,z+.5,3.4,2.6,1.2,{pat:'metal'}).block(accent,x,2.6,z,3.9,.22,2.8).box(0x86b2c8,x,1.4,z-.12,2.8,1.8,.06,{pat:'glass'}).block(0x22303c,x,.02,z-.5,1.8,.06,.9);
  k.box(0xffe0a1,x,2.71,z-1.23,3.65,.09,.06,{pat:'lamp'});
  for(const s of [-1,1]) k.cyl(0x9aa7ad,x+s*1.6,0,z-1,.07,2.6,{seg:8});for(const ry of [0,Math.PI]) k.at(x,0,z,ry,()=>k.sign('M · '+name,0,3.12,ry?1.2:1.2,3.2,.5,'#2b4a78'));k.box(0x22303c,x,3.1,z,3.4,.6,2.3);
}

const industrial=['Sanayi','Lojistik','Liman','Tersane','Maden','Havaalanı','OSB'], rural=['Tarım','Bağ','Orman','Dağ','Enerji'], coastal=['Balıkçı','Plaj','Marina','Burun'];
/** Small things that fill gardens, yards and verges; people walk over them. */
function detail(k:Kit,h:Hood,x:number,z:number,i:number,roll:()=>number) {
  const pick=Math.floor(roll()*9);
  if(pick<2) bush(k,x,z,i,.6+roll()*.6);
  else if(pick<4) for(let n=0;n<4;n++) k.cyl(0x6f9a45,x+(roll()-.5)*.6,0,z+(roll()-.5)*.6,.05,.25+roll()*.2,{top:.1,seg:4,pat:'leaves'});
  else if(pick===4) {k.ball(0x9c968a,x,.1,z,.3+roll()*.25,.22,.3);k.ball(0xb0a99b,x+.4,.06,z+.15,.18,.14,.2);}
  else if(industrial.includes(h.theme)) {
    if(pick===5) for(let n=0;n<3;n++) k.cyl([0x2f6f9f,0xc4453c,0xe0a23a][n],x+(n-1)*.62,0,z+(n%2)*.4,.28,.85,{seg:14,pat:'sheet'});
    else if(pick===6) {crate(k,x,0,z,.9);crate(k,x+.9,0,z+.2,.8);}
    else if(pick===7) for(let n=0;n<4;n++) k.block(0xb08a5c,x,n*.14,z,1.2,.1,1,{pat:'planks'});
    else for(const s of [-.5,.5]) k.cyl(0xe86a2a,x+s,0,z,.2,.6,{top:.15,seg:10}).cyl(0xf4f2ec,x+s,.24,z,.15,.12,{seg:10});
  } else if(rural.includes(h.theme)) {
    if(pick===5&&h.theme==='Tarım') k.cyl(0xd9b34a,x,.55-.5,z,.55,1,{rx:Math.PI/2,seg:18,pat:'leaves'});
    else if(pick<7) {k.cyl(0x7a5a3a,x,0,z,.3,.35,{seg:12}).cyl(0xc9a478,x,.34,z,.26,.03,{seg:12});}
    else flowers(k,x,z,1.6,1,i);
  } else if(coastal.includes(h.theme)) {
    if(pick===5) {crate(k,x,0,z,.7);k.ball(0xe88a3a,x+.7,.2,z,.2);}
    else if(pick===6&&z>seaStart-9) k.block(0x2f6f9f,x,0,z,2.2,.5,.9,{bevel:.2}).box(0xf4f2ec,x,.42,z,2.24,.08,.94);
    else if(pick===7) k.add(new T.TorusGeometry(.3,.08,6,16).rotateX(Math.PI/2),0xc9a65a,x,.1,z,1,1,1);
    else flowers(k,x,z,1.4,.8,i);
  } else if(pick===5) hydrant(k,x,z);
  else if(pick===6) {k.block(0x8a6f5f,x,0,z,1.4,.45,.7,{bevel:.06});flowers(k,x,z,1.2,.5,i);}
  else flowers(k,x,z,1.8,1.1,i);
}
