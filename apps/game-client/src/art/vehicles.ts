import * as T from 'three';
import {crate} from './props';
import {Kit} from './kit';

export function cargoCrate() {const k=new Kit(99);crate(k,0,-.2,0);return k.build();}
export function motorcycle() {
  const k=new Kit(99), dark=0x23292d, paint=0xd9672f, alloy=0xaab4b9;
  k.box(paint,0,.62,.12,.3,.26,.5,{bevel:.1}).box(dark,0,.76,-.28,.32,.12,.66,{bevel:.05}).box(alloy,0,.4,.04,.26,.28,.46,{bevel:.06,pat:'metal'});
  k.cyl(alloy,.18,.28,-.5,.06,.6,{rx:Math.PI/2,seg:10,pat:'metal'});
  for(const x of [-.12,.12]) k.box(alloy,x,.6,.66,.05,.74,.05,{rx:-.3,pat:'metal'});
  k.box(paint,0,.62,.76,.18,.06,.42,{bevel:.03,rx:.1}).box(dark,0,.98,.5,.68,.05,.06).box(0xfff0c8,0,.82,.68,.2,.18,.1,{pat:'lamp',bevel:.06}).box(0xc4352f,0,.66,-.66,.2,.1,.06,{pat:'lamp'});
  k.box(0x2f6f66,0,1.02,-.62,.5,.42,.46,{bevel:.06}).box(0xf6e2b5,0,1.04,-.86,.3,.14,.02);
  const group=new T.Group();group.add(k.build());
  const wheels=[-.6,.7].map(z=>{
    const q=new Kit(99);q.add(new T.TorusGeometry(.25,.075,10,22).rotateY(Math.PI/2),dark,0,0,0,1,1,1).cyl(alloy,0,-.05,0,.17,.1,{rz:Math.PI/2,seg:14,pat:'metal'});
    for(let i=0;i<3;i++) q.box(alloy,0,0,0,.05,.44,.04,{rx:i*Math.PI/3});
    const wheel=new T.Group();wheel.add(q.build());wheel.position.set(0,.32,z);group.add(wheel);
    return wheel;
  });
  group.visible=false;
  return {group,roll(distance:number){if(group.visible) for(const wheel of wheels) wheel.rotation.x+=distance/.32;}};
}
