import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {applyLayer,arrivalOf,baseMap,buildings,doorsOf,emptyLayer,frontOf,hood,layerProblems,lotsOf,passage,solid,specs,walkable,
  type MapItem,type MapLayer} from '../packages/world-system/src/index';
import type {HoodZone} from '../packages/shared/src/index';
import {createServer} from '../apps/game-server/src/server';
import {testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

/** The first open spot where a small shop with a café door passes every check. */
function freeShop(zone:HoodZone):MapItem {
  const {edge}=baseMap(zone);
  for(let z=-edge.z+6;z<edge.z-6;z+=2) for(let x=-edge.x+6;x<edge.x-6;x+=2) {
    const item:MapItem={kind:'shop',x,z,w:5,d:4,h:4,face:0,name:'Deneme Kafesi',room:'w_cafe'};
    const road=baseMap(zone).roads.some(r=>r.along==='x'?Math.abs(r.z-z)<5&&Math.abs(r.x-x)<r.length/2+3:Math.abs(r.x-x)<5&&Math.abs(r.z-z)<r.length/2+3);
    if(!road&&!baseMap(zone).items.some(o=>Math.abs(o.x-x)<(o.w+5)/2+2&&Math.abs(o.z-z)<(o.d+4)/2+3)&&!layerProblems(zone,{...emptyLayer(),add:[item]}).length) return item;
  }
  throw new Error('no free spot in '+zone);
}

for(const zone of ['district','ihlamur'] as HoodZone[]) test(`a layer adds a building with a door to ${zone} and takes it away again`,()=>{
  const shop=freeShop(zone), before={solids:solid[zone].length,doors:doorsOf(zone).length,items:zone==='district'?buildings.length:hood(zone).items.length};
  expect(walkable(zone,shop)).toBe(true);
  applyLayer(zone,{...emptyLayer(),add:[shop],points:[{kind:'spawn',...frontOf(shop)}]});
  expect(walkable(zone,shop)).toBe(false);
  expect(doorsOf(zone).length).toBe(before.doors+1);
  expect(arrivalOf(zone)).toEqual(frontOf(shop));
  if(zone!=='district') {
    // The door leads into the room, and the room leads back out to the same street.
    const inside=passage({zone,origin:zone,...frontOf(shop)},{kind:'enter',room:'w_cafe'});
    expect('zone' in inside&&inside.zone).toBe('w_cafe');
  }
  applyLayer(zone,emptyLayer());
  expect(walkable(zone,shop)).toBe(true);
  expect({solids:solid[zone].length,doors:doorsOf(zone).length,items:zone==='district'?buildings.length:hood(zone).items.length}).toEqual(before);
});

test('the checks refuse what would break the game',()=>{
  const zone:HoodZone='district', station=baseMap(zone).anchors.find(a=>a.name==='durak')!.at;
  const bad=(layer:Partial<MapLayer>)=>layerProblems(zone,{...emptyLayer(),...layer});
  expect(bad({add:[{kind:'shop',...station,w:5,d:5,h:4,face:0}]}).join()).toContain('durak');
  expect(bad({hide:['market']}).join()).toContain('gizlenemez');
  expect(bad({add:[{kind:'lot',x:0,z:0,w:8,d:8,h:0,face:0}]}).join()).toContain('gelişim');
  expect(bad({add:[{kind:'shop',x:500,z:0,w:5,d:5,h:4,face:0}]}).join()).toContain('dışında');
  expect(solid.district.length).toBeGreaterThan(0);
});

test('a growth area takes a new plot after the ones in the code',()=>{
  const zone=specs.find(s=>s.growth)!.id, count=lotsOf(zone).length, {edge}=baseMap(zone);
  let layer:MapLayer|undefined;
  for(let z=-edge.z+8;z<edge.z-8&&!layer;z+=4) for(let x=-edge.x+8;x<edge.x-8&&!layer;x+=4) {
    const next={...emptyLayer(),add:[{kind:'lot',x,z,w:6,d:6,h:0,face:0 as const}]};
    if(!layerProblems(zone,next).length&&!baseMap(zone).items.some(o=>Math.abs(o.x-x)<(o.w+6)/2&&Math.abs(o.z-z)<(o.d+6)/2)) layer=next;
  }
  applyLayer(zone,layer!);
  expect(lotsOf(zone).map(lot=>lot.id).at(-1)).toBe(`${zone}:land:${count+1}`);
  applyLayer(zone,emptyLayer());
  expect(lotsOf(zone)).toHaveLength(count);
});

run('a published version reaches the server and every client, and can be undone',async()=>{
  const server=createServer(false,databaseUrl), db=testDb(), zone:HoodZone='n_gokkapi';
  try {
    const email=`${randomUUID()}@example.test`;
    const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email,password:'Map-test-passphrase-8'}});
    const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
    const call=async(url:string,payload?:Record<string,unknown>)=>{const r=await server.inject({method:payload?'POST':'GET',url,headers,payload});return {status:r.statusCode,body:r.json()};};
    expect((await call(`/api/panel/map/${zone}`)).status).toBe(404);
    await db.query("UPDATE users SET admin_role='content' WHERE email=$1",[email]);
    const layer={...emptyLayer(),add:[freeShop(zone)]};
    expect((await call(`/api/panel/map/${zone}`,{kind:'save',layer})).body.draft).toEqual(layer);
    expect((await call('/api/map')).body[zone]?.add??[]).toEqual([]);
    const refused=await call(`/api/panel/map/${zone}`,{kind:'publish',layer:{...emptyLayer(),add:[{...layer.add[0]!,x:150}]}});
    expect(refused.body.code).toBe('MAP_INVALID');
    const published=(await call(`/api/panel/map/${zone}`,{kind:'publish',layer})).body;
    expect(published.draft).toBeNull();
    expect((await call('/api/map')).body[zone]).toEqual(layer);
    expect(walkable(zone,layer.add[0]!)).toBe(false);
    const back=(await call(`/api/panel/map/${zone}`,{kind:'restore',version:0})).body;
    expect(back.versions[0].version).toBe(published.versions[0].version+1);
    expect(walkable(zone,layer.add[0]!)).toBe(true);
    expect((await db.query("SELECT count(*)::int AS n FROM admin_audit WHERE event='map_publish' AND detail->>'zone'=$1",[zone])).rows[0]!.n).toBeGreaterThanOrEqual(2);
  } finally {await server.close();}
},60_000);
