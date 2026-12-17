import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {arenaRules} from '../packages/game-config/src/index';
import type {ArenaState} from '../packages/shared/src/index';
import {arenaBusy} from '../apps/game-server/src/arena';
import {createServer} from '../apps/game-server/src/server';
import {grow,testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

async function person(server:ReturnType<typeof createServer>,name:string,adult:boolean) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Arena-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  if(adult) await grow(headers,14);
  const id=created.json().character.id as string;
  const act=async(body:Record<string,unknown>)=>{const r=await server.inject({method:'POST',url:'/api/arena/action',headers,payload:body});return {status:r.statusCode,body:r.json()};};
  const look=async()=>(await server.inject({method:'GET',url:'/api/arena',headers})).json() as ArenaState;
  const cool=()=>testDb().query("UPDATE arena_matches SET a_last=a_last-interval '1 minute',b_last=b_last-interval '1 minute' WHERE $1 IN (a_id,b_id) AND status='active'",[id]);
  const wallet=async()=>Number((await testDb().query('SELECT balance_minor+bank_balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b);
  return {id,act,look,cool,wallet,headers};
}

run('V2.1 PvP arena: adults only, by choice, the server rolls and paces every strike, nobody loses money',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    await testDb().query("UPDATE arena_matches SET status='cancelled' WHERE status IN ('waiting','active')");
    const kid=await person(server,'Arena Çocuk',false), ada=await person(server,'Arena Ada',true), can=await person(server,'Arena Can',true);
    expect((await kid.look()).eligible).toBe(false);
    expect((await kid.act({kind:'open'})).body.code).toBe('ARENA_ADULTS_ONLY');
    expect(await ada.look()).toMatchObject({eligible:true,reason:null,mine:null,rewardMinor:arenaRules.rewardMinor});
    expect((await ada.act({kind:'strike'})).body.code).toBe('ARENA_NO_MATCH');
    const opened=await ada.act({kind:'open'});
    expect(opened.body.mine).toMatchObject({status:'waiting',opponent:null,myHp:arenaRules.hp});
    expect((await ada.act({kind:'open'})).body.code).toBe('ARENA_IN_MATCH');
    expect((await ada.act({kind:'strike'})).body.code).toBe('ARENA_WAITING');
    const seen=(await can.look()).open;
    expect(seen.map(item=>item.name)).toContain('Arena Ada');
    const id=seen.find(item=>item.name==='Arena Ada')!.id;
    expect((await kid.act({kind:'accept',id})).body.code).toBe('ARENA_ADULTS_ONLY');
    expect((await ada.act({kind:'accept',id})).body.code).toBe('ARENA_IN_MATCH');
    const before=[await ada.wallet(),await can.wallet()];
    expect((await can.act({kind:'accept',id})).body.mine).toMatchObject({status:'active',opponent:'Arena Ada'});
    expect((await kid.act({kind:'accept',id})).body.code).toBe('ARENA_ADULTS_ONLY');
    // Strikes: paced by the server, the damage within the rule, never sent by the client.
    const first=await can.act({kind:'strike'});
    expect(first.status).toBe(200);
    expect(first.body.mine.theirHp).toBeLessThanOrEqual(arenaRules.hp-arenaRules.minDamage);
    expect(first.body.mine.theirHp).toBeGreaterThanOrEqual(arenaRules.hp-arenaRules.maxDamage);
    expect((await can.act({kind:'strike'})).body.code).toBe('ARENA_WAIT');
    expect((await can.act({kind:'strike',damage:999}).catch(()=>({status:400}))).status).toBe(400);
    // Work is closed while in a match, and for a while after losing one.
    expect(await arenaBusy(testDb() as never,ada.id)).toBe('ARENA_ACTIVE');
    let winner=can, loser=ada, guard=0, state=first.body as ArenaState;
    while(state.mine&&guard++<40) {await winner.cool();const r=await winner.act({kind:'strike'});expect(r.status).toBe(200);state=r.body;}
    expect(state.mine).toBeNull();
    expect(state.last).toMatchObject({won:true,opponent:'Arena Ada'});
    // The winner got the reward from the treasury; the loser lost nothing but time.
    expect([await ada.wallet(),await can.wallet()]).toEqual([before[0],before[1]+arenaRules.rewardMinor]);
    const lost=await loser.look();
    expect(lost).toMatchObject({eligible:false,reason:'RECOVERING'});
    expect(Date.parse(lost.recoveringUntil!)).toBeGreaterThan(Date.now()+(arenaRules.recoverySeconds-30)*1000);
    expect((await loser.act({kind:'open'})).body.code).toBe('RECOVERING');
    expect(await arenaBusy(testDb() as never,loser.id)).toBe('RECOVERING');
    expect((await winner.look()).eligible).toBe(true);
    const paid=(await testDb().query("SELECT count(*)::int AS n FROM ledger_transfers WHERE reason='arena_reward' AND debit_account=$1",[`wallet:${winner.id}`])).rows[0].n;
    expect(paid).toBe(1);
    // A second match: leaving it hands the win to the other, and an unaccepted one can be withdrawn.
    await testDb().query('DELETE FROM arena_recovery');
    expect((await ada.act({kind:'open'})).status).toBe(200);
    expect((await ada.act({kind:'cancel'})).body.mine).toBeNull();
    expect((await ada.act({kind:'open'})).status).toBe(200);
    const id2=(await can.look()).open.find(item=>item.name==='Arena Ada')!.id;
    expect((await can.act({kind:'accept',id:id2})).status).toBe(200);
    expect((await ada.act({kind:'cancel'})).body.code).toBe('ARENA_ACTIVE');
    const cash=await can.wallet();
    expect((await ada.act({kind:'yield'})).body.mine).toBeNull();
    expect(await can.wallet()).toBe(cash+arenaRules.rewardMinor);
    expect((await ada.look()).reason).toBe('RECOVERING');
  } finally {await server.close();}
},60000);
