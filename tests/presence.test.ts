import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {judgeMove} from '../apps/game-server/src/presence';
import {createServer} from '../apps/game-server/src/server';
import {doors,portals} from '../packages/world-system/src/index';
import {place,setBudget,spots} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const row=(over:Record<string,unknown>={})=>({zone:'district' as const,origin:'district' as const,x:-4,z:1,sequence:0,budget:4,elapsed:0,...over});
const claim=(over:Record<string,unknown>={})=>({zone:'district' as const,x:-3,z:1,sequence:1,...over});

test('movement rules accept short legal steps and refuse stale, cross-zone, blocked and too-fast claims',()=>{
  expect(judgeMove(row(),claim(),8)).toMatchObject({moved:1});
  expect(judgeMove(row(),claim({sequence:0}),8)).toEqual({reason:'STALE'});
  expect(judgeMove(row(),claim({zone:'market',x:0,z:3.3}),8)).toEqual({reason:'ZONE'});
  expect(judgeMove(row(),claim({x:-16,z:-4}),8)).toEqual({reason:'BLOCKED'});   // inside the town hall
  expect(judgeMove(row(),claim({x:-4,z:60}),8)).toEqual({reason:'BLOCKED'});   // outside the map
  expect(judgeMove(row(),claim({x:.5,z:5.2}),8)).toEqual({reason:'SPEED'});    // 5.4 units at once
  expect(judgeMove(row({budget:0}),claim({x:-3,z:1}),8)).toEqual({reason:'SPEED'});
  expect(judgeMove(row({budget:0,elapsed:.2}),claim({x:-3,z:1}),8)).toMatchObject({moved:1}); // 8 u/s * 1.2 * .2 s
  expect(judgeMove(row({budget:0,elapsed:-5}),claim({x:-3,z:1}),8)).toEqual({reason:'SPEED'}); // clock skew never adds budget
  // A hop that lands on both sides of a tree must not pass through it.
  expect(judgeMove(row({x:-8.6,z:8}),claim({x:-7.4,z:8}),8)).toEqual({reason:'BLOCKED'});
  // Idle time never banks more than the burst allowance (4 units).
  expect(judgeMove(row({budget:0,elapsed:600}),claim({x:-4,z:5.2}),8)).toEqual({reason:'SPEED'});
  expect((judgeMove(row({budget:0,elapsed:600}),claim({x:-4,z:4.9}),8) as {moved:number}).moved).toBeCloseTo(3.9,6);
});

run('the server keeps the authoritative position and refuses teleports, wall hops and zone cheats',async()=>{
  const server=createServer(false,databaseUrl);
  const write={'x-life-request':'1'};
  try {
    expect((await server.inject({method:'GET',url:'/api/presence'})).statusCode).toBe(401);
    const registered=await server.inject({method:'POST',url:'/api/register',headers:write,
      payload:{email:`${randomUUID()}@example.test`,password:'Presence-test-passphrase-5'}});
    const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
    expect((await server.inject({method:'GET',url:'/api/presence',headers})).statusCode).toBe(404);
    expect((await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'sage'}})).statusCode).toBe(201);

    const get=async()=>(await server.inject({method:'GET',url:'/api/presence',headers})).json();
    const move=async(body:Record<string,unknown>)=>(await server.inject({method:'POST',url:'/api/presence/move',headers,payload:body})).json();
    const portal=async(body:Record<string,unknown>)=>(await server.inject({method:'POST',url:'/api/presence/portal',headers,payload:body})).json();
    expect(await get()).toEqual({zone:'district',origin:'district',place:'',x:-4,z:1,sequence:0,accepted:true});

    await setBudget(headers,4,0);
    expect(await move({sequence:1,zone:'district',x:-3,z:1})).toMatchObject({accepted:true,x:-3,z:1,sequence:1});
    expect(await move({sequence:1,zone:'district',x:-2,z:1})).toMatchObject({accepted:false,reason:'STALE',x:-3});
    expect(await move({sequence:2,zone:'district',x:10,z:10})).toMatchObject({accepted:false,reason:'SPEED',x:-3,z:1});
    expect(await move({sequence:3,zone:'market',x:0,z:3.3})).toMatchObject({accepted:false,reason:'ZONE',zone:'district'});
    expect(await move({sequence:4,zone:'district',x:-16,z:-4})).toMatchObject({accepted:false,reason:'BLOCKED'});
    expect((await server.inject({method:'POST',url:'/api/presence/move',headers,payload:{sequence:5,zone:'district',x:1e9,z:0}})).statusCode).toBe(400);
    expect((await server.inject({method:'POST',url:'/api/presence/move',headers,payload:{sequence:5,zone:'district',x:0,z:0,y:3}})).statusCode).toBe(400);
    expect(await get()).toMatchObject({x:-3,z:1,sequence:1});

    // Repeating small legal steps cannot beat the speed limit.
    await setBudget(headers,0,0);
    expect(await move({sequence:6,zone:'district',x:-3,z:1.8})).toMatchObject({accepted:false,reason:'SPEED'});
    await setBudget(headers,0,1);
    expect(await move({sequence:7,zone:'district',x:-3,z:3})).toMatchObject({accepted:true,z:3});

    // Doors work only from the door, and only the server decides where you land.
    expect(await portal({sequence:8,zone:'district',x:-3,z:3,way:{kind:'enter',room:'market'}})).toMatchObject({accepted:false,reason:'FAR'});
    await place(headers,{zone:'district',x:doors.district.x,z:doors.district.z+.8});
    await setBudget(headers,4,0);
    expect(await portal({sequence:9,zone:'district',x:doors.district.x,z:doors.district.z+.8,way:{kind:'enter',room:'barber'}})).toMatchObject({accepted:false,reason:'FAR'});
    expect(await portal({sequence:10,zone:'district',x:doors.district.x,z:doors.district.z+.8,way:{kind:'enter',room:'market'}}))
      .toMatchObject({accepted:true,zone:'market',...portals.market.spawn});
    expect(await portal({sequence:11,zone:'market',x:portals.market.spawn.x,z:portals.market.spawn.z,way:{kind:'enter',room:'barber'}})).toMatchObject({accepted:false,reason:'ZONE'});
    expect(await get()).toMatchObject({zone:'market',...portals.market.spawn});
    await place(headers,{zone:'market',x:portals.market.inside.x,z:portals.market.inside.z-.4});
    expect(await portal({sequence:12,zone:'market',x:portals.market.inside.x,z:portals.market.inside.z-.4,way:{kind:'exit',room:'market'}}))
      .toMatchObject({accepted:true,zone:'district',...portals.market.outside});
    expect(await get()).toMatchObject({zone:'district',...portals.market.outside});

    // A burst of reports is rate limited.
    const statuses=await Promise.all(Array.from({length:30},(_,index)=>
      server.inject({method:'POST',url:'/api/presence/move',headers,payload:{sequence:100+index,zone:'district',x:-11,z:-6.5}})));
    expect(statuses.some(response=>response.statusCode===429)).toBe(true);
    expect(spots.market.zone).toBe('market');
  } finally {
    await server.close();
  }
},20000);
