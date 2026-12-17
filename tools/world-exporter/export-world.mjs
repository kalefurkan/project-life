// V2.1 World Exporter: turns the game's world data (packages/world-system) into versioned JSON for the Unity importer.
// Usage: node --experimental-strip-types tools/world-exporter/export-world.mjs [--check]
// Hierarchy: World > Country > City > Hood > Chunk > (Parcel) > Building > (Interior). Country/Parcel/Interior are not in the
// source data yet; the manifest says so explicitly instead of inventing them.
import {mkdirSync,readFileSync,writeFileSync,existsSync,rmSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {hoodDecor,itemArt,roomDressing} from './dressing.mjs';
import {findPath} from '../../packages/game-engine/src/index.ts';
import {hairs,skins} from '../../apps/game-client/src/art/look.ts';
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
  // Building plots of a growth area carry the id the server uses (`g_x:land:<n>`), so the client can ask what stands on them.
  const plots=W.lotsOf(id);
  for(const it of h.items) add(it.kind,it,{...(it.name?{name:it.name}:{}),seed:it.seed,...(it.kind==='lot'&&plots.find(p=>p.x===it.x&&p.z===it.z)?{plot:plots.find(p=>p.x===it.x&&p.z===it.z).id}:{})});
  // Old neighbourhoods: each property type of the hood's stock is the first building of the matching kind, so the client can show what is owned and developed.
  if(!id.startsWith('g_')) {
    const taken=new Set();
    for(const stock of C.propertyStock(id)) {
      const kinds=C.propertyBuildingKinds[stock.type]??[];
      const hit=items.filter(it=>kinds.includes(it.kind)&&!taken.has(it)).sort((a,b)=>a.x-b.x||a.z-b.z)[0];
      if(hit) {hit.property=stock.id;taken.add(hit);}
    }
  }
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
/** Readable objects, but lists of plain numbers on one line. */
function compact(value) {return JSON.stringify(value,null,1).replace(/\[\s+(-?[\d.]+(?:,\s+-?[\d.]+)*)\s+\]/g,(_,list)=>`[${list.replace(/\s+/g,'')}]`);}
/**
 * The people of the streets (scenery, not characters): the errands the web client gives them, worked out beforehand as a loop of
 * stops with the same path finding. `path` is x,z,x,z…; a door stop hides the person for its seconds.
 */
function walkers(id) {
  const h=id==='district'?undefined:W.hood(id), shift=h?h.col*3+h.row*5:0, errands=W.errandsOf(id), out=[];
  (h?.walks??W.patrols).forEach((walk,index)=>{
    const seed=index*17+shift*5+3, lead=h?(index*.37)%1:(index*.23)%1, stops=[];
    let at=W.nearestWalkable(id,{x:walk[0].x+(walk[1].x-walk[0].x)*lead,z:walk[0].z+(walk[1].z-walk[0].z)*lead});
    const start=at;
    const go=(goal,kind,pose,n)=>{
      const path=findPath(id,at,goal);if(!path.length) return;
      const [a,b]=kind==='door'?W.npcRules.insideSeconds:W.npcRules.staySeconds;
      stops.push({kind,pose,seconds:r(a+((seed+n*7)%10)/10*(b-a)),path:path.flatMap(p=>[r(p.x),r(p.z)])});at=path[path.length-1];
    };
    for(let n=0;n<5;n++) {const e=W.pickErrand(errands,seed,n,at);if(e) go(e.at,e.kind,e.pose??'none',n+1);}
    go(start,'stay','none',6);
    if(stops.length>1) out.push({look:(index+shift)%8,speed:r(1.5+index%10*.13),x:r(start.x),z:r(start.z),stops});
  });
  return out;
}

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
  hood.gates=W.gatesOf(id).map(({to,at,side})=>({to,x:r(at.x),z:r(at.z),side}));
  hood.people=walkers(id);
  // Where the courier hands over a parcel and where building materials are picked up and put down (the server judges the distance).
  hood.courier=W.courierOf(id).map(({id:to,name,point})=>({id:to,name,x:r(point.x),z:r(point.z)}));
  const site=W.siteOf(id); hood.site={depot:{x:r(site.depot.x),z:r(site.depot.z)},staging:{x:r(site.staging.x),z:r(site.staging.z)},reach:r(site.reach)};
  files.set(`hoods/${id}.json`,compact(hood));
  manifest.hoods.push({id:`hood:${id}`,file:`hoods/${id}.json`,name:spec.name,origin:hood.origin,chunks:hood.chunks.length,items:items.length,trees:trees.length});
}
// Rooms (shops, offices, work places, homes): one small file each. Half-extents come from `edges`, furniture and walls from `solid`.
manifest.rooms=[];
const roomNames={lodging:'Konaklama',house:'Ev',apartment:'Daire',villa:'Villa'};
const wallRects=new Set();
for(const home of W.homeZones) for(const wl of W.homePlans[home].walls) wallRects.add(`${home}:${wl.x},${wl.z}`);
for(const id of Object.keys(W.portals)) {
  const edge=W.edges[id], portal=W.portals[id], work=W.workRooms?.[id];
  const dress=roomDressing(W,id);
  if(dress.solids.length!==W.solid[id].length) throw new Error(`${id}: ${dress.solids.length} models for ${W.solid[id].length} pieces of furniture`);
  const solids=W.solid[id].map((b,i)=>({...rectOf(b),...(dress.solids[i]??{}),kind:wallRects.has(`${id}:${b.x},${b.z}`)?'wall':'furniture'}));
  const room={schema:SCHEMA,id:`room:${id}`,name:work?.name??roomNames[id]??W.buildings.find(b=>b.id===id)?.name??id,look:work?.look??(W.isHome(id)?'home':'room'),outdoor:Boolean(work?.outdoor),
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
files.set('config.json',JSON.stringify({schema:SCHEMA,interactions,
  clothing:C.clothing.map(({id,color})=>({id,color})),skins:Object.entries(skins).map(([id,color])=>({id,color})),hairs:Object.entries(hairs).map(([id,color])=>({id,color})),
  boardReach:C.driveRules.boardReach,
  rentals:C.rentalModels.map(id=>({id,name:C.driveModels[id].name,feeMinor:C.driveModels[id].feeMinor})),
  minutesPerDay:C.rules.minutesPerDay,walkSpeed:C.rules.walkSpeed,runSpeed:C.rules.runSpeed,phrases:C.cityChatRules.phrases,shelves:C.marketShelves.map(({id,name,sku})=>({id,name,sku})),
  professions:Object.values(C.professions).filter(p=>p.entry==='open').map(p=>({id:p.id,name:p.name,group:p.groups[0],minAge:p.minAge,wageStart:p.salary.start,wageMax:p.salary.max,hours:C.workHours[p.hours].name,workplace:p.workplace,needsDocs:p.education.length>0||p.certificates.length>0})),
  passiveFactor:C.passiveWork.factor,
  education:{documents:Object.entries(C.documentNames).map(([id,name])=>({id,name})),lessonSeconds:C.educationRules.lessonSeconds,passMark:C.educationRules.passMark,
    courses:Object.entries(C.courses).map(([id,c])=>({id,name:c.name,campus:C.institutions[c.institution].campus,institution:C.institutions[c.institution].name,minAge:c.minAge,feeMinor:c.feeMinor,lessons:c.lessons,perDay:c.perDay,docName:c.document.name,docKind:c.document.kind}))},
  trades:{
    marketTasks:Object.entries(C.marketTasks).map(([id,t])=>({id,name:t.name,minXp:t.minXp,seconds:t.seconds,payMinor:t.payMinor})),
    courier:{seconds:C.courierRules.seconds,payMinor:C.courierRules.payMinor,arrival:W.courierArrivalRadius},
    barber:{seconds:C.barberRules.seconds,payMinor:C.barberRules.payMinor,
      tools:C.barberTools.map(({id,name,instruction})=>({id,name,instruction})),styles:C.barberStyles.map(({id,name,customer,brief,steps})=>({id,name,customer,brief,steps:[...steps]}))},
    construction:{carrySeconds:C.constructionRules.carrySeconds,payMinor:C.constructionRules.payMinor,materials:C.constructionMaterials.map(({id,name})=>({id,name}))},
    office:{tasks:Object.entries(C.officeTasks).map(([id,t])=>({id,name:t.name,description:t.description,minXp:t.minXp??0,seconds:t.seconds,payMinor:t.payMinor})),
      documents:C.officeDocuments.map(({id,name,folder,folderName})=>({id,name,folder,folderName}))},
  },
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
