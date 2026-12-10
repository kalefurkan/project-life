import type {Item} from '@life/world-system';
import {bay,ledges,laundry,windowAt,awning,balcony,cafeTable,chimney,columns,door,flag,flatRoof,pitched,planter,rows,shopfront,type Style} from '../buildings';
import {dice,type Kit} from '../kit';

/** Building models of the city package. One model is drawn in many colours; the seed of the item picks them. */
export const paint={
  home:[0xf1e2c4,0xe9c79a,0xe8b4a0,0xd98f6f,0xf4e9d3,0xc9705a,0xe6cf9f,0x9fc3b5,0xf0d6b8],roof:[0xc4593d,0xb84f35,0xd0683f,0xa94a34,0xc96443],
  stone:[0xe6d6b5,0xd9c39b,0xeadcc0,0xcfb68d],tower:[0x52687a,0x3f5566,0x6d7f8b,0x2f4658,0x7b6f64,0x8e9aa2,0xc9c4ba,0xd8d2c4,0x3a3a3a],glass:[0x86aebf,0x6f9fc0,0x7cb8b4,0x9aa8c4,0xb7a98a,0xa8c9a0,0xc2b08a,0xb9c3c9,0x5f7f8f],
  shop:[0xeab45f,0xe99d91,0xb4a4dd,0x82c9b1,0xe2ad78],sign:['#1f6b52','#9d2f3a','#1f3550','#6b3d7c','#c9803c','#24463c','#8f2f25'],works:[0xb4653f,0x9aa7ad,0x8a6f5a,0x6f8791],
};
const floorsOf=(h:number,first=1.6,step=2.1,top=1.1)=>{const list:number[]=[];for(let y=first;y<h-top;y+=step) list.push(y);return list;};

export function house(k:Kit,item:Item,mixedTowers=false) {
  const roll=dice(item.seed),pick=<T>(list:readonly T[])=>list[Math.floor(roll()*list.length)];
  const {w,d,h}=item, front=d/2;
  k.at(item.x,0,item.z,[0,Math.PI/2,Math.PI,-Math.PI/2][item.face],()=>{
    const s:Style={wall:pick(paint.home),pat:'plain',trim:pick([0xffffff,0xf3e6d2,0xfaf4e8]),frame:pick([0x5a3a28,0x2f5a4a,0x3d5a6e,0x6b3a2a]),roof:pick(paint.roof),sign:pick(paint.sign),shutter:pick([0x4f7a5a,0x3f7f8f,0x8f4a35,0x6b8f5a,0x2f6a8a])};
    const look=dice(item.seed*7+3);
    /** Plain plaster houses get a per-plot façade (plaster, brick or stone) and tone, like the big buildings; own rolls so the rest of the house stays the same. */
    const vary=(extra:Partial<Style>)=>{if(s.pat!=='plain'||extra.wall!==undefined) return;const r=look(),r2=look();
      if(r<.3) {s.pat='brick';s.wall=[0xb0644a,0xa45a44,0xc07a5a,0x9b5a46][Math.floor(r2*4)];} else if(r<.5) {s.pat='stone';s.wall=[0xdcd2c0,0xcfc3ad,0xe2d6bd][Math.floor(r2*3)];}
      else if(r2<.5) s.wall=[0xe8d7bd,0xdcc3a1,0xefe3cf,0xd9b49a,0xc9b8a2,0xe6cfa8][Math.floor(r2*12)%6];};
    const body=(height:number,extra:Partial<Style>={})=>{Object.assign(s,extra);vary(extra);k.block(s.wall,0,0,0,w,height,d,{pat:s.pat,bevel:.04}).block(s.plinth??0x8b8a85,0,0,0,w+.12,.45,d+.12,{pat:'stone'});if(s.pat!=='planks') ledges(k,s.trim,w,d,height);};
    const title=(y:number,width:number,z=front+.2,height=.56)=>{if(!item.name) return;k.box(0x23282c,0,y,z-.05,width+.14,height+.12,.1);k.sign(item.name,0,y,z+.012,width,height,s.sign);};
    /** A wall of glass: one sheet, floor lines and mullions, so a high-rise stays cheap. */
    const curtain=(x:number,z:number,cw:number,cd:number,y0:number,y1:number,tone:number,line:number,legacyLights=true)=>{
      k.block(line,x,y0,z,cw-.16,y1-y0,cd-.16).block(tone,x,y0+.1,z,cw,y1-y0-.2,cd,{pat:legacyLights?'glass':'officeDark',bevel:.01});
      for(let y=y0;y<y1;y+=2) k.block(line,x,y,z,cw+.1,.26,cd+.1);
      for(const [len,out,ry] of [[cw,cd/2,0],[cw,cd/2,Math.PI],[cd,cw/2,Math.PI/2],[cd,cw/2,-Math.PI/2]] as const) k.at(x,0,z,ry,()=>{const n=Math.round(len/1.3);for(let i=0;i<=n;i++) k.block(line,(i/n-.5)*(len-.1),y0,out+.03,.09,y1-y0,.1,{bevel:.01});});
    };
    // Seed each floor independently so occupancy remains stable across reloads and camera angles.
    const offices=(x:number,cw:number,cd:number,low:number,high:number,masonry:boolean,seed:number)=>{
      const material=Math.floor(item.seed/7)%2?'stone':'brick';
      if(masonry) k.block(material==='stone'?0xd1c2ac:0x9e5949,x,low,0,cw,high-low,cd,{pat:material,bevel:.04});
      else curtain(x,0,cw,cd,low,high,tone,line,false);
      const rolls=dice(item.seed*53+seed);
      for(const [length,depth,angle] of [[cw,cd/2,0],[cw,cd/2,Math.PI],[cd,cw/2,Math.PI/2],[cd,cw/2,-Math.PI/2]] as const) {
        k.at(x,0,0,angle,()=>{
          const count=Math.max(2,Math.round(length/(masonry?1.52:1.3))),bay=length/count;
          for(let floor=low;floor+1.75<=high;floor+=2) {
            const occupied=rolls()<.72;
            for(let i=0;i<count;i++) {
              const center=(i+.5)*bay-length/2, lit=rolls(), y=floor+1.02;
              const pat=lit>(occupied?.46:.87)?(rolls()<.72?'officeWarm':'officeCool'):'officeDark';
              if(masonry) k.box(0xb9a993,center,y,depth+.023,bay*.77,1.48,.065,{bevel:.012});
              k.box(tone,center,y,depth+.061,bay*(masonry?.62:.91),masonry?1.28:1.44,.052,{pat,bevel:.008});
            }
          }
        });
      }
      if(masonry) for(let y=low+4;y<high-.2;y+=4) k.block(0xc9b9a5,x,y,0,cw+.1,.13,cd+.1,{bevel:.014});
    };
    const lobby=()=>{k.block(0xdfe7ec,0,2.7,front+.75,w*.5,.2,1.5);for(const x of [-1,1]) k.cyl(0xc3ccd1,x*w*.22,0,front+1.3,.08,2.7);k.block(0x24323c,0,0,front+.02,w*.4,2.6,.16);door(k,s,front+.1,1.5,2.2);};
    k.block(0xb7b0a2,0,0,0,w+.4,.12,d+.4,{pat:'slabs'});
    const tone=pick(paint.glass),line=pick(paint.tower);
    switch(item.kind) {
      case 'tower': {
        if(look()<.5) {
          // Masonry office tower: punched windows in stone, plaster or brick instead of a glass skin.
          const pat=(['stone','plain','brick'] as const)[Math.floor(look()*3)];
          body(h-.2,{pat,wall:pat==='brick'?pick([0xa45a44,0xb0644a,0x8f4f3c]):pick([0xdcd2c0,0xe8dcc6,0xcfc3ad,0xd9c9a8,0xbfb6a6]),trim:pick([0xf3ece0,0xd8d0c2,0x6d7f8b]),frame:pick([0x2f3b44,0x3d5a6e,0x5a3a28]),roof:0x6f777c});
          rows(k,s,w,d,floorsOf(h,1.7,2.1,1.2),1.5,[.95,1.35],true,true);flatRoof(k,s,w,d,h-.2);lobby();title(3.2,w*.42,front+1.5,.5);break;
        }
        curtain(0,0,w,d,2.9,h,tone,line);k.block(line,0,0,0,w,2.9,d,{pat:'metal'});lobby();flatRoof(k,{...s,roof:0x59656e,trim:line},w,d,h);
        k.cyl(0xc9d2d7,w*.25,h,d*.2,.06,4,{seg:6}).ball(0xe2483c,w*.25,h+4,d*.2,.14,.14,.14,{pat:'lamp'});title(3.2,w*.42,front+1.5,.5);break;
      }
      case 'twin': {
        k.block(line,0,0,0,w,3,d,{pat:'metal'});
        if(mixedTowers) {
          offices(-w*.27,w*.42,d*.9,3,h,item.seed%2===0,1);
          offices(w*.27,w*.42,d*.9,3,h*.82,item.seed%2!==0,2);
        } else {
          curtain(-w*.27,0,w*.42,d*.9,3,h,tone,line);
          curtain(w*.27,0,w*.42,d*.9,3,h*.82,tone,line);
        }
        k.block(0xdfe7ec,0,h*.5,0,w*.2,1.1,1.6,{pat:'glass'}).block(line,-w*.27,h,0,w*.36,.6,d*.7).block(line,w*.27,h*.82,0,w*.36,.6,d*.7);
        for(let i=0;i<4;i++) k.ball(0x5f8f4e,-w*.45+i*w*.3,3.3,front-.5,.45,.4,.45,{pat:'leaves'});lobby();title(3.2,w*.4,front+1.5,.5);break;
      }
      case 'spire': {
        const a=h*.42,b=h*.74;
        if(mixedTowers) {
          k.block(0x8b7867,0,0,0,w,2.8,d,{pat:'stone'});
          offices(0,w,d,2.8,a,true,3);
          offices(0,w*.8,d*.8,a,b,false,4);
          offices(0,w*.56,d*.56,b,h,false,5);
        } else {
          curtain(0,0,w,d,0,a,tone,line);curtain(0,0,w*.8,d*.8,a,b,tone,line);curtain(0,0,w*.56,d*.56,b,h,tone,line);
        }
        k.cyl(line,0,h,0,w*.22,1.4,{top:.1,seg:4,ry:Math.PI/4}).cyl(0xd2d8db,0,h+1.2,0,.07,3.6,{seg:6}).ball(0xe2483c,0,h+4.8,0,.16,.16,.16,{pat:'lamp'});lobby();title(3.2,w*.42,front+1.5,.5);break;
      }
      case 'slab': case 'flats': {
        body(h-.2,{pat:pick(['plain','brick','plain'] as const),roof:0x8a8f93});const floors=floorsOf(h);rows(k,s,w,d,floors,1.75,[.9,1.25],true,true);flatRoof(k,s,w,d,h-.2);
        const bays=Math.max(1,Math.floor(w/4.4));for(const y of floors.slice(1)) for(let i=0;i<bays;i++) {const x=(i-(bays-1)/2)*(w/bays);if(Math.abs(x)>.4||bays===1) balcony(k,s,x+(bays===1?w*.25:0),y-.7,front,1.8,(i+Math.round(y))%2>0);}
        k.block(s.frame,0,2.35,front+.35,2.1,.14,.9);door(k,s,front+.02,1.3,2.15);title(2.8,2.1,front+.2,.42);break;
      }
      case 'row': {
        body(h-1.4,{pat:pick(['brick','plain','plain'] as const)});pitched(k,s,w,d,h-1.4,1.5,roll()>.5);rows(k,s,w,d,[1.5,3.5],1.6,[.75,1.15],true,true);if(w>4.5&&roll()>.4) bay(k,s,w*.25,2.6,front,1.6,1.7,pick([0x3f8f8a,0x2f6a8a,0x8f4a35,0x5a7a4a]));if(roll()>.5) laundry(k,-w*.45,w*.05,4.6,front+.25,item.seed);chimney(k,w*.28,h-1,-d*.2);door(k,s,front+.02,1,2.05);planter(k,w*.32,front+.4,.7);title(2.5,1.9,front+.2,.4);break;
      }
      case 'villa': {
        body(h-2,{pat:'plain'});pitched(k,s,w,d,h-2,1.9);rows(k,s,w,d,[1.5],1.6,[1,1.25],true,true);chimney(k,-w*.28,h-1.2,-d*.2);
        k.gable(s.roof,0,h-2.1,front-.3,2.8,1.2,1.8,{pat:'tiles'}).block(0xc9b08a,0,0,front+.5,w*.5,.12,1.1,{pat:'planks'});for(const x of [-1,1]) k.block(0xffffff,x*w*.22,0,front+.95,.14,2.3,.14);
        k.block(0xffffff,0,2.25,front+.5,w*.52,.15,1.3);door(k,s,front+.02);title(2.55,2,front+1.2,.4);break;
      }
      case 'cottage': case 'cabin': {
        const log=item.kind==='cabin';body(h-1.7,log?{wall:pick([0x8a5f3a,0x9b7148,0x7a5233]),pat:'planks',trim:0xf3e6d2,roof:pick([0x4c5a4a,0x59626a,0x6a3f30])}:{pat:pick(['plain','planks'] as const)});
        pitched(k,s,w,d,h-1.7,1.7,!log);rows(k,s,w,d,[1.35],1.5,[.75,.95],true,!log);chimney(k,w*.26,h-1.2,-d*.18);door(k,s,front+.02,1,1.95);
        k.block(0x9a6a3f,0,0,front+.4,w*.7,.14,.8,{pat:'planks'});if(log) for(let i=0;i<5;i++) k.cyl(0x8a5f3a,-w/2-.25,.1+(i%2)*.3-.15,-.8+i*.36-.15,.15,.5,{rx:Math.PI/2,seg:8});title(2.3,1.9,front+.2,.4);break;
      }
      case 'stone': {
        body(h-1,{wall:pick(paint.stone),pat:'stone',trim:0xf0e4cd});if(roll()>.25) pitched(k,s,w,d,h-1,1.3); else {k.block(0xcdb894,0,h-1.1,0,w+.3,.3,d+.3,{pat:'stone'});k.block(s.roof,0,h-.82,0,w-.4,.06,d-.4,{pat:'slabs'});}
        rows(k,s,w,d,floorsOf(h,1.5,2.1,1.6),1.5,[.7,1.15],true,true);
        // Wooden bay window, as in old Anatolian streets.
        if(h>6) {k.block(0x7a5233,0,2.75,front+.4,w*.45,1.9,.8,{pat:'planks'});for(const x of [-.5,.5]) k.box(0x7fa9bd,x*w*.2,3.75,front+.82,.6,1,.06,{pat:'glass'});for(const x of [-1,1]) k.box(0x5c3d26,x*w*.18,2.5,front+.3,.12,.7,.12,{rx:.7});}
        door(k,s,front+.02,1.1,2.05);title(2.45,2,front+.24,.42);break;
      }
      case 'shop': {
        body(h-.2,{wall:pick(paint.shop),roof:0x8d9794});flatRoof(k,s,w,d,h-.2);for(const ry of [Math.PI/2,-Math.PI/2,Math.PI]) {const deep=ry===Math.PI?d:w,wide=ry===Math.PI?w:d,n=Math.max(2,Math.floor(wide/2.2));for(const y of h>5?[1.7,4.2]:[1.7]) for(let i=0;i<n;i++) k.at(0,0,0,ry,()=>windowAt(k,s,(i-(n-1)/2)*wide/n,y,deep/2,.9,1.1));}shopfront(k,s,w,front,1.85);const c=pick([0x2b8a67,0xb2353f,0xc9803c,0x2f5fa8,0x7a4b8a]);
        awning(k,0,2.6,front+.04,w-.4,0xffedcb,c,.9);k.block(s.frame,0,2.75,front,w+.06,.75,.2);
        const signWidth=Math.min(6,w*.78);
        if(item.name) k.box(0xffcf7b,0,3.13,front+.15,signWidth+.27,.79,.14,{pat:'lamp',bevel:.04});
        title(3.13,signWidth,front+.24,.58);if(h>5) for(let i=-1;i<2;i++) windowAt(k,s,i*w*.3,4.2,front,.8,1,0,true,i===0?1:2);
        if(roll()>.5) for(const x of [-1,1]) cafeTable(k,x*w*.33,front+1.1,0xb06f3a); else for(const x of [-.34,.34]) planter(k,x*w,front+.45,.9);break;
      }
      case 'mall': {
        k.block(line,0,0,0,w,h-.2,d,{pat:'metal'});flatRoof(k,{...s,trim:line,roof:0x59656e},w,d,h-.2);curtain(0,front-.7,w*.36,1.9,0,h+.8,tone,0xdfe7ec);
        for(const x of [-.34,.34]) {k.box(tone,x*w,1.5,front+.04,w*.26,2.2,.1,{pat:'glass'}).box(pick([0xd3542f,0x2f78b0,0xe8b13a]),x*w,h*.62,front+.1,w*.24,h*.32,.16).box(0xffe9b8,x*w,h*.62,front+.2,w*.2,h*.2,.04,{pat:'screen'});}
        k.cyl(0x9cc3d1,-w*.2,h-.2,0,d*.28,.9,{top:.7,seg:20,pat:'glass'});door(k,s,front+.3,1.8,2.4);title(3.3,w*.32,front+.36,.62);break;
      }
      case 'office': {
        k.block(line,0,0,0,w,h-.2,d,{pat:'metal'});for(const y of floorsOf(h,1.5,2.2,.7)) k.box(tone,0,y,0,w+.06,1.45,d+.06,{pat:'glass',bevel:.01});
        for(const x of [-.5,.5]) for(const z of [-.5,.5]) k.block(0xdfe7ec,x*w,0,z*d,.4,h,.4);flatRoof(k,{...s,trim:0xdfe7ec,roof:0x59656e},w,d,h-.2);lobby();title(3.2,w*.4,front+1.5,.5);break;
      }
      case 'lab': {
        body(h-.2,{wall:0xeef1f2,pat:'metal',trim:0xffffff,roof:0x8d9aa2,frame:0x2f6f9f});for(const y of floorsOf(h,1.7,2.4,1)) k.box(tone,0,y,0,w+.08,.9,d+.08,{pat:'glass',bevel:.01});flatRoof(k,s,w,d,h-.2);
        for(let i=0;i<4;i++) k.cyl(0xc5ccd0,-w*.3+i*w*.2,h,-d*.2,.22,1.5+i%2).block(0x3aa0c9,w/2+.02,h*.55+i*.5-.8,0,.06,.16,d*.6,{pat:'lamp'});
        k.block(0xb7c0c4,w*.3,h,d*.2,2,.9,1.6,{pat:'sheet'});door(k,s,front+.04,1.5,2.2);title(2.9,3.2,front+.2,.5);break;
      }
      case 'hotel': {
        body(h-.2,{wall:pick([0xe9d8c5,0xd8c3a5,0xf0e6d6]),roof:0x8a8f93});const floors=floorsOf(h,1.7,2.1,1.3);rows(k,s,w,d,floors,1.5,[.95,1.35],true,true);flatRoof(k,s,w,d,h-.2);
        for(const y of floors.slice(1)) for(const x of [-.3,.3]) balcony(k,s,x*w,y-.7,front,1.9,x>0);
        k.block(0x8f2f25,0,2.5,front+.7,w*.5,.22,1.5);for(const x of [-.2,.2]) k.cyl(0xd2ac62,x*w,0,front+1.3,.08,2.5);door(k,s,front+.04,1.7,2.3);title(2.95,w*.4,front+1.48,.5);
        k.box(0x23282c,-w/2-.3,h*.6,front-.6,.2,h*.5,1.1);for(let i=0;i<5;i++) k.ball(0xffd27a,-w/2-.3,h*.4+i*h*.1,front-.6,.3,.3,.3,{pat:'lamp'});break;
      }
      case 'warehouse': {
        const c=pick([0x9aa7ad,0x7f95a1,0xb5a78f,0x8d9a8a]);k.block(c,0,0,0,w,h-1,d,{pat:'sheet'}).gable(c,0,h-1,0,w,1,d,{pat:'sheet'}).block(0x8b8a85,0,0,0,w+.1,.6,d+.1,{pat:'stone'});
        for(const t of [-1,1]) k.box(0x6c7a82,t*w*.25,h-.46,0,w*.53,.12,d+.5,{rz:-t*Math.atan2(1,w/2),pat:'sheet'});
        const n=Math.floor((w-2.4)/3);for(let i=0;i<n;i++) {const x=(i-(n-1)/2)*3+(n%2?1.7:0);if(Math.abs(x)<1.2) continue;k.block(0x46525a,x,.2,front+.05,2.3,2.7,.12,{pat:'sheet'}).block(0x2a3238,x,0,front+.4,2.4,.5,.7).block(0xe8b13a,x,3,front+.12,2.5,.2,.2);}
        door(k,s,front+.02,1,2.05);title(Math.min(h-1.3,3.7),w*.4,front+.14,.62);break;
      }
      case 'works': {
        const c=pick(paint.works);k.block(c,0,0,0,w,h-1.6,d,{pat:'brick'}).block(0xd9d2c5,0,h-1.8,0,w+.2,.3,d+.2);
        const n=Math.max(3,Math.round(w/3.2));for(let i=0;i<n;i++) {const x=(i-(n-1)/2)*w/n;k.box(0x707a80,x,h-1,0,w/n+.2,.16,d,{rz:.45,pat:'sheet'}).block(0x86aebf,x+w/n*.42,h-1.6,0,.12,1.3,d-.3,{pat:'glass'});}
        for(const t of [-1,1]) k.at(0,0,0,t>0?0:Math.PI,()=>{for(let i=0;i<n;i++) {const x=(i-(n-1)/2)*w/n;if(t>0&&Math.abs(x)<1.2) continue;k.box(0x3b444a,x,2.2,front+.02,1.6,1.5,.1).box(0x7fa9bd,x,2.2,front+.05,1.4,1.3,.1,{pat:'glass'});}});
        for(const x of [.36,.22]) k.cyl(0x9c5b44,x*w,h-1.6,-d*.28,.45,5+x*4,{top:.72,pat:'brick'}).cyl(0xd8d0c2,x*w,h+3.2+x*4,-d*.28,.4,.25);door(k,s,front+.04,1.5,2.4);title(3.2,w*.36,front+.16,.6);break;
      }
      case 'silo': {
        k.block(0x9aa7ad,0,0,-d*.3,w,2.8,d*.4,{pat:'sheet'});for(const x of [-.27,.27]) k.cyl(0xc3ccd1,x*w,0,d*.12,w*.22,h-1.4,{seg:18,pat:'sheet'}).cyl(0x9fabb2,x*w,h-1.4,d*.12,w*.23,1.1,{top:.1,seg:18,pat:'metal'});
        k.block(0x6c7a82,0,h-1.2,d*.12,w*.9,.2,.7).cyl(0x6c7a82,w*.48,0,d*.12,.07,h,{seg:6});for(let i=0;i<8;i++) k.box(0x4a545b,w*.05,.8+i*(h-2)/8,d*.36,.5,.06,.06);door(k,s,-d*.1+.02,1,2);break;
      }
      case 'barn': {
        body(h-2.2,{wall:pick([0xa8402f,0x8f4a35,0x9b7148]),pat:'planks',trim:0xf7efe0,roof:0x6b6f72});pitched(k,s,w,d,h-2.2,2.2,false);
        k.block(s.trim,0,0,front+.03,2.8,2.6,.1).block(s.frame,0,.08,front+.07,2.5,2.4,.1,{pat:'planks'});for(const t of [-1,1]) k.box(s.trim,0,1.28,front+.14,.16,3.3,.06,{rz:t*.8});k.block(s.trim,0,h-1.6,front+.1,.9,.9,.12);door(k,s,front+.12,.9,1.9);title(2.75,2.2,front+.2,.45);break;
      }
      case 'greenhouse': {
        for(let i=0;i<=5;i++) {const x=(i/5-.5)*w;for(const z of [-1,1]) k.block(0xf4f6f5,x,0,z*d/2,.1,h-1,.1);k.box(0xf4f6f5,x,h-.5,d*.25,.1,.1,d*.56,{rx:.38}).box(0xf4f6f5,x,h-.5,-d*.25,.1,.1,d*.56,{rx:-.38});}
        for(const z of [-1,1]) k.box(0xb9d9d0,0,(h-1)/2,z*d/2,w,h-1,.04,{pat:'glass'}).box(0xb9d9d0,0,h-.5,z*d*.25,w,.04,d*.54,{rx:z*.38,pat:'glass'});
        for(let i=0;i<14;i++) k.ball([0x5f9a4b,0x78ab58,0xd9702f][i%3],-w*.42+(i%7)*w*.14,.5,i<7?-d*.2:d*.2,.35,.45,.35,{pat:'leaves'});door(k,s,front+.02,1,2);break;
      }
      case 'faculty': case 'hall': {
        const hall=item.kind==='hall';body(h-1.3,hall?{wall:pick([0xe9e0cf,0xd8c9b0,0xc9b7a5]),pat:'stone',roof:0x7f8f97}:{wall:pick([0xc98a68,0xb5755a,0xd6b48a]),pat:'brick',roof:0x4e6f66});
        rows(k,s,w,d,floorsOf(h-1.3,1.7,2.5,1),1.7,[.95,1.6]);k.block(s.trim,0,h-1.5,0,w+.3,.28,d+.3);if(hall) flatRoof(k,s,w,d,h-1.22,false); else pitched(k,s,w,d,h-1.3,1.8);
        k.block(0xd9d0be,0,0,front+.5,w*.5,.3,1.2,{pat:'slabs'});columns(k,s.trim,[-.22,-.08,.08,.22].map(x=>x*w),front+.8,h-2.2,.22);k.block(s.trim,0,h-2.4,front+.6,w*.52,.45,1.2).gable(s.trim,0,h-1.95,front+.6,w*.54,1.2,1.2);
        if(hall) for(const x of [-.36,.36]) k.box(pick([0x8f2f3d,0x2f4f7c,0x3f7050]),x*w,h*.5,front+.08,1.4,h*.5,.05,{pat:'flag',bevel:0}); else flag(k,w*.42,0,front+.9,5);
        door(k,s,front+.04,1.7,2.5);title(h-2.2,w*.34,front+1.22,.42);break;
      }
      case 'civic': {
        body(h-.2,{wall:0xefe6d4,pat:'stone',trim:0xfffaf0,roof:0x7f8f97,frame:0x39566b});rows(k,s,w,d,floorsOf(h,1.8,2.6,1.2),1.7,[.9,1.7]);flatRoof(k,s,w,d,h-.2,false);
        k.block(0xd9d0be,0,0,front+.6,w*.6,.24,1.4,{pat:'slabs'});columns(k,s.trim,[-.26,-.13,.13,.26].map(x=>x*w),front+.9,h-1,.26);k.block(s.trim,0,h-1.1,front+.6,w*.62,.6,1.4).ball(0x6f93a0,0,h,0,d*.22,1.6,d*.22,{fine:true});
        flag(k,0,h+1.4,0,2.6);door(k,s,front+.04,1.8,2.6);title(h-.8,w*.36,front+1.32,.46);break;
      }
      case 'clinic': {
        body(h-.2,{wall:0xf4f6f5,trim:0xffffff,frame:0x2f7f93,roof:0xa9b4b8});rows(k,s,w,d,floorsOf(h,1.7,2.2,1.1),1.6,[1.1,1.3]);flatRoof(k,s,w,d,h-.2);
        k.block(0xffffff,-w*.36,0,front+.4,2.2,h+.6,.7).box(0xc23a3f,-w*.36,h-.5,front+.78,.4,1.4,.08).box(0xc23a3f,-w*.36,h-.5,front+.78,1.4,.4,.08);k.block(0xeef2f3,.6,2.6,front+.6,w*.45,.24,1.3);
        for(const x of [-1,1]) k.cyl(0xb9c5c9,.6+x*w*.18,0,front+1.1,.1,2.6);door(k,s,front+.04,1.7,2.2);k.at(.6,0,0,0,()=>title(3,w*.34,front+1.2,.46));break;
      }
      case 'barracks': {
        body(h-1.2,{wall:pick([0x8c9272,0xa39b7b,0x7d8767]),trim:0xe6e0c8,roof:0x55603f,frame:0x3c4530});pitched(k,s,w,d,h-1.2,1.2);rows(k,s,w,d,[1.5],1.8,[.9,1.1]);k.block(s.frame,0,2.3,front+.4,2.4,.14,1);door(k,s,front+.02,1.3,2.1);flag(k,w*.44,0,front+.7,5);title(2.75,2.4,front+.2,.44);break;
      }
    }
  });
}
