// Builds assets/registry/registry.json from generated assets (+ their .json sidecars) and assets/licenses/*.json
// for downloaded ones. Detects duplicates by SHA-256 of the source GLB. Keeps manual fields (qualityStatus, tags)
// from the previous registry so reviews are not lost.
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,dirname,relative,join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder} from 'meshoptimizer';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const gen=resolve(root,'assets/generated'), out=resolve(root,'assets/registry/registry.json');
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const previous=existsSync(out)?Object.fromEntries(JSON.parse(readFileSync(out,'utf8')).assets.map(a=>[a.assetId,a])):{};
const walk=d=>existsSync(d)?readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):e.name.endsWith('.glb')?[join(d,e.name)]:[]):[];
const validation=existsSync(resolve(root,'assets/registry/validation.json'))?JSON.parse(readFileSync(resolve(root,'assets/registry/validation.json'),'utf8')):[];
const today=new Date().toISOString().slice(0,10);
const assets=[], byHash=new Map(), duplicates=[];
for(const file of walk(gen)) {
  const rel=relative(gen,file), id=basename(file,'.glb'), [category]=rel.split('/');
  const bytes=readFileSync(file), hash=createHash('sha256').update(bytes).digest('hex');
  if(byHash.has(hash)) duplicates.push([id,byHash.get(hash)]); else byHash.set(hash,id);
  const side=file.replace(/\.glb$/,'.json'), meta=existsSync(side)?JSON.parse(readFileSync(side,'utf8')):{};
  const lic=resolve(root,'assets/licenses',id+'.json'), license=existsSync(lic)?JSON.parse(readFileSync(lic,'utf8')):null;
  const doc=await io.read(file), r=doc.getRoot();
  const textures=r.listTextures().map(t=>t.getSize()).filter(Boolean);
  const nodes=r.listNodes().map(n=>n.getName());
  const runtime=['web','mobile','low'].map(p=>`assets/optimized/${p}/${rel}`).filter(p=>existsSync(resolve(root,p)));
  const checks=validation.filter(v=>v.file.endsWith(rel));
  const old=previous[id]??{};
  assets.push({
    assetId:id, name:old.name??id.replaceAll('_',' '), category, subcategory:meta.generator?.split('.')[1]??meta.params?.use??meta.params?.class??null,
    sourceUrl:license?.sourceUrl??null, author:license?.author??'Project Life (generated)',
    license:license?.license??'Project Life original (generated in Blender)', licenseEvidence:license?.licenseEvidence??`tools/generators (${meta.generator??'unknown'}) params ${JSON.stringify(meta.params??{})}`,
    commercialUse:license?.commercialUse??true, attributionRequired:license?.attributionRequired??false, acquiredOn:license?.acquiredOn??old.acquiredOn??today,
    sourceFile:existsSync(resolve(root,'assets/source',rel.replace(/\.glb$/,'.blend')))?`assets/source/${rel.replace(/\.glb$/,'.blend')}`:null,
    runtimeFile:runtime, thumbnail:existsSync(resolve(root,'assets/previews',id+'.png'))?`assets/previews/${id}.png`:null,
    triangleCount:meta.triangles??null, textureResolution:textures.length?Math.max(...textures.flat()):0, fileSize:statSync(file).size,
    lodLevels:meta.lodLevels??1+nodes.filter(n=>/_LOD\d/.test(n)).length, collisionMesh:meta.size?{type:'box',size:meta.size.map(v=>+v.toFixed(3))}:null,
    animationClips:r.listAnimations().map(a=>a.getName()), qualityStatus:old.qualityStatus??meta.qualityStatus??(checks.length&&checks.every(c=>c.ok)?'validated':'draft'),
    version:(old.hash&&old.hash!==hash?(old.version??1)+1:(old.version??1)), hash, tags:old.tags??[category,...(meta.params?.segment?[meta.params.segment]:[])],
  });
}
mkdirSync(dirname(out),{recursive:true});
writeFileSync(out,JSON.stringify({generatedAt:today,count:assets.length,duplicates,assets},null,2)+'\n');
console.log(`registry: ${assets.length} assets, ${duplicates.length} duplicates`);
for(const [a,b] of duplicates) console.log(`duplicate: ${a} == ${b}`);
