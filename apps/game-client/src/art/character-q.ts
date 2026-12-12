import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {clothing,type UniformRole,type Prop} from '@life/game-config';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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
  idle:'Idle_Neutral',walk:'U_Walk_Loop',run:'U_Jog_Fwd_Loop',wave:'Wave',talk:'Idle_Neutral',social:'Idle_Neutral',
  rest:'U_Sitting_Idle_Loop',ride:'U_Driving_Loop',steer:'U_Driving_Loop',work:'Interact',hammer:'U_Fixing_Kneeling',
  pick:'U_PickUp_Table',stock:'U_PickUp_Table',sport:'Idle_Neutral',type:'U_Sitting_Talking_Loop',read:'U_Sitting_Idle_Loop',
};


/** Trousers and shoes of the starter wardrobe, for everyone who is not given other colours. */
const starter=(id:string)=>clothing.find(item=>item.id===id)!.color;
const shade=(hex:number,k:number)=>new T.Color(hex).multiplyScalar(k).getHex();
const ROLE_HAT:Record<string,number>={pilot:0x1b2538,captain:0x1b2b45,soldier:0x5b6a42,guard:0x22272d,police:0x1b2538};
/** World-space measures of the dressed rest pose (the model is still detached, facing +z at the origin). */
function vertices(mesh:T.SkinnedMesh) {
  const out:T.Vector3[]=[], n=mesh.geometry.getAttribute('position').count;
  for(let i=0;i<n;i++) out.push(mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld));
  return out;
}
function measure(root:T.Object3D,headName:string,headY:number,neckY:number,chestY:number,hipsY:number) {
  const headMeshes:T.SkinnedMesh[]=[], bodyMeshes:T.SkinnedMesh[]=[];
  root.getObjectByName(headName)?.traverse(o=>{if((o as T.SkinnedMesh).isSkinnedMesh) headMeshes.push(o as T.SkinnedMesh);});
  root.traverse(o=>{const m=o as T.SkinnedMesh;if(m.isSkinnedMesh&&m.visible&&!headMeshes.includes(m)) bodyMeshes.push(m);});
  const named=(test:(n:string)=>boolean)=>headMeshes.filter(m=>test((m.material as T.Material).name)).flatMap(vertices);
  const skin=named(n=>n==='Skin'||n==='Skin_Darker'), eyes=named(n=>n==='Eye'||n==='Brown');
  const body=bodyMeshes.flatMap(vertices);
  const max=(list:T.Vector3[],of:(v:T.Vector3)=>number,or:number)=>list.length?Math.max(...list.map(of)):or;
  const min=(list:T.Vector3[],of:(v:T.Vector3)=>number,or:number)=>list.length?Math.min(...list.map(of)):or;
  const eyeY=eyes.length?eyes.reduce((a,v)=>a+v.y,0)/eyes.length:headY+.105;
  const eyeX=eyes.length?eyes.reduce((a,v)=>a+Math.abs(v.x),0)/eyes.length:.047;
  const eyeZ=max(eyes,v=>v.z,.155);
  const top=Math.max(max(skin,v=>v.y,0),eyeY+.11), back=min(skin,v=>v.z,-.06), front=eyeZ+.004;
  const rx=Math.min(.105,max(skin,v=>Math.abs(v.x),.1)*.94);
  const nose=skin.filter(v=>Math.abs(v.x)<.02&&v.y<eyeY&&v.y>eyeY-.07).sort((a,b)=>b.z-a.z)[0];
  const noseY=nose?.y??eyeY-.04;
  const chinY=min(skin.filter(v=>v.z>front-.05&&Math.abs(v.x)<.05),v=>v.y,eyeY-.11);
  const lip=max(skin.filter(v=>Math.abs(v.x)<.04&&v.y<noseY-.01&&v.y>noseY-.04),v=>v.z,front-.01);
  const band=(y:number,h:number,x:number,from=0)=>body.filter(v=>Math.abs(v.y-y)<h&&Math.abs(v.x)<x&&Math.abs(v.x)>=from);
  const shoulderY=max(body.filter(v=>Math.abs(v.x)>.07&&Math.abs(v.x)<.11&&v.y<neckY+.08),v=>v.y,neckY-.02);
  const chestFront=max(band(chestY,.05,.09),v=>v.z,.13), chestBack=min(band(chestY,.08,.09),v=>v.z,-.11);
  const upperFront=max(band(shoulderY-.07,.035,.07),v=>v.z,chestFront-.02);
  const waistFront=max(band(hipsY+.08,.06,.1),v=>v.z,.11);
  const hip=max(band(hipsY,.05,.22),v=>Math.abs(v.x),.15);
  const neck=skin.filter(v=>Math.abs(v.y-(neckY+.04))<.03);
  const neckR=Math.min(.065,max(neck,v=>Math.abs(v.x),.05)), neckFront=max(neck,v=>v.z,.08), neckBack=min(neck,v=>v.z,-.02);
  return {headMeshes,skin,eyeY,eyeX,eyeZ,top,back,front,rx,noseY,chinY,lip,shoulderY,chestFront,chestBack,upperFront,waistFront,hip,neckR,neckFront,neckBack};
}
type Measures=ReturnType<typeof measure>;

/** Pulls hair vertices that stick out of an ellipsoid (a scalp or the inside of a hat) back onto it. */
function tuck(meshes:T.SkinnedMesh[],hairMats:string[],centre:T.Vector3,radii:T.Vector3,above=-Infinity,spare:(p:T.Vector3)=>boolean=()=>false) {
  for(const mesh of meshes) {
    if(!hairMats.includes((mesh.material as T.Material).name)) continue;
    const source=mesh.geometry, position=source.getAttribute('position'), count=position.count;
    const next=new Float32Array(count*3), skinIndex=source.getAttribute('skinIndex'), weight=source.getAttribute('skinWeight');
    const world=new T.Vector3(), local=new T.Vector3(), part=new T.Matrix4(), blend=new T.Matrix4();
    for(let i=0;i<count;i++) {
      local.fromBufferAttribute(position,i);next.set([local.x,local.y,local.z],i*3);
      mesh.getVertexPosition(i,world).applyMatrix4(mesh.matrixWorld);
      if(world.y<=above||spare(world)) continue;
      const out=world.clone().sub(centre).divide(radii), far=out.length();
      if(far<=1) continue;
      const goal=centre.clone().add(out.divideScalar(far).multiply(radii));
      // Back through the skinning: the same weighted bone matrices, inverted.
      blend.elements.fill(0);
      for(let k=0;k<4;k++) {
        const w=weight.getComponent(i,k);if(!w) continue;
        const bone=skinIndex.getComponent(i,k);
        part.multiplyMatrices(mesh.skeleton.bones[bone]!.matrixWorld,mesh.skeleton.boneInverses[bone]!);
        part.elements.forEach((v,e)=>{blend.elements[e]!+=v*w;});
      }
      const full=mesh.matrixWorld.clone().multiply(mesh.bindMatrixInverse).multiply(blend).multiply(mesh.bindMatrix);
      goal.applyMatrix4(full.invert());next.set([goal.x,goal.y,goal.z],i*3);
    }
    const geometry=source.clone();geometry.setAttribute('position',new T.BufferAttribute(next,3));mesh.geometry=geometry;
  }
}

/**
 * A patch of the head's own skin lifted a little (stubble, beard, fringe): it follows the skull exactly. Corners outside the
 * patch are moved to its edge height, which gives a straight hairline on a coarse mesh.
 */
function patch(m:Measures,lift:number,use:(mid:T.Vector3)=>boolean,edge:(p:T.Vector3)=>number=p=>p.y) {
  const centre=new T.Vector3(0,m.eyeY,(m.front+m.back)/2), points:number[]=[];
  for(const mesh of m.headMeshes) {
    if((mesh.material as T.Material).name!=='Skin') continue;
    const v=vertices(mesh), index=mesh.geometry.index, count=index?index.count:v.length;
    for(let i=0;i<count;i+=3) {
      const tri=[0,1,2].map(k=>v[index?index.getX(i+k):i+k]!);
      if(!use(tri[0]!.clone().add(tri[1]!).add(tri[2]!).divideScalar(3))) continue;
      for(const p of tri) {const q=p.clone();q.y=edge(q);q.add(q.clone().sub(centre).normalize().multiplyScalar(lift));points.push(q.x,q.y,q.z);}
    }
  }
  if(!points.length) return undefined;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();
  return g;
}
/** Eyebrows of the hollow heads share the hair material; they are never pressed or recoloured with it. */
const browOf=(m:Measures)=>(p:T.Vector3)=>p.z>m.eyeZ-.045&&p.y>m.eyeY&&p.y<m.eyeY+.05&&Math.abs(p.x)<m.rx*.95;
/**
 * Close crop. A head with its own eyebrows has a skull under the hair: the hair goes and a thin layer of the skin takes its
 * place. The other heads are hollow under the hair, so the hair itself is pressed on the skull and takes the stubble colour
 * (its eyebrow triangles stay as they are).
 */
function shave(m:Measures,hairMats:string[],stubble:T.Material) {
  const isBrow=browOf(m);
  const skull=m.headMeshes.some(mesh=>(mesh.material as T.Material).name==='Eyebrows'), cz=(m.front+m.back)/2;
  if(!skull) tuck(m.headMeshes,hairMats,new T.Vector3(0,m.eyeY,cz),new T.Vector3(m.rx*1.035,(m.top-m.eyeY)*1.04,(m.front-m.back)/2*1.04),-Infinity,isBrow);
  for(const mesh of m.headMeshes) {
    if(!hairMats.includes((mesh.material as T.Material).name)) continue;
    if(skull) {mesh.visible=false;continue;}
    const v=vertices(mesh), index=mesh.geometry.index, count=index?index.count:v.length, brows:number[]=[], rest:number[]=[];
    for(let i=0;i<count;i+=3) {
      const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
      const brow=ids.every(id=>isBrow(v[id]!));
      (brow?brows:rest).push(...ids);
    }
    const geometry=mesh.geometry.clone();geometry.setIndex([...brows,...rest]);
    geometry.clearGroups();geometry.addGroup(0,brows.length,0);geometry.addGroup(brows.length,rest.length,1);
    mesh.geometry=geometry;mesh.material=[mesh.material as T.Material,stubble];
  }
  return skull;
}

/** Hair shapes, hats, glasses, beards, bags and accessories: simple shapes fitted to the measured head and torso. */
function dress(root:T.Object3D,m:Measures,look:Record<string,string>,outfit:Outfit,hairCol:T.Color,skinCol:T.Color,owned:{dispose():void}[],hair:{head:string;extra?:string;hairMat:string[];shaved?:boolean}) {
  const bone=(n:string)=>root.getObjectByName(n) as T.Bone|undefined;
  const head=bone('Head'),chest=bone('Chest'),neck=bone('Neck');
  if(!head||!chest||!neck) return {helmet:undefined as T.Object3D|undefined};
  const hips=bone('Hips')??chest;
  const at=(b:T.Object3D)=>b.getWorldPosition(new T.Vector3());
  const neckY=at(neck).y, chestY=at(chest).y, hipsY=at(hips).y;
  const mats=new Map<string,T.Material>();
  const mat=(color:number,rough=.8,flat=false)=>{const key=[color,rough,flat].join();let found=mats.get(key);
    if(!found) {found=new T.MeshStandardMaterial({color,roughness:rough,flatShading:flat,side:T.DoubleSide});mats.set(key,found);owned.push(found);}return found;};
  /** Places a shape given in world space on a bone, so that it follows the animation. */
  const attach=(parent:T.Object3D,geometry:T.BufferGeometry,color:number,rough?:number,flat?:boolean)=>{
    geometry.applyMatrix4(parent.matrixWorld.clone().invert());owned.push(geometry);
    const mesh=new T.Mesh(geometry,mat(color,rough,flat));mesh.castShadow=true;parent.add(mesh);return mesh;
  };
  const put=(parent:T.Object3D,shape:T.BufferGeometry,color:number,p:[number,number,number],scale:[number,number,number]=[1,1,1],rot:[number,number,number]=[0,0,0],rough?:number,flat?:boolean)=>{
    const g=shape.clone().scale(...scale).applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rot))).translate(...p);
    return attach(parent,g,color,rough,flat);
  };
  const tube=(parent:T.Object3D,points:[number,number,number][],radius:number,color:number)=>
    attach(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),24,radius,6),color);
  /** Many copies of one shape as a single mesh: one draw call. */
  const clump=(parent:T.Object3D,shape:T.BufferGeometry,color:number,list:{p:[number,number,number];s:[number,number,number];r:[number,number,number]}[])=>{
    const parts=list.map(({p,s,r})=>shape.clone().scale(...s).applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...r))).translate(...p));
    attach(parent,mergeGeometries(parts)!,color,.9,true);for(const part of parts) part.dispose();
  };
  const sph=new T.SphereGeometry(1,16,12), dome=new T.SphereGeometry(1,20,8,0,Math.PI*2,0,Math.PI/2), cyl=new T.CylinderGeometry(1,1,1,20), cube=new T.BoxGeometry(1,1,1);
  const lump=new T.IcosahedronGeometry(1,0), ring=new T.TorusGeometry(1,.12,8,24);
  const cz=(m.front+m.back)/2, rz=(m.front-m.back)/2, rx=m.rx, crown=m.top-m.eyeY;
  const role=outfit.role;
  const hatted=!!role&&role!=='nurse'||(!role||role==='nurse')&&!!look.hat&&look.hat!=='Yok';
  const hc=hairCol.getHex();
  // Shaved and curly hair sit close to the scalp; under a hat the hair above the brim stays inside it.
  const brimY=m.eyeY+crown*.5;
  if(hair.extra==='curls')
    tuck(m.headMeshes,hair.hairMat,new T.Vector3(0,m.eyeY,cz),new T.Vector3(rx*1.035,crown*1.04,rz*1.04),-Infinity,browOf(m));
  if(hair.shaved&&hair.extra!=='curls') {
    const stubble=mat(skinCol.clone().lerp(hairCol,.9).getHex(),.95,true);
    if(shave(m,hair.hairMat,stubble)) {
      // Forehead hairline high, dropping behind the temples down to the nape.
      const line=(p:T.Vector3)=>m.eyeY+.064-Math.min(.078,Math.max(0,cz+.035-p.z)*1.25);
      const cap=patch(m,.0025,p=>p.y>line(p)-.006,p=>Math.max(p.y,line(p)));
      if(cap) attach(head,cap,skinCol.clone().lerp(hairCol,.9).getHex(),.95,true);
    }
  }
  if(hatted) tuck(m.headMeshes,hair.hairMat,new T.Vector3(0,brimY,cz),new T.Vector3(rx*1.08,(m.top-brimY)*1.18,rz*1.08),brimY-.006);

  if(hair.extra==='bun'&&!hatted) put(head,new T.IcosahedronGeometry(1,1),hc,[0,m.eyeY+crown*.62,m.back-.012],[.052,.048,.048],[0,0,0],.85,true);
  if(hair.extra==='tail') {
    const bit=new T.IcosahedronGeometry(1,1), y=m.eyeY+.03, z=m.back;
    put(head,ring,0xc9533f,[0,y,z-.012],[.02,.02,.08]);
    clump(head,bit,hc,([[-.012,-.03,.038,.044],[-.062,-.048,.043,.056],[-.122,-.05,.035,.052],[-.172,-.042,.022,.038]] as const)
      .map(([dy,dz,r,h])=>({p:[0,y+dy,z+dz],s:[r,h,r*.82],r:[0,0,0]})));
  }
  if(hair.extra==='fringe'&&!hatted) {
    const line=m.eyeY+.047;
    const fringe=patch(m,.012,p=>p.y>line-.006&&p.z>cz+.01&&Math.abs(p.x)<rx*.82,p=>Math.max(p.y,line));
    if(fringe) attach(head,fringe,hc,.85,true);
  }
  if(hair.extra==='curls'&&!hatted) {
    // Many small curls seated on the scalp; the face stays clear.
    const curls:{p:[number,number,number];s:[number,number,number];r:[number,number,number]}[]=[];
    for(let i=0;i<96;i++) {
      const u=(i+.5)/96, y=1-u*1.22, r=Math.sqrt(1-y*y), th=i*2.39996, x=r*Math.cos(th), z=r*Math.sin(th);
      if(z>.3&&y<.62) continue;
      curls.push({p:[x*rx*1.09,m.eyeY+y*crown*1.08,cz+z*rz*1.09],s:[.024,.024,.024],r:[i,i*2,0]});
    }
    clump(head,lump,hc,curls);
  }

  const hat=(color:number,kind:'cap'|'beanie'|'brim'|'helmet',brimColor=color)=>{
    const R:[number,number,number]=[rx*1.14,(m.top-brimY)*1.3,rz*1.14];
    put(head,dome,color,[0,brimY,cz],R,[0,0,0],kind==='helmet'?.4:.8);
    if(kind==='beanie'){put(head,ring,shade(color,.8),[0,brimY+.008,cz],[R[0],R[2],.09],[Math.PI/2,0,0]);put(head,sph,0xe9dcc4,[0,brimY+R[1]+.012,cz],[.022,.022,.022]);}
    else if(kind==='brim') {put(head,cyl,brimColor,[0,brimY,cz],[rx*1.7,.01,rz*1.65]);put(head,cyl,shade(color,.65),[0,brimY+.016,cz],[R[0]*1.015,.022,R[2]*1.015]);}
    else if(kind==='cap') {put(head,new T.CylinderGeometry(1,1,1,20,1,false,-Math.PI/2,Math.PI),shade(color,.8),[0,brimY+.004,cz+R[2]*.82],[rx*.8,.009,.075],[.08,0,0]);put(head,sph,shade(color,.8),[0,brimY+R[1],cz],[.011,.007,.011]);}
    else put(head,cyl,shade(color,.9),[0,brimY,cz],[rx*1.3,.012,rz*1.32]);
  };
  if(role&&['pilot','captain','soldier','guard','police'].includes(role)) hat(ROLE_HAT[role]!,'cap');
  else if(role==='cap') hat(shade(outfit.top,.85),'cap');
  else if(role==='farmer') hat(0xd9b866,'brim',0xd9b866);
  else if(role==='chef') hat(0xf6f4ee,'beanie');
  else if(role==='fire') hat(0xc93a2f,'helmet');
  else if(role==='worker') hat(0xe8b13a,'helmet');
  else if(hatted) {
    if(look.hat==='Bere') hat(0x9c3f4a,'beanie');
    if(look.hat==='Kasket') hat(0x2f5f7c,'cap');
    if(look.hat==='Hasır şapka') hat(0xe2c67e,'brim');
    if(look.hat==='Fötr') hat(0x5a4a3c,'brim');
  }

  if(look.glasses&&look.glasses!=='Yok') {
    const sun=look.glasses==='Güneş', col=sun?0x15181b:0x2a2f34, z=m.eyeZ+.012;
    for(const sx of [-1,1]) {
      put(head,ring,col,[sx*m.eyeX,m.eyeY,z],[.022,.019,.022]);
      if(sun) put(head,cyl,0x15181b,[sx*m.eyeX,m.eyeY,z],[.021,.004,.018],[Math.PI/2,0,0],.3);
      tube(head,[[sx*(m.eyeX+.021),m.eyeY+.004,z],[sx*rx*.98,m.eyeY+.008,m.eyeZ-.02],[sx*rx*1.03,m.eyeY,cz]],.0028,col);
    }
    put(head,cube,col,[0,m.eyeY+.006,z],[m.eyeX*2-.04,.005,.005]);
  }

  const male=look.faceModel==='Erkek';
  const packBeard=male&&hair.head==='Adventurer_Head'&&look.beard!=='Bıyık';
  if(male&&look.beard&&look.beard!=='Yok'&&!packBeard) {
    if(look.beard!=='Bıyık') {
      const full=look.beard==='Sakal';
      // Under the lower lip, climbing towards the ears as sideburns.
      const limit=(p:T.Vector3)=>m.noseY-.022+Math.max(0,Math.abs(p.x)-.032)*1.1;
      const beard=patch(m,full?.01:.0018,p=>p.y<limit(p)&&p.y>m.chinY-.004&&p.z>m.front-.085,p=>Math.min(p.y,limit(p)));
      if(beard) attach(head,beard,full?hc:skinCol.clone().lerp(hairCol,.42).getHex(),.95,true);
    }
    if(look.beard!=='Kirli sakal') {
      const y=m.noseY-.019, z=m.lip+(look.beard==='Sakal'?.013:.004);
      for(const sx of [-1,1]) put(head,sph,hc,[sx*.015,y,z-.004],[.019,.0075,.007],[0,sx*.22,-sx*.14],.9,true);
    }
  }

  if(look.bag==='Sırt çantası') {
    const z=m.chestBack-.06, y=chestY-.03;
    put(chest,new RoundedBoxGeometry(.25,.31,.13,3,.045),0x3f7f78,[0,y,z]);
    put(chest,new RoundedBoxGeometry(.19,.13,.05,2,.02),0x2f625c,[0,y-.07,z-.075]);
    for(const sx of [-1,1]) tube(chest,[[sx*.1,chestY-.1,m.chestBack],[sx*.11,chestY-.07,0],[sx*.095,chestY+.02,m.chestFront-.012],[sx*.085,m.shoulderY-.05,m.upperFront+.008],[sx*.085,m.shoulderY+.012,0],[sx*.085,m.shoulderY-.07,m.chestBack]],.011,0x2f625c);
  }
  if(look.bag==='Omuz çantası') {
    const x=m.hip+.04, y=hipsY+.02;
    put(hips,new RoundedBoxGeometry(.075,.17,.21,2,.025),0x8a5a34,[x,y,-.01]);
    put(hips,new RoundedBoxGeometry(.082,.065,.215,2,.02),0x6b4526,[x,y+.06,-.01]);
    tube(chest,[[x,y+.09,.02],[m.hip*.75,hipsY+.17,m.waistFront+.006],[.015,chestY-.03,m.chestFront+.008],[-.075,m.shoulderY-.04,m.upperFront+.008],[-.1,m.shoulderY+.012,0],[-.08,m.shoulderY-.06,m.chestBack+.01],[x*.55,hipsY+.16,m.chestBack+.02],[x,y+.09,-.05]],.012,0x6b4526);
  }
  const nz=(m.neckFront+m.neckBack)/2, nr=(m.neckFront-m.neckBack)/2;
  if(look.accessory==='Atkı') {
    put(neck,new T.TorusGeometry(1,.34,8,24),0xc9533f,[0,neckY+.022,nz],[m.neckR+.012,nr+.012,.055],[Math.PI/2+.18,0,0]);
    tube(chest,[[.028,neckY+.01,m.neckFront+.016],[.045,m.shoulderY-.07,m.upperFront+.016],[.05,chestY-.01,m.chestFront+.016]],.018,0xc9533f);
  }
  if(look.accessory==='Papyon') {
    const y=neckY-.004, z=Math.max(m.neckFront,m.upperFront-.03)+.016;
    for(const sx of [-1,1]) put(chest,new T.ConeGeometry(1,1,4),0x9c2f3a,[sx*.022,y,z],[.022,.042,.012],[0,0,sx*Math.PI/2]);
    put(chest,sph,0x7f2530,[0,y,z],[.008,.01,.008]);
  }
  if(look.accessory==='Kolye') {
    const low=m.shoulderY-.085, z=m.upperFront+.012;
    for(const sx of [-1,1]) tube(chest,[[sx*(m.neckR+.006),neckY+.025,nz],[sx*.04,neckY-.02,Math.max(m.neckFront,z-.012)+.006],[0,low,z]],.0035,0xd9b447);
    put(chest,sph,0x3f8fae,[0,low-.016,z+.002],[.015,.019,.01],[0,0,0],.3);
  }
  if(look.accessory==='Kulaklık') {
    put(head,new T.TorusGeometry(1,.075,8,24,Math.PI),0x2a2f34,[0,m.eyeY,cz-.01],[rx*1.24,crown+.035,rx*1.2]);
    for(const sx of [-1,1]) {put(head,cyl,0x2a2f34,[sx*rx*1.14,m.eyeY-.005,cz-.01],[.042,.024,.042],[0,0,Math.PI/2]);put(head,cyl,0xe86a4a,[sx*rx*1.27,m.eyeY-.005,cz-.01],[.033,.014,.033],[0,0,Math.PI/2]);}
  }
  // Scooter helmet, shown only while riding.
  const helmet=put(head,sph,0xd9833f,[0,brimY-.01,cz],[rx*1.32,(m.top-brimY)*1.75,rz*1.3],[0,0,0],.3);helmet.visible=false;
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
    // Conversation: the hands take turns gesturing from the hips to the chest, the head nods along.
    case 'talk': case 'social': {
      const right=T.MathUtils.smoothstep(Math.sin(time*1.7),-.1,.7), left=T.MathUtils.smoothstep(Math.sin(time*1.7+2.6),.3,.9);
      return {R:mix([.24,-.66,.06],[.22+.04*swing,-.34,.34],right),L:mix([.24,-.66,.06],[.24,-.4,.3+.03*swing],left),nod:.06*Math.sin(time*2.6)};
    }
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
/** The park's pull-up bar, above the ground the character stands on (district.ts and city/hood.ts draw it there). */
const BAR=2.41;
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
  const outfit:Outfit={top,...extra,bottom:extra.bottom??starter('denim'),shoes:extra.shoes??starter('sneakers')};
  let body:T.Object3D|undefined;
  let mixer:T.AnimationMixer|undefined, actions:Record<string,T.AnimationAction>={}, current:string|undefined, last=0;
  const owned:{dispose():void}[]=[];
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
    body=root;
    root.updateMatrixWorld(true);
    const height=(n:string)=>root.getObjectByName(n)?.getWorldPosition(new T.Vector3()).y??0;
    const sizes=measure(root,hair.head,height('Head'),height('Neck'),height('Chest'),height('Hips'));
    const packed=sizes.headMeshes.map(mesh=>mesh.geometry);
    helmet=dress(root,sizes,look,outfit,trueHair,skin,owned,hair).helmet;
    sizes.headMeshes.forEach((mesh,i)=>{if(mesh.geometry!==packed[i]) owned.push(mesh.geometry);});
    // §29 draw call budget: body, outfit and hair parts become one skinned mesh; the blinking eyes stay apart.
    owned.push(...mergeSkinned(root,m=>m===eyeMat));
    for(const n of ['Hips','Chest','Head','Neck','UpperArmL','UpperArmR','LowerArmL','LowerArmR','WristL','WristR']) {const b=root.getObjectByName(n);if(b) bones[n]=b;}
    handR=bones.WristR;chestB=bones.Chest;
    group.add(root);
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
      // Sport is pull-ups: both hands stay on the bar and the body rises until the chin is over it.
      if(pose==='sport'&&!riding&&body) {
        const up=T.MathUtils.smoothstep(Math.sin(time*2.4),-.7,.7);
        const upper=bones.UpperArmR,lower=bones.LowerArmR,wrist=bones.WristR;
        if(upper&&lower&&wrist) {
          const shoulder=upper.getWorldPosition(V()), elbow=lower.getWorldPosition(V()), arm=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist.getWorldPosition(V()));
          const bar=group.getWorldPosition(V()).y+BAR, wanted=bar-arm*(.95-.65*up);
          body.position.set(0,Math.max(0,wanted-shoulder.y)/size.y*blend,-.13);
          body.updateWorldMatrix(true,true);
          for(const side of ['R','L'] as const) {
            const u=bones['UpperArm'+side], l=bones['LowerArm'+side], h=bones['Wrist'+side];if(!u||!l||!h) continue;
            const sign=signOf(u), grip=group.localToWorld(new T.Vector3(sign*.3,BAR/group.scale.y,0));
            keep(u);keep(l);
            reach(u,l,h,grip,offset([1,-.6,.35],sign),blend);
          }
        }
      }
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
