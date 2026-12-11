import * as T from 'three';

/**
 * Many set models put a detail flat on a surface of the same plane: a paint strip on a shelf top, a window on a wall,
 * a sign on a facade. Two faces in one plane fight in the depth buffer and flicker as the camera turns (z-fighting).
 * When a model is loaded, every such pair is pulled apart: of the parts that share a plane, the larger one stays and
 * each smaller one is lifted a few millimetres along the face normal, so the detail always sits in front.
 * `tools/asset-pipeline/checks/coplanar.mjs` finds the same faces in the GLB files.
 */
const lift=.004;

type Face={mesh:T.Mesh;part:string;verts:number[];area:number;flat:[number,number][]};
const v=new T.Vector3(), a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3(), n=new T.Vector3();

/** Quantised (normalised integer) attributes become plain floats so vertices can be moved. */
function floats(g:T.BufferGeometry) {
  for(const name of ['position','normal'] as const) {
    const attr=g.getAttribute(name) as T.BufferAttribute|undefined;
    if(!attr||attr.array instanceof Float32Array) continue;
    const f=new Float32Array(attr.count*attr.itemSize);
    for(let i=0;i<attr.count;i++) for(let k=0;k<attr.itemSize;k++) f[i*attr.itemSize+k]=attr.getComponent(i,k);
    g.setAttribute(name,new T.BufferAttribute(f,attr.itemSize));
  }
}

/** Triangles in the same plane overlap when no edge of either one separates them (with a small tolerance). */
function overlaps(p:[number,number][],q:[number,number][]) {
  for(const poly of [p,q]) for(let i=0;i<3;i++) {
    const [x1,y1]=poly[i]!,[x2,y2]=poly[(i+1)%3]!, nx=y1-y2, ny=x2-x1, len=Math.hypot(nx,ny)||1, eps=1e-4*len;
    let pMin=Infinity,pMax=-Infinity,qMin=Infinity,qMax=-Infinity;
    for(const [x,y] of p) {const d=x*nx+y*ny;pMin=Math.min(pMin,d);pMax=Math.max(pMax,d);}
    for(const [x,y] of q) {const d=x*nx+y*ny;qMin=Math.min(qMin,d);qMax=Math.max(qMax,d);}
    if(pMin>=qMax-eps||qMin>=pMax-eps) return false;
  }
  return true;
}

export function separateCoplanar(root:T.Object3D) {
  root.updateMatrixWorld(true);
  const meshes:T.Mesh[]=[];
  root.traverse(o=>{if((o as T.Mesh).isMesh) meshes.push(o as T.Mesh);});
  const planes=new Map<string,Face[]>();
  for(const mesh of meshes) {
    // Meshes may share one geometry; each gets its own before anything moves.
    mesh.geometry=mesh.geometry.clone();floats(mesh.geometry);
    const g=mesh.geometry, p=g.getAttribute('position'), col=g.getAttribute('color'), idx=g.index, count=idx?idx.count:p.count;
    for(let i=0;i<count;i+=3) {
      const ids=[0,1,2].map(k=>idx?idx.getX(i+k):i+k);
      a.fromBufferAttribute(p,ids[0]!).applyMatrix4(mesh.matrixWorld);b.fromBufferAttribute(p,ids[1]!).applyMatrix4(mesh.matrixWorld);c.fromBufferAttribute(p,ids[2]!).applyMatrix4(mesh.matrixWorld);
      n.subVectors(b,a).cross(v.subVectors(c,a));
      const area=n.length()/2;if(area<1e-6) continue;n.normalize();
      const key=`${Math.round(n.x*200)},${Math.round(n.y*200)},${Math.round(n.z*200)}|${Math.round(n.dot(a)*500)}`;
      const e1=(Math.abs(n.x)>.9?v.set(0,1,0):v.set(1,0,0)).clone().cross(n).normalize(), e2=n.clone().cross(e1);
      const flat=[a,b,c].map(q=>[q.dot(e1),q.dot(e2)] as [number,number]);
      let list=planes.get(key);if(!list) planes.set(key,list=[]);
      // A mesh painted with vertex colours holds several parts; each colour counts as its own part.
      // Baked ambient occlusion only darkens a colour, so the hue (colour over its brightest channel) names the part.
      const rgb=col?[0,1,2].map(k=>col.getComponent(ids[0]!,k)):null, top=rgb?Math.max(...rgb,1e-3):1;
      const part=rgb?`${mesh.id}|${rgb.map(x=>Math.round(x/top*16)).join(',')}`:`${mesh.id}`;
      list.push({mesh,part,verts:ids,area,flat});
    }
  }
  const moved=new Set<T.Mesh>();
  for(const [key,faces] of planes) {
    if(faces.length<2) continue;
    const byPart=new Map<string,Face[]>();
    for(const f of faces) {let l=byPart.get(f.part);if(!l) byPart.set(f.part,l=[]);l.push(f);}
    if(byPart.size<2) continue;
    // Largest surface first; each later part that overlaps one before it moves one step further out.
    const order=[...byPart].map(([part,list])=>({part,mesh:list[0]!.mesh,list,area:list.reduce((s,f)=>s+f.area,0)})).sort((x,y)=>y.area-x.area);
    const steps=new Map<string,number>([[order[0]!.part,0]]);
    for(let i=1;i<order.length;i++) {
      const part=order[i]!;let step=0;
      for(let j=0;j<i;j++) {
        const under=order[j]!;
        if(part.list.some(f=>under.list.some(u=>overlaps(f.flat,u.flat)))) step=Math.max(step,steps.get(under.part)!+1);
      }
      steps.set(part.part,step);
      if(!step) continue;
      moved.add(part.mesh);
      const [nx,ny,nz]=key.split('|')[0]!.split(',').map(Number);
      // Vertices are moved once all planes are known.
      for(const f of part.list) for(const id of f.verts) pending.push({mesh:part.mesh,id,normal:new T.Vector3(nx!,ny!,nz!).normalize(),step});
    }
  }
  let count=0;
  const seen=new Set<string>();
  for(const {mesh,id,normal,step} of pending.splice(0)) {
    const tag=`${mesh.id}|${id}|${normal.x.toFixed(2)},${normal.y.toFixed(2)},${normal.z.toFixed(2)}`;
    if(seen.has(tag)) continue;seen.add(tag);
    const p=mesh.geometry.getAttribute('position') as T.BufferAttribute;
    // The world-space lift, brought back into the mesh's own space.
    const inverse=new T.Matrix4().copy(mesh.matrixWorld).invert();
    v.fromBufferAttribute(p,id).applyMatrix4(mesh.matrixWorld).addScaledVector(normal,lift*step).applyMatrix4(inverse);
    p.setXYZ(id,v.x,v.y,v.z);count++;
  }
  for(const mesh of moved) {mesh.geometry.getAttribute('position').needsUpdate=true;mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();}
  return count;
}
const pending:{mesh:T.Mesh;id:number;normal:T.Vector3;step:number}[]=[];
