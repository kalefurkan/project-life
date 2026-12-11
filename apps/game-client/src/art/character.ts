import * as T from 'three';
import type {UniformRole,Gesture,Prop} from '@life/game-config';
import type {ActivityKind} from '@life/shared';
import {qtPerson,qtReady} from './character-q';

/** People of the game: stylised low-poly Quaternius men and women (character-q.ts). */
export const eyeHeight=(_look:Record<string,string>)=>1.62;
export const humanReady=()=>qtReady();
export type Outfit={top:number;bottom?:number;shoes?:number;role?:UniformRole};
export type Pose='none'|ActivityKind|Gesture|'work'|'talk'|'wave';
export type Motion={speed?:number;riding?:boolean;carrying?:boolean;pose?:Pose;prop?:Prop;blink?:boolean};

export function person(top:number,_npc=false,look:Record<string,string>={},extra:Omit<Outfit,'top'>&{age?:number}={}) {
  return qtPerson(top,look,extra);
}
export function heldItem(prop:Prop) {
  const group=new T.Group(), add=(geometry:T.BufferGeometry,color:number,x=0,y=0,z=0)=>{const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.5}));mesh.position.set(x,y,z);mesh.castShadow=true;group.add(mesh);return mesh;};
  if(prop==='box') {add(new T.BoxGeometry(.42,.3,.32),0xb98a56);add(new T.BoxGeometry(.43,.05,.1),0xe6d3a8);group.position.set(0,-.12,.38);return group;}
  if(prop==='water') {add(new T.CylinderGeometry(.038,.038,.17,12),0x6fc3e8);add(new T.CylinderGeometry(.02,.03,.05,10),0x2f7fb0,0,.1);}
  if(prop==='apple') {add(new T.SphereGeometry(.055,14,10),0xd8443a);add(new T.CylinderGeometry(.006,.006,.04,6),0x5a4332,0,.06);}
  if(prop==='sandwich') {add(new T.BoxGeometry(.15,.035,.1),0xe2b26b,0,.035);add(new T.BoxGeometry(.16,.02,.11),0x6fa544);add(new T.BoxGeometry(.15,.035,.1),0xe2b26b,0,-.03);}
  if(prop==='paper') {add(new T.BoxGeometry(.24,.005,.32),0xfafaf5);for(let i=0;i<4;i++) add(new T.BoxGeometry(.17,.002,.012),0x8593a0,0,.004,-.1+i*.06);}
  if(prop==='comb') add(new T.BoxGeometry(.03,.02,.2),0x2a2f33);
  if(prop==='scissors') for(const s of [-1,1]) add(new T.BoxGeometry(.014,.01,.2),0xc5ccd0).rotation.y=s*.2;
  if(prop==='clipper') {add(new T.BoxGeometry(.05,.045,.15),0x24525c);add(new T.BoxGeometry(.055,.02,.03),0xc5ccd0,0,0,.085);}
  const stick=(color:number,length:number)=>add(new T.CylinderGeometry(.016,.016,length,8),color,0,-length*.3);
  if(prop==='tray') {add(new T.CylinderGeometry(.18,.18,.015,24),0xb9c2c7,0,.02,.1);add(new T.CylinderGeometry(.04,.03,.09,12),0xf4f2ec,.05,.07,.1);add(new T.CylinderGeometry(.04,.03,.09,12),0xf4f2ec,-.06,.07,.12);}
  if(prop==='cup') add(new T.CylinderGeometry(.045,.035,.1,14),0xf4f2ec);
  if(prop==='broom') {stick(0xc49a6a,1.1);add(new T.BoxGeometry(.3,.14,.08),0xd9b25a,0,-.88);}
  if(prop==='shovel') {stick(0x8d6a48,1);add(new T.BoxGeometry(.2,.26,.03),0x8d9ba3,0,-.9);}
  if(prop==='radio') {add(new T.BoxGeometry(.06,.14,.04),0x22292e);add(new T.CylinderGeometry(.008,.008,.12,6),0x22292e,.02,.12);}
  if(prop==='keys') {add(new T.TorusGeometry(.04,.008,6,16),0xc49a4a);add(new T.BoxGeometry(.015,.09,.01),0xc49a4a,0,-.07);}
  if(prop==='wrench') {add(new T.BoxGeometry(.03,.22,.02),0xa9b3b8);add(new T.TorusGeometry(.035,.014,6,14,4.6),0xa9b3b8,0,.13);}
  if(prop==='hammer') {add(new T.CylinderGeometry(.014,.016,.28,8),0x9a6a3c);add(new T.BoxGeometry(.13,.05,.05),0x6f7a80,0,.14);}
  if(prop==='brush') {add(new T.CylinderGeometry(.012,.014,.16,8),0x9a6a3c);add(new T.BoxGeometry(.09,.07,.025),0x3f9a8a,0,.11);}
  if(prop==='torch') {add(new T.CylinderGeometry(.016,.016,.22,8),0x4a545b);add(new T.SphereGeometry(.03,10,8),0xffd98a,0,.14);}
  if(prop==='pan') {add(new T.CylinderGeometry(.13,.11,.04,20),0x2a3238,0,.02,.2);add(new T.BoxGeometry(.03,.02,.2),0x2a3238,0,.02,.02);}
  if(prop==='bread') {add(new T.BoxGeometry(.04,.02,.5),0xc49a6a,0,0,.2);add(new T.SphereGeometry(.1,12,8),0xd9a45a,0,.06,.46);}
  if(prop==='stethoscope') {add(new T.TorusGeometry(.07,.01,6,18,4.4),0x2a3238);add(new T.CylinderGeometry(.03,.03,.015,14),0xa9b3b8,0,-.1);}
  if(prop==='medicine') {add(new T.BoxGeometry(.12,.07,.08),0xf4f2ec);add(new T.BoxGeometry(.05,.015,.082),0x4f9a63);}
  if(prop==='book') {add(new T.BoxGeometry(.18,.04,.24),0x8a3a3a);add(new T.BoxGeometry(.17,.03,.23),0xf4f2ec,.01,.005);}
  if(prop==='net') add(new T.TorusKnotGeometry(.1,.018,48,5),0xd9d2b8);
  if(prop==='bucket') {add(new T.CylinderGeometry(.11,.08,.18,16),0x3f7fb0,0,-.14);add(new T.TorusGeometry(.1,.008,6,16,Math.PI),0xa9b3b8,0,-.05);}
  if(prop==='hose') {add(new T.CylinderGeometry(.025,.04,.24,12),0xc49a4a,0,0,.1);add(new T.CylinderGeometry(.03,.03,.3,10),0xd8503f,0,0,-.14);}
  if(prop==='phone') add(new T.BoxGeometry(.075,.012,.15),0x20282e);
  // §29 profession equipment: a laptop held open, a judge's gavel, a rolled plan, a barcode scanner and a bank cash bag.
  if(prop==='laptop') {add(new T.BoxGeometry(.3,.015,.21),0x3a4048);add(new T.BoxGeometry(.28,.004,.19),0x5d6670,0,.01);const lid=add(new T.BoxGeometry(.3,.2,.012),0x3a4048,0,.1,-.105);lid.rotation.x=-.25;add(new T.BoxGeometry(.27,.17,.002),0x7fb7d8,0,.1,-.097).rotation.x=-.25;}
  if(prop==='gavel') {add(new T.CylinderGeometry(.012,.012,.22,8),0x6b4526,0,-.06);const head=add(new T.CylinderGeometry(.03,.03,.11,12),0x7a4b2a,0,.06);head.rotation.z=Math.PI/2;for(const s of [-1,1]) add(new T.CylinderGeometry(.033,.033,.012,12),0xc9a24a,s*.05,.06).rotation.z=Math.PI/2;}
  if(prop==='blueprint') {const roll=add(new T.CylinderGeometry(.03,.03,.42,12),0x4a7fb8);roll.rotation.z=Math.PI/2;add(new T.CylinderGeometry(.031,.031,.02,12),0xe8eef3,.12).rotation.z=Math.PI/2;}
  if(prop==='scanner') {add(new T.BoxGeometry(.05,.13,.04),0x2c3238,0,-.04);add(new T.BoxGeometry(.06,.05,.12),0x2c3238,0,.04,.04);add(new T.BoxGeometry(.05,.03,.004),0xd8443a,0,.04,.101);}
  if(prop==='cashbag') {add(new T.BoxGeometry(.2,.14,.08),0x2f4f3a,0,-.08);add(new T.BoxGeometry(.21,.025,.085),0xb89a4a,0,-.01);add(new T.TorusGeometry(.035,.008,6,12,Math.PI),0x2a2f33,0,.01);}
  group.position.set(0,-.1,.04);
  return group;
}

/** Stand-in residents: varied looks, clothes and jobs. */
/** Grown-ups only: shop, office and work-room staff. */
export const adults=()=>residents.filter(r=>(r.extra.age??30)>=18);
export const residents:{look:Record<string,string>;extra:Omit<Outfit,'top'>&{age?:number};top:number}[]=[
  {look:{faceModel:'Kadın',hair:'Uzun',hairColor:'Kumral',skin:'Açık',eyes:'Yeşil',bag:'Omuz çantası'},top:0xc05a6b,extra:{bottom:0x3b3f55}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Siyah',skin:'Buğday',beard:'Kirli sakal',face:'Köşeli'},top:0x2f4a66,extra:{bottom:0x22303c,shoes:0x2a211b,role:'office'}},
  {look:{faceModel:'Kadın',hair:'Topuz',hairColor:'Siyah',skin:'Esmer'},top:0x4f8f88,extra:{bottom:0x6b5a4b}},
  {look:{faceModel:'Erkek',hair:'Kıvırcık',hairColor:'Kahve',skin:'Koyu',build:'Geniş'},top:0xe07f2d,extra:{bottom:0x46525a,shoes:0x8a5a34,role:'worker'}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Kumral',skin:'Buğday',face:'Köşeli'},top:0x2b477d,extra:{bottom:0x1f2f52,shoes:0x1b1b1d,role:'police'}},
  {look:{faceModel:'Kadın',hair:'At kuyruğu',hairColor:'Bakır',skin:'Açık',eyes:'Mavi',glasses:'İnce',bag:'Sırt çantası',accessory:'Kulaklık'},top:0xe9c15e,extra:{bottom:0x2f5f7c}},
  {look:{faceModel:'Kadın',hair:'Kâkül',hairColor:'Siyah',skin:'Porselen'},top:0xf1f4f3,extra:{bottom:0x7fb0b8,role:'nurse'}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Kır',skin:'Açık',glasses:'İnce',beard:'Bıyık',hat:'Fötr'},top:0x7a6a55,extra:{bottom:0x4b463f,age:63}},
  {look:{faceModel:'Kadın',hair:'Dalgalı',hairColor:'Sarı',skin:'Açık',build:'İnce',hat:'Hasır şapka'},top:0x8c6fb0,extra:{bottom:0x2d2f3a}},
  {look:{faceModel:'Kadın',hair:'Topuz',hairColor:'Siyah',skin:'Buğday'},top:0x22324c,extra:{bottom:0x1b2538,shoes:0x17171a,role:'pilot'}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Kır',skin:'Bronz',beard:'Sakal'},top:0x27517a,extra:{bottom:0xe6e4da,role:'captain'}},
  // §29: children and teenagers walk the streets too, drawn with their own proportions (character-q.ts `stageOf`).
  {look:{faceModel:'Kadın',hair:'At kuyruğu',hairColor:'Kahve',skin:'Buğday',bag:'Sırt çantası'},top:0xe8a33c,extra:{bottom:0x3c5a8a,age:9}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Siyah',skin:'Esmer'},top:0x4aa36b,extra:{bottom:0x2f3b52,age:11}},
  {look:{faceModel:'Erkek',hair:'Kıvırcık',hairColor:'Kumral',skin:'Açık',accessory:'Kulaklık'},top:0x5a6fb5,extra:{bottom:0x2a2d33,age:15}},
  {look:{faceModel:'Erkek',hair:'Tıraşlı',hairColor:'Siyah',skin:'Esmer'},top:0x5b6a42,extra:{bottom:0x4b5838,shoes:0x2d2a20,role:'soldier'}},
  {look:{faceModel:'Kadın',hair:'At kuyruğu',hairColor:'Kahve',skin:'Açık'},top:0x9a6a3c,extra:{bottom:0x3f5a77,role:'farmer'}},
  {look:{faceModel:'Erkek',hair:'Dalgalı',hairColor:'Kahve',skin:'Bronz',beard:'Sakal',hat:'Bere',accessory:'Atkı'},top:0x5d7f4a,extra:{bottom:0x6d5b43}},
];
