import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {UniformRole,Prop} from '@life/game-config';
import maleUrl from '../../../../assets/optimized/characters/qt_char_male.glb?url';
import femaleUrl from '../../../../assets/optimized/characters/qt_char_female.glb?url';
import hairMap from '../../../../tools/asset-pipeline/characters/hair-map.json';
import {hairs,irises,skins} from './look';
import {heldItem} from './character';
import {mergeSkinned} from './merge';

/**
 * Stylised low-poly people (Quaternius Modular Men/Women, CC0) (default; `?chars=old` for the earlier people). One GLB per sex holds the
 * skeleton, every head and outfit part and the clips (pack + UAL retargets, see tools/asset-pipeline/characters).
 * Each person clones it, shows one head and one outfit, recolours its own copies of the materials and plays clips.
 */
/** Default since 10 Dec 2026; `?chars=old` brings back the earlier procedural people for comparison. */
export const newChars=typeof location==='undefined'||new URLSearchParams(location.search).get('chars')!=='old';

type Sex='male'|'female';
type Motion={speed?:number;riding?:boolean;carrying?:boolean;pose?:string;prop?:string;blink?:boolean};
type Outfit={top:number;bottom?:number;shoes?:number;role?:UniformRole};

const loaded:Partial<Record<Sex,GLTF>>={};
let waiting:Promise<void>|undefined;
/**
 * §29 first download budget: the two character models (2.6 MB with every outfit part and clip) wait until the scene has
 * drawn the neighbourhood once, so the street appears first and people step in a moment later.
 */
let shown:()=>void=()=>{};
const worldShown=new Promise<void>(resolve=>{shown=resolve;});
export const showWorld=()=>shown();
export const qtReady=()=>waiting??=(async()=>{
  await worldShown;
  performance.mark('life-characters');
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [m,f]=await Promise.all([loader.loadAsync(maleUrl),loader.loadAsync(femaleUrl)]);
  loaded.male=m;loaded.female=f;
})();

/** Outfit part prefix per sex, and which material of it takes the top / bottom / shoe colour. */
const sets:Record<Sex,Record<string,{top?:string[];bottom?:string[];shoes?:string[]}>>={
  male:{
    Casual2:{top:['LightBrown'],bottom:['LightBlue'],shoes:['Red_Dark']},
    Casual:{top:['Purple'],bottom:['LightBlue.001']},
    Suit:{top:['Suit'],bottom:['Suit.001']},
    Worker:{},Farmer:{},Adventurer:{top:['Green']},
  },
  female:{
    Casual:{top:['White'],bottom:['Orange'],shoes:['Grey']},
    Formal:{top:['LimeGreen']},
    Suit:{top:['Black'],bottom:['Black']},
    Worker:{},Soldier:{},Adventurer:{top:['Green']},
  },
};
const roleSet=(sex:Sex,role?:UniformRole)=>{
  if(!role) return sex==='male'?'Casual2':'Casual';
  if(['worker','fire'].includes(role)) return 'Worker';
  if(role==='farmer') return sex==='male'?'Farmer':'Worker';
  if(role==='soldier') return sex==='male'?'Suit':'Soldier';
  if(['office','police','guard','pilot','captain'].includes(role)) return 'Suit';
  return sex==='male'?'Casual2':'Casual';
};

const CLIP:Record<string,string>={
  idle:'Idle_Neutral',walk:'U_Walk_Loop',run:'U_Jog_Fwd_Loop',wave:'Wave',talk:'U_Idle_Talking_Loop',social:'U_Idle_Talking_Loop',
  rest:'U_Sitting_Idle_Loop',ride:'U_Driving_Loop',steer:'U_Driving_Loop',work:'Interact',hammer:'U_Fixing_Kneeling',
  pick:'U_PickUp_Table',stock:'U_PickUp_Table',sport:'U_Dance_Loop',type:'U_Sitting_Talking_Loop',read:'U_Sitting_Idle_Loop',
};


const shade=(hex:number,k:number)=>new T.Color(hex).multiplyScalar(k).getHex();
const ROLE_HAT:Record<string,number>={pilot:0x1b2538,captain:0x1b2b45,soldier:0x5b6a42,guard:0x22272d,police:0x1b2538};
/** Hats, glasses, beards, bags and accessories: simple primitives fitted to the measured head and attached to bones. */
function dress(root:T.Object3D,headMesh:T.Object3D|undefined,look:Record<string,string>,outfit:Outfit,hairCol:T.Color,owned:T.Material[],hair:{head:string;extra?:string}) {
  const bone=(n:string)=>root.getObjectByName(n) as T.Bone|undefined;
  const head=bone('Head'),chest=bone('Chest'),neck=bone('Neck');
  if(!head||!chest||!headMesh) return {helmet:undefined as T.Object3D|undefined};
  root.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(headMesh), size=box.getSize(new T.Vector3()), mid=box.getCenter(new T.Vector3());
  const mat=(color:number,rough=.7)=>{const m=new T.MeshStandardMaterial({color,roughness:rough});owned.push(m);return m;};
  const put=(parent:T.Object3D,geo:T.BufferGeometry,color:number,wp:[number,number,number],scale:[number,number,number]=[1,1,1],rot:[number,number,number]=[0,0,0],rough=.7)=>{
    const m=new T.Mesh(geo,mat(color,rough));m.castShadow=true;parent.add(m);
    m.position.copy(parent.worldToLocal(new T.Vector3(...wp)));m.scale.set(...scale);m.rotation.set(...rot);return m;
  };
  const sph=new T.SphereGeometry(1,16,12), cyl=new T.CylinderGeometry(1,1,1,18), cube=new T.BoxGeometry(1,1,1), tor=new T.TorusGeometry(1,.14,6,20);
  const hw=size.x*.5, top=box.max.y, face=box.max.z, cx=mid.x, cz=mid.z;
  const eyeY=box.min.y+size.y*.5, noseY=box.min.y+size.y*.34;
  const hat=(color:number,kind:'cap'|'beanie'|'brim'|'helmet',brimColor=color)=>{
    const R=hw*1.06, cy=top-size.y*.3, H=size.y*.3;
    if(kind==='beanie'){put(head,sph,color,[cx,cy,cz],[R,H,R*1.06]);put(head,sph,0xe9dcc4,[cx,top+size.y*.02,cz],[.03,.03,.03]);}
    else if(kind==='brim'){put(head,sph,color,[cx,cy,cz],[R,H*.9,R*1.06]);put(head,cyl,brimColor,[cx,top-size.y*.36,cz],[R*1.9,.012,R*1.9]);}
    else if(kind==='cap'){put(head,sph,color,[cx,cy,cz],[R,H,R*1.06]);put(head,cyl,shade(color,.8),[cx,top-size.y*.36,face+.03],[R*.75,.01,R*.7]);}
    else {put(head,sph,color,[cx,cy,cz],[R*1.04,H*1.05,R*1.1],[0,0,0],.4);put(head,cyl,shade(color,.9),[cx,top-size.y*.36,cz],[R*1.12,.012,R*1.18]);}
  };
  // Hair shapes the pack lacks, built over the chosen head.
  const hc=hairCol.getHex(), lumps=new T.IcosahedronGeometry(1,0);
  const covered=!!outfit.role&&outfit.role!=='nurse'||!!look.hat&&look.hat!=='Yok';
  if(hair.extra==='bun'&&!covered) put(head,sph,hc,[cx,top-size.y*.12,cz-hw*.85],[hw*.42,hw*.4,hw*.4]);
  if(hair.extra==='curls'&&!covered) {
    // A loose shell of small faceted lumps over the scalp.
    for(let i=0;i<34;i++) {
      const u=(i+.5)/34, phi=Math.acos(1-u*1.15), th=i*2.39996;
      const x=Math.sin(phi)*Math.cos(th), z=Math.sin(phi)*Math.sin(th), y=Math.cos(phi);
      if(z>.55&&y<.55) continue; // keep the forehead clear
      put(head,lumps,hc,[cx+x*hw*1.02,top-size.y*.3+y*size.y*.3,cz+z*hw*1.05],[hw*.3,hw*.3,hw*.3],[i,i*2,0]);
    }
  }
  const role=outfit.role;
  if(role&&['pilot','captain','soldier','guard','police'].includes(role)) hat(ROLE_HAT[role]!,'cap');
  else if(role==='cap') hat(shade(outfit.top,.85),'cap');
  else if(role==='farmer') hat(0xd9b866,'brim',0xd9b866);
  else if(role==='chef') hat(0xf6f4ee,'beanie');
  else if(role==='fire') hat(0xc93a2f,'helmet');
  else if(role==='worker') hat(0xe8b13a,'helmet');
  else if(!role||role==='nurse') {
    if(look.hat==='Bere') hat(0x9c3f4a,'beanie');
    if(look.hat==='Kasket') hat(0x2f5f7c,'cap');
    if(look.hat==='Hasır şapka') hat(0xe2c67e,'brim');
    if(look.hat==='Fötr') hat(0x5a4a3c,'brim',0x5a4a3c);
  }
  if(look.glasses&&look.glasses!=='Yok') {
    const sun=look.glasses==='Güneş', col=sun?0x15181b:0x2a2f34;
    for(const sx of [-1,1]) {
      const x=cx+sx*hw*.4;
      const r=put(head,tor,col,[x,eyeY,face+.004],[hw*.2,hw*.18,hw*.2]);
      if(sun) put(head,cyl,0x15181b,[x,eyeY,face+.004],[hw*.19,.006,hw*.16],[Math.PI/2,0,0]);
    }
    put(head,cube,col,[cx,eyeY+.005,face+.004],[hw*.18,.006,.006]);
    for(const sx of [-1,1]) put(head,cube,col,[cx+sx*hw*.6,eyeY+.008,face-hw*.32],[.005,.007,hw*.6]);
  }
  const packBeard=hair.head==='Adventurer_Head'&&look.faceModel==='Erkek'&&look.beard!=='Bıyık';
  if(look.faceModel==='Erkek'&&look.beard&&look.beard!=='Yok'&&!packBeard) {
    const col=hairCol.getHex();
    if(look.beard==='Bıyık'||look.beard==='Sakal') put(head,cube,col,[cx,noseY-.005,face-.003],[hw*.55,.016,.02]);
    if(look.beard==='Sakal') put(head,sph,col,[cx,box.min.y+size.y*.33,face-hw*.48],[hw*.58,size.y*.09,hw*.3]);
    if(look.beard==='Kirli sakal') put(head,sph,shade(col,1.1),[cx,box.min.y+size.y*.36,face-hw*.44],[hw*.5,size.y*.05,hw*.3]);
  }
  const hips=bone('Hips');
  const hipsY=(hips?hips.getWorldPosition(new T.Vector3()).y:.95), chestY=chest.getWorldPosition(new T.Vector3()).y;
  if(look.bag==='Sırt çantası') {put(chest,cube,0x3f7f78,[0,chestY-.02,-.2],[.32,.4,.16]);put(chest,cube,0x2f625c,[0,chestY-.12,-.29],[.22,.16,.05]);}
  if(look.bag==='Omuz çantası') {put(hips??chest,cube,0x8a5a34,[.28,hipsY-.05,0],[.1,.22,.28]);put(chest,cube,0x6b4526,[-.12,chestY+.05,.12],[.04,.04,.04]);}
  if(neck) {
    const nY=neck.getWorldPosition(new T.Vector3()).y;
    if(look.accessory==='Atkı') {put(neck,tor,0xc9533f,[0,nY+.01,0],[.13,.13,.13],[Math.PI/2,0,0]);put(chest,cube,0xc9533f,[.06,nY-.14,.1],[.07,.28,.03]);}
    if(look.accessory==='Papyon') {for(const sx of [-1,1]) put(chest,cube,0x9c2f3a,[sx*.035,nY-.02,.11],[.045,.03,.02]);put(chest,cube,0x7f2530,[0,nY-.02,.12],[.015,.02,.02]);}
    if(look.accessory==='Kolye') {put(chest,tor,0xd9b447,[0,nY-.09,.08],[.07,.09,.07],[Math.PI/2.4,0,0]);put(chest,sph,0x3f8fae,[0,nY-.2,.13],[.02,.026,.014]);}
  }
  if(look.accessory==='Kulaklık') {put(head,tor,0x2a2f34,[cx,top-size.y*.3,cz],[hw*1.12,hw*1.12,hw*1.12],[0,0,0]);for(const sx of [-1,1]) put(head,cyl,0xe86a4a,[cx+sx*hw*1.1,eyeY,cz],[.035,.02,.035],[0,0,Math.PI/2]);}
  // Scooter helmet, shown only while riding.
  const helmet=put(head,sph,0xd9833f,[cx,top-size.y*.3,cz],[hw*1.14,size.y*.62,hw*1.2],[0,0,0],.3);helmet.visible=false;
  return {helmet};
}

/**
 * Arm poses on top of the clips. Where the hand has to be is given relative to the head, in metres of an adult:
 * [out to the hand's own side, up, forward]. The elbow is found by two-bone IK, so no bone axis is assumed.
 */
type Reach=[out:number,up:number,forward:number];
const ELBOW_DOWN:Reach=[.7,-1,-.25], ELBOW_OUT:Reach=[1,-.25,.15];
function armPose(pose:string,time:number):{R?:Reach;L?:Reach;elbow?:Reach;nod?:number} {
  const bob=Math.sin(time*2.2), swing=Math.sin(time*5), mix=(a:Reach,b:Reach,u:number):Reach=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
  switch(pose) {
    // The hand goes from the chest to the mouth and back; the head tips to meet it.
    case 'drink': {const u=T.MathUtils.smoothstep(bob,-.8,0);return {R:mix([.17,-.3,.27],[.04,-.01,.23],u),nod:-.28*u};}
    case 'eat': {const u=T.MathUtils.smoothstep(Math.sin(time*3.2),-.4,.4);return {R:mix([.16,-.3,.27],[.04,-.05,.21],u),nod:.08*(1-u)+Math.sin(time*11)*.03*u};}
    // Washing the hair: both hands on the sides of the head, moving in small circles.
    case 'shower': return {R:[.2+.02*swing,.08+.03*Math.cos(time*5),-.01],L:[.2-.02*swing,.08-.03*Math.cos(time*5),-.01],elbow:ELBOW_OUT,nod:-.12};
    case 'phone': return {R:[.07,-.24,.3],nod:.35};
    case 'cut': return {R:[.1,-.2+.03*bob,.38],L:[.12,-.24,.36],nod:.2};
    case 'stir': return {R:[.08+.06*Math.sin(time*4),-.42,.36+.05*Math.cos(time*4)],L:[.16,-.42,.3],nod:.22};
    case 'sweep': return {R:[.1+.09*Math.sin(time*3),-.38,.3],L:[-.02+.09*Math.sin(time*3),-.52,.32],nod:.2};
    case 'hand': case 'stock': return {R:[.15,-.36,.36+.03*bob],L:[.15,-.36,.36-.03*bob],nod:.22};
    case 'type': return {R:[.13,-.4,.34+.015*Math.sin(time*9)],L:[.13,-.4,.34+.015*Math.cos(time*9)],nod:.24};
    case 'read': return {R:[.12,-.3,.3],L:[.12,-.3,.3],nod:.3};
    default: return {};
  }
}
const V=()=>new T.Vector3();
/** Turns `bone` in the world so that `from` (towards its child) points along `to`. */
function aim(bone:T.Object3D,from:T.Vector3,to:T.Vector3) {
  const turn=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
  const world=turn.multiply(bone.getWorldQuaternion(new T.Quaternion()));
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
  bone.updateWorldMatrix(false,true);
}
function reach(upper:T.Object3D,lower:T.Object3D,hand:T.Object3D,target:T.Vector3,pole:T.Vector3,weight:number) {
  const s=upper.getWorldPosition(V()), e=lower.getWorldPosition(V()), w=hand.getWorldPosition(V());
  const a=s.distanceTo(e), b=e.distanceTo(w), goal=w.clone().lerp(target,weight), line=goal.clone().sub(s);
  const d=T.MathUtils.clamp(line.length(),Math.abs(a-b)+.001,a+b-.001), dir=line.normalize();
  const side=pole.clone().addScaledVector(dir,-pole.dot(dir)).normalize(), cos=T.MathUtils.clamp((a*a+d*d-b*b)/(2*a*d),-1,1);
  const elbow=s.clone().addScaledVector(dir,a*cos).addScaledVector(side,a*Math.sqrt(1-cos*cos));
  aim(upper,e.sub(s),elbow.clone().sub(s));
  const at=lower.getWorldPosition(V());
  aim(lower,hand.getWorldPosition(V()).sub(at),s.addScaledVector(dir,d).sub(at));
}

export function qtPerson(top:number,look:Record<string,string>,extra:Omit<Outfit,'top'>&{age?:number}={}) {
  const group=new T.Group(), sex:Sex=look.faceModel==='Erkek'?'male':'female';
  const outfit:Outfit={top,...extra};
  let body:T.Object3D|undefined;
  let mixer:T.AnimationMixer|undefined, actions:Record<string,T.AnimationAction>={}, current:string|undefined, last=0;
  const owned:T.Material[]=[];
  let eyeMat:T.MeshStandardMaterial|undefined;
  const skinCol=new T.Color(), eyeBase=new T.Color(), lidCol=new T.Color();
  let headBone:T.Object3D|undefined, helmet:T.Object3D|undefined, handR:T.Object3D|undefined, chestB:T.Object3D|undefined;
  const bones:Record<string,T.Object3D>={}, held:Record<string,T.Group>={};
  // §29 age stages: a child is about 70 % of the adult height with a larger head, a teenager a little under adult size.
  const age=extra.age??(Number(look.age)||30), stage=age<13?'child':age<18?'teen':'adult';
  const young=stage==='child'?{tall:.7,wide:.74,head:1.2}:stage==='teen'?{tall:.93,wide:.92,head:1.06}:{tall:1,wide:1,head:1};
  const wide=(look.build==='İnce'?.92:look.build==='Geniş'?1.12:1)*young.wide, tall=(look.height==='Kısa'?.94:look.height==='Uzun'?1.06:1)*young.tall;
  group.scale.set(wide,tall,wide);
  const mount=()=>{
    const src=loaded[sex];if(!src||mixer) return;
    const root=cloneSkinned(src.scene);
    const set=roleSet(sex,outfit.role), cols=sets[sex][set]??{};
    const hair=(hairMap as any)[sex][look.hair??'Kısa']??(hairMap as any)[sex]['Kısa'];
    const skin=new T.Color(skins[look.skin]??skins.Buğday!), hairCol=new T.Color(hairs[look.hairColor]??hairs.Kahve!);
    skinCol.copy(skin);lidCol.copy(skin).multiplyScalar(.88);
    const trueHair=hairCol.clone();
    if(hair.shaved) hairCol.copy(skin).multiplyScalar(.72);
    const eye=new T.Color(irises[look.eyes]??irises.Kahverengi!);
    const recolour=new Map<T.Material,T.Material>();
    const packBeard=look.faceModel==='Erkek'&&(look.beard==='Sakal'||look.beard==='Kirli sakal');
    const paint=(m:T.MeshStandardMaterial)=>{
      let c=recolour.get(m) as T.MeshStandardMaterial|undefined;if(c) return c;
      c=m.clone();owned.push(c);recolour.set(m,c);
      const n=m.name;
      if(n==='Skin') c.color.copy(skin);
      else if(n==='Skin_Darker') c.color.copy(skin).multiplyScalar(.85);
      else if(n==='Eyebrows'||hair.hairMat.includes(n)) c.color.copy(hairCol);
      else if(n==='Beard') {c.color.copy(look.beard==='Kirli sakal'?skin.clone().lerp(hairCol,.45):hairCol);c.visible=packBeard;}
      else if(n==='Eye') {c.color.copy(eye);eyeMat=c;eyeBase.copy(eye);}
      else if(cols.top?.includes(n)) c.color.setHex(outfit.top);
      else if(cols.bottom?.includes(n)&&outfit.bottom!==undefined) c.color.setHex(outfit.bottom);
      else if(cols.shoes?.includes(n)&&outfit.shoes!==undefined) c.color.setHex(outfit.shoes);
      c.roughness=.8;c.metalness=0;
      return c;
    };
    root.traverse(o=>{
      if(o instanceof T.Bone&&o.name==='Head') headBone=o;
      if(!(o instanceof T.Mesh)) return;
      const n=o.parent?.type==='Group'?o.parent.name:o.name, part=n.split('_')[0];
      const show=n===hair.head||(part===set||part===set.replace('Formal','Formad'))&&!n.endsWith('_Head')&&n!==hair.head;
      o.visible=show;
      if(!show) return;
      o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
      o.material=Array.isArray(o.material)?o.material.map(m=>paint(m as T.MeshStandardMaterial)):paint(o.material as T.MeshStandardMaterial);
    });
    // Face shape and appearance only reshape the head bone.
    if(headBone) {
      const f=look.face==='Yuvarlak'?[1.05,.98,1.03]:look.face==='Köşeli'?[1.03,1.02,.99]:[1,1,1];
      const a=look.appearance==='Belirgin'?1.02:1;
      // The larger young head is set against the body's own scale, so it keeps its shape.
      const h=young.head;
      headBone.scale.set(f[0]!*a*h*young.tall/young.wide,f[1]!*h,f[2]!*a*h*young.tall/young.wide);
    }
    group.add(root);body=root;
    root.updateMatrixWorld(true);
    helmet=dress(root,root.getObjectByName(hair.head),look,outfit,trueHair,owned,hair).helmet;
    // §29 draw call budget: body, outfit and hair parts become one skinned mesh; the blinking eyes stay apart.
    owned.push(...mergeSkinned(root,m=>m===eyeMat));
    for(const n of ['Hips','Chest','Head','Neck','UpperArmL','UpperArmR','LowerArmL','LowerArmR','WristL','WristR']) {const b=root.getObjectByName(n);if(b) bones[n]=b;}
    handR=bones.WristR;chestB=bones.Chest;
    mixer=new T.AnimationMixer(root);
    for(const clip of src.animations) actions[clip.name]=mixer.clipAction(clip);
  };
  let lastMotion:Motion={};
  if(loaded[sex]) mount(); else void qtReady().then(()=>{mount();api.animate(last+.5,lastMotion);});
  const play=(name:string,fade=.25)=>{
    const next=actions[name]??actions.Idle_Neutral;if(!next||current===name) return;
    const prev=current?actions[current]:undefined;current=name;
    next.enabled=true;next.setEffectiveWeight(1);next.play();
    // Walk and run share a cycle phase, so switching between them keeps the feet in step.
    if(prev&&/Walk|Jog/.test(name)&&/Walk|Jog/.test(prev.getClip().name)) next.time=prev.time/prev.getClip().duration*next.getClip().duration;
    else next.time=0;
    if(prev) next.crossFadeFrom(prev,fade,true);
  };
  let smooth=0, moving=false, lastReal=0, blend=0, posed='none';
  // The bones a pose turns are put back before the clip runs: the mixer only rewrites bones whose value changed.
  const kept=new Map<T.Object3D,T.Quaternion>();
  const keep=(bone:T.Object3D)=>{if(!kept.has(bone)) kept.set(bone,bone.quaternion.clone());};
  const api={group,mesh:group as unknown as T.SkinnedMesh,
    dispose(){group.removeFromParent();mixer?.stopAllAction();for(const m of owned) m.dispose();},
    animate(time:number,motion:Motion={}) {
      lastMotion=motion;
      if(!mixer) {mount();if(!mixer) {last=time;return;}}
      // The game offsets each character's clock (time+x), so a moving player's time can jump; prefer the real clock
      // and fall back to the given time only when calls come in a tight warm-up loop.
      const now=performance.now()/1000, real=now-lastReal;lastReal=now;
      const dt=real>.004&&real<1?Math.min(.1,real):Math.min(.1,Math.max(0,time-last));last=time;
      const {speed=0,riding=false,pose='none'}=motion;
      const sleeping=pose==='sleep';
      // Lying down turns the model inside the group: the scene owns the group's position (where the character walks).
      if(body) {body.rotation.x=T.MathUtils.lerp(body.rotation.x,sleeping?-Math.PI/2:0,Math.min(1,dt*6));body.position.set(0,sleeping?.12:0,sleeping?.92:0);}
      smooth+=(speed-smooth)*Math.min(1,dt*8);
      moving=!riding&&(moving?smooth>.2:smooth>.5);
      const running=moving&&smooth>5.6;
      const key=sleeping?'idle':riding?'ride':running?'run':moving?'walk':pose==='none'?'idle':pose;
      play(CLIP[key]??'Idle_Neutral');
      const act=actions[CLIP[key]??'Idle_Neutral'];
      // Cadence follows ground speed: NPC strolls (~1.7) play slower, the player's brisk walk (5) faster.
      if(act) act.timeScale=running?T.MathUtils.clamp(smooth/5,1,1.7):moving?T.MathUtils.clamp(.6+smooth*.2,.8,1.6):1;
      for(const [bone,before] of kept) bone.quaternion.copy(before);
      kept.clear();
      mixer.update(dt);
      if(helmet) helmet.visible=riding;
      // Blink: tint the eyes to the lid colour for a moment; keep them shut while asleep.
      if(eyeMat) {const shut=sleeping||motion.blink!==false&&time%3.7<.12;eyeMat.color.copy(shut?lidCol:eyeBase);}
      // Poses without a clip of their own move the arms over the idle (or walking) clip.
      const arms=!sleeping&&!riding?armPose(pose,time):{};
      if(pose!==posed) {posed=pose;blend=0;}
      blend=Math.min(1,blend+Math.max(dt,.001)*5);
      group.updateWorldMatrix(true,true);
      const head=bones.Head, facing=group.getWorldQuaternion(new T.Quaternion()), size=group.getWorldScale(V());
      const offset=(v:Reach,sign:number)=>new T.Vector3(v[0]*sign*size.x,v[1]*size.y,v[2]*size.z).applyQuaternion(facing);
      /** +1 when that side of the body is towards the group's +x. */
      const signOf=(bone:T.Object3D)=>Math.sign(group.worldToLocal(bone.getWorldPosition(V())).x)||1;
      if(head) {
        const origin=head.getWorldPosition(V());
        for(const side of ['R','L'] as const) {
          const to=arms[side], upper=bones['UpperArm'+side], lower=bones['LowerArm'+side], wrist=bones['Wrist'+side];
          if(!to||!upper||!lower||!wrist) continue;
          const sign=signOf(upper);keep(upper);keep(lower);
          reach(upper,lower,wrist,origin.clone().add(offset(to,sign)),offset(arms.elbow??ELBOW_DOWN,sign),blend);
        }
        if(arms.nod) {keep(head);head.rotateX(arms.nod*blend);}
      }
      // Held items: boxes ride the chest; everything else sits upright in the right palm, not on the wrist bone's own axes.
      const prop=riding?undefined:motion.prop as Prop|undefined;
      if(prop&&!held[prop]) {const item=held[prop]=heldItem(prop);(prop==='box'?chestB:group)?.add(item);}
      for(const n in held) held[n]!.visible=n===prop;
      const item=prop&&prop!=='box'?held[prop]:undefined, lower=bones.LowerArmR;
      if(item&&handR&&lower) {
        const wrist=handR.getWorldPosition(V()), along=wrist.clone().sub(lower.getWorldPosition(V())).normalize();
        item.position.copy(group.worldToLocal(wrist.addScaledVector(along,.075*size.y)));
        // The bottle tips towards the lips as the hand comes up.
        item.rotation.set(pose==='drink'?-1.7*T.MathUtils.smoothstep(Math.sin(time*2.2),-.8,0)*blend:prop==='phone'?-.9:0,0,0);
      }
    }};
  return api;
}
