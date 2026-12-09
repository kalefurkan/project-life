import * as T from 'three';
import type {UniformRole,Gesture,Prop} from '@life/game-config';
import type {ActivityKind} from '@life/shared';
import {hairs,irises,skins} from './look';
import {atlases,bodyMesh,bones as names,grey,hairCut,joints as jointsOf,partMesh,sexInfo,skinRef,whiteUV,type Bone,type Sex} from './human-body';

/**
 * One skinned mesh per person with two materials: the realistic MakeHuman body, clothes and eyes share atlas A, hair,
 * brows and lashes share atlas B, so a character costs two draw calls. Skin tone, hair and clothes colours are vertex
 * colours over neutral textures. Headwear, bags and accessories are built here around the same skeleton.
 */
const parents:Record<Bone,Bone|null>={root:null,hips:'root',spine:'hips',chest:'spine',neck:'chest',head:'neck',armL:'chest',foreL:'armL',handL:'foreL',armR:'chest',foreR:'armR',handR:'foreR',legL:'hips',shinL:'legL',footL:'shinL',legR:'hips',shinR:'legR',footR:'shinR'};
const slot=Object.fromEntries(names.map((n,i)=>[n,i])) as Record<Bone,number>;
type Weight=[Bone,number][];
/** Gear below is drawn in the old stylised frame (eyes at OLD_HY, shoulders at ±.2) and moved onto the real body. */
const OLD_HY=1.615, HY=OLD_HY;

class Body {
  position:number[]=[];color:number[]=[];uv:number[]=[];index:number[]=[];bone:number[]=[];weight:number[]=[];
  private c=new T.Color();
  push(x:number,y:number,z:number,color:number,w:Weight,u=whiteUV[0],v=whiteUV[1]) {
    this.position.push(x,y,z);this.c.setHex(color);this.color.push(this.c.r,this.c.g,this.c.b);this.uv.push(u,v);
    const four=[...w,['root',0],['root',0],['root',0]].slice(0,4) as Weight;
    for(const [b,n] of four) {this.bone.push(slot[b]);this.weight.push(n);}
    return this.position.length/3-1;
  }
  /** A decoded MakeHuman mesh; `colour` gives each vertex its tint, `keep` drops hidden triangles. */
  mesh(m:{position:Float32Array;uv:Float32Array;index:Uint16Array;bone:Uint8Array;weight:Uint8Array;count:number},colour:(i:number)=>[number,number,number],keep?:(a:number,b:number,c:number)=>boolean,move?:(p:T.Vector3,i:number)=>void) {
    const base=this.position.length/3, v=new T.Vector3();
    for(let i=0;i<m.count;i++) {
      v.fromArray(m.position,i*3);move?.(v,i);this.position.push(v.x,v.y,v.z);this.color.push(...colour(i));this.uv.push(m.uv[i*2],m.uv[i*2+1]);
      for(let k=0;k<4;k++) {this.bone.push(m.bone[i*4+k]);this.weight.push(m.weight[i*4+k]/255);}
    }
    for(let t=0;t<m.index.length;t+=3) {const a=m.index[t],b=m.index[t+1],c=m.index[t+2];if(!keep||keep(a,b,c)) this.index.push(base+a,base+b,base+c);}
  }
  grid(rows:number[][],closed=true) {
    for(let r=0;r<rows.length-1;r++) {
      const a=rows[r],b=rows[r+1],n=a.length;
      for(let i=0;i<(closed?n:n-1);i++) {const j=(i+1)%n;this.index.push(a[i],b[i],a[j],a[j],b[i],b[j]);}
    }
  }
  /** A closed tube from bottom to top; every ring has its own size, offset, colour and bone weights. */
  tube(rings:{y:number;x?:number;z?:number;rx:number;rz:number;color:number;w:Weight;sq?:number}[],seg=14) {
    const rows=rings.map(g=>Array.from({length:seg},(_,i)=>{
      const a=-i/seg*Math.PI*2,sq=g.sq??1,cos=Math.cos(a),sin=Math.sin(a);
      return this.push((g.x??0)+Math.sign(cos)*Math.abs(cos)**sq*g.rx,g.y,(g.z??0)+Math.sign(sin)*Math.abs(sin)**sq*g.rz,g.color,g.w);
    }));
    this.grid([...rows].reverse());
    for(const [row,g,flip] of [[rows[0],rings[0],false],[rows[rows.length-1],rings[rings.length-1],true]] as const) {
      const c=this.push(g.x??0,g.y,g.z??0,g.color,g.w);
      for(let i=0;i<seg;i++) {const j=(i+1)%seg;this.index.push(...(flip?[row[j],c,row[i]]:[row[i],c,row[j]]));}
    }
  }
  add(geo:T.BufferGeometry,color:number,m:T.Matrix4,w:Weight) {
    const p=geo.attributes.position, base=this.position.length/3, v=new T.Vector3();
    for(let i=0;i<p.count;i++) {v.fromBufferAttribute(p,i).applyMatrix4(m);this.push(v.x,v.y,v.z,color,w);}
    for(let i=0;i<geo.index!.count;i++) this.index.push(base+geo.index!.getX(i));
  }
  ball(color:number,x:number,y:number,z:number,rx:number,ry:number,rz:number,w:Weight,turn:[number,number,number]=[0,0,0]) {
    this.add(Math.max(rx,ry,rz)<.055?bead:sphere,color,new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...turn)),new T.Vector3(rx,ry,rz)),w);
  }
  box(color:number,x:number,y:number,z:number,bw:number,bh:number,bd:number,w:Weight,turn:[number,number,number]=[0,0,0]) {
    this.add(cube,color,new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...turn)),new T.Vector3(bw,bh,bd)),w);
  }
}
/** Glasses: a thin ring scaled to the lens, and a flat lens disc. */
const rim=new T.TorusGeometry(1,.09,6,28), lens=new T.CircleGeometry(1,24);
const sphere=new T.SphereGeometry(1,14,10), bead=new T.SphereGeometry(1,8,6), cube=new T.BoxGeometry(1,1,1);
const shade=(hex:number,k:number)=>new T.Color(hex).multiplyScalar(k).getHex();
const sexOf=(look:Record<string,string>):Sex=>look.faceModel==='Erkek'?'male':'female';
/** Vertex colour that turns a neutral grey of the given sRGB level into the wanted colour. */
const tint=(hex:number,level:number):[number,number,number]=>{const c=new T.Color(hex), g=new T.Color().setRGB(level/255,level/255,level/255,T.SRGBColorSpace).r;return [c.r/g,c.g/g,c.b/g];};
function gear(b:Body,look:Record<string,string>,{role,top}:Outfit,bust:number) {
  const w:Weight=[['head',1]], c:Weight=[['chest',1]], spine:Weight=[['chest',.7],['spine',.3]];
  const crown=(color:number,list:[number,number,number][],z=0)=>b.tube(list.map(([y,rx,rz])=>({y:HY+y,rx,rz,z,color,w})),18);
  const cap=(color:number,badge?:number)=>{crown(color,[[.07,.155,.172],[.13,.152,.168],[.18,.12,.13],[.205,.03,.04]]);b.ball(shade(color,.8),0,HY+.078,.19,.11,.012,.1,w,[.12,0,0]);if(badge) b.ball(badge,0,HY+.135,.165,.03,.026,.01,w);};
  const peaked=(band:number,top2:number)=>{crown(band,[[.07,.153,.17],[.12,.155,.172]]);crown(top2,[[.12,.158,.175],[.165,.19,.205],[.195,.12,.14],[.2,.02,.02]]);b.ball(0x15181b,0,HY+.075,.18,.12,.012,.075,w,[.25,0,0]);b.ball(0xd9b447,0,HY+.118,.178,.03,.026,.01,w);};
  const brim=(color:number,band:number,wide:number,high:number)=>{crown(color,[[.075,wide,wide],[.088,wide*.98,wide*.98],[.09,.16,.175]]);crown(band,[[.085,.158,.174],[.125,.157,.172]]);crown(color,[[.12,.155,.17],[high,.135,.15],[high+.02,.02,.03]]);};
  if(role==='pilot') peaked(0x1b2538,0x22324c);
  else if(role==='captain') peaked(0x1b2b45,0xf4f3ee);
  else if(role==='soldier') {cap(0x5b6a42);for(const s of [-1,1]) b.box(0x46523a,s*.1,1.17,.125,.075,.07,.04,spine);}
  else if(role==='guard') cap(0x22272d,0xd9b447);
  else if(role==='cap') cap(shade(top,.85));
  else if(role==='farmer') brim(0xd9b866,0x8a5a34,.29,.19);
  else if(role==='chef') {crown(0xf6f4ee,[[.07,.155,.172],[.17,.158,.174]]);for(let i=0;i<9;i++) {const a=i*.698;b.ball(0xf6f4ee,Math.cos(a)*.1,HY+.22,Math.sin(a)*.11,.085,.075,.085,w);}b.ball(0xf6f4ee,0,HY+.25,0,.12,.06,.12,w);}
  else if(role==='fire') {crown(0xc93a2f,[[.06,.21,.25],[.08,.165,.185],[.15,.155,.17],[.21,.09,.1],[.222,.02,.02]]);b.box(0xe8b13a,0,HY+.14,.168,.07,.08,.02,w);b.ball(0x9aa5aa,0,1.22,-.2,.06,.17,.06,c);b.ball(0x9aa5aa,.1,1.22,-.2,.05,.15,.05,c);}
  else if(!role||role==='nurse') {
    if(look.hat==='Bere') {crown(0x9c3f4a,[[.06,.16,.178],[.11,.162,.18],[.17,.14,.155],[.22,.07,.08],[.235,.01,.01]]);crown(0x7f2f3a,[[.058,.165,.183],[.1,.166,.184]]);b.ball(0xe9dcc4,0,HY+.25,0,.04,.04,.04,w);}
    if(look.hat==='Kasket') cap(0x2f5f7c);
    if(look.hat==='Hasır şapka') brim(0xe2c67e,0xb2453f,.3,.19);
    if(look.hat==='Fötr') brim(0x5a4a3c,0x2a2320,.235,.21);
  }
  const back=-.185;
  if(look.bag==='Sırt çantası') {b.box(0x3f7f78,0,1.17,back-.02,.3,.36,.15,spine);b.box(0x2f625c,0,1.08,back-.11,.22,.16,.06,spine);b.ball(0x3f7f78,0,1.34,back,.14,.06,.08,c);for(const s of [-1,1]) {b.box(0x2f625c,s*.11,1.25,.104+bust,.04,.26,.03,spine,[-.12,0,0]);b.box(0x2f625c,s*.11,1.385,-.03,.04,.02,.26,c,[-.1,0,0]);}}
  if(look.bag==='Omuz çantası') {b.box(0x8a5a34,.23,.93,.02,.09,.2,.26,[['hips',.8],['spine',.2]]);b.box(0x6b4526,.28,.97,.02,.02,.08,.27,[['hips',.8],['spine',.2]]);for(let i=0;i<40;i++) {const t=i/39;b.box(0x6b4526,-.12+t*.34,1.4-t*.42,.1+bust+Math.sin(t*3.14)*.055,.05,.05,.02,spine,[0,0,.85]);}}
  if(look.accessory==='Atkı') {b.tube([{y:1.385,rx:.105,rz:.098,z:-.005,color:0xc9533f,w:c},{y:1.42,rx:.115,rz:.108,z:-.003,color:0xc9533f,w:[['chest',.6],['neck',.4]]},{y:1.465,rx:.09,rz:.088,color:0xd9775f,w:[['neck',1]]}],18);b.box(0xc9533f,.045,1.28,.131+bust,.075,.24,.025,c,[-.1,0,0]);b.box(0xe9d6b8,.045,1.19,.143+bust,.077,.03,.027,c);}
  if(look.accessory==='Kulaklık') {for(let i=0;i<15;i++) {const a=i/14*Math.PI;b.ball(0x2a2f34,Math.cos(a)*.17,HY+.02+Math.sin(a)*.19,-.01,.016,.016,.016,w);}for(const s of [-1,1]) b.ball(0xe86a4a,s*.168,HY-.01,-.005,.03,.05,.05,w);}
  if(look.accessory==='Kolye') {for(let i=0;i<11;i++) {const a=(i/10-.5)*2.2;b.ball(0xd9b447,Math.sin(a)*.085,1.37-Math.cos(a)*.07,.085+Math.cos(a)*.05+bust,.008,.008,.008,c);}b.ball(0x3f8fae,0,1.285,.145+bust,.018,.024,.012,c);}
  if(look.accessory==='Papyon') {for(const s of [-1,1]) b.ball(0x9c2f3a,s*.035,1.39,.085+bust,.035,.026,.014,c);b.ball(0x7f2530,0,1.39,.092+bust,.013,.015,.014,c);}
}
/** Eye height of a look before height scaling, for cameras that frame the face. */
export const eyeHeight=(look:Record<string,string>)=>newChars?1.62:sexInfo(sexOf(look)).eyes[0][1];
import {humanReady as baseReady} from './human-body';
import {newChars,qtPerson,qtReady} from './character-q';
export const humanReady=()=>newChars?Promise.all([baseReady(),qtReady()]).then(()=>{}):baseReady();
export type Outfit={top:number;bottom?:number;shoes?:number;role?:UniformRole};
const wearsHat=(look:Record<string,string>,role?:UniformRole)=>!!role&&['pilot','captain','soldier','guard','cap','farmer','chef','fire','worker','police'].includes(role)||(!role||role==='nurse')&&!!look.hat&&look.hat!=='Yok';
function build(look:Record<string,string>,outfit:Outfit,age=16) {
  const sex=sexOf(look), female=sex==='female', info=sexInfo(sex), J=jointsOf(sex), role=outfit.role;
  const skinHex=skins[look.skin]??skins.Buğday, hairHex=age>=60?hairs.Kır:hairs[look.hairColor]??hairs.Kumral;
  const a=new Body(), b=new Body();
  // Clothes: a suit for desk and uniform jobs, work overalls for his outdoor jobs, casual wear otherwise.
  const suit=role==='office'||role==='pilot'||role==='captain', work=!female&&!!role&&['worker','soldier','farmer','fire','guard','police'].includes(role);
  const wear=[suit?`${sex}_elegantsuit01`:work?'male_worksuit01':`${sex}_casualsuit01`,female&&!suit?'shoes02':'shoes01'] as const;
  const hidden=new Set<number>();
  for(const n of wear) for(const i of partMesh(n as never,sex).hide) hidden.add(i);
  // Skin: the photo's own tone is shifted to the chosen one; the beard darkens the jaw towards the hair colour.
  const ref=skinRef(sex), goal=new T.Color(skinHex), k:[number,number,number]=[goal.r/ref.r,goal.g/ref.g,goal.b/ref.b];
  const h=new T.Color(hairHex), beardK:[number,number,number]=[h.r/ref.r,h.g/ref.g,h.b/ref.b];
  const kind=female?'':look.beard??'', full=kind==='Sakal'?.92:kind==='Kirli sakal'?.5:0, tash=kind==='Bıyık'||kind==='Sakal'?.9:kind==='Kirli sakal'?.45:0;
  const m=bodyMesh(sex), eyeY=info.eyes[0][1], mouthY=info.mouth[1];
  const face=look.face;
  a.mesh(m,i=>{const t=Math.max(m.beard[i*2]/255*full,m.beard[i*2+1]/255*tash);return [k[0]+(beardK[0]-k[0])*t,k[1]+(beardK[1]-k[1])*t,k[2]+(beardK[2]-k[2])*t];},
    (x,y,z)=>!hidden.has(m.src[x])&&!hidden.has(m.src[y])&&!hidden.has(m.src[z]),
    // Face shapes change the lower face only: fuller cheeks or a squarer jaw.
    face==='Yuvarlak'||face==='Köşeli'?(p,i)=>{if(m.bone[i*4]!==slot.head||p.z<info.jaw[2]-.09) return;const below=T.MathUtils.smoothstep(eyeY-p.y,.02,.07);
      if(face==='Yuvarlak') p.x*=1+.06*below*Math.exp(-(((p.y-mouthY-.015)/.03)**2));else p.x*=1+.07*T.MathUtils.smoothstep(eyeY-p.y,.05,.09);}:undefined);
  const top=outfit.top, bottom=outfit.bottom??0x34465a, shoes=outfit.shoes??0x3b3530;
  for(const n of wear) {
    const p=partMesh(n as never,sex), up=tint(top,grey.cloth), low=tint(bottom,grey.cloth), feet=tint(shoes,grey.shoe);
    a.mesh(p,i=>n.startsWith('shoes')?feet:p.lower?.[i]?low:up);
  }
  a.mesh(partMesh('eyes',sex,look.eyes in irises?look.eyes:'Kahverengi'),()=>[1,1,1]);
  // Hair, brows and lashes in the cut-out atlas.
  const hairTint=tint(hairHex,grey.hair), cut=hairCut[look.hair??'Kısa']?.[sex]??hairCut.Kısa[sex];
  const brow=tint(shade(hairHex,look.appearance==='Belirgin'?.45:.65),grey.hair);
  b.mesh(partMesh('brows',sex),()=>brow);
  b.mesh(partMesh('lashes',sex),()=>[1,1,1]);
  if(cut) {
    // Under headwear the hair is pressed in so nothing pokes through.
    const hat=wearsHat(look,role), cz=info.top[2], limit=info.skull+.016, crown=info.crown+.004;
    const c=new T.Vector3(0,eyeY+.015,cz), dome=crown-eyeY-.01;
    b.mesh(partMesh(cut,sex),()=>hairTint,undefined,hat?p=>{if(p.y<eyeY+.01) return;const d=Math.hypot(p.x,(p.z-cz)*.9);if(d>limit) {const s=limit/d;p.x*=s;p.z=cz+(p.z-cz)*s;}
      const r=p.distanceTo(c);if(r>dome) p.sub(c).multiplyScalar(dome/r).add(c);}:undefined);
  }
  // Gear is drawn in the old frame and moved onto this body: head gear around the real skull, the rest onto the torso.
  const g=new Body();
  gear(g,look,outfit,0);
  if(role==='worker') g.tube([{y:HY+.07,rx:.185,rz:.2,color:0xf0b62f,w:[['head',1]]},{y:HY+.085,rx:.16,rz:.175,color:0xf0b62f,w:[['head',1]]},{y:HY+.15,rx:.15,rz:.165,color:0xf0b62f,w:[['head',1]]},{y:HY+.215,rx:.09,rz:.1,color:0xf0b62f,w:[['head',1]]},{y:HY+.23,rx:.02,rz:.02,color:0xf0b62f,w:[['head',1]]}],18);
  if(role==='police') {g.tube([{y:HY+.085,rx:.152,rz:.17,color:0x1b2f57,w:[['head',1]]},{y:HY+.14,rx:.155,rz:.172,color:0x1b2f57,w:[['head',1]]},{y:HY+.175,rx:.185,rz:.2,color:0x223a69,w:[['head',1]]},{y:HY+.205,rx:.12,rz:.14,color:0x223a69,w:[['head',1]]}],18);g.box(0x111a2c,0,HY+.085,.18,.2,.014,.1,[['head',1]],[.25,0,0]);g.ball(0xd9b447,0,HY+.135,.172,.02,.024,.008,[['head',1]]);}
  const hk=(info.skull+.024)/.142, hz=info.top[2]-.005;
  const ys:[number,number][]=[[.9,J.hips[1]],[1.16,J.chest[1]],[1.4,J.neck[1]]], wx=J.armL[0]/.2;
  const torsoY=(y:number)=>{const [[y0,n0],[y1,n1],[y2,n2]]=ys;return y<y1?n0+(y-y0)*(n1-n0)/(y1-y0):n1+(y-y1)*(n2-n1)/(y2-y1);};
  for(let i=0;i<g.position.length;i+=3) {
    const v=i/3, head=[0,1,2,3].some(q=>g.bone[v*4+q]===slot.head&&g.weight[v*4+q]>.5), [x,y,z]=g.position.slice(i,i+3);
    if(head) g.position.splice(i,3,x*hk,eyeY+(y-HY)*hk-.006,hz+z*hk);
    else g.position.splice(i,3,x*wx,torsoY(y),J.chest[2]+z*wx);
  }
  const base=a.position.length/3;
  a.position.push(...g.position);a.color.push(...g.color);a.uv.push(...g.uv);a.bone.push(...g.bone);a.weight.push(...g.weight);a.index.push(...g.index.map(i=>i+base));
  // Glasses sit on the real eyes; earrings on the lobes.
  const w:Weight=[['head',1]], [ex,ey,ez]=info.eyes[0];
  if(look.glasses&&look.glasses!=='Yok') {
    const frame=look.glasses==='Güneş'?0x15181b:0x2b2f34, front=ez+.017, rx=.022, ry=.018, temple=info.skull+.004;
    for(const s of [-1,1]) {
      a.add(rim,frame,new T.Matrix4().compose(new T.Vector3(s*ex,ey+.004,front-ex*.1),new T.Quaternion().setFromEuler(new T.Euler(0,s*.12,0)),new T.Vector3(rx,ry,rx)),w);
      if(look.glasses==='Güneş') a.add(lens,0x1d2226,new T.Matrix4().compose(new T.Vector3(s*ex,ey+.004,front-ex*.1),new T.Quaternion().setFromEuler(new T.Euler(0,s*.12,0)),new T.Vector3(rx*.97,ry*.97,1)),w);
      a.box(frame,s*temple,ey+.006,front-.055,.003,.004,.11,w,[0,-s*.08,0]);
    }
    a.box(frame,0,ey+.004,front+.001,ex*2-rx*2+.002,.0035,.0035,w);
  }
  if(female&&look.earring!=='') for(const s of [-1,1]) a.ball(0xd9b447,s*(info.skull-.004),ey-.047,ez-.1,.0035,.0035,.0035,w);
  // Atlas A first, then B.
  const geo=new T.BufferGeometry(), all=(f:(x:Body)=>number[])=>[...f(a),...f(b)];
  geo.setAttribute('position',new T.Float32BufferAttribute(all(x=>x.position),3));
  geo.setAttribute('color',new T.Float32BufferAttribute(all(x=>x.color),3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(all(x=>x.uv),2));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(all(x=>x.bone),4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(all(x=>x.weight),4));
  const shift=a.position.length/3;
  geo.setIndex([...a.index,...b.index.map(i=>i+shift)]);
  geo.addGroup(0,a.index.length,0);geo.addGroup(a.index.length,b.index.length,1);
  geo.computeVertexNormals();
  return geo;
}
let materials:T.MeshStandardMaterial[]|undefined;
/** Shared by everyone: skin and clothes, then hair. */
export const humanMaterials=()=>materials??=(()=>{const {a,b}=atlases();return [
  new T.MeshStandardMaterial({map:a,vertexColors:true,roughness:.7,envMapIntensity:.4}),
  new T.MeshStandardMaterial({map:b,vertexColors:true,roughness:.6,alphaTest:.45,side:T.DoubleSide,envMapIntensity:.4}),
];})();

const cache=new Map<string,{geometry:T.BufferGeometry;used:number}>();
export type Pose='none'|ActivityKind|Gesture|'work'|'talk'|'wave';
export type Motion={speed?:number;riding?:boolean;carrying?:boolean;pose?:Pose;prop?:Prop;blink?:boolean};

export function person(top:number,npc=false,look:Record<string,string>={},extra:Omit<Outfit,'top'>&{age?:number}={}) {
  if(newChars) return qtPerson(top,look,extra) as unknown as ReturnType<typeof oldPerson>;
  return oldPerson(top,npc,look,extra);
}
function oldPerson(top:number,npc=false,look:Record<string,string>={},extra:Omit<Outfit,'top'>&{age?:number}={}) {
  const {age,...clothes}=extra, outfit={top,...clothes};
  const key=JSON.stringify([look.hat,look.bag,look.accessory,look.faceModel,look.appearance,look.skin,look.hair,look.hairColor,look.face,look.eyes,look.beard,look.glasses,look.earring,outfit,(age??0)>=60]);
  let shared=cache.get(key);
  if(!shared) {shared={geometry:build(look,outfit,age),used:0};cache.set(key,shared);}
  shared.used++;
  const entry=shared, group=new T.Group(), bones=names.map(n=>{const bone=new T.Bone();bone.name=n;return bone;});
  const bone=Object.fromEntries(names.map((n,i)=>[n,bones[i]])) as Record<Bone,T.Bone>;
  const sex=sexOf(look), joints=jointsOf(sex), info=sexInfo(sex);
  for(const n of names) {
    const p=parents[n],[x,y,z]=joints[n];
    if(p) {const [px,py,pz]=joints[p];bone[n].position.set(x-px,y-py,z-pz);bone[p].add(bone[n]);}
  }
  const mesh=new T.SkinnedMesh(entry.geometry,humanMaterials());
  mesh.add(bone.root);mesh.bind(new T.Skeleton(bones));
  bone.hips.position.y=joints.hips[1];
  mesh.castShadow=true;mesh.receiveShadow=true;
  // Poses never leave this sphere, so it replaces per-frame skinned bounds.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),1.7);
  const wide=look.build==='İnce'?.92:look.build==='Geniş'?1.13:1, tall=look.height==='Kısa'?.94:look.height==='Uzun'?1.06:1;
  group.scale.set(wide,tall,wide);group.add(mesh);
  // The scooter helmet fits over the real skull.
  const hr=info.skull+.03, headAt=new T.Vector3(0,info.crown-.07-joints.head[1],info.top[2]-joints.head[2]);
  const helmet=new T.Mesh(new T.SphereGeometry(hr,20,14),helmetMaterial);helmet.scale.set(.98,1.08,1.12);helmet.position.copy(headAt);helmet.visible=false;bone.head.add(helmet);
  const visor=new T.Mesh(new T.SphereGeometry(hr*1.02,16,8,Math.PI*.2,Math.PI*.6,Math.PI*.4,Math.PI*.22),visorMaterial);visor.scale.set(.98,1.08,1.12);visor.position.copy(headAt);visor.visible=false;bone.head.add(visor);
  // Eyelids close for a blink and while asleep; the blanket covers a sleeper.
  const lidMaterial=new T.MeshStandardMaterial({color:shade(skins[look.skin]??skins.Buğday,.9),roughness:.7,envMapIntensity:.4});
  const lids=info.eyes.map(([x,y,z])=>{const lid=new T.Mesh(lidShape,lidMaterial);lid.scale.set(.0165,.012,.009);lid.position.set(x-joints.head[0],y-joints.head[1],z+.004-joints.head[2]);lid.visible=false;bone.head.add(lid);return lid;});
  const blanket=new T.Mesh(blanketShape,blanketMaterial);blanket.scale.set(1.2,1.02,.72);blanket.rotation.x=Math.PI/2;blanket.position.set(0,.16,.43);blanket.visible=false;blanket.castShadow=true;group.add(blanket);
  const held:Partial<Record<Prop,T.Group>>={};
  const hold=(prop?:Prop)=>{
    if(prop&&!held[prop]) {const item=held[prop]=heldItem(prop);(prop==='box'?bone.chest:bone.handR).add(item);}
    for(const name in held) held[name as Prop]!.visible=name===prop;
  };
  const hipsY=joints.hips[1];
  // Every frame eases toward the target angles, so changes between poses never jump.
  const now:Partial<Record<Bone,[number,number,number]>>={};
  let lift=0, stride=0, last=0, gait=0;
  const set=(goal:Partial<Record<Bone,[number,number,number]>>,k:number)=>{
    for(const n of names) {
      if(n==='root') continue;
      const g=goal[n]??[0,0,0],c=now[n]??=[0,0,0];
      for(let i=0;i<3;i++) c[i]+=(g[i]-c[i])*k;
      bone[n].rotation.set(c[0],c[1],c[2]);
    }
  };
  return {group,mesh,dispose(){
    group.removeFromParent();for(const name in held) held[name as Prop]!.traverse(node=>{if(node instanceof T.Mesh){node.geometry.dispose();(node.material as T.Material).dispose();}});lidMaterial.dispose();mesh.skeleton.dispose();helmet.geometry.dispose();visor.geometry.dispose();
    if(--entry.used<=0) {entry.geometry.dispose();cache.delete(key);}
  },
  animate(time:number,motion:Motion={}) {
    const {speed=0,riding=false,carrying=false,pose='none'}=motion, dt=Math.min(.1,Math.max(0,time-last));last=time;
    helmet.visible=visor.visible=riding;
    hold(riding?undefined:motion.prop);
    blanket.visible=pose==='sleep';
    for(const lid of lids) lid.visible=pose==='sleep'||motion.blink!==false&&time%3.7<.12;
    const moving=speed>.3&&!riding, run=T.MathUtils.clamp((speed-5)/3,0,1);
    gait+=((moving?1:0)-gait)*Math.min(1,dt*10);
    stride+=dt*(moving?7.2+run*3.2:0);
    const s=Math.sin(stride)*gait, c=Math.cos(stride)*gait, breath=Math.sin(time*1.9);
    const goal:Partial<Record<Bone,[number,number,number]>>={};
    let up=0, k=Math.min(1,dt*12);
    let root:[number,number,number]=[0,0,0];
    if(riding) {
      goal.hips=[0,0,0];goal.spine=[.28,0,0];goal.head=[-.2,0,0];up=-.0;
      for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`leg${L}`]=[-1.15,0,q*.32];goal[`shin${L}`]=[1.5,0,0];goal[`arm${L}`]=[-1.05,0,q*.12];goal[`fore${L}`]=[-.3,0,0];}
    } else if(moving||pose==='none'||pose==='work') {
      k=moving?Math.min(1,dt*22):k;
      const amp=.5+run*.35, sway=.03+run*.05;
      goal.hips=[run*.06*gait,s*.1,c*.03];goal.spine=[.02+run*.14*gait,-s*.12,0];goal.chest=[breath*.012,-s*.06,0];goal.head=[-run*.1*gait,s*.08+(moving?0:Math.sin(time*.5)*.14),0];
      for(const [L,q] of [['L',1],['R',-1]] as const) {
        const swing=s*q, knee=Math.max(0,c*q*-1);
        goal[`leg${L}`]=[-swing*amp,0,0];goal[`shin${L}`]=[(.12+knee*(.75+run*.6))*gait,0,0];goal[`foot${L}`]=[swing*.18-knee*.15,0,0];
        goal[`arm${L}`]=[swing*amp*.9,0,q*(.06+sway)+breath*.006*q];goal[`fore${L}`]=[-(.18+run*.95*gait+Math.max(0,-swing)*.25),0,0];
      }
      up=Math.abs(s)*(.025+run*.03)-.012*gait;
      if(carrying||motion.prop==='box'||pose==='work') for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-.62,0,-q*.04];goal[`fore${L}`]=[-.95+(pose==='work'?Math.sin(time*5+q)*.2:0),0,-q*.12];}
    } else if(pose==='sleep') {
      // On the back, arms resting, slow breathing.
      root=[-Math.PI/2,0,0];goal.chest=[breath*.03,0,0];goal.head=[.12,Math.sin(time*.2)*.25,0];
      goal.armL=[.06,0,.1];goal.armR=[.06,0,-.1];goal.foreL=[.55,0,0];goal.foreR=[.55,0,0];goal.legL=[-.04,0,.09];goal.legR=[-.3,0,-.16];goal.shinR=[.5,0,0];k=Math.min(1,dt*5);
    } else if(pose==='rest') {
      up=-.33+breath*.004;goal.hips=[-.08,0,0];goal.spine=[-.06,0,0];goal.head=[.12+Math.sin(time*.4)*.1,Math.sin(time*.33)*.4,0];
      for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`leg${L}`]=[-1.42,0,q*.1];goal[`shin${L}`]=[1.4+Math.sin(time*.9)*.03*(q+1),0,0];goal[`arm${L}`]=[-.5,0,q*.14];goal[`fore${L}`]=[-.75,0,-q*.2];}
    } else if(pose==='sport') {
      // Pull-ups: hang from the bar, rise and lower.
      const rise=T.MathUtils.smoothstep(Math.sin(time*2.1),-.8,.8);up=.46+rise*.33;k=Math.min(1,dt*16);
      goal.head=[-.25*rise,0,0];goal.spine=[-.08,0,0];
      for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-2.95+rise*1.15,0,q*(.35+rise*.35)];goal[`fore${L}`]=[-.15-rise*1.65,0,0];goal[`leg${L}`]=[.1,0,q*.03];goal[`shin${L}`]=[.75+rise*.3,0,0];goal[`foot${L}`]=[.4,0,0];}
    } else if(pose==='shower') {
      const scrub=Math.sin(time*7);goal.head=[-.18,Math.sin(time*1.1)*.25,0];goal.spine=[.03,Math.sin(time*1.1)*.12,0];
      goal.armL=[-2.15+scrub*.1,0,.2];goal.foreL=[-1.9+scrub*.25,0,0];goal.armR=[-2.15-scrub*.1,0,-.2];goal.foreR=[-1.9-scrub*.25,0,0];
    } else if(pose==='social'||pose==='talk') {
      const t=time*1.6, wave=Math.sin(time*.5)>.55;
      goal.hips=[0,Math.sin(time*.7)*.06,Math.sin(time*.7)*.03];goal.spine=[.03,Math.sin(t)*.1,0];goal.head=[Math.sin(t*1.7)*.1,Math.sin(t*.6)*.22,Math.sin(t)*.05];
      goal.armR=wave?[-2.5,0,-.35]:[-.45+Math.sin(t)*.22,0,-.2];goal.foreR=wave?[-.5,0,Math.sin(time*9)*.45]:[-1.25+Math.sin(t*1.3)*.35,0,.25];
      goal.armL=[-.3-Math.sin(t+1)*.16,0,.16];goal.foreL=[-1.05+Math.sin(t*1.1+2)*.3,0,-.3];
    } else if(pose==='wave') {goal.armR=[-2.6,0,-.35];goal.foreR=[-.45,0,Math.sin(time*9)*.5];goal.head=[0,0,.06];}
    else if(pose==='phone') {goal.head=[.42,0,0];goal.armR=[-.62,0,.05];goal.foreR=[-1.45,0,.25];goal.armL=[-.15,0,.08];goal.foreL=[-.25,0,0];}
    else if(pose==='drink'||pose==='eat') {
      // The hand comes up to the mouth; a drink stays there, food goes down again between bites.
      const up2=pose==='drink'?T.MathUtils.smoothstep(Math.sin(time*2.2),-.9,-.2):T.MathUtils.smoothstep(Math.sin(time*4),-.3,.5);
      goal.armR=[-.35-up2*.75,0,.1+up2*.3];goal.foreR=[-1.25-up2*1.05,0,.25+up2*.35];goal.head=[pose==='drink'?-.28*up2:Math.sin(time*11)*.04,0,0];
      goal.armL=[-.1,0,.1];goal.foreL=[-.25,0,0];
    } else if(pose==='stock') {const r=Math.sin(time*4.5);for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-1.35-r*.3*q,0,-q*.06];goal[`fore${L}`]=[-.45+r*.2*q,0,0];}goal.spine=[.08,0,0];}
    else if(pose==='cut') {goal.armR=[-1.25+Math.sin(time*3)*.1,0,.1];goal.foreR=[-.55+Math.sin(time*14)*.14,0,.15];goal.armL=[-1.15,0,-.12];goal.foreL=[-.6+Math.sin(time*2)*.15,0,-.1];goal.head=[.22,Math.sin(time*1.3)*.15,0];goal.spine=[.06,0,0];}
    else if(pose==='type') {for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-.5,0,-q*.04];goal[`fore${L}`]=[-.95+Math.sin(time*13+q*1.6)*.1,0,-q*.14];}goal.head=[.25,0,0];goal.spine=[.12,0,0];}
    else if(pose==='pick') {const d=T.MathUtils.smoothstep(Math.sin(time*3.2-1.4),-1,.6);up=-.3*d;goal.spine=[.75*d,0,0];goal.head=[-.25*d,0,0];for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`leg${L}`]=[-.9*d,0,q*.1];goal[`shin${L}`]=[1.35*d,0,0];goal[`foot${L}`]=[-.45*d,0,0];goal[`arm${L}`]=[-.75*d,0,-q*.04];goal[`fore${L}`]=[-.4,0,0];}}
    else if(pose==='hand') {const r=T.MathUtils.smoothstep(Math.sin(time*3),-.6,.6);for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-.5-r*.75,0,-q*.06];goal[`fore${L}`]=[-.9+r*.7,0,0];}goal.spine=[.1*r,0,0];goal.head=[.05,0,0];}
    else if(pose==='read') {goal.head=[.38,Math.sin(time*.9)*.1,0];for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-.55,0,-q*.05];goal[`fore${L}`]=[-1.25,0,-q*.2];}}
    else if(pose==='sweep') {const r=Math.sin(time*3.4);goal.spine=[.3,r*.3,0];goal.head=[.2,-r*.15,0];goal.armR=[-.75+r*.25,0,-.12];goal.foreR=[-.5,0,.1];goal.armL=[-.95-r*.2,0,.1];goal.foreL=[-.7,0,-.25];}
    else if(pose==='hammer') {const r=T.MathUtils.smoothstep(Math.sin(time*7),-.5,.8);goal.armR=[-1.1-r*.75,0,.05];goal.foreR=[-.6-r*.6,0,.12];goal.armL=[-.75,0,-.1];goal.foreL=[-.8,0,-.15];goal.head=[.25,0,0];goal.spine=[.14-r*.1,0,0];}
    else if(pose==='stir') {goal.armR=[-.85+Math.sin(time*5)*.14,0,Math.cos(time*5)*.16];goal.foreR=[-.75,0,.1];goal.armL=[-.7,0,-.05];goal.foreL=[-.8,0,-.1];goal.head=[.28,0,0];goal.spine=[.12,0,0];}
    else if(pose==='steer') {const r=Math.sin(time*1.8);for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-1.05+r*.22*q,0,-q*.04];goal[`fore${L}`]=[-.55-r*.15*q,0,-q*.1];}goal.head=[0,r*.15,0];}
    set(goal,k);
    lift+=(up-lift)*k;
    bone.hips.position.y=hipsY+lift;
    bone.root.rotation.set(root[0],root[1],root[2]);
    // Lying down turns the whole body around the middle of the back.
    bone.root.position.set(0,root[0]?.12:0,root[0]?.92:0);
  }};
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
  group.position.set(0,-.1,.04);
  return group;
}
const helmetMaterial=new T.MeshStandardMaterial({color:0xd9833f,roughness:.3});
const lidShape=new T.SphereGeometry(1,12,8), blanketShape=new T.CapsuleGeometry(.36,.75,6,18);
const blanketMaterial=new T.MeshStandardMaterial({color:0x3b78a8,roughness:.95});
const visorMaterial=new T.MeshStandardMaterial({color:0x1f2a30,roughness:.1});

/** Stand-in residents: varied looks, clothes and jobs. */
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
  {look:{faceModel:'Erkek',hair:'Tıraşlı',hairColor:'Siyah',skin:'Esmer'},top:0x5b6a42,extra:{bottom:0x4b5838,shoes:0x2d2a20,role:'soldier'}},
  {look:{faceModel:'Kadın',hair:'At kuyruğu',hairColor:'Kahve',skin:'Açık'},top:0x9a6a3c,extra:{bottom:0x3f5a77,role:'farmer'}},
  {look:{faceModel:'Erkek',hair:'Dalgalı',hairColor:'Kahve',skin:'Bronz',beard:'Sakal',hat:'Bere',accessory:'Atkı'},top:0x5d7f4a,extra:{bottom:0x6d5b43}},
];
