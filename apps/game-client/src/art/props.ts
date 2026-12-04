import type {Kit} from './kit';
import {dice} from './kit';

const iron=0x2f3b40, wood=0x9a6a3f;
const greens=[[0x4f7d3c,0x5f9147,0x75a552],[0x3f7050,0x4e8560,0x66a074],[0x6f8f38,0x86a545,0xa0ba58],[0xb1702f,0xcb8a37,0xdda648]];
export function tree(k:Kit,x:number,z:number,i:number) {
  const roll=dice(i*977+13), kind=i%7, tall=.95+roll()*.35, turn=roll()*6;
  k.at(x,0,z,turn,()=>{
    k.cyl(0xb8a98d,0,0,0,.62,.05,{seg:14,pat:'soil'});
    if(kind===3||kind===6) {
      // Conifer.
      k.cyl(0x654a36,0,0,0,.16,1,{seg:8});
      for(let t=0;t<4;t++) k.cyl([0x2f5d46,0x366a4e,0x3d7656,0x46825f][t],0,(.65+t*.72)*tall,0,1.15-t*.25,1.15*tall,{top:.04,seg:10,pat:'leaves',ry:t});
      return;
    }
    const tone=greens[i%11===5?3:i%3];
    k.cyl(0x6b4f3a,0,0,0,.2,1.7*tall,{top:.6,seg:8,pat:'planks'});
    for(const a of [.6,2.8,4.7]) k.box(0x6b4f3a,Math.cos(a)*.28,1.65*tall,Math.sin(a)*.28,.1,.8,.1,{rz:-Math.cos(a)*.6,rx:Math.sin(a)*.6});
    const blobs=kind===1?[[0,2.6,0,.95],[0,3.4,0,.8],[0,4,0,.5],[.3,2.2,.2,.6]]:[[0,2.5,0,1.05],[.78,2.25,.25,.72],[-.72,2.3,-.2,.75],[.15,2.15,-.75,.68],[-.2,2.2,.76,.66],[.1,3.2,.05,.78],[.5,2.85,-.4,.55],[-.45,2.95,.4,.56]];
    blobs.forEach(([bx,by,bz,r],n)=>k.ball(tone[(n+i)%3],bx,by*tall,bz,r,r*.86,r,{pat:'leaves'}));
  });
}
export function bush(k:Kit,x:number,z:number,i:number,s=1) {
  const roll=dice(i*31+5), flower=[0xe58a9a,0xf2d06b,0xf4f0f0,0xb589d6][i%4];
  for(let n=0;n<3;n++) k.ball(greens[(i+n)%2][n],x+(n-1)*.28*s,.24*s,z+(roll()-.5)*.2,.34*s,.3*s,.32*s,{pat:'leaves'});
  if(i%2) for(let n=0;n<5;n++) k.ball(flower,x+(roll()-.5)*.8*s,.42*s+roll()*.1,z+(roll()-.5)*.5*s,.06);
}
export function flowers(k:Kit,x:number,z:number,w:number,d:number,seed:number) {
  const roll=dice(seed), colors=[0xe2566b,0xf0b43e,0xf6f1ea,0x9d6fc9,0xef8a4c];
  k.block(0x7b6a58,x,0,z,w,.2,d,{pat:'stone'}).block(0x4d3d2e,x,.08,z,w-.16,.14,d-.16,{pat:'soil'});
  for(let i=0;i<w*d*9;i++) {
    const px=x+(roll()-.5)*(w-.3),pz=z+(roll()-.5)*(d-.3),y=.32+roll()*.14;
    k.ball(0x5c8a46,px,y-.1,pz,.1,.1,.1,{pat:'leaves'}).ball(colors[Math.floor(roll()*5)],px,y,pz,.065);
  }
}
/** A classic two-armed street lantern of cast iron, as along old seaside promenades. */
export function lamp(k:Kit,x:number,z:number,ry:number) {
  const post=0x2c3a33,brass=0xb9924a;
  k.at(x,0,z,ry,()=>{
    k.cyl(post,0,0,0,.2,.45,{top:.7,seg:10}).cyl(post,0,.45,0,.12,.25,{top:.6,seg:10}).cyl(post,0,.7,0,.06,2.6,{top:.85,seg:8});
    k.ball(brass,0,1.2,0,.09).ball(post,0,3.3,0,.1);
    for(const side of [-1,1]) {
      k.box(post,side*.32,3.25,0,.62,.05,.05).box(post,side*.2,3.05,0,.36,.04,.04,{rz:side*.7});
      k.cyl(post,side*.62,3.1,0,.05,.18,{seg:6}).cyl(post,side*.62,2.98,0,.13,.12,{top:.6,seg:8});
      k.ball(0xffe2a6,side*.62,2.78,0,.17,.22,.17,{pat:'lamp',fine:true}).cyl(post,side*.62,2.55,0,.07,.08,{top:1.6,seg:8});
    }
    k.cyl(brass,0,3.4,0,.04,.22,{top:.2,seg:6});
  });
}
export function bench(k:Kit,x:number,z:number,ry:number) {
  k.at(x,0,z,ry,()=>{
    for(const s of [-.18,0,.18]) k.box(wood,0,.48,s,1.6,.06,.15,{pat:'planks'});
    for(const y of [.68,.86]) k.box(wood,0,y,-.28,1.6,.14,.05,{rx:-.12,pat:'planks'});
    for(const s of [-.62,.62]) {k.box(iron,s,.24,.12,.07,.48,.07).box(iron,s,.45,-.24,.07,.9,.07).box(iron,s,.66,.02,.06,.05,.5);}
  });
}
export function bin(k:Kit,x:number,z:number) {k.cyl(0x41625a,x,0,z,.24,.75,{top:1.12}).cyl(iron,x,.74,z,.29,.07).cyl(0x2b3f3a,x,.8,z,.12,.05);}
export function hydrant(k:Kit,x:number,z:number) {k.cyl(0xc8402f,x,0,z,.15,.6).ball(0xc8402f,x,.6,z,.15).cyl(0xd8d2c4,x,.36,z,.08,.36,{rz:Math.PI/2,seg:8});}
export function trafficLight(k:Kit,x:number,z:number,ry:number) {
  k.at(x,0,z,ry,()=>{
    k.cyl(iron,0,0,0,.08,3,{seg:8}).block(0x22292d,0,2.5,.1,.32,.95,.22);
    for(const [i,c] of [0xe2483c,0xeab23c,0x4cc26b].entries()) k.ball(c,0,3.26-i*.28,.2,.1,.1,.06,{pat:i===2?'lamp':'plain'});
  });
}
export function roadSign(k:Kit,x:number,z:number,ry:number,kind:'stop'|'walk'|'park') {
  k.at(x,0,z,ry,()=>{
    k.cyl(0x9aa5aa,0,0,0,.045,2.2,{seg:6});
    if(kind==='stop') {k.cyl(0xc93a33,0,2.1,.05,.36,.04,{rx:Math.PI/2,seg:8});k.sign('DUR',0,2.1,.12,.5,.2,'#c93a33');}
    else if(kind==='park') {k.box(0x2c66b1,0,2.1,.06,.6,.6,.04);k.sign('P',0,2.1,.09,.5,.5,'#2c66b1');}
    else {k.box(0x2c66b1,0,2.1,.06,.62,.62,.04,{rz:Math.PI/4}).box(0xffffff,0,2.06,.09,.08,.3,.02).ball(0xffffff,0,2.28,.09,.07,.07,.02);}
  });
}
export function fence(k:Kit,x:number,z:number,length:number,along:'x'|'z',color=0xf3ede0) {
  k.at(x,0,z,along==='x'?0:Math.PI/2,()=>{
    for(const y of [.3,.62]) k.box(color,0,y,0,length,.07,.05);
    const n=Math.round(length/.38);for(let i=0;i<=n;i++) k.block(color,(i/n-.5)*length,0,.03,.13,.82,.05);
  });
}
export function hedge(k:Kit,x:number,z:number,length:number,along:'x'|'z') {
  const n=Math.round(length/.62);
  for(let i=0;i<n;i++) {const o=((i+.5)/n-.5)*length;k.box([0x4e7c3f,0x59894a,0x476f3a][i%3],along==='x'?x+o:x,.36,along==='x'?z:z+o,.66,.72,.62,{pat:'leaves',bevel:.2,ry:i});}
}
export function busStop(k:Kit,x:number,z:number,ry:number,name:string) {
  k.at(x,0,z,ry,()=>{
    k.block(0xbdb6a8,0,0,0,4.2,.1,1.7,{pat:'slabs'});
    for(const s of [-1.9,0,1.9]) k.block(0x37474f,s,0,-.65,.1,2.4,.1);
    k.box(0xa9ccd6,0,1.25,-.68,3.7,1.7,.05,{pat:'glass'}).block(0x2f7f78,0,2.4,-.1,4.4,.14,1.9).block(0x37474f,-1.9,0,.55,.1,2.4,.1);
    k.box(wood,-.3,.5,-.35,2.6,.08,.45,{pat:'planks'}).block(0x37474f,-1.2,0,-.35,.08,.46,.3).block(0x37474f,.7,0,-.35,.08,.46,.3);
    k.sign(name,0,2.48,.87,3.4,.34,'#22564f');
    k.cyl(0x37474f,2.6,0,.4,.05,2.7,{seg:8}).box(0xe8b13a,2.6,2.6,.4,.6,.6,.06);k.sign('D',2.6,2.6,.45,.44,.44,'#e8b13a','#24303a');
  });
}
export function crate(k:Kit,x:number,y:number,z:number,s=1) {
  k.block(0xb07d48,x,y,z,.56*s,.42*s,.4*s,{pat:'planks'});for(const o of [-.24,.24]) k.block(0x8b5f35,x+o*s,y,z,.06*s,.43*s,.42*s);
}
/** Vehicles look along +x. Wheels stay separate from the body only for the player's own motorcycle. */
export function car(k:Kit,color:number,kind='car') {
  const dark=0x22292e, glass=0x3b5563;
  const wheels=(xs:number[],half:number,r:number)=>{for(const x of xs) for(const z of [-half,half]) {k.cyl(dark,x,r,z-(z>0?.0:0),r,.22,{rx:Math.PI/2,seg:14});k.cyl(0xb9c2c7,x,r,z+(z>0?.12:-.1),r*.55,.22,{rx:Math.PI/2,seg:10});}};
  if(kind==='truck'||kind==='ambulance') {
    k.block(dark,0,.35,0,4.5,.2,1.6).block(color,-.7,.5,0,3,1.75,1.8,{bevel:.08}).block(kind==='truck'?0xe9e4da:color,1.5,.5,0,1.35,1.4,1.7,{bevel:.16});
    k.box(glass,2,1.45,0,.4,.6,1.45,{pat:'glass',rz:.25}).box(glass,1.55,1.45,0,.8,.5,1.74,{pat:'glass'});
    if(kind==='ambulance') {k.box(0xd23c3c,-.7,1.2,0,3.02,.28,1.83).box(0xd23c3c,-.7,1.75,.92,.2,.6,.02).box(0xd23c3c,-.7,1.75,.92,.6,.2,.02).box(0x3d73e0,1.2,2,0,.3,.18,1.1,{pat:'lamp'});}
    else for(let i=0;i<5;i++) k.box(0xffffff,-1.9+i*.6,1.4,.91,.05,1.5,.03);
    wheels([-1.4,1.4],.82,.38);
  } else if(kind==='van') {
    k.block(dark,0,.3,0,3.9,.2,1.6).block(color,-.35,.42,0,3.1,1.55,1.7,{bevel:.14}).block(color,1.35,.42,0,1.2,.8,1.64,{bevel:.14});
    k.box(glass,1.42,1.42,0,.7,.62,1.5,{pat:'glass',rz:.5}).box(glass,.85,1.5,0,.7,.45,1.73,{pat:'glass'}).box(0x2f7f78,-.7,1,0,2.2,.16,1.73);
    for(const z of [-.55,.55]) {k.box(0xfff3cf,1.94,.75,z,.08,.2,.3,{pat:'lamp'});k.box(0xc4352f,-1.9,.8,z,.08,.3,.16);}
    wheels([-1.2,1.2],.76,.36);
  } else if(kind==='bus') {
    k.block(color,0,.4,0,6.4,2.1,2,{bevel:.16}).block(0xf6f0e2,0,2.35,0,6,.22,1.8,{bevel:.1}).block(0xf6f0e2,0,.85,0,6.43,.2,2.03);
    for(let i=0;i<5;i++) k.box(glass,-2.4+i*1.15,1.75,0,1,.85,2.04,{pat:'glass'});k.box(glass,3.16,1.65,0,.14,1.1,1.7,{pat:'glass'});
    wheels([-2,2],.95,.44);
  } else {
    k.block(color,0,.28,0,3.2,.5,1.5,{bevel:.14}).box(color,-.1,.86,0,1.9,.3,1.36,{bevel:.12});
    k.box(glass,-.12,1.02,0,1.75,.42,1.3,{pat:'glass',bevel:.16}).box(color,-.15,1.24,0,1.35,.1,1.22,{bevel:.05});
    for(const z of [-.5,.5]) {k.box(0xfff3cf,1.58,.6,z,.08,.16,.3,{pat:'lamp'});k.box(0xc4352f,-1.58,.62,z,.08,.16,.3);}
    k.box(dark,1.6,.38,0,.08,.14,.9).box(dark,0,.34,0,3.26,.1,1.4);
    if(kind==='taxi') k.box(0xfff3cf,-.15,1.38,0,.5,.18,.24,{pat:'lamp'});
    if(kind==='police') {k.box(0x244a96,0,.62,0,1.4,.36,1.53);k.box(0x3d73e0,-.15,1.36,.28,.24,.14,.4,{pat:'lamp'}).box(0xe04646,-.15,1.36,-.28,.24,.14,.4,{pat:'lamp'});}
    wheels([-1,1],.68,.33);
  }
}

/** A street cat, curled up or sitting; deterministic coat from the seed. */
export function cat(k:Kit,x:number,z:number,ry:number,seed:number) {
  const coats=[[0xe8a35a,0xfff3e2],[0x3a3a3c,0xf4f1ea],[0xb9b2a8,0xffffff],[0xf2efe8,0xe8a35a],[0x8a6a4a,0xd9c4a0]], [fur,belly]=coats[seed%coats.length];
  k.at(x,0,z,ry,()=>{
    if(seed%2) {
      k.ball(fur,0,.14,0,.2,.13,.16).ball(belly,.05,.12,.08,.1,.08,.08).ball(fur,.16,.17,.06,.1,.09,.09);
      for(const s of [-1,1]) k.cyl(fur,.2,.25,.06+s*.045,.03,.06,{top:.1,seg:4});
      k.cyl(fur,-.08,.06,.12,.04,.32,{rz:Math.PI/2,seg:6});
    } else {
      k.ball(fur,0,.16,0,.12,.17,.11).ball(belly,0,.15,.07,.07,.11,.05).ball(fur,0,.36,.02,.1,.09,.09);
      for(const s of [-1,1]) {k.cyl(fur,s*.045,.43,.02,.03,.06,{top:.1,seg:4});k.ball(0x2a2a2a,s*.035,.37,.1,.012);}
      k.cyl(fur,0,.03,-.14,.035,.3,{rx:Math.PI/2.4,seg:6});
    }
  });
}

/** The job centre's notice board: a roofed board on two posts with pinned adverts. */
export function jobBoard(k:Kit,x:number,z:number,ry:number) {
  k.at(x,0,z,ry,()=>{
    for(const s of [-.85,.85]) k.box(wood,s,1.05,0,.1,2.1,.1);
    k.box(0x2f5d62,0,1.45,0,1.9,1.15,.08).box(0xb5512f,0,2.18,.04,2.15,.1,.5,{rx:.25});
    const notes=[0xf6efe0,0xfbe7a1,0xd9ecf2,0xf6efe0,0xf3d3c6,0xe5f0d9];
    notes.forEach((c,i)=>k.box(c,-.6+(i%3)*.6,1.7-Math.floor(i/3)*.5,.05,.42,.34,.02));
  });
}
