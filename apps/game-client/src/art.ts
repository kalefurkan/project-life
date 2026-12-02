import * as T from 'three';
import {barberFurniture, constructionPoints, buildings, park, trees, shelves, fountain, type Building} from '@life/world-system';

const cube = new T.BoxGeometry(1,1,1);
const ball = new T.IcosahedronGeometry(1,2);
const cylinder = new T.CylinderGeometry(.5,.5,1,20);
const materials = new Map<number,T.MeshStandardMaterial>();
function shape(parent:T.Object3D, geo:T.BufferGeometry, color:number, x:number,y:number,z:number,w:number,h:number,d:number) {
  let material = materials.get(color);
  if (!material) {
    material = new T.MeshStandardMaterial({color,roughness:.85});
    materials.set(color,material);
  }
  const mesh=new T.Mesh(geo,material);
  mesh.position.set(x,y,z); mesh.scale.set(w,h,d);
  mesh.castShadow=true; mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}
const box=(p:T.Object3D,c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>shape(p,cube,c,x,y,z,w,h,d);
const round=(p:T.Object3D,c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>shape(p,cylinder,c,x,y,z,w,h,d);
const stone=0xc8bba2, glass=0x436464, trim=0xf1dfba;
export function sign(parent:T.Object3D,label:string,x:number,y:number,z:number, color='#244843', width=4.5) {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=104;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle=color; ctx.fillRect(0,0,512,104);
  ctx.strokeStyle='#ffffff64'; ctx.lineWidth=3; ctx.strokeRect(6,6,500,92);
  ctx.fillStyle='#fff4db'; ctx.font='700 46px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(label,256,54,480);
  const map=new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(width,width*.203),new T.MeshBasicMaterial({map}));
  panel.position.set(x,y,z); parent.add(panel);
}
function building(parent:T.Object3D,b:Building) {
  const g=new T.Group(); g.position.set(b.x,0,b.z); parent.add(g);
  const {w,d,h}=b, front=d/2;
  box(g,stone,0,.06,0,w+1.15,.16,d+1.15);
  if(b.id==='site') {
    box(g,0x9c7852,0,.14,0,w,.18,d);
    for(const x of [-3,3]) for(const z of [-2.4,2.4]) box(g,0xb9ada0,x,1.85,z,.32,3.7,.32);
    for(const z of [-2.4,2.4]) box(g,0xc1b3a2,0,3.6,z,6.5,.25,.32);
    box(g,0xb1a492,-1.1,2.1,0,4.3,.2,5.2);
    for(let i=0;i<11;i++) {
      box(g,i%2?0xd6a43c:0x404744,-3.75+i*.75,.57,front-.1,.62,.67,.12);
    }
    for(let i=0;i<5;i++) box(g,0xb77150,2,.3+i*.17,-.8,2,.15,1.25);
    sign(g,b.name,0,1.28,front+.04,'#725231',3);
    return;
  }
  const shop=h<4.5, tall=h>7;
  const accent=b.id==='market'?0x45816b:b.id==='barber'?0xa95656:0x656b60;
  box(g,b.color,0,h/2,0,w,h,d);
  box(g,trim,0,h-.28,0,w+.16,.16,d+.16);
  box(g,accent,0,h+.03,0,w+.45,.22,d+.45);
  box(g,0x827963,0,h+.15,0,w-.16,.08,d-.15);
  for(const x of [-w/2,w/2]) box(g,accent,x,h+.28,0,.16,.25,d+.26);
  for(const z of [-front,front]) box(g,accent,0,h+.28,z,w+.22,.25,.16);
  box(g,0xaaa793,-w*.24,h+.37,-d*.19,1.55,.46,.94);
  for(let i=0;i<5;i++) box(g,0x656a60,-w*.24-.52+i*.26,h+.607,-d*.19,.11,.025,.6);
  box(g,trim,0,1.22,front+.07,1.65,2.45,.27);
  box(g,glass,0,1.12,front+.22,1.32,2.19,.1);
  box(g,trim,.34,1.04,front+.28,.12,.06,.025);
  const rows=tall?3:shop?1:2;
  for(let r=0;r<rows;r++) {
    const y=1.55+r*2.25;
    for(const x of [-w*.33,-w*.17,w*.17,w*.33]) {
      box(g,trim,x,y,front+.04,1.13,1.45,.15);
      box(g,glass,x,y,front+.13,.92,1.22,.065);
      box(g,0x8aa5a1,x-.22,y+.22,front+.17,.25,.7,.02);
      if(b.id==='home' && r>0) box(g,trim,x,y-.68,front+.37,1.24,.12,.69);
    }
    for(const z of [-d*.32,0,d*.32]) {
      box(g,trim,w/2+.02,y,z,.12,1.4,1.35);
      box(g,glass,w/2+.09,y,z,.08,1.18,1.1);
    }
  }
  if(shop) {
    for(let i=0;i<16;i++) {
      const awning=box(g,i%2?trim:accent,-w/2+.25+i*(w-.5)/15,2.52,front+.5,w/16,.12,1.07);
      awning.rotation.x=.19;
    }
  } else if(!tall) {
    for(const x of [-2.6,-1.3,1.3,2.6]) round(g,trim,x,1.65,front+.29,.27,3.2,.27);
    box(g,trim,0,3.23,front+.32,6,.24,1);
  }
  sign(g,b.name,0,shop?3.16:tall?2.79:3.85,front+(shop?.23:.42),b.id==='barber'?'#743e42':'#244843',shop?4.55:3.9);
  if(b.id==='market') {
    box(g,0xcbe49b,0,.11,front+.65,1.6,.045,.65);
    round(g,0xc7ef91,0,.12,front+1.03,.76,.045,.76);
  }
}
function tree(p:T.Object3D,x:number,z:number,i:number) {
  round(p,0x695141,x,1.16,z,.31,2.32,.31);
  const colors=[0x5c875c,0x668b56,0x829d5b,0x76945d];
  shape(p,ball,colors[i%4],x,2.7,z,1.25,1.52,1.14);
  shape(p,ball,colors[(i+1)%4],x+.66,2.4,z-.24,.77,.98,.73);
  shape(p,ball,colors[(i+2)%4],x-.55,2.4,z+.39,.82,.92,.71);
}
export function district() {
  const g=new T.Group();
  box(g,0x869a74,0,-.57,0,48,1,40);
  box(g,0x626f6c,0,-.045,3,47,.09,3.5);
  box(g,0x626f6c,8,-.042,0,3.4,.09,38.5);
  for(let x=-21;x<=22;x+=2.4) box(g,0xc8bd98,x,.008,3,1.05,.018,.06);
  for(let z=-17;z<=18;z+=2.4) box(g,0xc8bd98,8,.013,z,.06,.018,1.05);
  for(const z of [1,5]) box(g,stone,0,.033,z,46,.11,.67);
  for(const x of [5.98,10.02]) box(g,stone,x,.035,0,.65,.115,38);
  for(let i=0;i<6;i++) box(g,trim,12+i*.3,.018,3,.16,.02,2.8);
  box(g,stone,-1,.028,-2,14,.12,6.4);
  for(let i=0;i<10;i++) box(g,0xb5a992,-7+i*1.4,.091,-2,.025,.012,6.3);
  for(let i=0;i<4;i++) box(g,0xb5a992,-1,.093,-4+i*1.3,14,.012,.026);
  round(g,stone,fountain.x,.28,fountain.z,3.5,.46,3.5);
  round(g,0x529895,fountain.x,.52,fountain.z,3,.055,3);
  round(g,trim,fountain.x,.68,fountain.z,.58,.42,.58);
  round(g,0x8acac0,fountain.x,1.01,fountain.z,.11,.34,.11);
  box(g,0x6c8c62,park.x,.026,park.z,park.w,.13,park.d);
  box(g,0xc9b58e,park.x,.1,park.z,1.65,.04,park.d);
  box(g,0xc9b58e,park.x,.105,park.z,park.w,.04,1.25);
  for(const x of [-6,-.2]) {
    for(const z of [9.6,13.8]) {
      box(g,0x8b5a3a,x,.48,z,1.45,.13,.54);
      box(g,0x8b5a3a,x,.75,z-.24,1.45,.36,.09);
      for(const dx of [-.56,.56]) box(g,0x40534a,x+dx,.25,z,.085,.48,.38);
    }
  }
  for(let i=0;i<32;i++) {
    const x=-8.6+(i%16)*.68,z=i<16?7.8:16.2;
    shape(g,ball,i%3?0x759454:0xc19464,x,.19,z,.3,.22,.23);
  }
  buildings.forEach(b=>building(g,b));
  trees.forEach(({x,z},i)=>tree(g,x,z,i));
  for(const [x,z] of [[-19,5],[-11,-5.4],[-5,5],[4,-4],[11,5],[20,5],[10.8,-8]]) {
    round(g,0x384f46,x,1.48,z,.11,2.9,.11);
    box(g,0x384f46,x+.3,2.91,z,.68,.09,.11);
    box(g,0xf1db93,x+.57,2.83,z,.23,.11,.24);
  }
  for(const [x,z,color] of [[-17,3,0xc18e59],[18,3,0x538b82],[8,-9,0xb87569]]) {
    const car=new T.Group(); car.position.set(x,0,z);
    if(x===8) car.rotation.y=Math.PI/2;
    g.add(car);
    box(car,color,0,.45,0,2.5,.58,1.15);
    box(car,glass,-.15,.86,0,1.3,.42,.88);
    box(car,color,-.15,1.07,0,1.06,.1,.9);
    for(const dx of [-.77,.77]) for(const dz of [-.57,.57]) {
      const wheel=round(car,0x303d39,dx,.23,dz,.49,.16,.49);
      wheel.rotation.x=Math.PI/2;
    }
  }
  const {depot,staging}=constructionPoints;
  box(g,0x9d704a,depot.x-.97,.1,depot.z,1.15,.19,1.32);
  const depotCrate=cargoCrate();
  depotCrate.position.set(depot.x-.97,.38,depot.z);
  g.add(depotCrate);
  box(g,0xbc9a69,staging.x,.045,staging.z,1.78,.1,1.45);
  for(const dx of [-.83,.83]) box(g,0x815d40,staging.x+dx,.108,staging.z,.08,.045,1.42);
  // Merge repeated static parts into per-material batches.
  g.updateMatrixWorld(true);
  const groups=new Map<string,T.Mesh[]>();
  g.traverse(object=>{
    if(!(object instanceof T.Mesh) || ![cube,cylinder,ball].includes(object.geometry)) return;
    const key=object.geometry.uuid+object.material.uuid;
    const group=groups.get(key)??[];
    group.push(object); groups.set(key,group);
  });
  for(const pieces of groups.values()) {
    if(pieces.length<3) continue;
    const batch=new T.InstancedMesh(pieces[0].geometry,pieces[0].material,pieces.length);
    pieces.forEach((piece,i)=>{batch.setMatrixAt(i,piece.matrixWorld);piece.removeFromParent();});
    batch.castShadow=true; batch.receiveShadow=true; g.add(batch);
  }
  return g;
}
export function market() {
  const g=new T.Group();
  box(g,0xa39478,0,-.27,0,11.5,.52,9.5);
  for(let i=0;i<12;i++) for(let j=0;j<10;j++) {
    box(g,(i+j)%2?0xddc9a5:0xcfbaa0,(i-5.5)*.95,0,(j-4.5)*.93,.93,.03,.91);
  }
  box(g,0x6d997c,0,1.2,-4.75,11.6,2.4,.23);
  box(g,0x6d997c,-5.76,1.2,0,.23,2.4,9.6);
  sign(g,'Çınar Market',0,1.85,-4.61,'#244843',4.3);
  shelves.forEach(({x,z,w,d},i)=>{
    box(g,0x9c704c,x,.48,z,w,.9,d);
    box(g,trim,x,.96,z,w,.13,d);
    for(let j=0;j<Math.floor(d*2);j++) box(g,[0xd17e5b,0x86a56d,0xe2b65f][(i+j)%3],x,1.13,z-d/2+.3+j*.46,.37,.24,.31);
  });
  box(g,0xa6c782,0,.035,4.17,1.7,.055,.65);
  return g;
}

export function ihlamurSquare() {
  const square=new T.Group();
  box(square,0xb4bea0,0,-.1,0,14.5,.2,12.5);
  box(square,0xcca476,0,1.45,-4,10,2.9,2);
  box(square,0x747f65,0,3,-4,10.35,.22,2.3);
  sign(square,'Ihlamur · İstasyon Meydanı',0,2,-2.97,'#425b4c',4);
  round(square,0x756249,-4,.65,-.5,.34,1.3,.34);
  shape(square,ball,0x69895a,-4,1.85,-.5,1.1,1.05,1.1);
  sign(square,'Çınar bağlantısı',0,1.3,5.35,'#425b4c',2.5);
  return square;
}

export function lodgingInterior() {
  const room=new T.Group();
  box(room,0xb69b76,0,-.1,0,7.5,.2,7);
  box(room,0xded3ac,0,1.3,-3.5,7.5,2.6,.18);
  box(room,0x8e7055,-1.9,.23,-1.8,1.4,.46,2.2);
  box(room,0x6c8c79,-1.9,.49,-1.8,1.4,.16,2.2);
  box(room,0xefe0c4,-1.9,.62,-2.55,1,.18,.48);
  box(room,0x83664d,2,.5,-2,1.5,1,.8);
  sign(room,'Geçici konaklama',0,1.8,-3.39,'#425b4c',2.8);
  return room;
}

const headMeshes=new Map<string,T.BufferGeometry>();
function headGeometry(female:boolean,face:string) {
  const key=String(female)+face;
  const cached=headMeshes.get(key);
  if(cached) return cached;
  const geometry=new T.SphereGeometry(1,24,16);
  const points=geometry.attributes.position;
  for(let i=0;i<points.count;i++) {
    const y=points.getY(i);
    const taper=face==='Köşeli'?.09:face==='Yuvarlak'?.18:female?.36:.24;
    const lowerFace=T.MathUtils.smoothstep(-y,0,.95);
    points.setX(i,points.getX(i)*(1-taper*lowerFace));
    points.setZ(i,points.getZ(i)+lowerFace*(female?.09:.15));
  }
  geometry.computeVertexNormals();
  headMeshes.set(key,geometry);
  return geometry;
}

const jacketMesh=new T.LatheGeometry([
  new T.Vector2(.01,-1),new T.Vector2(.78,-.98),new T.Vector2(.83,-.8),
  new T.Vector2(.86,-.35),new T.Vector2(.98,.23),new T.Vector2(1,.55),
  new T.Vector2(.85,.76),new T.Vector2(.59,.91),new T.Vector2(.33,1),
],24);
const sleeveMesh=new T.CylinderGeometry(.45,.39,1,14);
const pantMesh=new T.CylinderGeometry(.47,.35,1,14);
const hairMeshes=new Map<string,T.BufferGeometry>();
function hairGeometry(style:string) {
  const cached=hairMeshes.get(style);
  if(cached) return cached;
  const contours=style==='Uzun'? .56:style==='Dalgalı'?.34:style==='Topuz'?.22:.13;
  const geometry=new T.SphereGeometry(1,32,18,0,Math.PI*2,0,Math.PI*.66);
  const points=geometry.attributes.position;
  for(let index=0;index<points.count;index++) {
    const x=points.getX(index),y=points.getY(index),z=points.getZ(index);
    const direction=Math.atan2(x,z);
    const lower=T.MathUtils.smoothstep(-y,-.25,.5);
    const back=(1-Math.cos(direction))/2;
    const strands=1+.025*Math.sin(direction*18+y*8)+.018*Math.sin(direction*31-y*11);
    points.setXYZ(index,x*strands,y+lower*((1-back)*.57-back*contours),z*strands);
  }
  geometry.computeVertexNormals();
  hairMeshes.set(style,geometry);
  return geometry;
}
function tint(color:number,strength:number) {
  return new T.Color(color).multiplyScalar(strength).getHex();
}

export function person(shirt:number,npc=false, look:Record<string,string>={}) {
  const group=new T.Group();
  const color=(value:string|undefined, colors:Record<string,number>, fallback:number)=>colors[value??'']??fallback;
  const skin=color(look.skin,{Açık:0xf1c3a4,Buğday:0xd8a181,Esmer:0xa76946,Koyu:0x71452f},npc?0xbe8967:0xd8a181);
  const hair=color(look.hairColor,{Siyah:0x292321,Kumral:0x71503e,Sarı:0xd6ae58,Bakır:0xa64623},npc?0x543b37:0x383936);
  const eyes=color(look.eyes,{Kahverengi:0x52352a,Yeşil:0x548740,Mavi:0x408bba,Ela:0x997137},0x352c29);
  const width=look.build==='İnce'?.9:look.build==='Geniş'?1.12:1;
  group.scale.set(width,look.height==='Kısa'?.92:look.height==='Uzun'?1.08:1,width);
  const torso=new T.Group(); group.add(torso);
  const ellipsoid=(p:T.Object3D,c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>shape(p,ball,c,x,y,z,w,h,d);
  const clothShade=tint(shirt,.68),clothLight=tint(shirt,1.24);
  const denim=0x384755,denimLight=0x4b5e69,sole=0xd1c6ab;
  shape(torso,jacketMesh,shirt,0,1.03,0,.292,.333,.156);
  round(torso,skin,0,1.352,0,.128,.14,.13);
  ellipsoid(torso,clothShade,0,1.313,0,.145,.042,.124);
  ellipsoid(torso,0x283835,0,1.326,.014,.085,.028,.083);
  box(torso,clothShade,0,1.006,.158,.019,.47,.014);
  box(torso,clothLight,0,1.137,.169,.026,.043,.018);
  for(const side of [-1,1]) {
    const pocket=box(torso,clothShade,side*.135,.947,.139,.105,.026,.022);
    pocket.rotation.z=side*.34;
    const stitch=box(torso,clothLight,side*.136,.961,.146,.1,.008,.018);
    stitch.rotation.z=side*.34;
  }
  round(torso,clothShade,0,.717,0,.48,.045,.27);
  const female=look.faceModel==='Kadın';
  const roundFace=look.face==='Yuvarlak';
  const headWidth=roundFace?.23:female?.194:.213;
  shape(torso,headGeometry(female,look.face??'Oval'),skin,0,1.526,.01,headWidth,roundFace?.215:.235,.181);
  const style=look.hair??'Kısa';
  const hairLight=tint(hair,1.23);
  if(style!=='Tıraşlı') {
    shape(torso,hairGeometry(style),hair,0,1.62,-.015,headWidth+.022,.16,.213);
    for(const [index,x] of [-.115,-.058,0,.056,.11].entries()) {
      const lock=ellipsoid(torso,index%2?hairLight:hair,x,1.71-Math.abs(x)*.23,.088,.055,.065,.084);
      lock.rotation.z=-.48+index*.045;
    }
    if(style==='Topuz') {
      ellipsoid(torso,hair,0,1.73,-.187,.118,.106,.104);
      ellipsoid(torso,hairLight,0,1.775,-.207,.088,.053,.082);
    }
    if(style==='Uzun'||style==='Dalgalı') for(const side of [-1,1]) {
      const lock=ellipsoid(torso,hair,side*(headWidth-.017),1.47,-.065,.072,style==='Uzun'?.275:.15,.127);
      lock.rotation.z=side*.12;
      ellipsoid(torso,hairLight,side*headWidth,1.52,.024,.036,.113,.049);
    }
  }
  for(const side of [-1,1]) {
    const ear=ellipsoid(torso,skin,side*headWidth*.91,1.51,.018,.036,.061,.034);
    ear.rotation.z=-side*.16;
    ellipsoid(torso,tint(skin,.72),side*headWidth*1.015,1.515,.042,.013,.033,.013);
  }
  for(const x of [-.079,.079]) {
    ellipsoid(torso,tint(skin,.72),x,1.556,.172,.045,.026,.023);
    ellipsoid(torso,0xf0e5d6,x,1.553,.183,.036,.016,.015);
    ellipsoid(torso,eyes,x,1.554,.196,.014,.014,.009);
    ellipsoid(torso,0x231c19,x,1.554,.204,.007,.009,.004);
    ellipsoid(torso,0xfff2e5,x-.004,1.56,.207,.003,.003,.002);
    const brow=ellipsoid(torso,hair,x,1.599,.178,.045,look.appearance==='Belirgin'?.013:.007,.012);
    brow.rotation.z=Math.sign(x)*(female?.15:.05);
  }
  ellipsoid(torso,skin,0,1.518,.182,female?.018:.023,.054,.031);
  ellipsoid(torso,skin,0,1.487,.214,female?.023:.029,.019,.025);
  for(const x of [-.018,.018]) ellipsoid(torso,tint(skin,.73),x,1.48,.216,.01,.007,.009);
  const lip=tint(skin,female?.58:.72);
  ellipsoid(torso,lip,0,1.438,.186,female?.048:.044,.009,.013);
  ellipsoid(torso,tint(skin,.79),0,1.429,.185,.036,.008,.012);
  ellipsoid(torso,tint(skin,.45),0,1.435,.198,.036,.0025,.003);
  const helmet=ellipsoid(torso,0x35534d,0,1.64,-.01,.226,.192,.21);
  const visor=ellipsoid(torso,0xabc5b7,0,1.6,.158,.164,.065,.066);
  helmet.visible=false;
  visor.visible=false;
  const limbs=[-1,1].map(side=>{
    const arm=new T.Group(); arm.position.set(side*.245,1.24,0); torso.add(arm);
    ellipsoid(arm,shirt,0,-.057,0,.099,.1,.102);
    shape(arm,sleeveMesh,shirt,0,-.167,0,.206,.285,.206);
    round(arm,clothShade,0,-.309,0,.162,.048,.16);
    ellipsoid(arm,skin,0,-.383,0,.061,.084,.048);
    ellipsoid(arm,skin,-side*.045,-.362,.016,.025,.045,.026);
    const leg=new T.Group(); leg.position.set(side*.125,.74,0);group.add(leg);
    shape(leg,pantMesh,denim,0,-.282,0,.242,.59,.214);
    ellipsoid(leg,denimLight,0,-.29,.081,.081,.116,.039);
    round(leg,denimLight,0,-.573,0,.174,.052,.168);
    ellipsoid(leg,0x363c3a,0,-.636,.065,.103,.079,.163);
    ellipsoid(leg,sole,0,-.692,.064,.106,.031,.17);
    for(let lace=0;lace<3;lace++) box(leg,0xc4bcaa,0,-.57-lace*.011,.085+lace*.027,.091,.009,.015);
    return {arm,leg,side};
  });
  return {group, seat() {
    torso.position.y=-.24;
    for(const {arm,leg} of limbs) {
      leg.position.y=.47;
      leg.rotation.x=-1.06;
      arm.rotation.x=-.28;
    }
  }, animate(time:number,moving:boolean,riding=false,carrying=false) {
    helmet.visible=riding;
    visor.visible=riding;
    torso.rotation.x=riding?.22:0;
    torso.position.y=riding?.28:moving?Math.abs(Math.sin(time*10))*.059:Math.sin(time*2)*.015;
    for(const {arm,leg,side} of limbs) {
      const swing=moving?Math.sin(time*10)*side*.65:0;
      leg.position.y=riding?1.04:.74;
      leg.rotation.x=riding?-.51:swing;
      leg.rotation.z=riding?side*.31:0;
      arm.rotation.x=carrying?-1.24:riding?-.93:-swing*.8;
    }
  }};
}

export function motorcycle() {
  const group=new T.Group();
  const graphite=0x293532;
  const copper=0xd9833f;
  const alloy=0x8d9b92;
  const wheels=[-.67,.69].map(z=>{
    const wheel=new T.Group(); wheel.position.set(0,.28,z); group.add(wheel);
    const tire=round(wheel,graphite,0,0,0,.54,.17,.54);
    tire.rotation.z=Math.PI/2;
    for(const x of [-.094,.094]) {
      const hub=round(wheel,alloy,x,0,0,.335,.035,.335);
      hub.rotation.z=Math.PI/2;
      box(wheel,graphite,x,0,0,.036,.045,.29);
      box(wheel,graphite,x,0,0,.036,.29,.045);
    }
    return wheel;
  });
  const body=shape(group,ball,copper,0,.59,.07,.31,.23,.68);
  body.rotation.x=.11;
  box(group,graphite,0,.82,-.24,.43,.13,.62);
  box(group,alloy,0,.48,.33,.28,.19,.47);
  for(const x of [-.15,.15]) {
    const fork=round(group,alloy,x,.57,.62,.063,.66,.063);
    fork.rotation.x=.28;
  }
  box(group,graphite,0,.99,.53,.65,.058,.076);
  shape(group,ball,0xffe3a2,0,.79,.75,.145,.135,.082);
  box(group,0xb44e3f,0,.53,-.86,.24,.1,.063);
  box(group,0x405a50,0,.89,-.71,.48,.34,.44);
  box(group,0xe9ac67,0,.93,-.94,.32,.11,.025);
  group.visible=false;
  return {group,roll(distance:number){if(group.visible) for(const wheel of wheels) wheel.rotation.x-=distance/.27;}};
}

export function barbershop() {
  const room=new T.Group();
  const clay=0xa26760, cream=0xe2c7a1, leather=0x664549, dark=0x334c45, brass=0xbf9f67;
  box(room,0x9f8066,0,-.24,0,9,.48,7.5);
  for(let row=0;row<8;row++) for(let column=0;column<10;column++) {
    box(room,(row+column)%2?0xe8d1ae:0xd9b993,(column-4.5)*.89,.012,(row-3.5)*.93,.875,.032,.914);
  }
  box(room,clay,0,1.34,-3.72,9.18,2.68,.2);
  box(room,clay,-4.49,1.34,0,.2,2.68,7.52);
  box(room,cream,0,1.08,-3.6,8.9,.09,.09);
  box(room,cream,-4.37,1.08,0,.09,.09,7.39);
  for(const {x,z,w,d} of barberFurniture.slice(0,2)) {
    box(room,dark,x,.54,z,w,1.04,d);
    box(room,cream,x,1.085,z,w+.08,.09,d+.1);
    box(room,brass,x,.67,z+d*.53,.31,.052,.042);
    box(room,brass,x,1.87,-3.57,w*.76,1.31,.12);
    box(room,0xa4bbbb,x,1.87,-3.497,w*.67,1.17,.055);
    const reflection=box(room,0xc0d1cf,x-.31,1.87,-3.458,.14,1.04,.013);
    reflection.rotation.z=-.32;
    for(const dx of [-.88,.86]) {
      round(room,0x6f8f75,x+dx,1.23,z,.15,.21,.15);
      round(room,cream,x+dx,1.354,z,.13,.04,.13);
    }
  }
  for(const {x,z} of barberFurniture.slice(2,4)) {
    round(room,0x8d9b92,x,.12,z,.89,.17,.89);
    round(room,brass,x,.42,z,.22,.54,.22);
    box(room,leather,x,.7,z,.86,.19,.83);
    box(room,leather,x,1.03,z+.35,.84,.69,.16);
    for(const dx of [-.44,.44]) box(room,dark,x+dx,.86,z,.1,.14,.67);
    box(room,brass,x,.18,z-.65,.53,.09,.33);
  }
  const bench=barberFurniture[4];
  box(room,dark,bench.x,.29,bench.z,bench.w,.52,bench.d);
  box(room,clay,bench.x,.61,bench.z,bench.w,.19,bench.d);
  box(room,clay,bench.x-.43,.86,bench.z,.16,.5,bench.d);
  box(room,0x9d6258,0,.04,3.14,1.85,.055,.74);
  sign(room,'Çınar Berberi',-.48,2.44,-3.603,'#673f42',2.18);
  const guest=person(0x77958d,true);
  guest.group.position.set(-2.35,.55,-1.25);
  guest.group.rotation.y=Math.PI;
  guest.seat();
  room.add(guest.group);
  return room;
}

export function officeInterior() {
  const g=new T.Group();
  box(g,0x9a9b80,0,-.27,0,11,.52,10.5);
  for(let i=0;i<11;i++) for(let j=0;j<10;j++) box(g,(i+j)%2?0xe0d7c2:0xd2c9b5,(i-5)*.98,0,(j-4.5)*.98,.96,.025,.96);
  box(g,0x788d84,0,1.4,-5.2,11.2,2.8,.22);
  box(g,0x788d84,-5.55,1.4,0,.22,2.8,10.4);
  box(g,0x788d84,5.55,1.4,0,.22,2.8,10.4);
  sign(g,'Çınar Ofis',0,2.1,-5.04,'#29453e',4.4);
  for(const x of [-3,0,3]) {
    box(g,0x9b7659,x,.82,-1.4,1.85,.18,1.15);
    box(g,0x62685f,x,.46,-1.16,.11,.7,.11);
    box(g,0x62685f,x,.46,-1.64,.11,.7,.11);
    box(g,0xbcc5b4,x,1.02,-1.42,.74,.035,.48);
    box(g,0x4b645a,x,1.12,-1.4,.36,.16,.22);
  }
  for(const x of [-3,0,3]) {
    box(g,0x82654f,x,.75,1.5,2,.18,.92);
    for(let y=0;y<3;y++) box(g,0xc1b69f,x,.44+y*.2,1.5,.065,.03,.83);
    for(let j=0;j<3;j++) box(g,[0xc98962,0x7e9a85,0xd4bd78][j],x-.58+j*.58,1.1,1.5,.34,.24,.36);
  }
  box(g,0x40554c,0,.08,4.85,1.4,.07,.55);
  return g;
}

export function cargoCrate() {
  const group=new T.Group();
  box(group,0x9d6e42,0,0,0,.55,.41,.38);
  for(const y of [-.14,.14]) box(group,0xc69861,0,y,.195,.57,.065,.031);
  box(group,0xc69861,0,.01,.195,.51,.044,.028).rotation.z=.58;
  return group;
}
