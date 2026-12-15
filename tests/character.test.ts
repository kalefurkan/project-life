import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {apprenticeshipRules,pensionRules,rules,starterQuests} from '../packages/game-config/src/index';
import {createServer} from '../apps/game-server/src/server';
import {grow,place,spots,testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
async function rig() {
  const server=createServer(false,databaseUrl), write={'x-life-request':'1'};
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,
    payload:{email:`${randomUUID()}@example.test`,password:'Character-test-pass-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  expect((await server.inject({method:'GET',url:'/api/character/progress',headers})).statusCode).toBe(404);
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'rose'}});
  expect(created.statusCode).toBe(201);
  const id=created.json().character.id as string;
  return {server,headers,id,
    state:async()=>(await server.inject({method:'GET',url:'/api/character/progress',headers})).json(),
    act:async(body:object)=>{const r=await server.inject({method:'POST',url:'/api/character/action',headers,payload:body});return {status:r.statusCode,body:r.json()};},
    life:async(body:object)=>{const r=await server.inject({method:'POST',url:'/api/life/action',headers,payload:{requestId:randomUUID(),...body}});return {status:r.statusCode,body:r.json()};},
    wallet:async()=>(await server.inject({method:'GET',url:'/api/life',headers})).json().balanceMinor as number,
    async shifts(count:number) {
      for(let i=0;i<count;i++) await testDb().query(
        `WITH t AS (INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($2,'treasury',1,'market_work') RETURNING id),
         w AS (UPDATE life_state SET balance_minor=balance_minor+1 WHERE character_id=$1)
         INSERT INTO market_shifts(character_id,started_at,ready_at,stock,task,placed,completed_at,xp_awarded,transfer_id)
         SELECT $1,now(),now(),'{water,apple,sandwich}','shelf_stock',3,clock_timestamp(),10,id FROM t`,[id,'wallet:'+id]);
    },
  };
}

run('a new character owns the starting conditions and can only wear its own clothes',async()=>{
  const r=await rig();
  try {
    const start=await r.state();
    expect(start).toMatchObject({age:rules.startAge,outfit:'rose',retired:false,education:['basic'],certificates:[],apprenticeship:null});
    expect(start.wardrobe).toEqual(['denim','plain','rose','sneakers']);
    expect(start.quests).toEqual(starterQuests.map(quest=>({id:quest.id,done:false,claimed:false})));
    expect((await testDb().query('SELECT 1 FROM ledger_accounts WHERE id=$1',['bank:'+r.id])).rows).toHaveLength(1);
    expect((await r.act({kind:'equip',itemId:'amber'})).body).toEqual({code:'CLOTHES_MISSING'});
    expect((await r.act({kind:'equip',itemId:'plain'})).body.outfit).toBe('plain');
    expect((await r.server.inject({method:'GET',url:'/api/session',headers:r.headers})).json().character.outfit).toBe('plain');
    expect((await r.act({kind:'equip',itemId:'crown'})).status).toBe(400);
    expect((await r.act({kind:'retire',extra:1})).status).toBe(400);
  } finally {await r.server.close();}
},20000);

run('starter quests follow real actions and pay each reward exactly once',async()=>{
  const r=await rig();
  try {
    expect((await r.act({kind:'claim_quest',questId:'shop'})).body).toEqual({code:'QUEST_OPEN'});
    await place(r.headers,{zone:'district',x:spots.park.x,z:spots.park.z});
    const {portals}=await import('../packages/world-system/src/index');
    for(const [index,portal] of (['lodging','market'] as const).entries()) {
      const at=portals[portal].outside;
      await place(r.headers,{zone:'district',...at});
      const entered=await r.server.inject({method:'POST',url:'/api/presence/portal',headers:r.headers,
        payload:{sequence:index+1,zone:'district',x:at.x,z:at.z,way:{kind:'enter',room:portal}}});
      expect(entered.json()).toMatchObject({accepted:true,zone:portal});
    }
    expect((await r.life({kind:'buy',sku:'water'})).status).toBe(200);
    expect((await r.life({kind:'consume',sku:'water'})).status).toBe(200);
    expect((await r.life({kind:'deposit',amountMinor:100})).status).toBe(200);
    await r.shifts(1);
    expect((await r.state()).quests.every((quest:{done:boolean})=>quest.done)).toBe(true);
    const before=await r.wallet();
    for(const quest of starterQuests) {
      const claims=await Promise.all([r.act({kind:'claim_quest',questId:quest.id}),r.act({kind:'claim_quest',questId:quest.id})]);
      expect(claims.map(claim=>claim.status)).toEqual([200,200]);
    }
    expect(await r.wallet()).toBe(before+starterQuests.reduce((sum,quest)=>sum+quest.rewardMinor,0));
    const {rows:[sum]}=await testDb().query('SELECT sum(delta_minor)::int AS total FROM ledger_entries WHERE account_id=$1',['wallet:'+r.id]);
    expect(sum.total).toBe(await r.wallet());
  } finally {await r.server.close();}
},20000);

run('apprenticeship is for 16–17, counts finished tasks and gives one certificate',async()=>{
  const r=await rig(), late=await rig();
  try {
    await r.shifts(2);                                       // work before the apprenticeship does not count
    expect((await r.act({kind:'finish_apprenticeship'})).body).toEqual({code:'APPRENTICESHIP_MISSING'});
    expect((await r.act({kind:'start_apprenticeship',trade:'construction'})).status).toBe(400);
    expect((await r.act({kind:'start_apprenticeship',trade:'market'})).body.apprenticeship).toEqual({trade:'market',progress:0,completed:false});
    expect((await r.act({kind:'start_apprenticeship',trade:'barber'})).body).toEqual({code:'APPRENTICESHIP_TAKEN'});
    await r.shifts(apprenticeshipRules.tasks-1);
    expect((await r.act({kind:'finish_apprenticeship'})).body).toEqual({code:'APPRENTICESHIP_OPEN'});
    await r.shifts(1);
    await grow(r.headers,2);                                 // started in time, may finish as an adult
    const before=await r.wallet();
    const done=await Promise.all([r.act({kind:'finish_apprenticeship'}),r.act({kind:'finish_apprenticeship'})]);
    expect(done[1].body.certificates).toEqual(['apprentice_market']);
    expect(await r.wallet()).toBe(before+apprenticeshipRules.rewardMinor);
    await grow(late.headers,2);
    expect((await late.act({kind:'start_apprenticeship',trade:'market'})).body).toEqual({code:'TOO_OLD'});
  } finally {await r.server.close();await late.server.close();}
},20000);

run('retirement opens at 60, keeps everything, pays once a day and can be undone',async()=>{
  const r=await rig();
  try {
    await grow(r.headers,43.5);
    expect((await r.act({kind:'retire'})).body).toEqual({code:'TOO_YOUNG'});
    expect((await r.act({kind:'claim_pension'})).body).toEqual({code:'NOT_RETIRED'});
    await grow(r.headers,1);
    await place(r.headers,spots.market);
    expect((await r.life({kind:'start_work'})).status).toBe(200);
    expect((await r.act({kind:'retire'})).body).toEqual({code:'RETIRE_BUSY'});
    await testDb().query('DELETE FROM life_actions WHERE character_id=$1',[r.id]);
    await testDb().query('DELETE FROM market_shifts WHERE character_id=$1',[r.id]);
    const before=await r.wallet();
    expect((await r.act({kind:'retire'})).body).toMatchObject({retired:true,age:60,wardrobe:['denim','plain','rose','sneakers']});
    expect(await r.wallet()).toBe(before);
    expect((await r.life({kind:'start_work'})).body).toEqual({code:'RETIRED'});
    await Promise.all([r.act({kind:'claim_pension'}),r.act({kind:'claim_pension'})]);
    expect(await r.wallet()).toBe(before+pensionRules.dailyMinor);
    expect((await r.act({kind:'return_to_work'})).body.retired).toBe(false);
    expect((await r.life({kind:'start_work'})).status).toBe(200);
    await grow(r.headers,90);
    expect((await r.state()).age).toBe(150);                 // growing old never takes the account away
  } finally {await r.server.close();}
},20000);

run('changing or pausing the calendar never rewrites ages that have already been reached',async()=>{
  const r=await rig(), db=testDb();
  try {
    await grow(r.headers,2.5);
    const read=async()=>(await r.server.inject({method:'GET',url:'/api/calendar'})).json();
    const before=await read();
    // Inside one rolled-back transaction, so parallel test files never see the changed calendar.
    const client=await (db as unknown as {connect:()=>Promise<{query:typeof db.query;release:()=>void}>}).connect();
    try {
      await client.query('BEGIN');
      const age=async()=>(await client.query('SELECT character_age(age,born_year) AS age,game_days_now() AS day FROM characters WHERE id=$1',[r.id])).rows[0];
      const a=await age();
      await client.query('SELECT set_game_calendar(1,1,false)');
      const b=await age();
      expect(b.age).toBe(18);
      expect(b.day).toBeCloseTo(a.day as number,6);
      await client.query("UPDATE game_calendar SET anchor_at=anchor_at-interval '3 minutes'");   // three fast years pass
      expect((await age()).age).toBe(21);
      await client.query('SELECT set_game_calendar(120,12,true)');
      await client.query("UPDATE game_calendar SET anchor_at=anchor_at-interval '10 days'");     // paused: nothing moves
      expect((await age()).age).toBe(21);
    } finally {await client.query('ROLLBACK');client.release();}
    const after=await read();
    expect(after.minutesPerDay).toBe(before.minutesPerDay);
    expect(after.day).toBeGreaterThanOrEqual(before.day);
  } finally {await r.server.close();}
},20000);

run('V2: a character year is 14 real days, and ageing pauses after 14 days away until the player plays again',async()=>{
  const r=await rig(), db=testDb();
  try {
    const client=await (db as unknown as {connect:()=>Promise<{query:typeof db.query;release:()=>void}>}).connect();
    const day=86400;
    try {
      await client.query('BEGIN');
      // Half a year lived so far, and the player has just played.
      await client.query('UPDATE characters SET born_year=game_years_now()-0.5,activity_at=now() WHERE id=$1',[r.id]);
      const age=async()=>(await client.query('SELECT character_age(age,born_year,activity_at) AS age FROM characters WHERE id=$1',[r.id])).rows[0].age as number;
      const start=await age();
      const pass=async(seconds:number)=>{
        await client.query("UPDATE game_calendar SET anchor_at=anchor_at-($1||' seconds')::interval",[seconds]);
        await client.query("UPDATE characters SET activity_at=activity_at-($1||' seconds')::interval WHERE id=$2",[seconds,r.id]);
      };
      // The calendar says 168 game days of two real hours: one year is 14 real days.
      expect((await client.query('SELECT days_per_year,real_minutes_per_day FROM game_calendar')).rows[0]).toMatchObject({days_per_year:168,real_minutes_per_day:120});
      await pass(6.9*day);
      expect(await age()).toBe(start);                          // 0.5 + 0.49 of a year: not yet
      await pass(0.3*day);
      expect(await age()).toBe(start+1);                        // 7.2 days after the half year it is a full year
      // Long away: 40 days without playing. Only the first 14 of them count, so exactly one more year (not two).
      await client.query('UPDATE characters SET born_year=game_years_now()-0.5,activity_at=now() WHERE id=$1',[r.id]);
      const base=await age();
      await pass(40*day);
      expect(await age()).toBe(base+1);
      // Back and playing: the age is still the same, the absence is given back, and the clock runs again.
      await client.query('SELECT touch_activity($1)',[r.id]);
      expect(await age()).toBe(base+1);
      await client.query('UPDATE characters SET activity_at=now() WHERE id=$1',[r.id]);
      await pass(6.9*day);
      expect(await age()).toBe(base+1);                         // half a year to go after the touch: 6.9 of 7 days passed
      await pass(0.2*day);
      expect(await age()).toBe(base+2);
      // A paused calendar never counts a pause on top of it.
      await client.query('SELECT set_game_calendar(120,168,true)');
      await client.query("UPDATE characters SET activity_at=now()-interval '90 days' WHERE id=$1",[r.id]);
      expect((await client.query('SELECT age_pause_years(activity_at) AS years FROM characters WHERE id=$1',[r.id])).rows[0].years).toBe(0);
    } finally {await client.query('ROLLBACK');client.release();}
  } finally {await r.server.close();}
},20000);
