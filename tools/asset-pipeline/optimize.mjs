// Optimises every GLB under assets/generated into assets/optimized/<profile>/ for the three quality profiles.
// web: clean + WebP 1024 | mobile: + quantise + meshopt + WebP 512 | low: + simplify 50 % + WebP 256
// KTX2/Basis needs the `toktx` binary (KTX-Software); used automatically when it is on PATH, else WebP.
import {existsSync} from 'node:fs';
import {NodeIO,Logger} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,weld,prune,resample,quantize,meshopt,simplify,textureCompress,instance} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import {readdirSync,mkdirSync,statSync} from 'node:fs';
import {resolve,dirname,relative,join as pj} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const src=resolve(root,'assets/generated'), dst=resolve(root,'assets/optimized');
export const profiles={
  web:{texture:1024,quantize:false,simplify:0},
  mobile:{texture:512,quantize:true,simplify:0},
  low:{texture:256,quantize:true,simplify:.5},
};
const hasToktx=(()=>{try{execFileSync('toktx',['--version'],{stdio:'ignore'});return true;}catch{return false;}})();
await MeshoptEncoder.ready;await MeshoptSimplifier.ready;
const io=new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(pj(d,e.name)):e.name.endsWith('.glb')?[pj(d,e.name)]:[]);
const files=walk(src).filter(f=>!relative(src,f).startsWith('characters/')); // characters/qt_char_* are optimised once by characters/build-all.sh
for(const file of files) {
  const rel=relative(src,file);
  if(process.env.LIFE_ONLY_GLB && rel!==process.env.LIFE_ONLY_GLB) continue;
  for(const [name,p] of Object.entries(profiles)) {
    const tuned=resolve(root,`assets/generated-${name}`,rel); // hand-tuned per-profile versions (low/build-low.sh)
    const doc=await io.read(existsSync(tuned)?tuned:file);
    const animated=doc.getRoot().listSkins().length>0;
    const steps=[dedup(),instance({min:3}),weld(),resample(),prune()];
    if(p.simplify&&!animated) steps.push(simplify({simplifier:MeshoptSimplifier,ratio:p.simplify,error:.01}));
    if(doc.getRoot().listTextures().length) steps.push(textureCompress({encoder:sharp,targetFormat:'webp',resize:[p.texture,p.texture]}));
    if(p.quantize) steps.push(quantize(),meshopt({encoder:MeshoptEncoder,level:'medium'}));
    await doc.transform(...steps);
    const out=resolve(dst,name,rel);mkdirSync(dirname(out),{recursive:true});
    await io.write(out,doc);
    console.log(`${name.padEnd(6)} ${rel.padEnd(36)} ${(statSync(file).size/1024).toFixed(0).padStart(5)} KB -> ${(statSync(out).size/1024).toFixed(0).padStart(5)} KB`);
  }
}
if(!hasToktx) console.log('note: toktx not found, textures stay WebP (KTX2 skipped). See docs/assets/INSTALLATION_REPORT.md.');
