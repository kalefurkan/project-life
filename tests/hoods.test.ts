import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {driveModels,type DriveModelId} from '../packages/game-config/src/index';
import {findPath,vehicleFits} from '../packages/game-engine/src/index';
import type {HoodZone,Passage,Point} from '../packages/shared/src/index';
import {birthIds,activityAt,branchCaps,constructionPoints,courierOf,growthPoints,hoodDemand,lockOf,noGrowth,offsetOf,openHoods,siteOf,walkRoute,arrivalOf,distance,doorsOf,fareOf,garagesOf,gatesOf,hood,hoodIds,growthIds,zoneIds,hops,isOutdoor,passage,portals,specOf,stationOf,travelRules,walkable,wayTo,workplaces} from '../packages/world-system/src/index';
import {createServer} from '../apps/game-server/src/server';
import {credit,place,testDb,unlock} from './support';

const run=process.env.LIFE_TEST_DATABASE_URL?test:test.skip;

test('the city has thirty differently named neighbourhoods, each on its own plot',()=>{
  expect(hoodIds).toHaveLength(34);
  expect(new Set(hoodIds.map(id=>specOf[id].name)).size).toBe(34);
  expect(new Set(hoodIds.map(id=>`${specOf[id].col}:${specOf[id].row}`)).size).toBe(34);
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
  expect(seen.size).toBe(34+growthIds.length); // the whole city and its growth areas can be crossed on foot
});

test('every lent vehicle fits every parking bay and every gate arrival',()=>{
  for(const id of hoodIds) for(const model of Object.keys(driveModels) as DriveModelId[]) {
    const {length,width}=driveModels[model];
    for(const garage of garagesOf(id)) expect(garage.bays.some(bay=>vehicleFits(id,{...bay,length,width})),`${id} ${model} bay`).toBe(true);
    for(const gate of gatesOf(id)) {
      const back=gatesOf(gate.to).find(g=>g.to===id)!, landed=passage({zone:gate.to,origin:gate.to,...back.at},{kind:'gate',to:id},0,true);
      expect('zone' in landed&&vehicleFits(id,{x:landed.x,z:landed.z,h:landed.h!,length,width}),`${id} ${model} from ${gate.to}`).toBe(true);
    }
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
    expect(await travel({kind:'metro',to:target},1)).toMatchObject({accepted:false,reason:'LOCKED'});
    await unlock(r.headers,target);
    const poor=await travel({kind:'metro',to:target},2);
    expect(poor).toMatchObject({accepted:false,reason:'INSUFFICIENT_FUNDS'});
    expect((await r.row()).zone).toBe('district');
    await credit(r.headers,2000);
    const before=await r.balance();
    expect(await travel({kind:'metro',to:target},3)).toMatchObject({accepted:true});
    expect((await r.row())).toMatchObject({zone:target,origin:target});
    expect(before-await r.balance()).toBe(300);
    await travel({kind:'metro',to:target},3);               // the same request again
    expect(before-await r.balance()).toBe(300);
  } finally {await r.server.close();}
},30_000);

test('every birthplace is judged by the same rules',()=>{
  for(const id of hoodIds) {
    expect(openHoods(id,noGrowth),id).toEqual([id]);
    const full={xp:1e6,wealthMinor:1e9,documents:40,employed:true,rank:6,professionXp:1e6,company:true,quests:6,skills:{}};
    expect(openHoods(id,full),id).toHaveLength(34);
    for(const to of hoodIds) {
      expect(hoodDemand(id,to).points).toBe(hoodDemand(to,id).points);
      expect(lockOf(id,to,noGrowth).open).toBe(id===to);
    }
  }
});

test('points grow with every branch, stop at the cap and a specialist needs fewer of them',()=>{
  expect(growthPoints({...noGrowth,xp:100,wealthMinor:25_000,documents:1,quests:2})).toEqual({xp:5,wealth:5,education:4,career:0,quests:2});
  expect(growthPoints({...noGrowth,xp:1e9,wealthMinor:1e12,documents:99,employed:true,rank:99,quests:99})).toEqual(branchCaps);
  const far=hoodIds.find(id=>hops('district',id)===3)!, plain=lockOf('district',far,noGrowth), expert=lockOf('district',far,{...noGrowth,skills:{[plain.skill]:3}});
  expect(expert.need).toBe(Math.ceil(plain.need*.75));
  expect(expert.branchNeed).toBe(0);
});

test('every neighbourhood offers the rooms, the deliveries, the site and the street work Çınar offers',()=>{
  const needed=['market','barber','office','lodging','school','university','jobs'].filter(room=>doorsOf('district').some(d=>d.room===room));
  expect(needed).toContain('market');
  for(const id of hoodIds) {
    const rooms=doorsOf(id).map(d=>d.room as string);
    for(const room of needed) expect(rooms,`${id} ${room}`).toContain(room);
    expect(courierOf(id)).toHaveLength(courierOf('district').length);
    const site=siteOf(id);
    expect(site.reach).toBe(constructionPoints.reach);
    for(const point of [site.depot,site.staging,...courierOf(id).map(a=>a.point)]) expect(findPath(id,arrivalOf(id),point).length,`${id} ${JSON.stringify(point)}`).toBeGreaterThan(0);
    for(const kind of ['sport','social','rest'] as const) expect(activityAt(kind,id),`${id} ${kind}`).toBeDefined();
  }
});

test('the border is crossed at the same spot of the one map',()=>{
  for(const id of zoneIds) for(const gate of gatesOf(id)) {
    const landed=passage({zone:id,origin:id,...gate.at},{kind:'gate',to:gate.to}), a=offsetOf(id), b=offsetOf(gate.to);
    if(!('zone' in landed)) throw new Error(landed.reason);
    expect(Math.hypot(landed.x+b.x-gate.at.x-a.x,landed.z+b.z-gate.at.z-a.z),`${id}->${gate.to}`).toBeLessThan(3);
    expect(walkable(gate.to,landed),`${id}->${gate.to}`).toBe(true);
  }
});

test('a walk through the city uses neighbours only and never a closed one',()=>{
  const to=hoodIds.find(id=>hops('district',id)>=3)!, route=walkRoute('district',to)!;
  expect(route.at(-1)).toBe(to);
  let at:HoodZone='district';
  for(const next of route) {expect(gatesOf(at).some(g=>g.to===next)).toBe(true);at=next;}
  expect(walkRoute('district',to,id=>id===to)).toBeUndefined();
  expect(walkRoute('district','district')).toEqual([]);
});

run('a closed neighbourhood stays closed on foot too, and opens with development',async()=>{
  const r=await resident('Kilit Deneyen');
  try {
    const home=(await r.row()).zone as HoodZone, gate=gatesOf(home)[0];
    const hoods=async()=>(await r.server.inject({method:'GET',url:'/api/hoods',headers:r.headers})).json();
    const first=await hoods();
    expect(first.home).toBe(home);
    expect(first.open).toEqual([home]);
    expect(first.locks).toHaveLength(34);
    const cross=async(sequence:number)=>(await r.server.inject({method:'POST',url:'/api/presence/portal',headers:r.headers,payload:{sequence,zone:home,x:gate.at.x,z:gate.at.z,way:{kind:'gate',to:gate.to}}})).json();
    await place(r.headers,{zone:home,...gate.at});
    expect(await cross(1)).toMatchObject({accepted:false,reason:'LOCKED'});
    await testDb().query(`INSERT INTO character_skills(character_id,skill,xp) SELECT $1,s,400 FROM unnest(ARRAY['strength','trade','computer','law','medicine','driving','military','creativity','technical','handcraft']) s ON CONFLICT (character_id,skill) DO UPDATE SET xp=400`,[r.id]);
    await credit(r.headers,90_000);
    const grown=await hoods();
    expect(grown.open.length).toBeGreaterThan(1);
    const {rows}=await testDb().query("SELECT count(*)::int AS n FROM character_hoods WHERE character_id=$1 AND reason='growth'",[r.id]);
    expect(rows[0].n).toBe(grown.open.length-1);
    await unlock(r.headers,gate.to);
    await place(r.headers,{zone:home,...gate.at});
    expect(await cross(2)).toMatchObject({accepted:true});
    expect((await r.row()).zone).toBe(gate.to);
    // What has been reached once stays open.
    await testDb().query("UPDATE character_skills SET xp=0 WHERE character_id=$1",[r.id]);
    expect((await hoods()).open).toEqual(expect.arrayContaining(grown.open));
  } finally {await r.server.close();}
},30_000);

run('hoods need a signed-in character',async()=>{
  const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL);
  try {expect((await server.inject({method:'GET',url:'/api/hoods'})).statusCode).toBe(401);} finally {await server.close();}
});

test('nobody is born in the four niche neighbourhoods of the east column',()=>{
  const niche=hoodIds.filter(id=>specOf[id].niche);
  expect(niche.map(id=>specOf[id].theme).sort()).toEqual(['OSB','Plaza','Spor ve sosyal','Villa']);
  for(const id of niche) {expect(birthIds).not.toContain(id);expect(specOf[id].col).toBe(6);}
  expect(birthIds).toHaveLength(30);
});

test('§27 puts every neighbourhood in one of the ten regions of the plan, and every region in use',async()=>{
    const {regions,regionOf,specs,hoodIds:all,growthIds:growth}=await import('../packages/world-system/src/index');
    expect(Object.values(regions).map(region=>region.name)).toEqual(['Şehir merkezi','Konut bölgesi','Ticaret bölgesi','Sanayi bölgesi','Kamu kurumları bölgesi','Eğitim bölgesi','Tarım bölgesi','İnşaat bölgesi','Park ve sosyal alanlar','Ulaşım merkezi']);
    // No neighbourhood falls back to the default: each one is named in the table on purpose.
    const source=(await import('node:fs')).readFileSync(new URL('../packages/world-system/src/hoods.ts',import.meta.url),'utf8');
    for(const id of all) expect(source.includes(`${id}:'`),id).toBe(true);
    for(const id of growth) expect(regionOf(id)).toBe('construction');
    expect(regionOf('district')).toBe('center');
    expect(new Set(specs.map(spec=>regionOf(spec.id))).size).toBe(10);
});
