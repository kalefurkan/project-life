import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {needActivities,needRules,needs} from '../packages/game-config/src/index';
import {activitySpots} from '../packages/world-system/src/index';
import {motivatedXp,passTime,unfitForWork} from '../apps/game-server/src/needs';
import {createServer} from '../apps/game-server/src/server';
import type {LifeState} from '../packages/shared/src/index';
import {place,spots,testDb} from './support';

const run=process.env.LIFE_TEST_DATABASE_URL?test:test.skip;
type Kind=Exclude<keyof typeof needActivities,'sit'>;
async function rig() {
  const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'};
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Needs-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'sage'}})).json().character.id as string;
  const post=async(url:string,payload:object)=>{const r=await server.inject({method:'POST',url,headers,payload});return {status:r.statusCode,body:r.json() as LifeState&{code?:string}};};
  return {server,headers,id,
    state:async()=>(await server.inject({method:'GET',url:'/api/life',headers})).json() as LifeState,
    activity:(body:object)=>post('/api/life/activity',body),
    life:(body:object)=>post('/api/life/action',{requestId:randomUUID(),...body}),
    set:(values:Record<string,number>)=>testDb().query(`UPDATE life_state SET ${Object.entries(values).map(([k,v])=>`${k}=${v}`).join(',')} WHERE character_id=$1`,[id]),
    ready:()=>testDb().query('UPDATE need_activities SET ready_at=clock_timestamp() WHERE character_id=$1 AND ended_at IS NULL',[id]),
    at:(kind:Kind)=>place(headers,activitySpots[kind]),
    async work() {
      await place(headers,spots.market);
      const shift=(await post('/api/life/action',{requestId:randomUUID(),kind:'start_work'})).body.marketShift!;
      const shelves:Record<string,string>={water:'drinks',apple:'produce',sandwich:'ready-meals'};
      for(const sku of shift.stock) await post('/api/life/action',{requestId:randomUUID(),kind:'place_stock',shiftId:shift.id,sku,shelf:shelves[sku]});
      await testDb().query('UPDATE market_shifts SET ready_at=clock_timestamp() WHERE id=$1',[shift.id]);
      return post('/api/life/action',{requestId:randomUUID(),kind:'finish_work',shiftId:shift.id});
    },
  };
}

run('each activity needs its place and its time, changes exactly its needs and counts once',async()=>{
  const r=await rig();
  try {
    const start=await r.state();
    for(const need of Object.keys(needs)) expect(start[need as keyof LifeState]).toBeTypeOf('number');
    expect((await r.activity({kind:'start',activity:'sleep'})).body).toEqual({code:'WRONG_PLACE'});
    expect((await r.activity({kind:'start',activity:'fly'})).status).toBe(400);
    expect((await r.server.inject({method:'POST',url:'/api/life/activity',headers:{'x-life-request':'1'},payload:{kind:'start',activity:'sleep'}})).statusCode).toBe(401);
    for(const kind of (Object.keys(needActivities) as Kind[]).filter(kind=>kind!==('sit' as string))) {   // sit: tests/homes.spec.ts
      const before=Object.fromEntries(Object.keys(needs).map(need=>[need,50]));
      await r.set(before);
      await r.at(kind);
      const open=(await r.activity({kind:'start',activity:kind})).body.activity!;
      expect(open.kind).toBe(kind);
      expect((await r.activity({kind:'start',activity:kind})).body).toEqual({code:'ACTIVITY_ACTIVE'});
      expect((await r.activity({kind:'finish',id:open.id})).body).toEqual({code:'ACTIVITY_EARLY'});
      await r.ready();
      await place(r.headers,spots.office);
      expect((await r.activity({kind:'finish',id:open.id})).body).toEqual({code:'WRONG_PLACE'});
      await r.at(kind);
      const done=await Promise.all([r.activity({kind:'finish',id:open.id}),r.activity({kind:'finish',id:open.id})]);
      expect(done.map(item=>item.status)).toEqual([200,200]);
      const after=await r.state();
      for(const need of Object.keys(needs)) {
        const expected=Math.max(0,Math.min(100,50+(needActivities[kind].effects[need as keyof typeof needs]??0)));
        expect([kind,need,after[need as keyof LifeState]]).toEqual([kind,need,expected]);
      }
      expect(after.activity).toBeNull();
    }
    await r.set({hygiene:100});
    await r.at('shower');
    expect((await r.activity({kind:'start',activity:'shower'})).body).toEqual({code:'NEEDS_FULL'});
    await r.set({energy:5});
    await r.at('sport');
    expect((await r.activity({kind:'start',activity:'sport'})).body).toEqual({code:'NEEDS_LOW'});
    await r.at('rest');
    const open=(await r.activity({kind:'start',activity:'rest'})).body.activity!;
    const stress=(await r.state()).stress;
    expect((await r.activity({kind:'cancel',id:open.id})).body).toMatchObject({activity:null,stress});
    await r.ready();
    expect((await r.activity({kind:'finish',id:open.id})).body).toEqual({code:'ACTIVITY_MISSING'});
  } finally {await r.server.close();}
},30000);

run('work costs energy, wears the character out faster when it is done back to back, and unfit characters rest first',async()=>{
  const r=await rig();
  try {
    const start=await r.state();
    const first=(await r.work()).body, second=(await r.work()).body;
    expect(first.energy).toBeLessThan(start.energy);
    expect(first.hygiene).toBe(start.hygiene-4);
    expect(first.motivation).toBe(start.motivation-1);
    expect(second.stress-first.stress).toBeGreaterThan(first.stress-start.stress);
    await testDb().query("UPDATE life_state SET last_worked_at=now()-interval '1 hour' WHERE character_id=$1",[r.id]);
    expect((await r.work()).body.stress-second.stress).toBe(first.stress-start.stress);   // a pause resets the streak
    await r.set({happiness:90,stress:0});
    await testDb().query("UPDATE life_state SET last_worked_at=NULL WHERE character_id=$1",[r.id]);
    expect((await r.work()).body.stress).toBe(Math.ceil(needRules.work.stress.base/2));
    await r.set({fullness:90,hydration:90,energy:90,motivation:95});
    const xp=(await r.state()).marketXp;
    expect((await r.work()).body.marketXp).toBe(xp+motivatedXp(10,95));
    expect(motivatedXp(10,95)).toBe(12);
    for(const [values,code] of [[{stress:95},'STRESS_HIGH'],[{stress:0,health:5},'HEALTH_LOW'],[{health:90,hygiene:3},'HYGIENE_LOW']] as const) {
      await r.set(values);
      expect((await r.life({kind:'start_work'})).body).toEqual({code});
    }
    expect(unfitForWork({health:90,hygiene:80,stress:10})).toBeNull();
    await r.set({fullness:10,hygiene:80});
    expect((await r.life({kind:'buy',sku:'apple'})).status).toBe(200);
    expect((await r.life({kind:'consume',sku:'apple'})).body.fullness).toBe(24);           // eating takes hunger away
  } finally {await r.server.close();}
},30000);

run('time only touches connected characters, moves slowly and never past the floor',async()=>{
  const r=await rig(), away=await rig();
  try {
    const before=await r.state(), offline=await away.state();
    const db=testDb() as unknown as Parameters<typeof passTime>[0];
    await passTime(db,[r.id]);
    const after=await r.state();
    expect(after).toMatchObject({fullness:before.fullness-1,hydration:before.hydration-1,energy:before.energy-1,hygiene:before.hygiene-1,
      social:before.social-1,happiness:before.happiness-1,health:before.health+1,stress:before.stress-1});
    expect(Math.abs(after.motivation-before.motivation)).toBeLessThanOrEqual(1);
    expect(await away.state()).toEqual(offline);                                            // offline: nothing at all
    for(let i=0;i<150;i++) await passTime(db,[r.id]);
    const low=await r.state();
    for(const need of ['fullness','hydration','energy','hygiene','social','happiness'] as const) expect(low[need]).toBe(needRules.time.floor);
    expect(low.health).toBeGreaterThanOrEqual(needRules.time.floor);
    expect(low.stress).toBeLessThanOrEqual(needRules.time.stressCeiling);
    expect(unfitForWork(low)).toBeNull();                                                   // standing still never locks anyone out
    await r.set({fullness:5});
    await passTime(db,[r.id]);
    expect((await r.state()).fullness).toBe(5);
  } finally {await r.server.close();await away.server.close();}
},30000);
