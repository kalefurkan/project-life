// Dış paket incelemesi: her GLB/GLTF için sınır kutusu (m), üçgen, malzeme, doku sayısı.
// Kullanım: node inspect-pack.mjs <klasör> [çıktı.json]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/core';
import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2]; const out = process.argv[3];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const files = fs.readdirSync(dir).filter(f => /\.(glb|gltf)$/i.test(f)).sort();
const rows = [];
for (const f of files) {
  const doc = await io.read(path.join(dir, f));
  const root = doc.getRoot(); const scene = root.getDefaultScene() || root.listScenes()[0];
  const b = getBounds(scene); const size = b.max.map((v, i) => +(v - b.min[i]).toFixed(3));
  let tris = 0;
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const idx = p.getIndices(); const pos = p.getAttribute('POSITION');
    tris += (idx ? idx.getCount() : pos.getCount()) / 3;
  }
  rows.push({ file: f, size, minY: +b.min[1].toFixed(3), tris: Math.round(tris),
    materials: root.listMaterials().length, textures: root.listTextures().length,
    anims: root.listAnimations().map(a => a.getName()), skins: root.listSkins().length });
}
if (out) fs.writeFileSync(out, JSON.stringify(rows, null, 1));
console.log(rows.length + ' dosya');
for (const r of rows) console.log(`${r.file.padEnd(40)} ${r.size.join(' x ').padEnd(24)} tri ${String(r.tris).padStart(6)} mat ${r.materials} tex ${r.textures}${r.anims.length ? ' anim ' + r.anims.length : ''}`);
