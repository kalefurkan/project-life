import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * §29 draw call budget. A set model arrives as one mesh per material (wall, trim, frame, leaves, bark…), each a draw call
 * and another one for the shadow. Parts whose materials differ only in colour become one: the colour moves into the vertex
 * colour (multiplied with the ambient occlusion baked there) and a single white material draws them all.
 */
export type Part={geometry:T.BufferGeometry;material:T.Material};

// Roughness and metalness differences are too small to see at the city camera's distance; transparency, light and the
// face side are not, so only those keep parts apart.
const classOf=(m:T.MeshStandardMaterial)=>[m.type,m.emissive.getHex(),m.emissiveIntensity,m.transparent,m.opacity,m.side].join('|');

/** Plain float position, normal and colour (material colour × baked shade); other attributes are not needed without maps. */
function baked(part:Part) {
  const src=part.geometry, m=part.material as T.MeshStandardMaterial, count=src.getAttribute('position').count, g=new T.BufferGeometry();
  for(const name of ['position','normal'] as const) {
    const a=src.getAttribute(name), f=new Float32Array(count*3);
    for(let i=0;i<count;i++) {f[i*3]=a.getX(i);f[i*3+1]=a.getY(i);f[i*3+2]=a.getZ(i);}
    g.setAttribute(name,new T.BufferAttribute(f,3));
  }
  const shade=src.getAttribute('color'), c=new Float32Array(count*3);
  for(let i=0;i<count;i++) {
    c[i*3]=m.color.r*(shade?shade.getX(i):1);c[i*3+1]=m.color.g*(shade?shade.getY(i):1);c[i*3+2]=m.color.b*(shade?shade.getZ(i):1);
  }
  g.setAttribute('color',new T.BufferAttribute(c,3));
  if(src.index) g.setIndex(Array.from(src.index.array as ArrayLike<number>));
  return g;
}

/** Merges parts by material class. `keep` names materials that must stay apart (painted per use, lit at night, textured). */
export function mergeByClass(list:readonly Part[],keep:(m:T.Material)=>boolean=()=>false):Part[] {
  const out:Part[]=[], groups=new Map<string,{material:T.MeshStandardMaterial;geometries:T.BufferGeometry[]}>();
  for(const part of list) {
    const m=part.material as T.MeshStandardMaterial;
    if(!m.isMeshStandardMaterial||m.map||keep(m)) {out.push(part);continue;}
    const key=classOf(m);let group=groups.get(key);
    if(!group) {
      const material=m.clone();material.color.set(0xffffff);material.vertexColors=true;material.name='merged';material.needsUpdate=true;
      groups.set(key,group={material,geometries:[]});
    }
    group.geometries.push(baked(part));
  }
  for(const {material,geometries} of groups.values()) {
    const indexed=geometries.every(g=>g.index);
    const ready=indexed?geometries:geometries.map(g=>g.index?g.toNonIndexed():g);
    const geometry=ready.length===1?ready[0]!:mergeGeometries(ready);
    if(geometry) {geometry.computeBoundingBox();geometry.computeBoundingSphere();out.push({geometry,material});}
  }
  return out;
}

/**
 * The same for a skinned character: the visible body, outfit and hair parts share one skeleton, so they can become one
 * skinned mesh per material class. `keep` names materials changed while playing (the eyes blink by colour).
 * Parts with another bind matrix or a different skeleton are left as they are.
 */
export function mergeSkinned(root:T.Object3D,keep:(m:T.Material)=>boolean):T.Material[] {
  const meshes:T.SkinnedMesh[]=[];
  root.traverse(o=>{const s=o as T.SkinnedMesh;if(s.isSkinnedMesh&&s.visible) meshes.push(s);});
  const first=meshes[0];if(!first||meshes.length<2) return [];
  const bones=first.skeleton.bones;
  const same=(s:T.SkinnedMesh)=>s.bindMatrix.equals(first.bindMatrix)&&s.skeleton.bones.length===bones.length&&s.skeleton.bones.every((b,i)=>b===bones[i]);
  const groups=new Map<string,{material:T.MeshStandardMaterial;geometries:T.BufferGeometry[]}>(), used=new Set<T.SkinnedMesh>();
  // Quantised parts store positions in their own unit box; the scale back to metres sits in each part's inverse bind
  // matrices. Each part is brought into the first part's space: M = first⁻¹ · own, the same for every bone.
  const into=(mesh:T.SkinnedMesh)=>{
    const m=first.skeleton.boneInverses[0]!.clone().invert().multiply(mesh.skeleton.boneInverses[0]!);
    for(let b=1;b<Math.min(4,bones.length);b++) {
      const other=first.skeleton.boneInverses[b]!.clone().invert().multiply(mesh.skeleton.boneInverses[b]!);
      if(!other.elements.every((v,i)=>Math.abs(v-m.elements[i]!)<1e-4)) return undefined;
    }
    return m;
  };
  for(const mesh of meshes) {
    if(!same(mesh)) continue;
    const toFirst=into(mesh);if(!toFirst) continue;
    const list=[mesh.material].flat() as T.MeshStandardMaterial[], src=mesh.geometry, index=src.index;
    const ranges=src.groups.length?src.groups:[{start:0,count:index?index.count:src.getAttribute('position').count,materialIndex:0}];
    if(list.some(m=>!m.isMeshStandardMaterial||m.map||keep(m))) continue;
    for(const range of ranges) {
      const m=list[range.materialIndex??0]!;if(!m.visible) continue;
      const ids:number[]=[];for(let i=range.start;i<range.start+range.count;i++) ids.push(index?index.getX(i):i);
      // A part of its own: the corners it uses, in order, with plain float or integer attributes.
      const remap=new Map<number,number>(), order:number[]=[];
      for(const id of ids) if(!remap.has(id)) {remap.set(id,order.length);order.push(id);}
      const g=new T.BufferGeometry(), n=order.length;
      const take=(name:string,size:number,Kind:Float32ArrayConstructor|Uint16ArrayConstructor)=>{
        const a=src.getAttribute(name);if(!a) return;const f=new Kind(n*size);
        order.forEach((id,i)=>{for(let c=0;c<size;c++) f[i*size+c]=a.getComponent(id,c);});
        g.setAttribute(name,new T.BufferAttribute(f,size));
      };
      take('position',3,Float32Array);take('normal',3,Float32Array);take('skinIndex',4,Uint16Array);take('skinWeight',4,Float32Array);
      const shade=src.getAttribute('color'), col=new Float32Array(n*3);
      order.forEach((id,i)=>{col[i*3]=m.color.r*(shade?shade.getX(id):1);col[i*3+1]=m.color.g*(shade?shade.getY(id):1);col[i*3+2]=m.color.b*(shade?shade.getZ(id):1);});
      g.setAttribute('color',new T.BufferAttribute(col,3));
      g.setIndex(ids.map(id=>remap.get(id)!));
      g.applyMatrix4(toFirst);
      const key=classOf(m);let group=groups.get(key);
      if(!group) {const material=m.clone();material.color.set(0xffffff);material.vertexColors=true;material.name='merged';material.needsUpdate=true;groups.set(key,group={material,geometries:[]});}
      group.geometries.push(g);
    }
    used.add(mesh);
  }
  if(used.size<2) return [];
  const parent=first.parent!, made:T.Material[]=[];
  for(const {material,geometries} of groups.values()) {
    const geometry=mergeGeometries(geometries);if(!geometry) continue;
    for(const g of geometries) g.dispose();
    const mesh=new T.SkinnedMesh(geometry,material);
    mesh.bind(first.skeleton,first.bindMatrix);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.name='body';
    parent.add(mesh);made.push(material);
  }
  for(const mesh of used) mesh.removeFromParent();
  return made;
}
