import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Photo-scanned street furniture (CC0, Poly Haven), reduced by .local/polyhaven for the browser.
 * Every kind is drawn as instanced meshes, so a whole street of lamps costs one draw call per material.
 */
const urls=import.meta.glob('./models/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const url=(name:string)=>urls[`./models/${name}.glb`];

type Spec={file:string;mesh?:number;scale?:number;turn?:number;shadow?:boolean};
export const photoKinds={
  lamp:{file:'street_lamp_01',turn:Math.PI/2},
  bench:{file:'painted_wooden_bench',scale:1.15},
  bin:{file:'metal_trash_can',mesh:0},
  hydrant:{file:'fire_hydrant',mesh:0},
  utility:{file:'utility_box_01'},
  bag:{file:'trashbag'},
  box:{file:'cardboard_box_01'},
  planter:{file:'planter_box_01',scale:1.4},
  barrier:{file:'concrete_road_barrier'},
  manhole:{file:'water_manhole_cover',shadow:false},
  picnic:{file:'wooden_picnic_table'},
  covered:{file:'covered_car'},
  shrubs:{file:'shrub_02'},
} satisfies Record<string,Spec>;
export type PhotoKind=keyof typeof photoKinds;
export type PhotoPlacement={kind:PhotoKind;matrix:T.Matrix4};

const glass=new Set<T.MeshStandardMaterial>();let night=0;
/** Called by the scene with the same night amount as the world material. */
export function setPhotoNight(value:number) {if(value===night) return;night=value;for(const m of glass) m.emissiveIntensity=value*1.6;}
type Part={geometry:T.BufferGeometry;material:T.Material};
const loader=new GLTFLoader();
const loaded=new Map<string,Promise<Part[]>>();
/** The meshes of one kind, baked into model space with their feet on y = 0 and centred on the spot. */
function parts(spec:Spec) {
  const key=spec.file+'|'+(spec.mesh??'all');
  let p=loaded.get(key);
  if(!p) loaded.set(key,p=loader.loadAsync(url(spec.file)).then(gltf=>{
    gltf.scene.updateMatrixWorld(true);
    const meshes:T.Mesh[]=[];gltf.scene.traverse(n=>{if((n as T.Mesh).isMesh) meshes.push(n as T.Mesh);});
    const chosen=spec.mesh===undefined?meshes:[meshes[spec.mesh]];
    const box=new T.Box3();for(const m of chosen) box.expandByObject(m);
    const centre=new T.Vector3((box.min.x+box.max.x)/2,box.min.y,(box.min.z+box.max.z)/2);
    const fix=new T.Matrix4().makeRotationY(spec.turn??0).scale(new T.Vector3().setScalar(spec.scale??1)).multiply(new T.Matrix4().makeTranslation(-centre.x,-centre.y,-centre.z));
    return chosen.map(m=>{
      const geometry=m.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(fix,m.matrixWorld));
      const material=m.material as T.MeshStandardMaterial;material.envMapIntensity=.55;
      // Lamp glass lights up at night.
      if(/glass/.test(material.name)&&spec.file.includes('lamp')) {material.emissive.set(0xffd9a0);material.emissiveIntensity=night*1.6;glass.add(material);}
      return {geometry,material};
    });
  }));
  return p;
}

/** A group that fills itself with the placed furniture once the models arrive. */
export function photoProps(list:PhotoPlacement[],castShadow=true) {
  const group=new T.Group();group.name='photo-props';
  const byKind=new Map<PhotoKind,T.Matrix4[]>();
  for(const p of list) {let l=byKind.get(p.kind);if(!l) byKind.set(p.kind,l=[]);l.push(p.matrix);}
  for(const [kind,matrices] of byKind) {
    const spec:Spec=photoKinds[kind];
    parts(spec).then(list=>{
      for(const {geometry,material} of list) {
        const mesh=new T.InstancedMesh(geometry,material,matrices.length);
        matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
        mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
        mesh.castShadow=castShadow&&spec.shadow!==false;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
        group.add(mesh);
      }
    }).catch(()=>{});
  }
  return group;
}
