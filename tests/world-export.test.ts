import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {expect,test} from 'vitest';
import {buildings,hood,travelRules,garagesOf,portals,solid,homePlans,specs} from '../packages/world-system/src/index';
import {driveModels,driveRules,rentalModels,rules} from '../packages/game-config/src/index';

const dir='apps/unity-client/Assets/StreamingAssets/World';

test('the committed world export is up to date with the game data',()=>{
  const out=execFileSync('node',['--experimental-strip-types','tools/world-exporter/export-world.mjs','--check'],{encoding:'utf8'});
  expect(out).toContain('up to date');
},60_000);

test('the export keeps every building and every hood',()=>{
  const manifest=JSON.parse(readFileSync(`${dir}/manifest.json`,'utf8'));
  expect(manifest.hoods).toHaveLength(specs.length);
  const district=JSON.parse(readFileSync(`${dir}/hoods/district.json`,'utf8'));
  const ids=new Set(district.chunks.flatMap((c:{items:{id:string}[]})=>c.items.map(i=>i.id)));
  for(const b of buildings) expect(ids.has(`district:building:${b.id}`),b.id).toBe(true);
  const other=specs.find(s=>s.id!=='district')!;
  const exported=JSON.parse(readFileSync(`${dir}/hoods/${other.id}.json`,'utf8'));
  const count=exported.chunks.reduce((n:number,c:{items:unknown[]})=>n+c.items.length,0);
  expect(count).toBe(hood(other.id).items.length+hood(other.id).roads.length);
});

test('every exported item sits in the chunk its position says',()=>{
  const district=JSON.parse(readFileSync(`${dir}/hoods/district.json`,'utf8'));
  for(const chunk of district.chunks) for(const it of chunk.items) {
    expect(chunk.id).toBe(`district/c${Math.floor(it.x/20)}_${Math.floor(it.z/20)}`);
  }
});

test('every room is exported with its furniture and homes keep their walls',()=>{
  const manifest=JSON.parse(readFileSync(`${dir}/manifest.json`,'utf8'));
  expect(manifest.rooms).toHaveLength(Object.keys(portals).length);
  for(const id of Object.keys(portals)) {
    const room=JSON.parse(readFileSync(`${dir}/rooms/${id}.json`,'utf8'));
    expect(room.solids,id).toHaveLength(solid[id as keyof typeof solid].length);
  }
  const house=JSON.parse(readFileSync(`${dir}/rooms/house.json`,'utf8'));
  expect(house.solids.filter((b:{kind:string})=>b.kind==='wall')).toHaveLength(homePlans.house.walls.length);
});

test('the exported game config carries the speeds and every vehicle size',()=>{
  const config=JSON.parse(readFileSync(`${dir}/config.json`,'utf8'));
  expect(config.walkSpeed).toBe(rules.walkSpeed);
  expect(config.runSpeed).toBe(rules.runSpeed);
  expect(config.vehicles.map((v:{id:string})=>v.id).sort()).toEqual(Object.keys(driveModels).sort());
  expect(config.vehicles.find((v:{id:string})=>v.id==='bicycle')).toMatchObject({length:driveModels.bicycle.length,width:driveModels.bicycle.width});
});

test('Unity interactions use public door, garage and rental data from the world',()=>{
  const config=JSON.parse(readFileSync(`${dir}/config.json`,'utf8'));
  expect(config.interactions).toEqual(expect.arrayContaining([
    expect.objectContaining({zone:'district',action:'enter',target:'market',...portals.market.outside,reach:travelRules.portalReach}),
    expect.objectContaining({zone:'market',action:'exit',...portals.market.inside,reach:travelRules.portalReach}),
    ...garagesOf('district').map(g=>expect.objectContaining({zone:'district',action:'garage',target:g.id,...g.stand,reach:driveRules.garageReach}))
  ]));
  expect(config.boardReach).toBe(driveRules.boardReach);
  expect(config.rentals).toEqual(rentalModels.map(id=>({id,name:driveModels[id].name,feeMinor:driveModels[id].feeMinor})));
});
