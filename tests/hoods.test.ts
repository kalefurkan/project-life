import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {driveModels,type DriveModelId} from '../packages/game-config/src/index';
import {findPath,vehicleFits} from '../packages/game-engine/src/index';
import type {HoodZone,Passage,Point} from '../packages/shared/src/index';
import {activityAt,arrivalOf,distance,doorsOf,fareOf,garagesOf,gatesOf,hood,hoodIds,hops,isOutdoor,passage,portals,specOf,stationOf,travelRules,walkable,wayTo,workplaces} from '../packages/world-system/src/index';
import {createServer} from '../apps/game-server/src/server';
import {credit,place,testDb} from './support';

const run=process.env.LIFE_TEST_DATABASE_URL?test:test.skip;

test('the city has thirty differently named neighbourhoods, each on its own plot',()=>{
  expect(hoodIds).toHaveLength(30);
  expect(new Set(hoodIds.map(id=>specOf[id].name)).size).toBe(30);
  expect(new Set(hoodIds.map(id=>`${specOf[id].col}:${specOf[id].row}`)).size).toBe(30);
});

test.each(hoodIds)('%s: everything a player needs can be walked to',id=>{
  const points:[string,Point][]=[['station',stationOf(id)],
    ...doorsOf(id).map(d=>[`door ${d.room}`,d.at] as [string,Point]),
    ...gatesOf(id).flatMap(g=>[[`gate ${g.to}`,g.at],[`spawn ${g.to}`,g.spawn]] as [string,Point][]),
    ...garagesOf(id).map(g=>[g.id,g.stand] as [string,Point]),
    ...(['sport','social','rest'] as const).flatMap(kind=>{const at=activityAt(kind,id);return at?[[kind,at] as [string,Point]]:[];})];
  if(id!=='district') points.push(...Object.entries(hood(id).spots).map(([key,spot])=>[key,spot.stand] as [string,Point]));
  for(const [name,point] of points) {
    expect(walkable(id,point),name).toBe(true);
    expect(distance(arrivalOf(id),point)<.01||findPath(id,arrivalOf(id),point).length>0,`path to ${name}`).toBe(true);
  }
});

test('every gate leads to the neighbour on the plan, and back',()=>{
  for(const id of hoodIds) {
    expect(gatesOf(id).length,id).toBeGreaterThan(0);
    for(const gate of gatesOf(id)) {
      expect(hops(id,gate.to)).toBe(1);
      expect(gatesOf(gate.to).some(other=>other.to===id),`${id}->${gate.to}`).toBe(true);
    }
  }
  const seen=new Set<HoodZone>(['district']);
  for(const id of seen) for(const gate of gatesOf(id)) seen.add(gate.to);
  expect(seen.size).toBe(30);                 // the whole city can be crossed on foot
});

test('every lent vehicle fits every parking bay and every gate arrival',()=>{
  for(const id of hoodIds) for(const model of Object.keys(driveModels) as DriveModelId[]) {
    const {length,width}=driveModels[model];
    for(const garage of garagesOf(id)) expect(garage.bays.some(bay=>vehicleFits(id,{...bay,length,width})),`${id} ${model} bay`).toBe(true);
    for(const gate of gatesOf(id)) expect(vehicleFits(id,{...gate.spawn,h:gate.h,length,width}),`${id} ${model} from ${gate.to}`).toBe(true);
  }
});

test('work is spread over the city and every workplace has a room or a street to stand on',()=>{
  const homes=new Set(Object.values(workplaces).map(work=>isOutdoor(work.zone)?work.zone:portals[work.zone].host));
  expect(homes.size).toBeGreaterThan(5);
});

test('a passage needs the right place, and costs what the sign says',()=>{
  const station=stationOf('district'), target=hoodIds.find(id=>hops('district',id)>=3)!;
  const at=(p:Point)=>({zone:'district' as const,origin:'district' as const,...p});
  expect(passage(at(station),{kind:'metro',to:target})).toMatchObject({zone:target,fareMinor:300});
  expect(passage(at({x:station.x+10,z:station.z}),{kind:'metro',to:target})).toEqual({reason:'FAR'});
  expect(passage(at({x:0,z:0}),{kind:'taxi',to:target})).toMatchObject({zone:target,fareMinor:travelRules.taxiBaseMinor+travelRules.taxiStepMinor*hops('district',target)});
  expect(fareOf('taxi','district',target)).toBe(1000+400*hops('district',target));
  expect(passage(at(station),{kind:'metro',to:'district'})).toEqual({reason:'ZONE'});
  expect(passage(at(station),{kind:'metro',to:'moon' as HoodZone})).toEqual({reason:'ZONE'});
  expect(passage({...at(station),zone:'market'},{kind:'taxi',to:target})).toEqual({reason:'ZONE'});
  expect(passage(at(station),{kind:'metro',to:target},0,true)).toEqual({reason:'ZONE'});   // a car does not fit in the metro
  const gate=gatesOf('district')[0];
  expect(passage(at(gate.at),{kind:'gate',to:gate.to})).toMatchObject({zone:gate.to,fareMinor:0});
  expect(passage(at(gate.at),{kind:'gate',to:target})).toEqual({reason:'ZONE'});
});

test('a room is left through the door it was entered by',()=>{
  for(const id of hoodIds) for(const door of doorsOf(id)) {
    const inside=passage({zone:id,origin:id,...door.at},{kind:'enter',room:door.room});
    expect(inside).toMatchObject({zone:door.room,origin:id});
    expect(passage({zone:door.room,origin:id,...portals[door.room].inside},{kind:'exit',room:door.room})).toMatchObject({zone:id,...door.at});
  }
});

test('directions to another neighbourhood start at the station',()=>{
  const other=hoodIds.find(id=>id!=='district')!;
  expect(wayTo({zone:'district',origin:'district'},other)).toMatchObject({point:stationOf('district'),hood:other});
});

async function resident(name:string) {
  const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'};
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Hood-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  expect(created.statusCode).toBe(201);
  const id=created.json().character.id as string;
  return {server,headers,id,
    row:async()=>(await testDb().query('SELECT zone,origin,x,z FROM character_positions WHERE character_id=$1',[id])).rows[0] as {zone:string;origin:string;x:number;z:number},
    balance:async()=>Number((await testDb().query('SELECT balance_minor FROM life_state WHERE character_id=$1',[id])).rows[0].balance_minor)};
}

run('new players start at the station of a random neighbourhood',async()=>{
  const fixed=process.env.LIFE_START_HOOD;
  delete process.env.LIFE_START_HOOD;
  try {
    const seen=new Set<string>();
    for(let i=0;i<8;i++) {
      const r=await resident('Yeni Komşu');
      const row=await r.row();
      expect(isOutdoor(row.zone)).toBe(true);
      expect(row.origin).toBe(row.zone);
      expect(distance({x:Number(row.x),z:Number(row.z)},arrivalOf(row.zone as HoodZone))).toBeLessThan(.01);
      seen.add(row.zone);
      await r.server.close();
    }
    expect(seen.size).toBeGreaterThan(1);
  } finally {if(fixed!==undefined) process.env.LIFE_START_HOOD=fixed;}
},60_000);

run('the server charges the fare once, refuses an empty wallet and never moves a player for free',async()=>{
  const r=await resident('Yolcu Deniz');
  try {
    const target=hoodIds.find(id=>hops('district',id)>=2)!;
    const at={zone:'district' as const,...stationOf('district')};
    const travel=async(way:Passage,sequence:number)=>(await r.server.inject({method:'POST',url:'/api/presence/portal',headers:r.headers,payload:{sequence,zone:at.zone,x:at.x,z:at.z,way}})).json();
    await place(r.headers,at);
    const all=await r.balance();
    if(all) {
      await testDb().query('UPDATE life_state SET balance_minor=0 WHERE character_id=$1',[r.id]);
      await testDb().query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ('treasury',$1,$2,'starting_grant')",['wallet:'+r.id,all]);
    }
    const poor=await travel({kind:'metro',to:target},1);
    expect(poor).toMatchObject({accepted:false,reason:'INSUFFICIENT_FUNDS'});
    expect((await r.row()).zone).toBe('district');
    await credit(r.headers,2000);
    const before=await r.balance();
    expect(await travel({kind:'metro',to:target},2)).toMatchObject({accepted:true});
    expect((await r.row())).toMatchObject({zone:target,origin:target});
    expect(before-await r.balance()).toBe(300);
    await travel({kind:'metro',to:target},2);               // the same request again
    expect(before-await r.balance()).toBe(300);
  } finally {await r.server.close();}
},30_000);
