import type {Building} from '@life/world-system';
import type {Kit,Pattern} from './kit';

export type Style={wall:number;pat:Pattern;trim:number;frame:number;roof:number;sign:string;plinth?:number;shutter?:number};
const styles:Record<string,Style>={
  market:{wall:0xeab45f,pat:'plain',trim:0xffe3a4,frame:0x116c63,roof:0x488d91,sign:'#0d635a'},
  barber:{wall:0xb4a4dd,pat:'plain',trim:0xfee8cd,frame:0x4e386a,roof:0x794d89,sign:'#603467'},
  bank:{wall:0xe6dcc6,pat:'stone',trim:0xf7f0e1,frame:0x2c3e4e,roof:0x7d8790,sign:'#1f3550'},
  hall:{wall:0xead2a6,pat:'stone',trim:0xfffaf0,frame:0x6b4a35,roof:0xb0503d,sign:'#7a3b2c'},
  home:{wall:0xe8b4a0,pat:'plain',trim:0xf3e6d2,frame:0x5a3a28,roof:0xc4593d,sign:'#5c3126'},
  office:{wall:0x52687a,pat:'metal',trim:0xdfe7ec,frame:0x2a3c4a,roof:0x59656e,sign:'#16324a'},
  hospital:{wall:0xf4f6f5,pat:'plain',trim:0xffffff,frame:0x2f7f93,roof:0xa9b4b8,sign:'#c23a3f'},
  school:{wall:0xe9c79a,pat:'brick',trim:0xfdf3df,frame:0x31506b,roof:0xb84f35,sign:'#31506b'},
  cafe:{wall:0x5a7a5f,pat:'planks',trim:0xe9c98f,frame:0x2f3a2b,roof:0xb84f35,sign:'#c9803c'},
  restaurant:{wall:0xe9d8c5,pat:'plain',trim:0xa33f2f,frame:0x4c2c24,roof:0xbb5b3c,sign:'#8f2f25'},
  residence:{wall:0xf1e2c4,pat:'plain',trim:0xffffff,frame:0x5a3a28,roof:0xc96443,sign:'#44545f',plinth:0x6f7d86},
  university:{wall:0xc98a68,pat:'brick',trim:0xf6ead8,frame:0x3d4855,roof:0x4e6f66,sign:'#3b4f63'},
  police:{wall:0xdfe5ea,pat:'stone',trim:0xffffff,frame:0x1f3f78,roof:0x5f6b78,sign:'#1f3f78'},
  terrace:{wall:0xe2b77a,pat:'plain',trim:0xfdf5e6,frame:0x4e5b4d,roof:0x9c4c3b,sign:'#4e5b4d'},
  villa:{wall:0xf4e9d3,pat:'plain',trim:0xffffff,frame:0x5b7a5f,roof:0xc4593d,sign:'#5b7a5f'},
  gallery:{wall:0xd5dbe0,pat:'metal',trim:0xffffff,frame:0x20262c,roof:0x3a4149,sign:'#d3542f'},
  government:{wall:0xefe6d4,pat:'stone',trim:0xfffaf0,frame:0x39566b,roof:0x7f8f97,sign:'#39566b'},
  jobs:{wall:0x7fa99a,pat:'plain',trim:0xfaf6ea,frame:0x24463c,roof:0x6c7a76,sign:'#24463c'},
  estate:{wall:0xf0c9a0,pat:'plain',trim:0xffffff,frame:0x7a4b8a,roof:0xc4593d,sign:'#6b3d7c'},
  factory:{wall:0xb4653f,pat:'brick',trim:0xd9d2c5,frame:0x3b444a,roof:0x707a80,sign:'#3b444a'},
  barn:{wall:0xa8402f,pat:'planks',trim:0xf7efe0,frame:0x5d231b,roof:0x6b6f72,sign:'#5d231b'},
};
/** Facade colour of a place, so other building sets (Kenney pilot) keep each place's identity. */
export const styleOf=(id:string):Style|undefined=>styles[id];
const glass=0x7fa9bd, dark=0x2d3940;

const blooms=[0xd9483b,0xe86a5a,0xf2c14e,0xe58ab0,0xffffff];
/** A window; `dress` adds wooden shutters (1), a flower box (2) or both (3), as on old Mediterranean streets. */
export function windowAt(k:Kit,s:Style,x:number,y:number,z:number,w:number,h:number,ry=0,sill=true,dress=0) {
  k.at(x,y,z,ry,()=>{
    k.box(s.trim,0,0,0,w+.2,h+.2,.1,{bevel:.02});
    k.box(glass,0,0,.03,w,h,.1,{pat:'glass',bevel:.005});
    k.box(s.frame,0,0,.07,.05,h,.06,{bevel:.005});
    k.box(s.frame,0,h*.18,.07,w,.05,.06,{bevel:.005});
    if(sill) k.box(s.trim,0,-h/2-.1,.1,w+.3,.09,.28);
    if(dress&1) for(const side of [-1,1]) k.box(s.shutter??0x4f7a5a,side*(w/2+.32),0,.08,w*.48,h+.1,.06,{pat:'planks',bevel:.01});
    if(dress&2) {
      k.box(0x9c5a3c,0,-h/2-.04,.3,w+.15,.24,.26,{bevel:.03});
      const n=Math.max(3,Math.round(w/.2));
      for(let i=0;i<n;i++) {const px=(i/(n-1)-.5)*w;k.ball(i%2?0x4f7f3f:0x5f9a4b,px,-h/2+.12,.32,.13,.12,.13,{pat:'leaves'});if(i%2===0) k.ball(blooms[(i+Math.round(x*7+y*3))%blooms.length],px,-h/2+.2,.38,.075);}
      for(let i=0;i<3;i++) k.box(0x4f7f3f,(i-1)*w*.35,-h/2-.28,.42,.05,.32,.04,{rz:(i-1)*.25,bevel:0});
    }
  });
}
/** A wooden bay window (cumba) jutting out from an upper floor. */
export function bay(k:Kit,s:Style,x:number,y:number,z:number,w:number,h:number,color=0x3f8f8a) {
  k.at(x,y,z,0,()=>{
    k.block(color,0,0,.45,w,h,.9,{pat:'planks',bevel:.04});
    k.block(s.trim,0,h,.45,w+.2,.16,1.1);k.block(s.roof,0,h+.16,.4,w+.1,.14,1,{pat:'tiles'});
    for(let i=0;i<3;i++) k.box(glass,(i-1)*w*.3,h*.55,.91,w*.22,h*.5,.06,{pat:'glass',bevel:.005});
    for(const side of [-1,1]) k.box(glass,side*(w/2+.01),h*.55,.45,.06,h*.5,.5,{pat:'glass',bevel:.005});
    for(const side of [-1,1]) k.box(0x5c3d26,side*w*.38,-.35,.25,.1,.7,.1,{rx:.7});
  });
}
/** A washing line with drying clothes, strung between two points on a wall. */
export function laundry(k:Kit,x0:number,x1:number,y:number,z:number,seed=0) {
  const span=x1-x0;k.box(0xe9e2d4,(x0+x1)/2,y,z,span,.02,.02,{bevel:0});
  const cloth=[0xffffff,0xd9483b,0x8fb3c4,0xf2e3c6,0xe8a0a0,0xffffff];
  const n=Math.max(2,Math.floor(span/.55));
  for(let i=0;i<n;i++) {const c=cloth[(i+seed)%cloth.length],tall=.35+((i*7+seed)%3)*.12;k.box(c,x0+(i+.5)*span/n,y-tall/2,z,span/n*.75,tall,.02,{pat:'flag',bevel:0});}
}
export function door(k:Kit,s:Style,z:number,w=1.25,h=2.15) {
  k.block(s.trim,0,0,z,w+.34,h+.2,.16);
  k.block(s.frame,0,.04,z+.05,w,h,.1);
  for(const x of [-w/4,w/4]) k.box(glass,x,1.32,z+.1,w*.34,1.2,.04,{pat:'glass',bevel:.005});
  k.box(0xd2ac62,.06,1.05,z+.15,.05,.3,.05);
  k.block(0xb9b2a4,0,0,z+.45,w+.8,.09,.8,{pat:'slabs'});
}
export function awning(k:Kit,x:number,y:number,z:number,w:number,a:number,b:number,deep=.95) {
  const n=Math.max(5,Math.round(w/.36));
  for(let i=0;i<n;i++) {
    const c=i%2?a:b, px=x+(i-(n-1)/2)*w/n;
    k.box(c,px,y,z+deep/2,w/n,.06,deep,{rx:.34,bevel:.01});
    k.box(c,px,y-.27,z+deep*.95,w/n*.96,.2,.04,{bevel:.01});
  }
}
export function flatRoof(k:Kit,s:Style,w:number,d:number,h:number,gear=true) {
  k.block(s.roof,0,h-.04,0,w-.3,.12,d-.3,{pat:'asphalt'});
  for(const x of [-1,1]) k.block(s.trim,x*(w/2-.02),h-.1,0,.3,.46,d+.26);
  for(const z of [-1,1]) k.block(s.trim,0,h-.1,z*(d/2-.02),w+.26,.46,.3);
  if(!gear) return;
  k.block(0xb7c0c4,-w*.22,h,-d*.18,1.5,.75,1.1,{pat:'sheet'}).cyl(dark,-w*.22,h+.74,-d*.18,.38,.06);
  k.block(0xa7b1b6,w*.18,h,-d*.22,1,.55,.9,{pat:'sheet'});
  k.cyl(0xc5ccd0,w*.3,h,d*.14,.16,.7).cyl(0x9aa4a9,w*.3,h+.7,d*.14,.24,.1);
  k.block(0x9aa4a9,0,h,d*.1,.16,.16,d*.5,{pat:'metal'});
}
export function pitched(k:Kit,s:Style,w:number,d:number,h:number,rise:number,alongX=true) {
  // The ridge runs along x; gable ends are closed with wall.
  const span=alongX?d:w, length=alongX?w:d;
  k.at(0,0,0,alongX?Math.PI/2:0,()=>{
    k.gable(s.wall,0,h,0,span,rise,length-.06,{pat:s.pat});
    const over=.42, half=span/2+over, slope=Math.atan2(rise,span/2), run=half/Math.cos(slope);
    for(const side of [-1,1]) {
      k.box(s.roof,side*half/2,h+rise-half/2*Math.tan(slope)+.1,0,run,.16,length+.7,{rz:-side*slope,pat:'tiles',bevel:.02});
      k.box(s.trim,side*(half-.02),h-over*Math.tan(slope)+.02,0,.12,.2,length+.72);
    }
    k.box(s.roof,0,h+rise+.16,0,.34,.16,length+.74,{bevel:.06});
  });
}
export function chimney(k:Kit,x:number,y:number,z:number) {
  k.block(0x8f4f3e,x,y,z,.6,1.5,.6,{pat:'brick'}).block(0xd8d0c2,x,y+1.45,z,.76,.14,.76).cyl(0xa65b44,x,y+1.58,z,.14,.3);
}
export function balcony(k:Kit,s:Style,x:number,y:number,z:number,w:number,plant:boolean) {
  k.block(s.trim,x,y-.12,z+.46,w,.14,.95);
  k.box(dark,x,y+.82,z+.9,w,.06,.06);
  for(let i=0;i<=6;i++) k.box(dark,x-w/2+.06+i*(w-.12)/6,y+.4,z+.9,.035,.8,.035,{bevel:0});
  for(const side of [-1,1]) k.box(dark,x+side*(w/2-.03),y+.82,z+.46,.05,.06,.9);
  if(!plant) laundry(k,x-w/2+.1,x+w/2-.1,y+1.55,z+.9,Math.round(x*3+y));
  if(plant) {k.block(0x9c5a3c,x-w*.2,y+.02,z+.74,w*.45,.2,.2);for(let i=0;i<4;i++) k.ball(i%2?0x5f8f4e:0xd97f8a,x-w*.38+i*w*.12,y+.3,z+.74,.13,.13,.13,{pat:'leaves'});}
}
export function rows(k:Kit,s:Style,w:number,d:number,floors:number[],every:number,size:[number,number],skipDoor=true,dressed=false) {
  const faces:[number,number,number,number][]=[[w,d/2,0,0],[w,d/2,Math.PI,1],[d,w/2,Math.PI/2,2],[d,w/2,-Math.PI/2,3]];
  for(const [length,out,ry,side] of faces) k.at(0,0,0,ry,()=>{
    const n=Math.max(1,Math.floor((length-.9)/every));
    floors.forEach((y,floor)=>{for(let i=0;i<n;i++) {
      const x=(i-(n-1)/2)*every;
      if(skipDoor&&side===0&&floor===0&&Math.abs(x)<1.35) continue;
      const mix=(i*5+floor*3+side*7)%6;
      windowAt(k,s,x,y,out,size[0],size[1],0,true,dressed?[2,1,3,0,2,1][mix]:0);
    }});
  });
}
export function columns(k:Kit,color:number,xs:number[],z:number,h:number,r=.24) {
  for(const x of xs) {k.cyl(color,x,.3,z,r,h-.55,{top:.86,seg:14}).block(color,x,0,z,r*2.7,.32,r*2.7).block(color,x,h-.28,z,r*2.6,.28,r*2.6);}
}
export function shopfront(k:Kit,s:Style,w:number,z:number,h=1.9) {
  k.block(s.frame,0,0,z+.04,w-.3,.5,.16);
  k.block(s.frame,0,.5,z+.02,w-.3,h,.1);
  const bay=(w-.4)/2-.95;
  for(const side of [-1,1]) {
    const x=side*(.8+bay/2);
    k.box(glass,x,.55+h/2,z+.08,bay,h-.16,.06,{pat:'glass',bevel:.005});
    for(const t of [-.17,.17]) k.box(s.frame,x+bay*t,.55+h/2,z+.12,.05,h-.1,.05,{bevel:.005});
  }
  door(k,s,z+.03,1.15,2.2);
}
export function planter(k:Kit,x:number,z:number,w=.8) {
  k.block(0x6b5a4b,x,0,z,w,.42,.46,{pat:'planks'});
  for(let i=0;i<3;i++) k.ball(i===1?0x6f9a52:0x557f45,x+(i-1)*w*.3,.52,z,.24,.22,.22,{pat:'leaves'});
  k.ball(0xe58a6a,x+.1,.7,z+.1,.08).ball(0xf2cf74,x-.18,.68,z-.04,.07);
}
export function flag(k:Kit,x:number,y:number,z:number,h:number) {
  k.cyl(0xd7dde0,x,y,z,.05,h,{seg:8}).ball(0xd2ac62,x,y+h,z,.09);
  k.box(0x2f7f78,x+.62,y+h-.42,z,1.2,.7,.02,{pat:'flag',bevel:0}).box(0xf6f0df,x+.62,y+h-.42,z+.015,1.2,.16,.01,{pat:'flag',bevel:0});
}
export function cafeTable(k:Kit,x:number,z:number,color:number) {
  k.cyl(0xe9e2d4,x,.72,z,.42,.05,{seg:18}).cyl(dark,x,0,z,.05,.72,{seg:8}).cyl(dark,x,0,z,.25,.04);
  for(const a of [0,2.1,4.2]) {const cx=x+Math.cos(a)*.72,cz=z+Math.sin(a)*.72;k.block(color,cx,.4,cz,.36,.06,.36,{ry:-a}).box(color,cx+Math.cos(a)*.17,.64,cz+Math.sin(a)*.17,.05,.42,.36,{ry:-a});
    for(const q of [.6,2.5,4]) k.cyl(dark,cx+Math.cos(q)*.14,0,cz+Math.sin(q)*.14,.02,.4,{seg:5});}
}
export function parasol(k:Kit,x:number,z:number,color:number,other=0xf8f2e4) {
  k.cyl(0x8a6a4a,x,0,z,.05,2.5,{seg:8});
  for(let i=0;i<8;i++) k.at(x,2.36,z,i*Math.PI/4,()=>k.box(i%2?color:other,0,0,.62,.98,.05,1.15,{rx:.3,bevel:.01}));
  k.ball(color,x,2.64,z,.1);
}

/** Homes and small shops of one type still differ: façade material and a shifted paint tone, fixed per plot. */
const free=new Set(['home','residence','terrace','villa','estate','restaurant','cafe','jobs','school','university']);
function varied(s:Style,b:Building):Style {
  if(!s||!free.has(b.id)) return s;
  const r=Math.abs(Math.sin(b.x*12.9898+b.z*78.233)*43758.5453)%1, r2=Math.abs(Math.sin(b.x*3.17+b.z*9.41)*1e4)%1;
  const pat:Pattern=s.pat==='planks'?'planks':(['plain','plain','brick','stone'] as const)[Math.floor(r*4)];
  const tones=[0xe8d7bd,0xdcc3a1,0xefe3cf,0xd9b49a,0xc9b8a2,0xe6cfa8];
  const wall=pat==='brick'?[0xb0644a,0xa45a44,0xc07a5a][Math.floor(r2*3)]:pat==='stone'?[0xdcd2c0,0xcfc3ad][Math.floor(r2*2)]:r2<.5?s.wall:tones[Math.floor(r2*12)%6];
  return {...s,pat,wall};
}
/** Floor ledges (kat silmesi) and a cornice under the roof, as on real masonry façades. */
export function ledges(k:Kit,trim:number,w:number,d:number,height:number) {
  for(let y=3.05;y<height-1.2;y+=2.9) k.block(trim,0,y,0,w+.1,.12,d+.1,{bevel:.02});
  k.block(trim,0,height-.32,0,w+.16,.18,d+.16,{bevel:.03}).block(trim,0,height-.16,0,w+.26,.14,d+.26,{bevel:.03});
}
export function building(k:Kit,b:Building) {
  const sideways=b.face%2===1, w=sideways?b.d:b.w, d=sideways?b.w:b.d, h=b.h, front=d/2;
  k.at(b.x,0,b.z,[0,Math.PI/2,Math.PI,-Math.PI/2][b.face],()=>{
    const s=varied(styles[b.id],b);
    if(b.id==='site') return site(k,w,d);
    if(b.id==='greenhouse') return greenhouse(k,w,d,h);
    k.block(0xb7b0a2,0,0,0,w+.5,.14,d+.5,{pat:'slabs'});
    const body=(height:number)=>{k.block(s.wall,0,0,0,w,height,d,{pat:s.pat,bevel:.04});k.block(s.plinth??0x8b8a85,0,0,0,w+.12,.5,d+.12,{pat:'stone'});ledges(k,s.trim,w,d,height);};
    const name=(y:number,width:number,z=front+.2,height=.62)=>{k.box(0x23282c,0,y,z-.05,width+.14,height+.14,.1);k.sign(b.name,0,y,z+.012,width,height,s.sign);};
    const backName=(y:number,width:number)=>k.sign(b.name,0,y,-d/2-.12,width,.6,s.sign,'#fff7e8',{ry:Math.PI});
    switch(b.id) {
      case 'market': {
        body(h-.2);flatRoof(k,s,w,d,h-.2);shopfront(k,s,w,front,2);awning(k,0,2.78,front+.05,w-.4,0xffeec0,0x16a083,1.07);
        k.block(s.frame,0,2.95,front-.02,w+.1,.9,.2);
        k.box(0xf8bc52,0,3.44,front+.21,6.65,.98,.18,{bevel:.07}).box(0x90f2c8,0,3.44,front+.31,6.42,.82,.06,{pat:'lamp',bevel:.026});
        k.sign(b.name,0,3.44,front+.351,6.19,.64,s.sign);
        for(const side of [-1,1]) {
          k.block(s.trim,side*(w/2-.16),.5,front+.05,.29,3.3,.25);
          k.box(0xffc94b,side*3.66,3.5,front+.13,.36,.54,.13,{pat:'lamp'});
        }
        // Roof water tank sits above the utility side of the shop.
        k.block(0x326975,w*.24,h-.14,d*.17,1.65,.19,1.2).cyl(0x57aeb2,w*.24,h+.05,d*.17,.54,.85,{seg:12,pat:'sheet'}).cyl(0xf9d376,w*.24,h+.9,d*.17,.58,.11,{seg:12});
        // Fruit stands in front of the windows.
        for(const [x,c] of [[-3.4,0xd94f3d],[-2.5,0xe8a33b],[2.5,0x78a845],[3.4,0xb5476b]]) {
          k.block(0x9b7148,x,0,front+.62,.8,.55,.55,{pat:'planks'});
          for(let i=0;i<8;i++) k.ball(c,x-.27+(i%4)*.18,.6,front+.5+Math.floor(i/4)*.2,.1);
        }
        rowsBack(k,s,w,d,[1.8]);break;
      }
      case 'barber': {
        body(h-1);pitched(k,s,w,d,h-1,1.35);shopfront(k,s,w,front,1.75);
        awning(k,0,2.56,front+.05,w-.6,0xce537c,0xffe9d0,.9);
        k.box(0x643869,0,3.02,front+.17,4.9,.84,.17,{bevel:.06}).box(0xffaabe,0,3.02,front+.27,4.66,.72,.06,{pat:'lamp'});
        k.sign(b.name,0,3.02,front+.31,4.35,.52,s.sign);
        for(const side of [-1,1]) k.box(0xf5b1c3,side*(w/2-.2),1.62,front+.11,.27,2.65,.19,{bevel:.04});
        // Barber pole.
        k.cyl(0xd8dde0,2.95,1,front+.2,.16,.1).cyl(0xffffff,2.95,1.1,front+.2,.13,1,{pat:'lamp'});
        for(let i=0;i<4;i++) k.box(i%2?0x2f5fa8:0xc23a3f,2.95,1.24+i*.23,front+.2,.29,.1,.29,{rz:.35,bevel:.03});
        k.cyl(0xd8dde0,2.95,2.1,front+.2,.16,.1).ball(0xd8dde0,2.95,2.26,front+.2,.13);
        rowsBack(k,s,w,d,[1.6]);break;
      }
      case 'bank': {
        body(h-.2);flatRoof(k,s,w,d,h-.2);rows(k,s,w,d,[1.6,3.8],1.75,[.85,1.35],true,true);
        columns(k,s.trim,[-2.4,-1.05,1.05,2.4],front+.85,3.5,.22);
        k.block(s.trim,0,3.45,front+.5,6,.4,1.5).gable(s.trim,0,3.84,front+.5,6,1.05,1.5,{});
        k.block(0xcfc6b4,0,0,front+.75,6.2,.16,1.6,{pat:'slabs'});door(k,s,front+.02,1.5,2.4);name(3.65,2.6,front+1.28,.36);
        k.cyl(0xd2ac62,0,4.2,front+1.2,.3,.1,{rx:Math.PI/2});break;
      }
      case 'hall': {
        body(h-1.1);rows(k,s,w,d,[1.5,3.5],1.6,[.8,1.25],true,true);k.block(s.trim,0,2.45,0,w+.14,.14,d+.14).block(s.trim,0,h-1.2,0,w+.3,.26,d+.3);
        pitched(k,s,w,d,h-1,1.7);
        // Clock tower.
        k.block(s.wall,0,h-1,front-1.4,2.2,3,2.2,{pat:'stone'}).block(s.trim,0,h+1.9,front-1.4,2.5,.22,2.5);
        k.add(pyramid,s.roof,0,h+2.1,front-1.4,1.35,1.7,1.35,{pat:'tiles'}).ball(0xd2ac62,0,h+3.85,front-1.4,.14);
        for(const [x,z,ry] of [[0,front-.28,0],[1.12,front-1.4,Math.PI/2],[-1.12,front-1.4,-Math.PI/2]] as const) k.at(x,h+1.1,z,ry,()=>{
          k.cyl(0x6b4a35,0,-.04,0,.66,.06,{rx:Math.PI/2,seg:24}).cyl(0xfff9ea,0,0,.03,.56,.06,{rx:Math.PI/2,seg:24,pat:'lamp'});
          k.box(dark,0,.16,.1,.05,.34,.02).box(dark,.12,0,.1,.26,.05,.02);
        });
        columns(k,s.trim,[-1.7,1.7],front+.8,2.9);k.block(s.trim,0,2.85,front+.45,4.1,.3,1.3);
        k.box(dark,0,3.6,front+1,4,.05,.05);for(let i=0;i<9;i++) k.box(dark,-2+i*.5,3.38,front+1,.04,.45,.04,{bevel:0});
        door(k,s,front+.02,1.5,2.35);name(3,2.4,front+1.12,.34);flag(k,-3.2,0,front+1.6,5);break;
      }
      case 'home': {
        body(h-1.2);k.block(0xe8dcc8,0,0,0,w+.06,1.1,d+.06,{pat:'stone'});
        rows(k,s,w,d,[1.6,3.7,5.8],1.65,[.8,1.2],true,true);for(const y of [2.6,4.7]) k.block(s.trim,0,y,0,w+.12,.13,d+.12);
        for(const y of [3.1,5.2]) for(const x of [-2.5,2.5]) balcony(k,s,x,y,front,1.7,x>0);
        pitched(k,s,w,d,h-1.2,1.9);chimney(k,-2.2,h-.6,-1.6);chimney(k,2.4,h-.6,1.2);
        door(k,s,front+.02,1.3,2.2);k.block(s.frame,0,2.42,front+.4,2.2,.12,.9);name(2.82,2,front+.14,.4);
        for(const x of [-1.5,1.5]) planter(k,x,front+.5,.7);break;
      }
      case 'office': {
        k.block(s.wall,0,0,0,w,h-.3,d,{pat:'metal'});
        for(const [length,out,ry] of [[w,d/2,0],[w,d/2,Math.PI],[d,w/2,Math.PI/2],[d,w/2,-Math.PI/2]]) k.at(0,0,0,ry,()=>{
          for(let f=0;f<3;f++) {
            k.box(0x86aebf,0,1.55+f*2.3,out+.02,length-.5,1.85,.1,{pat:'glass',bevel:.01});
            const n=Math.round(length/.95);
            for(let i=0;i<=n;i++) k.box(s.trim,(i/n-.5)*(length-.5),1.55+f*2.3,out+.09,.07,1.95,.1,{bevel:.01});
            k.box(s.trim,0,2.6+f*2.3,out+.06,length,.26,.2);
          }
        });
        flatRoof(k,s,w,d,h-.3);k.block(0x425665,1.2,h-.3,1.2,2.4,1.3,2.6,{pat:'sheet'}).cyl(0xc9d2d7,-2.2,h-.3,2.4,.04,2.6,{seg:6});
        k.block(0x24323c,0,0,front+.06,3,2.5,.2);door(k,s,front+.14,1.5,2.2);
        k.block(0xdfe7ec,0,2.55,front+.9,4.2,.2,1.9);for(const x of [-1.9,1.9]) k.cyl(0xc3ccd1,x,0,front+1.6,.08,2.55);
        name(2.98,3,front+1.6,.46);break;
      }
      case 'hospital': {
        body(h-.2);rows(k,s,w,d,[1.6,3.8,6],1.6,[1.1,1.3]);for(const y of [2.7,4.9]) k.block(s.frame,0,y,0,w+.1,.16,d+.1);
        flatRoof(k,s,w,d,h-.2);k.block(0xffffff,-3.4,0,front+1,3,h+.8,.9).box(0xc23a3f,-3.4,h-.4,front+1.5,.4,1.4,.1).box(0xc23a3f,-3.4,h-.4,front+1.5,1.4,.4,.1);
        k.cyl(0x8d989d,2.5,h-.1,-1,2,.14,{seg:28}).flat(0xf4f6f5,2.5,h+.05,-1,.5,2.2).flat(0xf4f6f5,1.9,h+.05,-1,.3,2.4).flat(0xf4f6f5,3.1,h+.05,-1,.3,2.4);
        k.block(0xeef2f3,1.2,2.7,front+1.2,6,.26,2.5);for(const x of [-1.4,3.8]) k.cyl(0xb9c5c9,x,0,front+2.1,.12,2.7);
        k.box(0x8fc4d2,1.2,1.35,front+.05,4,2.4,.1,{pat:'glass'});door(k,s,front+.08,1.8,2.2);k.at(1.2,0,0,0,()=>name(3.2,4,front+2.2,.55));backName(6.8,3);break;
      }
      case 'school': {
        body(h-.8);rows(k,s,w,d,[1.5,3.5],1.5,[1,1.25]);k.block(s.trim,0,2.5,0,w+.1,.16,d+.1);
        pitched(k,s,w,d,h-.8,1.8);k.block(s.wall,0,0,front+.5,4,h-.1,1.2,{pat:'brick'}).gable(s.trim,0,h-.1,front+.5,4.3,1.1,1.5,{});
        k.cyl(0xffffff,0,h-1.2,front+1.06,.55,.1,{rx:Math.PI/2,seg:24});
        door(k,s,front+1.12,1.7,2.3);name(3.1,2.9,front+1.2,.5);flag(k,-4.6,0,front+2,5.4);
        // Playground hoop.
        k.cyl(0x5d6a72,5.4,0,front+2.2,.07,3,{seg:8}).box(0xffffff,5.4,3,front+2.36,1.3,.9,.06).box(0xd95f35,5.4,2.75,front+2.6,.5,.05,.4);break;
      }
      case 'cafe': {
        body(h-.2);flatRoof(k,s,w,d,h-.2,false);shopfront(k,s,w,front,1.9);awning(k,0,2.6,front+.05,w-.4,0xc9803c,0xf6ead2);
        name(3.14,2.4,front+.18,.6);k.at(0,h-.2,0,0,()=>{for(const x of [-2.6,2.6]) planter(k,x,1.6,1.4);});
        for(const x of [-2.7,2.7]) {cafeTable(k,x,front+1.7,0xb06f3a);parasol(k,x,front+1.7,0xc9803c);}
        for(let i=0;i<12;i++) k.ball(0xffe2a0,-3.6+i*.65,2.95-Math.sin(i*Math.PI/5.5)*.12,front+1.15,.06,.06,.06,{pat:'lamp'});
        rowsBack(k,s,w,d,[1.7]);backName(2.9,2);break;
      }
      case 'restaurant': {
        body(h-1);pitched(k,s,w,d,h-1,1.7);shopfront(k,s,w,front,1.9);k.block(s.trim,0,2.5,front+.02,w,.18,.3);name(2.95,3,front+.2,.52);
        for(const x of [-3.2,-1.6,1.6,3.2]) k.block(dark,x,2.1,front+.22,.22,.36,.22).box(0xffd48a,x,2.28,front+.22,.14,.24,.14,{pat:'lamp'});
        chimney(k,-2.6,h-.5,-1.2);for(const x of [-3.2,3.2]) cafeTable(k,x,front+1.5,0x8f2f25);planter(k,-1.6,front+.5);planter(k,1.6,front+.5);
        rowsBack(k,s,w,d,[1.6]);backName(2.8,2.4);break;
      }
      case 'residence': {
        body(h-.2);rows(k,s,w,d,[1.7,3.9,6.1,8.3],1.55,[.95,1.35],true,true);flatRoof(k,s,w,d,h-.2);
        for(const y of [3.1,5.3,7.5]) for(const x of [-2,2]) {balcony(k,s,x,y,front,2.1,(y+x)%2>1);k.at(0,0,0,Math.PI/2,()=>balcony(k,s,x,y,w/2,2.1,x<0));}
        k.block(0xb48b60,0,0,front+.02,2.6,h-.6,.14,{pat:'planks'});door(k,s,front+.1);name(2.7,2,front+.22,.4);break;
      }
      case 'university': {
        body(h-1.2);rows(k,s,w,d,[1.6,4],1.6,[.95,1.7]);k.block(s.trim,0,2.75,0,w+.12,.18,d+.12).block(s.trim,0,h-1.35,0,w+.3,.26,d+.3);
        pitched(k,s,w,d,h-1.1,2);
        k.block(s.trim,0,0,front+.6,6.4,.4,2.6,{pat:'slabs'});columns(k,s.trim,[-2.5,-.85,.85,2.5],front+1.5,h-1.6,.28);
        k.block(s.trim,0,h-1.7,front+.9,6.6,.5,2).gable(s.trim,0,h-1.2,front+.9,6.8,1.5,2,{});
        k.cyl(s.trim,0,h+.4,-.4,1.5,1.5,{seg:20}).ball(0x4e8f7e,0,h+1.9,-.4,1.5,1.2,1.5,{fine:true}).cyl(0xd2ac62,0,h+3,-.4,.1,.8);
        door(k,s,front+.04,1.8,2.7);name(h-1.45,4,front+1.95,.42);break;
      }
      case 'police': {
        body(h-.2);rows(k,s,w,d,[1.6,3.7],1.6,[.95,1.2]);flatRoof(k,s,w,d,h-.2);k.block(s.frame,0,2.5,0,w+.12,.4,d+.12);
        k.block(s.frame,0,2.5,front+.8,4,.22,1.7);for(const x of [-1.8,1.8]) k.cyl(0xc5cfd8,x,0,front+1.4,.1,2.5);
        for(const x of [-.5,.5]) k.box(x<0?0x2d62d6:0xd43c3c,x,2.82,front+1.4,.5,.22,.22,{pat:'lamp'});
        door(k,s,front+.04,1.5,2.2);name(3.2,3.6,front+.16,.46);flag(k,3.6,0,front+1.7,5);backName(4,3);break;
      }
      case 'terrace': {
        // Three narrow houses side by side, each with its own colour.
        for(const [i,c] of [0xe2b77a,0x8fb3a8,0xd8938a].entries()) {
          const x=(i-1)*w/3, house:Style={...s,wall:c,roof:[0x9c4c3b,0x59626a,0x7d4a3c][i]};
          k.at(x,0,0,0,()=>{
            k.block(c,0,0,0,w/3-.04,h-1.4+i*.2,d,{pat:'plain'});pitched(k,house,w/3-.04,d,h-1.4+i*.2,1.35,false);
            for(const y of [1.5,3.5]) for(const px of y<2?[.72]:[-.6,.6]) for(const q of [0,Math.PI]) k.at(0,0,0,q,()=>windowAt(k,house,px,y,front,.62,1.1,0,true,y>2?2:1));
            k.at(-.55,0,0,0,()=>door(k,house,front+.02,.8,1.95));
          });
        }
        for(const ry of [Math.PI/2,-Math.PI/2]) k.at(0,0,0,ry,()=>{for(const x of [-2,0,2]) windowAt(k,s,x,2.4,w/2,.7,1.2);});
        chimney(k,w/3,h-.9,-1);chimney(k,-w/3,h-1,.8);break;
      }
      case 'villa': {
        body(h-1.8);pitched(k,s,w,d,h-1.8,2);rows(k,s,w,d,[1.5],1.5,[.95,1.25],true,true);chimney(k,-1.8,h-1,-.8);
        k.at(0,0,0,0,()=>{k.gable(s.roof,0,h-1.9,front-.3,2.8,1.2,1.8,{pat:'tiles'});});door(k,s,front+.02);
        k.block(0xc9b08a,0,0,front+.8,3.4,.12,1.6,{pat:'planks'});for(const x of [-1.5,1.5]) k.block(0xffffff,x,0,front+1.5,.14,2.4,.14);
        k.block(0xffffff,0,2.35,front+.8,3.6,.16,1.9);break;
      }
      case 'gallery': {
        k.block(s.wall,0,0,0,w,h-.2,d,{pat:'metal'});flatRoof(k,s,w,d,h-.2,false);
        for(const [length,out,ry] of [[w,front,0],[d,w/2,Math.PI/2],[d,w/2,-Math.PI/2]]) k.at(0,0,0,ry,()=>{
          k.box(0x9cc3d1,0,1.7,out+.02,length-.5,3,.1,{pat:'glass',bevel:.01});
          for(let i=0;i<=6;i++) k.box(dark,(i/6-.5)*(length-.5),1.7,out+.08,.08,3.1,.1);
        });
        k.block(s.frame,0,3.3,0,w+.5,.75,d+.5,{pat:'metal'});name(3.68,4.8,front+.3,.5);backName(3.6,3.6);door(k,s,front+.1,1.6,2.3);
        for(const x of [-4,-2,2,4]) flag(k,x,0,front+2.4,3.2);break;
      }
      case 'government': {
        body(h-.2);rows(k,s,w,d,[1.7,4.4],1.65,[.9,1.7]);flatRoof(k,s,w,d,h-.2,false);k.block(s.trim,0,3,0,w+.12,.2,d+.12);
        k.block(0xd9d0be,0,0,front+1,8,.2,2.8,{pat:'slabs'});columns(k,s.trim,[-3.2,-1.6,1.6,3.2],front+1.6,h-1.1,.27);
        k.block(s.trim,0,h-1.2,front+.9,7.8,.6,2.2);k.block(s.trim,0,h-.2,0,5,1.1,5).ball(0x6f93a0,0,h+.8,0,2.1,1.8,2.1,{fine:true}).cyl(s.trim,0,h+2.5,0,.3,.6);
        flag(k,0,h+3,0,2.4);door(k,s,front+.04,1.8,2.7);name(h-.9,4.2,front+2.02,.42);backName(h-.9,4);break;
      }
      case 'jobs': {
        body(h-.2);flatRoof(k,s,w,d,h-.2);shopfront(k,s,w,front,1.9);k.block(s.frame,0,2.55,front+.1,w,.7,.3);name(2.9,4.6,front+.3,.46);rowsBack(k,s,w,d,[1.6,3.5]);backName(2.7,4);break;
      }
      case 'estate': {
        body(h-1);pitched(k,s,w,d,h-1,1.4,false);shopfront(k,s,w,front,1.8);awning(k,0,2.5,front+.04,w-.3,0x8c5a9e,0xfaf4ee,.7);name(2.9,2.6,front+.18,.42);rowsBack(k,s,w,d,[1.6]);backName(2.6,2.6);break;
      }
      case 'factory': {
        body(h-1.6);rows(k,s,w,d,[2.6],1.9,[1.4,1.5]);k.block(s.trim,0,h-1.75,0,w+.2,.24,d+.2);
        // Saw-tooth roof with glazed faces.
        for(let i=0;i<4;i++) {const x=-w/2+w/8+i*w/4;
          k.box(s.roof,x+.1,h-.75,0,w/4+.2,.16,d,{rz:-.42,pat:'sheet'});k.box(glass,x-w/8+.1,h-.75,0,.1,1.5,d-.4,{pat:'glass'});}
        for(const x of [4,6]) {k.cyl(0xa65b44,x,0,-d/2+1.4,.62,h+4.2,{top:.7,seg:16,pat:'brick'}).cyl(0xe9e4da,x,h+3.2,-d/2+1.4,.5,.4,{seg:16});}
        for(const x of [-4.6,-1,2.6]) k.block(0x5a666d,x,0,front+.02,2.6,2.9,.16,{pat:'sheet'});
        name(3.7,3.6,front+.14,.56);backName(4.2,3);break;
      }
      case 'barn': {
        body(h-1.8);pitched(k,s,w,d,h-1.8,2,false);k.block(s.trim,0,0,front+.02,2.6,2.3,.1).block(s.frame,0,0,front+.06,2.3,2.15,.1,{pat:'planks'});
        for(const r of [.75,-.75]) k.box(s.trim,0,1.08,front+.13,2.6,.14,.05,{rz:r});k.box(s.trim,0,3.2,front,.9,.9,.1).box(s.frame,0,3.2,front+.04,.7,.7,.1);break;
      }
    }
  });
}
function rowsBack(k:Kit,s:Style,w:number,d:number,floors:number[]) {
  for(const [length,out,ry] of [[w,d/2,Math.PI],[d,w/2,Math.PI/2],[d,w/2,-Math.PI/2]]) k.at(0,0,0,ry,()=>{
    const n=Math.max(1,Math.floor((length-1)/1.9));
    for(const y of floors) for(let i=0;i<n;i++) windowAt(k,s,(i-(n-1)/2)*1.9,y,out,.95,1.05);
  });
}
import {CylinderGeometry} from 'three';
const pyramid=new CylinderGeometry(0,1.42,1,4).rotateY(Math.PI/4).translate(0,.5,0).toNonIndexed();
pyramid.computeVertexNormals();

function site(k:Kit,w:number,d:number) {
  k.block(0xa98459,0,0,0,w,.1,d,{pat:'soil'});
  const c=0xbfbab0, rebar=0x8a4a2f, pipe=0xd2a037;
  for(const y of [1.75,3.5]) k.block(c,-.65,y-.24,-.24,5.8,.24,4.4);
  for(const x of [-3.2,-.65,1.9]) for(const z of [-2.1,1.6]) {k.block(c,x,0,z,.3,3.3,.3);for(const o of [-.07,.07]) k.cyl(rebar,x+o,3.5,z+o,.02,.7,{seg:5});}
  for(let i=0;i<9;i++) for(let j=0;j<5;j++) k.box(0xa4553c,-2.9+i*.36+(j%2)*.1,.2+j*.17,-2.12,.32,.14,.2,{bevel:.01});
  // Scaffold with plank walkways.
  for(const x of [-3.6,-1.7,.2,2.1]) for(const z of [2.05,2.75]) k.cyl(pipe,x,0,z,.035,4.2,{seg:6});
  for(const y of [1.6,3.2]) {k.block(0xb78a56,-.75,y,2.4,5.8,.07,.68,{pat:'planks'});k.box(pipe,-.75,y+.8,2.75,5.8,.05,.05);}
  for(let i=0;i<3;i++) k.box(pipe,-2.65+i*1.9,1.6,2.77,2.2,.04,.04,{rz:i%2?.95:-.95});
  for(let i=0;i<11;i++) k.block(i%2?0xe8872e:0xf4efe4,-3.5+i*.7,.1,d/2-.12,.64,.75,.07);
  k.block(0x8d6a45,3,.1,-1.2,1.1,.14,1.1,{pat:'planks'});for(let i=0;i<18;i++) k.box(0xa4553c,2.62+(i%3)*.36,.32+Math.floor(i/9)*.18,-1.5+Math.floor(i/3)%3*.3,.32,.16,.26,{bevel:.01});
  k.cyl(0xc2a774,3.1,.08,.9,.9,.6,{top:.1,seg:14,pat:'soil'});
  // Concrete mixer.
  k.box(0xe0a12d,2.6,.55,2.3,.6,.2,.8).ball(0xe07f2d,2.6,1,2.3,.42,.42,.5).cyl(0x32393d,2.3,.1,2.3,.2,.1,{rz:Math.PI/2}).cyl(0x32393d,3,.1,2.3,.2,.1,{rz:Math.PI/2});
  // Tower crane.
  const y=0xe6b32e;
  for(const x of [-.35,.35]) for(const z of [-.35,.35]) k.box(y,2.6+x,4.6,-2.3+z,.09,9.2,.09);
  for(let i=0;i<9;i++) for(const z of [-.35,.35]) k.box(y,2.6,.6+i,-2.3+z,1.18,.05,.05,{rz:i%2?.75:-.75});
  k.sign('Şantiye',0,1.2,d/2+.02,2.6,.6,'#e8872e');
}
function greenhouse(k:Kit,w:number,d:number,h:number) {
  k.block(0xd9ded9,0,0,0,w,.4,d,{pat:'stone'});k.block(0xbfe0d2,0,.4,0,w-.1,h-1.1,d-.1,{pat:'glass'});k.gable(0xcbe8dc,0,h-.7,0,w,1,d,{pat:'glass'});
  for(let i=0;i<=6;i++) for(const s of [-1,1]) k.block(0xffffff,(i/6-.5)*w,.4,s*d/2,.07,h-1.1,.07);
  for(const z of [-d/2,0,d/2]) {k.box(0xffffff,w/4,h-.2,z,w/2*1.06,.07,.07,{rz:-.32}).box(0xffffff,-w/4,h-.2,z,w/2*1.06,.07,.07,{rz:.32});}
}
