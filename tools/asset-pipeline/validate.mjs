// Khronos glTF-Validator over every optimised GLB, plus the Project Life budget checks from PERFORMANCE_BUDGET.md.
// Exit code 1 on any validator error or budget breach. Writes assets/registry/validation.json.
import validator from 'gltf-validator';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder} from 'meshoptimizer';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname,relative,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const dir=resolve(root,'assets/optimized');
// triangle budgets for LOD0 per category and profile (PERFORMANCE_BUDGET.md)
export const budget={
  // low raised for the chosen Kenney kits (10 Dec 2026): their meshes are small files, simplifying them broke silhouettes.
  buildings:{web:6000,mobile:6000,low:4500}, vehicles:{web:3000,mobile:3000,low:2700}, characters:{web:8000,mobile:8000,low:8000},
  furniture:{web:2500,mobile:2500,low:1200}, electronics:{web:800,mobile:800,low:400}, nature:{web:1500,mobile:1500,low:800},
  roads:{web:2000,mobile:2000,low:1000}, 'street-props':{web:800,mobile:800,low:400},
};
const sizeBudgetKB={web:400,mobile:250,low:150};
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):e.name.endsWith('.glb')?[join(d,e.name)]:[]);
const report=[];let bad=0;
for(const file of walk(dir)) {
  const rel=relative(dir,file), [profile,category]=rel.split('/');
  const bytes=readFileSync(file);
  const v=await validator.validateBytes(new Uint8Array(bytes),{maxIssues:20});
  const doc=await io.read(file);
  // LOD0 triangles: meshes whose node name has no _LOD suffix
  let tris=0;
  for(const node of doc.getRoot().listNodes()) {
    const mesh=node.getMesh();if(!mesh||/_LOD\d/.test(node.getName())) continue;
    for(const prim of mesh.listPrimitives()) {const idx=prim.getIndices(),pos=prim.getAttribute('POSITION');tris+=(idx?idx.getCount():pos.getCount())/3;}
  }
  const limit=budget[category]?.[profile], kb=bytes.length/1024;
  const issues=[];
  if(v.issues.numErrors) issues.push(`${v.issues.numErrors} validator errors`);
  if(limit&&tris>limit) issues.push(`triangles ${tris} > ${limit}`);
  if(kb>sizeBudgetKB[profile]) issues.push(`size ${kb.toFixed(0)} KB > ${sizeBudgetKB[profile]} KB`);
  if(issues.length) bad++;
  report.push({file:rel,profile,category,triangles:Math.round(tris),kb:Math.round(kb),errors:v.issues.numErrors,warnings:v.issues.numWarnings,ok:!issues.length,issues});
  console.log(`${issues.length?'FAIL':'ok  '} ${rel.padEnd(44)} ${String(Math.round(tris)).padStart(6)} tris ${kb.toFixed(0).padStart(5)} KB ${issues.join('; ')}`);
}
mkdirSync(resolve(root,'assets/registry'),{recursive:true});
writeFileSync(resolve(root,'assets/registry/validation.json'),JSON.stringify(report,null,2)+'\n');
process.exit(bad?1:0);
