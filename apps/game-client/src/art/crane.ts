import * as T from 'three';
import {buildings} from '@life/world-system';
import {Kit} from './kit';

const smooth=(v:number)=>T.MathUtils.smoothstep(v,0,1), lerp=T.MathUtils.lerp;
const reach=1.2, seconds=24;
/** Jib angle, trolley distance, hook height and whether a load hangs, over one round: pick up at the yard, put down on the slab. */
const keys:[number,number,number,number,boolean][]=[
  // time, angle, trolley, hook, load
  [0,-.6,2.2,1.1,false],[.06,-.6,2.2,1.1,true],[.2,-.6,2.2,6.6,true],[.42,-2.68,3.6,6.6,true],[.54,-2.68,3.6,4.35,true],[.6,-2.68,3.6,4.35,false],
  [.72,-2.68,3.6,7,false],[.92,-.6,2.2,6.6,false],[1,-.6,2.2,1.1,false],
];
/** The moving half of the tower crane at the building site; it never stops working. */
export function crane() {
  const site=buildings.find(b=>b.id==='site')!, yellow=0xe6b32e;
  const group=new T.Group();group.position.set(site.x+2.6,9.1,site.z-2.3);
  const k=new Kit(99);
  k.cyl(0x4a5459,0,0,0,.6,.22,{seg:16}).block(yellow,.75,.1,.15,.8,.9,.7).box(0x3b5563,.9,.6,.52,.5,.4,.04,{pat:'glass'});
  k.box(yellow,1.9,.35,0,7.6,.14,.14).box(yellow,1.9,1,0,7.2,.08,.08);
  for(let i=0;i<11;i++) k.box(yellow,-1.5+i*.72,.68,0,.06,.72,.06,{rz:i%2?.5:-.5});
  k.box(yellow,0,1.5,0,.14,1.6,.14).box(0x2c3236,2.6,1.6,0,5.2,.03,.03,{rz:-.24}).box(0x2c3236,-.9,1.6,0,2,.03,.03,{rz:.62});
  k.block(0x4a5459,-1.6,-.3,0,.9,.8,.8).box(0xe04646,0,2.36,0,.16,.16,.16,{pat:'lamp'}).box(0xe04646,5.6,1.08,0,.14,.14,.14,{pat:'lamp'});
  const jib=new T.Group();jib.add(k.build());group.add(jib);
  const t=new Kit(99);t.box(0x32393d,0,.2,0,.5,.18,.4);const trolley=new T.Group();trolley.add(t.build());jib.add(trolley);
  const c=new Kit(99);c.box(0x2c3236,0,-.5,0,.035,1,.035,{bevel:0});const cable=new T.Group();cable.add(c.build());trolley.add(cable);
  const h=new Kit(99);h.box(0xd2a037,0,.14,0,.22,.28,.18).cyl(0x32393d,0,-.12,0,.05,.16,{seg:6});const hook=new T.Group();hook.add(h.build());trolley.add(hook);
  const l=new Kit(99);l.block(0xc7beae,0,-.62,0,1.3,.2,.6);for(const s of [-.45,.45]) l.box(0x2c3236,s/2,-.24,0,.03,.52,.03,{rz:s>0?1:-1,bevel:0});
  for(let i=0;i<4;i++) l.box(0xa4553c,-.42+i*.28,-.34,0,.24,.14,.4);
  const load=new T.Group();load.add(l.build());hook.add(load);
  group.name='crane';
  return {group,tick(time:number) {
    const at=(time/seconds)%1, i=keys.findIndex((key,n)=>n>0&&at<=key[0]), a=keys[i-1], b=keys[i], f=smooth((at-a[0])/(b[0]-a[0]));
    jib.rotation.y=lerp(a[1],b[1],f);
    trolley.position.x=reach+lerp(a[2],b[2],f)-1;
    // Heights are above the ground; the hook swings a little while the jib turns.
    const drop=lerp(a[3],b[3],f)-group.position.y, turning=a[1]!==b[1]?Math.sin(f*Math.PI):0;
    hook.position.y=drop;hook.position.z=Math.sin(time*2.1)*.14*(.25+turning);
    cable.scale.y=-drop;cable.rotation.x=-hook.position.z/Math.max(1,-drop);
    hook.rotation.y=Math.sin(time*.7)*.25;
    load.visible=a[4];
  }};
}
