// Dış paketten seçili modelleri oyun ölçeğine/eksenine getirip assets/generated/<kategori>/<önek>_<id>.glb olarak yazar
// ve assets/licenses/<paket>.json lisans kaydını oluşturur. Ham paketler .local/packs altında kalır (Git dışı).
// Kullanım: node import-pack.mjs packs/<seçim>.json
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {getBounds} from '@gltf-transform/core';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const sel=JSON.parse(readFileSync(process.argv[2],'utf8'));
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const yaw=d=>{const h=d*Math.PI/360;return [0,Math.sin(h),0,Math.cos(h)];};
for(const it of sel.items) {
  const doc=await io.read(resolve(root,sel.dir,it.file));
  const r=doc.getRoot(), scene=r.getDefaultScene()||r.listScenes()[0];
  const s=it.scale??sel.scale, wrap=doc.createNode(it.id).setScale([s,s,s]).setRotation(yaw(it.yaw??sel.yaw??0));
  for(const n of scene.listChildren()){scene.removeChild(n);wrap.addChild(n);}
  scene.addChild(wrap);
  const b=getBounds(scene); // taban-merkez pivot
  wrap.setTranslation([-(b.min[0]+b.max[0])/2,-b.min[1],-(b.min[2]+b.max[2])/2]);
  const out=resolve(root,'assets/generated',it.category,`${sel.prefix}_${it.id}.glb`);
  mkdirSync(dirname(out),{recursive:true});await io.write(out,doc);
  writeFileSync(out.replace(/\.glb$/,'.json'),JSON.stringify({id:`${sel.prefix}_${it.id}`,category:it.category,source:sel.pack,sourceFile:it.file,scale:s,license:sel.license.id,author:sel.license.author},null,1));
  const nb=getBounds(scene);console.log(`${sel.prefix}_${it.id}`.padEnd(30),nb.max.map((v,i)=>(v-nb.min[i]).toFixed(2)).join(' x '));
}
mkdirSync(resolve(root,'assets/licenses'),{recursive:true});
writeFileSync(resolve(root,`assets/licenses/${sel.pack}.json`),JSON.stringify({pack:sel.pack,...sel.license,checked:'2026-12-07',items:sel.items.map(i=>i.file)},null,1));
