// Finds z-fighting in set models: faces of different parts that lie in the same plane and overlap.
// Usage: node --experimental-strip-types tools/asset-pipeline/checks/coplanar.mjs [--fixed] <glb...>
// Prints one line per model with problems; --fixed first applies the game's load-time fix (src/art/coplanar.ts).
import fs from 'node:fs';
import {createRequire} from 'node:module';
// three lives in the game client's packages.
const client=createRequire(new URL('../../../apps/game-client/package.json',import.meta.url));
const from=id=>import(client.resolve(id));
const T=await from('three');
const {GLTFLoader}=await from('three/examples/jsm/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await from('three/examples/jsm/libs/meshopt_decoder.module.js');

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const parse=file=>new Promise((ok,no)=>{const b=fs.readFileSync(file);loader.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,no);});

/** Triangles with world positions and their material, grouped by plane. */
function triangles(scene) {
  scene.updateMatrixWorld(true);
  const out=[];
  scene.traverse(m=>{
    if(!m.isMesh) return;
    const g=m.geometry, p=g.attributes.position, idx=g.index, count=idx?idx.count:p.count, mats=[].concat(m.material);
    const groups=g.groups.length?g.groups:[{start:0,count,materialIndex:0}];
    const v=i=>new T.Vector3().fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(m.matrixWorld);
    for(const gr of groups) for(let i=gr.start;i<gr.start+gr.count;i+=3) {
      const a=v(i),b=v(i+1),c=v(i+2), n=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a));
      const area=n.length()/2;if(area<1e-6) continue;n.normalize();
      out.push({a,b,c,n,d:n.dot(a),area,mat:(mats[gr.materialIndex]??mats[0]).name,mesh:m.id});
    }
  });
  return out;
}
/** 2D overlap of two coplanar triangles (separating axis on the plane). */
function overlap(t,u) {
  const n=t.n, ax=Math.abs(n.x)>.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0), e1=ax.clone().cross(n).normalize(), e2=n.clone().cross(e1);
  const P=tri=>[tri.a,tri.b,tri.c].map(q=>[q.dot(e1),q.dot(e2)]);
  const A=P(t),B=P(u);
  for(const poly of [A,B]) for(let i=0;i<3;i++) {
    const [x1,y1]=poly[i],[x2,y2]=poly[(i+1)%3], nx=y1-y2, ny=x2-x1;
    const pa=A.map(([x,y])=>x*nx+y*ny), pb=B.map(([x,y])=>x*nx+y*ny);
    const len=Math.hypot(nx,ny)||1;
    if(Math.min(...pa)>=Math.max(...pb)-1e-4*len||Math.min(...pb)>=Math.max(...pa)-1e-4*len) return false;
  }
  return true;
}
const args=process.argv.slice(2), fixed=args.includes('--fixed');
const fix=fixed?(await import(new URL('../../../apps/game-client/src/art/coplanar.ts',import.meta.url).href)).separateCoplanar:undefined;
for(const file of args.filter(a=>a!=='--fixed')) {
  const gltf=await parse(file);
  if(fix) fix(gltf.scene);
  const tris=triangles(gltf.scene), byPlane=new Map();
  for(const t of tris) {
    // Same facing only: opposite faces touching back to back are fine.
    const key=[t.n.x,t.n.y,t.n.z].map(x=>Math.round(x*200)).join(',')+'|'+Math.round(t.d*2000);
    (byPlane.get(key)??byPlane.set(key,[]).get(key)).push(t);
  }
  const pairs=new Map();
  for(const list of byPlane.values()) {
    if(list.length<2) continue;
    for(let i=0;i<list.length;i++) for(let j=i+1;j<list.length;j++) {
      const t=list[i],u=list[j];
      if(t.mat===u.mat) continue;
      if(overlap(t,u)) {const k=[t.mat,u.mat].sort().join(' / ');pairs.set(k,(pairs.get(k)??0)+1);if(process.env.DEBUG) console.log(t.mat,u.mat,t.n.toArray().map(x=>x.toFixed(2)).join(','),t.d.toFixed(4),u.d.toFixed(4),t.area.toFixed(3),u.area.toFixed(3));}
    }
  }
  if(pairs.size) console.log(file.split('/').pop(),[...pairs].map(([k,n])=>`${k} (${n})`).join('; '));
}
