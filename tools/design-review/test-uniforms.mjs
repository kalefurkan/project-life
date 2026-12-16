import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const source=readFileSync('packages/game-config/src/professions.ts','utf8').split('export const uniforms:')[1].split('};')[0];
const rows=[...source.matchAll(/(\w+):\{name:'([^']+)',top:0x(\w+),bottom:0x(\w+),shoes:0x(\w+)(?:,role:'(\w+)')?\}/g)];
const names=JSON.parse(readFileSync(new URL('./uniform-names.json',import.meta.url)));
const gallery=JSON.parse(readFileSync('docs/design/uniforms/index.json'));
assert.equal(rows.length,gallery.length);
for(const [,id,label,top,bottom,,role] of rows){
 const key='job_'+id;
 assert.equal(names[key],label);
 const {path,size,warnings}=gallery.find(m=>m.id===key);
 assert.equal(warnings,0,key);
 assert(size[1]>1.7 && size[1]<2.15,key);
 const bytes=readFileSync(path);
 const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 const hat=gltf.nodes.some(n=>n.name==='Preview_Hat_'+id);
 assert.equal(hat,!!role&&!['office','nurse'].includes(role),key);
 // A COLOR_0 multiplier can silently override a Blender socket during export.
 for(const m of gltf.materials){
  if(!['Suit.001','LightBlue','Orange'].includes(m.name))continue;
  const swatch=m.pbrMetallicRoughness.baseColorFactor.slice(0,3);
  for(let i=0;i<3;i++){
   const c=parseInt(bottom.slice(i*2,i*2+2),16)/255;
   assert(Math.abs(swatch[i]-((c+.055)/1.055)**2.4)<.001,key);
  }
 }
}
console.log(rows.length,'uniforms matched to profession definitions');
