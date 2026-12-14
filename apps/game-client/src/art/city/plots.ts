import * as T from 'three';
import {buildingDesigns,buildStages,propertyTypes} from '@life/game-config';
import type {PlotStage} from '@life/shared';
import type {Lot} from '@life/world-system';
import {Kit} from '../kit';
import {crate,fence} from '../props';
import {forklift} from './machines';

/**
 * §18: a building plot and what stands on it at each stage, built from the same modular parts: fence, site hut,
 * pallets, pit, slab, columns, floor plates, walls, pipes and cables, roof, windows, facade and scaffolding.
 * Each stage adds or swaps parts, so a player can read the stage from the street.
 */
const dark=0x2a3238, steel=0x9aa7ad, concrete=0xb9b6ae, brick=0xb5583c, soil=0x7a5a3c, yellow=0xe8b13a, glass=0x3b5563;
const facade:Record<string,number>={apartment:0xe7d8c0,house:0xe9c9a3,villa:0xf1ebe0,residence:0xd8dde2,office:0xc9d3da,shop:0xe6c48f,market:0xd7e0c8,
  restaurant:0xe3b6a0,depot:0xa9b0a8,factory:0xb7aea2,hotel:0xe5dccd,business_center:0xbfc9d1};
const stageOf=(name:string)=>buildStages.findIndex(stage=>stage.name===name)+1;
const S={pit:stageOf('Hafriyat'),slab:stageOf('Temel atma'),frame:stageOf('Taşıyıcı sistem'),walls:stageOf('Duvarlar'),power:stageOf('Elektrik tesisatı'),
  water:stageOf('Su tesisatı'),roof:stageOf('Çatı'),inside:stageOf('İç mekân'),face:stageOf('Dış cephe'),check:stageOf('Denetim')};

function excavator(k:Kit) {
  k.block(dark,0,.1,0,2.2,.4,1.4,{bevel:.05}).block(yellow,0,.5,0,1.8,.8,1.3,{bevel:.08}).block(glass,-.4,1.3,0,.8,.8,1.1,{pat:'glass'});
  k.box(yellow,1.2,1.5,0,1.8,.24,.24,{rz:-.6}).box(yellow,2.2,1.2,0,1.2,.2,.2,{rz:.9}).block(dark,2.6,.2,0,.5,.5,.7);
}
function towerCrane(k:Kit,h:number) {
  for(let y=0;y<h;y+=1) k.block(yellow,0,y,0,.5,1,.5,{pat:'sheet'});
  k.block(yellow,1.8,h,0,5.4,.3,.3).block(concrete,-1.2,h-.2,0,.9,.6,.6).cyl(steel,4,h-1.6,0,.03,1.6,{seg:6}).block(dark,4,h-2,0,.4,.3,.4);
}
function mixer(k:Kit) {
  k.block(dark,0,.3,0,3.4,.2,1.4).block(0xd8dde0,1.3,.5,0,1,1.1,1.4,{bevel:.1}).box(glass,1.82,1.3,0,.08,.5,1.1,{pat:'glass'});
  k.ball(0xd98b34,-.5,1.3,0,1.2,.8,.8,{fine:true});for(const x of [-1.2,1.2]) for(const z of [-.65,.65]) k.cyl(dark,x,.32-.1,z,.32,.2,{rx:Math.PI/2,seg:12});
}

/** Draws one plot; `lot` gives its centre and size, the building stands in its middle. */
export function plotModel(k:Kit,lot:Lot,plot:PlotStage) {
  const {x,z,w,d}=lot, stage=plot.status==='active'?plot.stage:plot.status==='built'?buildStages.length+1:0;
  const type=plot.buildType, floors=Math.min(5,Math.max(1,type?propertyTypes[type]?.floors??1:1)), fh=1.3;
  const bw=w-2.4, bd=d-2.6, cx=x, cz=z-.3;
  if(plot.status!=='built') {
    // The plot itself: gravel, a fence with a gate and its board.
    k.flat(0xb9a98c,x,.055,z,w,d,{pat:'soil'});
    fence(k,x,z-d/2,w,'x',0xd8cfbd);fence(k,x-w/2,z,d,'z',0xd8cfbd);fence(k,x+w/2,z,d,'z',0xd8cfbd);
    fence(k,x-w/2+w*.3,z+d/2,w*.6,'x',0xd8cfbd);
    const board=stage?`ŞANTİYE · ${buildStages[stage-1].name}`:plot.status==='offered'?`Arsa ${plot.n} · sözleşme bekliyor`:`Arsa ${plot.n}`;
    k.cyl(steel,x+w/2-1.4,0,z+d/2+.2,.05,1.6,{seg:6}).cyl(steel,x+w/2-.2,0,z+d/2+.2,.05,1.6,{seg:6});
    k.at(x+w/2-.8,0,z+d/2+.24,0,()=>{k.sign(board,0,1.25,0,1.6,.5,stage?'#d98b34':'#3f5a4a');});
  }
  if(!stage) return;
  if(plot.status!=='built'&&stage<=S.check) {
    // Site hut and a portable toilet near the gate.
    k.block(0xe8e2d2,x-w/2+1.3,0,z+d/2-1,1.8,1.2,1.1,{pat:'sheet',bevel:.04}).box(glass,x-w/2+1.3,.8,z+d/2-.44,1,.4,.04,{pat:'glass'});
    k.block(0x2f6f9f,x-w/2+2.6,0,z+d/2-.9,.7,1.3,.7,{bevel:.06});
  }
  if(stage<S.pit) {
    // Paperwork and ordering: pallets of the first materials wait by the gate.
    if(stage>=S.pit-1) {crate(k,x+w/2-1.5,.06,z+d/2-1.6);crate(k,x+w/2-2.3,.06,z+d/2-1.6);k.block(brick,x+w/2-1.9,.06,z+d/2-2.6,1.4,.6,.8,{pat:'brick'});k.at(x-1,.06,z+d/2-1.6,Math.PI/2,()=>forklift(k));}
    k.block(0xffffff,cx,.06,cz,bw,.02,.06).block(0xffffff,cx,.06,cz-bd/2,.06,.02,bd);
    return;
  }
  if(stage===S.pit) {
    // Excavation: a dark pit, a heap of soil and the digger.
    k.flat(0x4b3726,cx,.07,cz,bw,bd,{pat:'soil'});k.ball(soil,x+w/2-1.6,.2,z-d/2+1.6,1.6,1,1.4);
    k.at(cx-bw/4,.06,cz,0,()=>excavator(k));
    return;
  }
  // From the foundation on: the slab, then floor by floor.
  k.block(concrete,cx,.06,cz,bw,.3,bd,{pat:'slabs'});
  if(stage===S.slab) {k.at(x+w/2-2,.06,z+d/2-1.6,0,()=>mixer(k));for(let i=0;i<5;i++) k.block(0x8f4a2e,cx-bw/2+.6+i*(bw-1.2)/4,.36,cz,.08,.04,bd-.6,{pat:'metal'});return;}
  const top=.36+floors*fh, built=plot.status==='built';
  for(let f=0;f<floors;f++) {
    const y=.36+f*fh;
    // Columns at the corners and between.
    if(!built||stage<S.face) for(const sx of [-1,0,1]) for(const sz of [-1,1]) k.block(concrete,cx+sx*(bw/2-.2),y,cz+sz*(bd/2-.2),.3,fh,.3);
    k.block(concrete,cx,y+fh-.14,cz,bw,.14,bd);
    if(stage>=S.walls) {
      const color=stage>=S.face?buildingDesigns[plot.design??0]?.facade??facade[type??'']??0xe7d8c0:brick, p=stage>=S.face?'plain':'brick';
      for(const sz of [-1,1]) k.block(color,cx,y,cz+sz*(bd/2-.1),bw,fh-.14,.2,{pat:p as never,bevel:0});
      for(const sx of [-1,1]) k.block(color,cx+sx*(bw/2-.1),y,cz,.2,fh-.14,bd-.4,{pat:p as never,bevel:0});
      if(stage>=S.inside) for(let i=0;i<3;i++) for(const sz of [-1,1]) k.box(stage>=S.face?glass:0x2a2f33,cx-bw/3+i*bw/3,y+fh*.5,cz+sz*(bd/2+.02),bw/5,fh*.45,.04,{pat:stage>=S.face?'glass':'plain'});
    }
  }
  if(stage>=S.power&&stage<S.face) for(let f=0;f<floors;f++) k.block(0xe0a23a,cx+bw/2+.02,.36+f*fh+.4,cz,.04,.06,bd*.7);
  if(stage>=S.water&&stage<S.face) k.block(0x2f6f9f,cx-bw/2-.08,.36,cz+bd/4,.12,floors*fh,.12);
  if(stage>=S.roof) {
    if(type==='house'||type==='villa') k.gable(0x9c4a32,cx,top,cz,bw+.4,1.4,bd+.4,{pat:'tiles'});
    else k.block(0x5e5a56,cx,top,cz,bw+.2,.2,bd+.2).block(steel,cx+bw/4,top+.2,cz,1,.5,.8);
  }
  if(built||stage>S.face) {
    k.box(glass,cx,.36+fh*.4,cz+bd/2+.03,1.2,fh*.8,.04,{pat:'glass'});
    k.at(cx,0,cz+bd/2+.08,0,()=>{k.sign(propertyTypes[type??'']?.name??'Bina',0,.36+fh*.95,0,1.8,.36,'#24303a');});
    if(built) {k.flat(0xd9c4a0,x,.05,z+d/2-.6,w,1.4,{pat:'stone'});k.flat(0x7fa35a,x,.052,z,w,d,{pat:'grass'});}
    return;
  }
  // Scaffolding round the shell and the tower crane while the frame goes up.
  for(const sz of [-1,1]) for(let i=0;i<=4;i++) k.block(steel,cx-bw/2+i*bw/4,.06,cz+sz*(bd/2+.5),.06,top+.4,.06);
  for(let f=1;f<=floors;f++) for(const sz of [-1,1]) k.block(0xc9a06a,cx,.06+f*fh,cz+sz*(bd/2+.5),bw,.05,.5,{pat:'planks'});
  if(stage<S.face) k.at(x+w/2-1,0,z-d/2+1,0,()=>towerCrane(k,top+3));
}

/** Ground taken by what stands on each plot: from the frame on (with its scaffolding) and the finished building. */
export function plotSolids(lots:Lot[],plots:PlotStage[]) {
  const out:{x:number;z:number;w:number;d:number}[]=[];
  for(const plot of plots) {
    const lot=lots.find(item=>item.id===plot.id);
    if(!lot) continue;
    const built=plot.status==='built', rising=plot.status==='active'&&plot.stage>=S.frame;
    if(!built&&!rising) continue;
    const pad=built?0:1.1;
    out.push({x:lot.x,z:lot.z-.3,w:lot.w-2.4+pad,d:lot.d-2.6+pad});
  }
  return out;
}

/** All plots of a neighbourhood as one group, rebuilt whenever a stage changes. */
export function plotsGroup(lots:Lot[],plots:PlotStage[]) {
  const k=new Kit();
  for(const lot of lots) plotModel(k,lot,plots.find(item=>item.id===lot.id)??{id:lot.id,n:lot.n,stage:1,buildType:null,status:'empty'});
  const group=new T.Group();group.name='plots';group.add(k.build());
  return group;
}
