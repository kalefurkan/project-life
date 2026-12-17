import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {coopRules} from '../packages/game-config/src/index';
import type {CoopState} from '../packages/shared/src/index';
import {createServer} from '../apps/game-server/src/server';
import {testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

async function person(server:ReturnType<typeof createServer>,name:string) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Coop-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  const id=created.json().character.id as string;
  const act=async(kind:string)=>{const r=await server.inject({method:'POST',url:'/api/coop/action',headers,payload:{kind}});return {status:r.statusCode,body:r.json()};};
  const look=async()=>(await server.inject({method:'GET',url:'/api/coop',headers})).json() as CoopState;
  const wait=()=>testDb().query("UPDATE coop_progress SET last_at=last_at-interval '1 minute' WHERE character_id=$1",[id]);
  const wallet=async()=>Number((await testDb().query('SELECT balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b);
  const share=async()=>{for(let i=0;i<coopRules.needEach;i++) {const r=await act('work');expect(r.status,JSON.stringify(r.body)).toBe(200);await wait();}};
  return {id,act,look,wait,wallet,share};
}

run('V2.1 co-op task: nobody finishes it alone; two players each do their share, each is paid once',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    // A clean day for this test: earlier runs may have left today's task behind.
    await testDb().query('DELETE FROM coop_progress');await testDb().query('DELETE FROM coop_tasks');
    const ada=await person(server,'Ortak Ada'), can=await person(server,'Ortak Can'), eve=await person(server,'Ortak Eve');
    expect(await ada.look()).toMatchObject({needEach:coopRules.needEach,partners:2,mine:0,finished:0,ready:false,claimed:false});
    expect((await ada.act('claim')).body.code).toBe('COOP_SHARE_OPEN');
    expect((await ada.act('work')).status).toBe(200);
    expect((await ada.act('work')).body.code).toBe('COOP_WAIT');            // one unit per cooldown
    await ada.wait();
    for(let i=1;i<coopRules.needEach;i++) {expect((await ada.act('work')).status).toBe(200);await ada.wait();}
    expect((await ada.act('work')).body.code).toBe('COOP_SHARE_DONE');      // nothing beyond the share
    expect(await ada.look()).toMatchObject({mine:coopRules.needEach,finished:1,ready:false});
    expect((await ada.act('claim')).body.code).toBe('COOP_PARTNER_MISSING'); // alone it never completes
    await can.share();
    expect(await can.look()).toMatchObject({finished:2,ready:true,claimed:false});
    const before=[await ada.wallet(),await can.wallet(),await eve.wallet()];
    expect((await eve.act('claim')).body.code).toBe('COOP_SHARE_OPEN');     // a bystander who did nothing is not paid
    expect((await ada.act('claim')).status).toBe(200);
    expect((await ada.act('claim')).body.code).toBe('COOP_CLAIMED');        // no second payment
    expect((await can.act('claim')).status).toBe(200);
    expect([await ada.wallet(),await can.wallet(),await eve.wallet()]).toEqual([before[0]+coopRules.rewardMinor,before[1]+coopRules.rewardMinor,before[2]]);
    const rows=(await testDb().query("SELECT count(*)::int AS n FROM ledger_transfers WHERE reason='coop_reward' AND debit_account=ANY($1)",[[`wallet:${ada.id}`,`wallet:${can.id}`]])).rows[0].n;
    expect(rows).toBe(2);
  } finally {await server.close();}
},60000);
