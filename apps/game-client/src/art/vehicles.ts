import * as T from 'three';
import {driveModels,type DriveModelId} from '@life/game-config';
import {vehicle} from './city/machines';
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

function bicycle(color:number) {
  const k=new Kit(99), dark=0x23292d, bar=(x:number,y:number,z:number,length:number,rx:number)=>k.box(color,x,y,z,.06,.06,length,{rx,bevel:.02});
  bar(0,.62,.12,.85,-.12);bar(0,.5,.1,.8,.5);bar(0,.5,-.28,.6,-.95);bar(0,.42,-.42,.5,0);
  k.box(dark,0,.86,-.28,.2,.08,.32,{bevel:.03}).box(0xaab4b9,0,.95,.5,.56,.05,.05).box(color,0,.64,.58,.05,.66,.05,{rx:-.3}).box(0x8d6a45,0,.82,.78,.36,.22,.26,{bevel:.04}).box(0xfff0c8,0,.66,.88,.1,.1,.06,{pat:'lamp'});
  const group=new T.Group();group.add(k.build());
  const wheels=[-.6,.66].map(z=>{
    const q=new Kit(99);q.add(new T.TorusGeometry(.3,.035,8,24).rotateY(Math.PI/2),dark,0,0,0,1,1,1);
    for(let i=0;i<4;i++) q.box(0xaab4b9,0,0,0,.02,.56,.02,{rx:i*Math.PI/4,bevel:0});
    const wheel=new T.Group();wheel.add(q.build());wheel.position.set(0,.33,z);group.add(wheel);
    return wheel;
  });
  return {group,roll(distance:number){for(const wheel of wheels) wheel.rotation.x+=distance/.33;}};
}
export type Driveable={group:T.Group;roll:(distance:number)=>void;dispose:()=>void};
/** A vehicle that looks along +x when it is not turned. */
export function driveable(model:DriveModelId):Driveable {
  const group=new T.Group();
  let roll=(_distance:number)=>{};
  if(model==='scooter'||model==='bicycle') {
    const two=model==='scooter'?motorcycle():bicycle(driveModels.bicycle.color);
    two.group.visible=true;two.group.rotation.y=Math.PI/2;group.add(two.group);roll=two.roll;
  } else {const k=new Kit(99);vehicle(k,driveModels[model].color,model);group.add(k.build());}
  return {group,roll,dispose() {group.removeFromParent();group.traverse(node=>{if(node instanceof T.Mesh) node.geometry.dispose();});}};
}
