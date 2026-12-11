import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {mergeByClass,type Part} from './merge';
import {separateCoplanar} from './coplanar';

/**
 * Photo-scanned street furniture (CC0, Poly Haven), reduced by .local/polyhaven for the browser.
 * Every kind is drawn as instanced meshes, so a whole street of lamps costs one draw call per material.
 */
const urls=import.meta.glob('./models/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
// Phase 3 nature and street furniture set (tools/generators/city-nature.py), optimised for mobile.
const setUrls=import.meta.glob('../../../../assets/optimized/mobile/{nature,crossings,vehicles-q,interiors,workrooms}/{nt,sf,cx,vh,in,wk}_*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const url=(name:string)=>urls[`./models/${name}.glb`]??Object.entries(setUrls).find(([p])=>p.endsWith(`/${name}.glb`))?.[1];
/** Interior furniture of the set (tools/generators/city-interior.py); `in_paint` is the room theme's colour. */
export const interiorKinds=['gondola_a','gondola_b','gondola_c','checkout_a','checkout_b','checkout_c','fridge_a','fridge_b','produce','baskets','trolley','deli','drinks','bread_rack','barber_chair_a','barber_chair_b','barber_chair_c','station_a','station_b','station_c','wait_a','wait_b','product_stand','wash','barber_pole','desk_a','desk_b','desk_c','office_chair_a','office_chair_b','low_cab_a','low_cab_b','filing','printer','sofa_a','sofa_b','cooler','coffee_table','bed_a','bed_b','bed_c','nightstand','wardrobe_a','wardrobe_b','kitchen_a','kitchen_b','work_desk','class_desk_a','class_desk_b','school_chair_a','school_chair_b','teacher_desk','bookshelf','plant_a','plant_b','plant_c','floor_lamp_a','floor_lamp_b'] as const;
/** Work-room equipment (tools/generators/city-work.py), one per piece the server places. */
export const workKinds=['table','counter','desk','computer','shelf','sink','stove','coffee','pastry','parcels','van','bed','luggage','keys','gate','safe','meeting','lift','tyres','panel','bench','pipes','saw','paint','weld','hvac','sewing','press','conveyor','crates','forklift','dough','oven','materials','mixer','wall','formwork','plans','rebar','excavator','crane','drawing','server','lectern','podium','court','lab','pharmacy','wash','bus','train','signal','track','plane','ship','boat','containers','field','seedlings','tractor','animals','lamp','seam','cart','timber','tools','planter','radio','flag','course','map','hose','ladder','ballot','booth','posters'] as const;
/** Vehicle kinds of the set (tools/generators/city-vehicle.py); their `vh_paint` is repainted per car. */
export const vehicleKinds=['car','hatch','suv','sports','cabrio','electric','limo','taxi','police','ambulance','van','minibus','bus','camper','pickup','jeep','truck','tanker','mixer','garbage','fire','tractor','motorbike','scooter'] as const;
/** Tree kinds of the set; the game picks one per tree from the neighbourhood's woods. */
export const treeKinds=['nt_broad_a','nt_broad_b','nt_broad_c','nt_autumn','nt_autumn_red','nt_pine_a','nt_pine_b','nt_poplar','nt_birch','nt_palm','nt_fruit'] as const;

type Spec={file:string;mesh?:number;scale?:number;turn?:number;shadow?:boolean};
export const photoKinds={
  lamp:{file:'sf_lamp',turn:Math.PI/2},bench:{file:'sf_bench'},bin:{file:'sf_bin'},hydrant:{file:'sf_hydrant'},
  ...Object.fromEntries(treeKinds.map(k=>[k,{file:k}])) as Record<typeof treeKinds[number],Spec>,
  cx_tunnel:{file:'cx_tunnel'},cx_bridge:{file:'cx_bridge'},cx_viaduct:{file:'cx_viaduct'},cx_gantry:{file:'cx_gantry'},
  ...Object.fromEntries(workKinds.map(k=>['wk_'+k,{file:'wk_'+k}])) as Record<`wk_${typeof workKinds[number]}`,Spec>,
  ...Object.fromEntries(interiorKinds.map(k=>['in_'+k,{file:'in_'+k}])) as Record<`in_${typeof interiorKinds[number]}`,Spec>,
  ...Object.fromEntries(vehicleKinds.map(k=>['vh_'+k,{file:'vh_'+k}])) as Record<`vh_${typeof vehicleKinds[number]}`,Spec>,
  nt_bush:{file:'nt_bush'},nt_bush_flower:{file:'nt_bush_flower'},nt_rock_a:{file:'nt_rock_a'},nt_rock_b:{file:'nt_rock_b'},
  utility:{file:'utility_box_01'},
  bag:{file:'trashbag'},
  box:{file:'cardboard_box_01'},
  barrier:{file:'concrete_road_barrier'},
  manhole:{file:'water_manhole_cover',shadow:false},
  picnic:{file:'wooden_picnic_table'},
  covered:{file:'covered_car'},
  shrubs:{file:'shrub_02'},
} satisfies Record<string,Spec>;
export type PhotoKind=keyof typeof photoKinds;
export type PhotoPlacement={kind:PhotoKind;matrix:T.Matrix4;color?:number};

const glass=new Set<T.MeshStandardMaterial>();let night=0;
/** Called by the scene with the same night amount as the world material. */
export function setPhotoNight(value:number) {if(value===night) return;night=value;for(const m of glass) m.emissiveIntensity=value*1.6;}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const loaded=new Map<string,Promise<Part[]>>();
/** The meshes of one kind, baked into model space with their feet on y = 0 and centred on the spot. */
function parts(spec:Spec) {
  const key=spec.file+'|'+(spec.mesh??'all');
  let p=loaded.get(key);
  if(!p) loaded.set(key,p=loader.loadAsync(url(spec.file)).then(gltf=>{
    separateCoplanar(gltf.scene);
    const meshes:T.Mesh[]=[];gltf.scene.traverse(n=>{if((n as T.Mesh).isMesh) meshes.push(n as T.Mesh);});
    const chosen=spec.mesh===undefined?meshes:[meshes[spec.mesh]];
    const box=new T.Box3();for(const m of chosen) box.expandByObject(m);
    const centre=new T.Vector3((box.min.x+box.max.x)/2,box.min.y,(box.min.z+box.max.z)/2);
    const fix=new T.Matrix4().makeRotationY(spec.turn??0).scale(new T.Vector3().setScalar(spec.scale??1)).multiply(new T.Matrix4().makeTranslation(-centre.x,-centre.y,-centre.z));
    const raw:Part[]=chosen.map(m=>{
      // Optimised models store quantised (normalised integer) attributes; bake into floats before moving them.
      const geometry=m.geometry.clone();
      for(const name of Object.keys(geometry.attributes)) {
        const a=geometry.getAttribute(name) as T.BufferAttribute;
        if(a.array instanceof Float32Array) continue;
        const f=new Float32Array(a.count*a.itemSize);
        for(let i=0;i<a.count;i++) for(let c=0;c<a.itemSize;c++) f[i*a.itemSize+c]=a.getComponent(i,c);
        geometry.setAttribute(name,new T.BufferAttribute(f,a.itemSize));
      }
      geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(fix,m.matrixWorld));
      const material=m.material as T.MeshStandardMaterial;material.envMapIntensity=.55;
      // Lamp glass lights up at night.
      if(/glass/.test(material.name)&&spec.file.includes('lamp')) {material.emissive.set(0xffd9a0);material.emissiveIntensity=night*1.6;glass.add(material);}
      return {geometry,material};
    });
    // Painted bodies and lamp glass stay apart: they are changed per use and at night.
    return mergeByClass(raw,m=>/_paint$/.test(m.name)||glass.has(m as T.MeshStandardMaterial));
  }));
  return p;
}

const paints=new Map<number,T.MeshStandardMaterial>();
const paintOf=(base:T.MeshStandardMaterial,color:number)=>{let m=paints.get(color);if(!m) {m=base.clone();m.color.setHex(color).convertSRGBToLinear();paints.set(color,m);}return m;};
/** A group that fills itself with the placed furniture once the models arrive. */
export function photoProps(list:PhotoPlacement[],castShadow=true) {
  const group=new T.Group();group.name='photo-props';
  const byKind=new Map<string,{kind:PhotoKind;color?:number;matrices:T.Matrix4[]}>();
  for(const p of list) {const key=p.kind+'|'+(p.color??'');let l=byKind.get(key);if(!l) byKind.set(key,l={kind:p.kind,color:p.color,matrices:[]});l.matrices.push(p.matrix);}
  // §29 draw call budget: everything that only differs in colour is merged into one static mesh per material class for
  // the whole group (shadow casters and the rest apart); painted bodies and lamp glass stay instanced, they change per use.
  void Promise.all([...byKind.values()].map(async entry=>({...entry,list:await parts(photoKinds[entry.kind]).catch(()=>[] as Part[])}))).then(kinds=>{
    const pools:Record<'cast'|'flat',Part[]>={cast:[],flat:[]};
    for(const {kind,color,matrices,list} of kinds) {
      const spec:Spec=photoKinds[kind], shadow=castShadow&&spec.shadow!==false;
      for(const {geometry,material:base} of list) {
        if(base.name==='merged') {for(const m of matrices) pools[shadow?'cast':'flat'].push({geometry:geometry.clone().applyMatrix4(m),material:base});continue;}
        // A painted vehicle gets its own copy of the body paint.
        const material=color!==undefined&&/_paint$/.test(base.name)?paintOf(base as T.MeshStandardMaterial,color):base;
        const mesh=new T.InstancedMesh(geometry,material,matrices.length);
        matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
        mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
        mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
        group.add(mesh);
      }
    }
    for(const [kind,pool] of Object.entries(pools)) {
      const merged=mergeByClass(pool), kept=new Set(merged.map(p=>p.geometry));
      for(const {geometry,material} of merged) {
        const mesh=new T.Mesh(geometry,material);mesh.castShadow=kind==='cast';mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;group.add(mesh);
      }
      for(const {geometry} of pool) if(!kept.has(geometry)) geometry.dispose();
    }
  }).catch(()=>{});
  return group;
}
