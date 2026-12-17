// V2.1 World Exporter: turns the game's world data (packages/world-system) into versioned JSON for the Unity importer.
// Usage: node --experimental-strip-types tools/world-exporter/export-world.mjs [--check]
// Hierarchy: World > Country > City > Hood > Chunk > (Parcel) > Building > (Interior). Country/Parcel/Interior are not in the
// source data yet; the manifest says so explicitly instead of inventing them.
import {mkdirSync,readFileSync,writeFileSync,existsSync,rmSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {hoodDecor,itemArt,roomDressing} from './dressing.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const W=await import(resolve(root,'packages/world-system/src/index.ts'));
const C=await import(resolve(root,'packages/game-config/src/index.ts'));
const outDir=resolve(root,'apps/unity-client/Assets/StreamingAssets/World');
const CHUNK=20;           // metres per chunk side
const SCHEMA=1;
const r=n=>Math.round(n*1000)/1000;
const chunkId=(hood,x,z)=>`${hood}/c${Math.floor(x/CHUNK)}_${Math.floor(z/CHUNK)}`;

function rectOf(o) {return {x:r(o.x),z:r(o.z),w:r(o.w),d:r(o.d)};}
function hoodItems(id) {
  const items=[];
  const add=(kind,o,extra={})=>items.push({id:`${id}:${kind}:${r(o.x)},${r(o.z)}`,kind,...rectOf(o),h:r(o.h??0),face:o.face??0,...extra,...itemArt({kind,room:o.room})});
  if(id==='district') {
    for(const b of W.buildings) items.push({id:`district:building:${b.id}`,kind:b.kind??'building',...rectOf(b),h:r(b.h),face:b.face,name:b.name,...itemArt({kind:b.kind??'building',key:b.id})});
    for(const rd of W.roads) add('road',{x:rd.x,z:rd.z,w:rd.along==='x'?rd.length:rd.width,d:rd.along==='x'?rd.width:rd.length,h:0});
    add('lake',W.lake); for(const f of W.fields) add('field',f); add('park',W.park);
    const trees=W.trees.map(t=>({kind:'tree',x:r(t.x),z:r(t.z)}));
    return {items,trees};
  }
  const h=W.hood(id);
  for(const it of h.items) add(it.kind,it,{...(it.name?{name:it.name}:{}),seed:it.seed});
  for(const rd of h.roads) add('road',{x:rd.x,z:rd.z,w:rd.along==='x'?rd.length:rd.width,d:rd.along==='x'?rd.width:rd.length,h:0});
  return {items,trees:h.trees.map(t=>({kind:'tree',x:r(t.x),z:r(t.z)}))};
}

const hoods=W.specs.map(s=>s.id);
const files=new Map();
const manifest={schema:SCHEMA,world:'life',source:'packages/world-system',generatedFrom:'world data, not hand-edited',
  coordinates:{handedness:'right',up:'y',ground:'x,z',unit:'metre',faceCodes:'0 south(+z) 1 east(+x) 2 north(-z) 3 west(-x)',
    unityConversion:'unity.x=-x, unity.z=z (see Coordinates.cs)'},
  chunkSize:CHUNK,
  hierarchy:{country:'not in source data yet (F1-07)',parcel:'not in source data yet: building plots live in the database',interior:'separate room zones, not exported here'},
  hoods:[]};
for(const id of hoods) {
  const spec=W.specOf[id]; const {items,trees}=hoodItems(id);
  const chunks={};
  for(const it of items) (chunks[chunkId(id,it.x,it.z)]??={id:chunkId(id,it.x,it.z),items:[],trees:[],decor:[]}).items.push(it);
  for(const t of trees) (chunks[chunkId(id,t.x,t.z)]??={id:chunkId(id,t.x,t.z),items:[],trees:[],decor:[]}).trees.push(t);
  for(const d of hoodDecor(W,id)) (chunks[chunkId(id,d.x,d.z)]??={id:chunkId(id,d.x,d.z),items:[],trees:[],decor:[]}).decor.push(d);
  const origin=W.offsetOf(id);
  const sim=W.trafficSim(id==='district'?undefined:W.hood(id));
  const traffic={streets:sim.streets.map(({along,x,z,from,to,lane,openFrom,openTo,width})=>({along,x,z,from,to,lane,openFrom,openTo,width})),lights:sim.junctions.length>0,
    junctions:sim.crossings,cars:sim.cars.map(({kind,color,half,road,dir,at,max,seed})=>({kind,color,half,road,dir,at,max,seed}))};
  const hood={schema:SCHEMA,id:`hood:${id}`,name:spec.name,theme:spec.theme,ground:spec.ground??'grass',growth:Boolean(spec.growth),
    origin:{x:origin.x,z:origin.z},extent:id==='district'?{x:50,z:42}:W.hoodEdge,sea:Boolean(spec.sea),traffic,chunks:Object.values(chunks).sort((a,b)=>a.id<b.id?-1:1)};
  files.set(`hoods/${id}.json`,JSON.stringify(hood,null,1));
  manifest.hoods.push({id:`hood:${id}`,file:`hoods/${id}.json`,name:spec.name,origin:hood.origin,chunks:hood.chunks.length,items:items.length,trees:trees.length});
}
// Rooms (shops, offices, work places, homes): one small file each. Half-extents come from `edges`, furniture and walls from `solid`.
manifest.rooms=[];
const wallRects=new Set();
for(const home of W.homeZones) for(const wl of W.homePlans[home].walls) wallRects.add(`${home}:${wl.x},${wl.z}`);
for(const id of Object.keys(W.portals)) {
  const edge=W.edges[id], portal=W.portals[id], work=W.workRooms?.[id];
  const dress=roomDressing(W,id);
  if(dress.solids.length!==W.solid[id].length) throw new Error(`${id}: ${dress.solids.length} models for ${W.solid[id].length} pieces of furniture`);
  const solids=W.solid[id].map((b,i)=>({...rectOf(b),...(dress.solids[i]??{}),kind:wallRects.has(`${id}:${b.x},${b.z}`)?'wall':'furniture'}));
  const room={schema:SCHEMA,id:`room:${id}`,name:work?.name??id,look:work?.look??(W.isHome(id)?'home':'room'),outdoor:Boolean(work?.outdoor),
    home:W.isHome(id),host:portal.host,edge:{x:r(edge.x),z:r(edge.z)},inside:{x:r(portal.inside.x),z:r(portal.inside.z)},spawn:{x:r(portal.spawn.x),z:r(portal.spawn.z)},solids,extra:dress.extra};
  files.set(`rooms/${id}.json`,JSON.stringify(room,null,1));
  manifest.rooms.push({id:`room:${id}`,file:`rooms/${id}.json`,name:room.name,home:room.home,solids:solids.length});
}
manifest.hierarchy.interior='rooms/<id>.json: floor extent, furniture and walls (boxes); each piece names its catalogue model (art), see dressing.mjs';
// Game numbers the client must share with the server (movement speeds, vehicle sizes): exported, never copied by hand.
// Public entrances only. Private home doors require a property id and access checks.
const interactions=hoods.flatMap(zone=>[
  ...W.doorsOf(zone).filter(d=>!W.isHome(d.room)).map(({room,at})=>({
    zone,action:'enter',target:room,...at,reach:W.travelRules.portalReach,
    name:W.workRooms[room]?.name??W.buildings.find(b=>b.id===room)?.name??'İçeri'
  })),
  ...W.garagesOf(zone).map(g=>({zone,action:'garage',target:g.id,...g.stand,reach:C.driveRules.garageReach,name:g.name}))
]);
for(const [zone,p] of Object.entries(W.portals)) {
  interactions.push({zone,action:'exit',target:zone,...p.inside,reach:W.travelRules.portalReach,name:'Dışarı'});
}
files.set('config.json',JSON.stringify({schema:SCHEMA,interactions,boardReach:C.driveRules.boardReach,
  rentals:C.rentalModels.map(id=>({id,name:C.driveModels[id].name,feeMinor:C.driveModels[id].feeMinor})),
  walkSpeed:C.rules.walkSpeed,runSpeed:C.rules.runSpeed,phrases:C.cityChatRules.phrases,shelves:C.marketShelves.map(({id,name,sku})=>({id,name,sku})),
  products:C.marketProducts.map(({sku,name,priceMinor})=>({sku,name,priceMinor})),tickSeconds:C.movementRules.tickSeconds,maxTicksPerMessage:C.movementRules.maxTicksPerMessage,
  vehicles:Object.entries(C.driveModels).map(([id,m])=>({id,name:m.name,length:m.length,width:m.width,max:m.max,color:m.color,open:Boolean(m.open)}))},null,1));
// Where the shared traffic stands at a few moments; the Unity copy of the rules is compared with it in the Play Mode tests.
const traces=['district','n_liman','n_karacam','n_kuleler'].map(id=>{
  const sim=W.trafficSim(id==='district'?undefined:W.hood(id));
  return {id,moments:[1800000030.5,1800000400.25,1800000899].map(time=>{const alpha=sim.runTo(time);return {time,alpha,places:sim.cur.map(({x,z})=>({x,z}))};})};
});
files.set('../../Tests/PlayMode/traffic-trace.json',JSON.stringify({traces}));
files.set('manifest.json',JSON.stringify(manifest,null,1));

if(process.argv.includes('--check')) {
  for(const [name,text] of files) {
    const p=resolve(outDir,name);
    if(!existsSync(p)||readFileSync(p,'utf8')!==text) {console.error(`World export is stale (${name}): run tools/world-exporter/export-world.mjs`);process.exit(1);}
  }
  console.log('World export is up to date');
} else {
  // Preserve Unity's stable asset identifiers when refreshing the export.
  for(const folder of ['hoods','rooms']) {
    const dir=resolve(outDir,folder);
    if(!existsSync(dir)) continue;
    for(const file of readdirSync(dir)) {
      if(file.endsWith('.json')&&!files.has(folder+'/'+file)) rmSync(resolve(dir,file));
    }
  }
  for(const [name,text] of files) {const p=resolve(outDir,name);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,text);}
  console.log(`exported ${hoods.length} hoods, ${manifest.hoods.reduce((n,h)=>n+h.items,0)} items, ${manifest.rooms.length} rooms`);
}
