import * as T from 'three';
import {humanData} from './human-body-data';
import atlasA from './textures/human-atlas-a.webp';
import atlasB from './textures/human-atlas-b.webp';

/**
 * Realistic people from the CC0 MakeHuman base mesh: female and male bodies, fitted hair and clothes, already weighted
 * to the game skeleton (see .local/makehuman/build-game.mjs). Everything uses two shared atlases: A (skin, clothes,
 * eyes; opaque) and B (hair, brows, lashes; cut-out). Colours (skin tone, hair, clothes) come from vertex colours.
 */
export type Sex='female'|'male';
type Data=typeof humanData;
const decode=<A extends Int16Array|Uint16Array|Uint8Array>(Kind:{new(b:ArrayBuffer):A},text:string)=>{const bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0));return new Kind(bytes.buffer);};
const memo=<V>(f:(k:string)=>V)=>{const m=new Map<string,V>();return (k:string)=>{let v=m.get(k);if(v===undefined) {v=f(k);m.set(k,v);}return v;};};

export const bones=['root','hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','legL','shinL','footL','legR','shinR','footR'] as const;
export type Bone=typeof bones[number];
export const sexInfo=(sex:Sex)=>humanData.sexes[sex] as Data['sexes']['female'];
export const joints=(sex:Sex)=>sexInfo(sex).joints as unknown as Record<Bone,[number,number,number]>;

export type Mesh={position:Float32Array;uv:Float32Array;index:Uint16Array;bone:Uint8Array;weight:Uint8Array;count:number};
const pos=(text:string)=>Float32Array.from(decode(Int16Array,text),x=>x/1e4);
const uv=(text:string)=>Float32Array.from(decode(Uint16Array,text),x=>x/65535);
const body=memo(sex=>{
  const s=sexInfo(sex as Sex), b=humanData.body, u=uv(b.uv);
  if(sex==='male') for(let i=0;i<u.length;i+=2) u[i]+=.5;
  return {position:pos(s.pos),uv:u,index:decode(Uint16Array,b.idx),bone:decode(Uint8Array,s.bone),weight:decode(Uint8Array,s.weight),count:b.count,
    src:decode(Uint16Array,b.src),beard:decode(Uint8Array,s.beard)};
});
export const bodyMesh=(sex:Sex)=>body(sex);
type PartName=keyof Data['parts'];
const part=memo(key=>{
  const [name,sex,iris]=key.split('|') as [PartName,Sex,string];
  const p=humanData.parts[name] as unknown as {atlas:'A'|'B';count:number;idx:string;del:string;uv?:string;uvIris?:Record<string,string>;lower?:string;pos:Record<Sex,string>;bone:Record<Sex,string>;weight:Record<Sex,string>};
  return {atlas:p.atlas,position:pos(p.pos[sex]),uv:uv(p.uv??p.uvIris![iris]??Object.values(p.uvIris!)[0]),index:decode(Uint16Array,p.idx),bone:decode(Uint8Array,p.bone[sex]),weight:decode(Uint8Array,p.weight[sex]),
    count:p.count,hide:decode(Uint16Array,p.del),lower:p.lower?decode(Uint8Array,p.lower):undefined};
});
export const partMesh=(name:PartName,sex:Sex,iris='')=>part(`${name}|${sex}|${iris}`);

/** Hair styles of the creation screen; every one has its own cut for her and for him. */
export const hairCut:Record<string,Record<Sex,PartName|null>>={
  'Tıraşlı':{female:'short04',male:'short04'},'Kısa':{female:'short03',male:'short02'},'Dalgalı':{female:'faydaen_hair_1',male:'culturalibre_hair_06'},
  'Uzun':{female:'long01',male:'ponytail01'},'Kâkül':{female:'toigo_curled_under_bob_with_bangs',male:'short03'},'Kıvırcık':{female:'afro01',male:'afro01'},
  'Topuz':{female:'braid01',male:'braid01'},'At kuyruğu':{female:'ponytail01',male:'ponytail01'},
};
export const skinRef=(sex:Sex)=>{const [r,g,b]=humanData.skinRef[sex];return new T.Color().setRGB(r/255,g/255,b/255,T.SRGBColorSpace);};
/** Grey levels the atlas was normalised to (sRGB bytes), so a vertex colour of goal/grey gives the goal colour. */
export const grey={hair:150,cloth:185,shoe:150};
/** A plain white patch of atlas A for untextured gear. */
export const whiteUV:[number,number]=[2024/2048,1-2024/2048];

const loader=new T.TextureLoader();
const waits:Promise<unknown>[]=[];
const texture=(url:string)=>{let t!:T.Texture;waits.push(new Promise(ok=>{t=loader.load(url,ok,undefined,ok);}));t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
let shared:{a:T.Texture;b:T.Texture}|undefined;
export const atlases=()=>shared??={a:texture(atlasA),b:texture(atlasB)};
/** Resolves once both atlases have loaded (or failed), for screenshots and portraits. */
export const humanReady=()=>{atlases();return Promise.all(waits);};
