// Writes docs/design/UNITY_MAPPING.md: which approved model the exported world uses and which it does not (yet).
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url).pathname, U=root+'apps/unity-client/Assets/', W=U+'StreamingAssets/World/';
const json=f=>JSON.parse(readFileSync(f,'utf8')), have=d=>new Set(readdirSync(U+'Resources/'+d).filter(f=>f.endsWith('.fbx')).map(f=>f.slice(0,-4)));
const models=new Set([...have('WorldArt'),...have('Vehicles')]), used=new Map(), boxes=new Map(), flats=new Map();
const add=(m,k)=>m.set(k,(m.get(k)??0)+1), use=a=>{if(a&&models.has(a)) add(used,a);return models.has(a);};
for(const f of readdirSync(W+'hoods').filter(f=>f.endsWith('.json'))) {
  const h=json(W+'hoods/'+f);
  for(const c of h.chunks) {for(const d of c.decor) use(d.art);for(const i of c.items) if(i.kind!=='road'&&!['district:building:market','district:building:site'].includes(i.id)&&!use(i.art)) add(i.h>.01?boxes:flats,i.kind);}
  for(const c of h.traffic.cars) use('vh_'+c.kind);
}
for(const f of readdirSync(W+'rooms').filter(f=>f.endsWith('.json'))) {const r=json(W+'rooms/'+f);for(const s of r.solids) use(s?.art);for(const e of r.extra) use(e.art);}
const list=m=>[...m].sort().map(([k,n])=>`\`${k}\` ×${n}`).join(', ')||'yok', idle=[...models].filter(m=>!used.has(m)).sort();
writeFileSync(root+'docs/design/UNITY_MAPPING.md',`# Katalog – Unity eşleşmesi

Bu dosya \`node tools/design-review/mapping.mjs\` ile üretilir; elle düzenlenmez. Modeli dışa aktarılan oyun verisindeki \`art\` alanı seçer (\`tools/world-exporter/dressing.mjs\`). Çarpışma alanları ve koordinatlar değişmez.

- Unity'deki model: ${models.size}. Dünya verisinde kullanılan: ${used.size}.
- Çınar Market cephesi ayrı bir modeldir (\`BuildMarket\`), şantiye tek bina yerine onaylı şantiye ekipmanıyla kurulur.

## Dünya verisinde henüz yeri olmayan onaylı modeller (${idle.length})
${idle.map(i=>`\`${i}\``).join(', ')||'yok'}

Sürülebilir araçlar listede görünse de kullanılıyor olabilir: sunucudaki araç durumundan (\`CityView\`) ayrıca çizilirler.

## Onaylı tasarımı olmadığı için kutu kalan nesneler
${list(boxes)}

## Düz renkli zemin alanları (onaylı modeli yok)
${list(flats)}

## Kullanılan modeller
${list(used)}
`);
console.log(models.size,used.size,idle.join(' '));console.log('flats',[...flats.keys()].join(' '));
