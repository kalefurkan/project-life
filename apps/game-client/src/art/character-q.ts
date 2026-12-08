import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {UniformRole} from '@life/game-config';
import maleUrl from '../../../../assets/optimized/characters/qt_char_male.glb?url';
import femaleUrl from '../../../../assets/optimized/characters/qt_char_female.glb?url';
import hairMap from '../../../../tools/asset-pipeline/characters/hair-map.json';
import {hairs,irises,skins} from './look';

/**
 * Stylised low-poly people (Quaternius Modular Men/Women, CC0) behind `?chars=new`. One GLB per sex holds the
 * skeleton, every head and outfit part and the clips (pack + UAL retargets, see tools/asset-pipeline/characters).
 * Each person clones it, shows one head and one outfit, recolours its own copies of the materials and plays clips.
 */
export const newChars=typeof location!=='undefined'&&new URLSearchParams(location.search).get('chars')==='new';

type Sex='male'|'female';
type Motion={speed?:number;riding?:boolean;carrying?:boolean;pose?:string;prop?:string;blink?:boolean};
type Outfit={top:number;bottom?:number;shoes?:number;role?:UniformRole};

const loaded:Partial<Record<Sex,GLTF>>={};
let waiting:Promise<void>|undefined;
export const qtReady=()=>waiting??=(async()=>{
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
  idle:'Idle',walk:'Walk',run:'Run',wave:'Wave',talk:'U_Idle_Talking_Loop',social:'U_Idle_Talking_Loop',
  rest:'U_Sitting_Idle_Loop',ride:'U_Driving_Loop',steer:'U_Driving_Loop',work:'Interact',hammer:'U_Fixing_Kneeling',
  pick:'U_PickUp_Table',stock:'U_PickUp_Table',sport:'U_Dance_Loop',type:'U_Sitting_Talking_Loop',read:'U_Sitting_Idle_Loop',
};

export function qtPerson(top:number,look:Record<string,string>,extra:Omit<Outfit,'top'>&{age?:number}={}) {
  const group=new T.Group(), sex:Sex=look.faceModel==='Erkek'?'male':'female';
  const outfit:Outfit={top,...extra};
  let mixer:T.AnimationMixer|undefined, actions:Record<string,T.AnimationAction>={}, current:string|undefined, last=0;
  const owned:T.Material[]=[];
  let headBone:T.Object3D|undefined;
  const wide=look.build==='İnce'?.92:look.build==='Geniş'?1.12:1, tall=look.height==='Kısa'?.94:look.height==='Uzun'?1.06:1;
  group.scale.set(wide,tall,wide);
  const mount=()=>{
    const src=loaded[sex];if(!src||mixer) return;
    const root=cloneSkinned(src.scene);
    const set=roleSet(sex,outfit.role), cols=sets[sex][set]??{};
    const hair=(hairMap as any)[sex][look.hair??'Kısa']??(hairMap as any)[sex]['Kısa'];
    const skin=new T.Color(skins[look.skin]??skins.Buğday!), hairCol=new T.Color(hairs[look.hairColor]??hairs.Kahve!);
    if(hair.shaved) hairCol.copy(skin).multiplyScalar(.72);
    const eye=new T.Color(irises[look.eyes]??irises.Kahverengi!);
    const recolour=new Map<T.Material,T.Material>();
    const paint=(m:T.MeshStandardMaterial)=>{
      let c=recolour.get(m) as T.MeshStandardMaterial|undefined;if(c) return c;
      c=m.clone();owned.push(c);recolour.set(m,c);
      const n=m.name;
      if(n==='Skin') c.color.copy(skin);
      else if(n==='Skin_Darker') c.color.copy(skin).multiplyScalar(.85);
      else if(n==='Eyebrows'||hair.hairMat.includes(n)) c.color.copy(hairCol);
      else if(n==='Eye') c.color.copy(eye);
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
      headBone.scale.set(f[0]!*a,f[1]!,f[2]!*a);
    }
    group.add(root);
    mixer=new T.AnimationMixer(root);
    for(const clip of src.animations) actions[clip.name]=mixer.clipAction(clip);
  };
  let lastMotion:Motion={};
  if(loaded[sex]) mount(); else void qtReady().then(()=>{mount();api.animate(last+.5,lastMotion);});
  const play=(name:string)=>{
    const next=actions[name]??actions.Idle;if(!next||current===name) return;
    const prev=current?actions[current]:undefined;current=name;
    next.reset().play();
    if(prev) next.crossFadeFrom(prev,.25,false);
  };
  const api={group,mesh:group as unknown as T.SkinnedMesh,
    dispose(){group.removeFromParent();mixer?.stopAllAction();for(const m of owned) m.dispose();},
    animate(time:number,motion:Motion={}) {
      lastMotion=motion;
      if(!mixer) {mount();if(!mixer) {last=time;return;}}
      const dt=Math.min(.1,Math.max(0,time-last));last=time;
      const {speed=0,riding=false,pose='none'}=motion;
      const key=riding?'ride':speed>5?'run':speed>.3?'walk':pose==='none'?'idle':pose;
      play(CLIP[key]??'Idle');
      mixer.update(dt);
    }};
  return api;
}
