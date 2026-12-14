import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {applySettings,marketProducts,switchedOff,tunables,type AdminRole} from '../packages/game-config/src/index';
import type {PanelList,PanelMe,PanelStatus} from '../packages/shared/src/index';
import {createServer} from '../apps/game-server/src/server';
import {testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};
const password='Panel-test-passphrase-4';

test('a changed number stays inside its bounds and goes back when removed',()=>{
  const water=marketProducts[0], initial=water.priceMinor;
  applySettings({'price:water':initial*2,'off:premium:cabrio':false});
  expect(water.priceMinor).toBe(initial*2);
  expect(switchedOff('premium:cabrio')).toBe(true);
  applySettings({'price:water':initial*100});
  expect(water.priceMinor).toBe(initial);
  expect(switchedOff('premium:cabrio')).toBe(false);
  expect(tunables().every(item=>item.min<=item.initial&&item.initial<=item.max)).toBe(true);
});

run('roles reach only their parts, every change is recorded, suspension signs out and erasure removes the person',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  const person=async(name:string,role?:AdminRole)=>{
    const email=`${randomUUID()}@example.test`;
    const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email,password}});
    const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
    const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}})).json().character.id as string;
    await server.inject({method:'GET',url:'/api/life',headers});
    const {rows:[user]}=await db.query('SELECT id FROM users WHERE email=$1',[email]);
    if(role) await db.query('UPDATE users SET admin_role=$2 WHERE id=$1',[user!.id,role]);
    const call=async(url:string,payload?:Record<string,unknown>)=>{const r=await server.inject({method:payload?'POST':'GET',url,headers,payload});return {status:r.statusCode,body:r.json()};};
    const act=(body:Record<string,unknown>)=>call('/api/panel/action',body);
    return {id,user:String(user!.id),email,call,act};
  };
  try {
    const boss=await person('Selim Yetkili','super'), mod=await person('Gül Denetçi','moderator'), eco=await person('Kaan İktisat','economy'), player=await person('Deniz Oyuncu');

    expect((await player.call('/api/panel/me')).status).toBe(404);
    expect((await player.act({kind:'suspend',user:mod.user,reason:'deneme'})).status).toBe(404);
    const sections=((await mod.call('/api/panel/me')).body as PanelMe).sections.map(item=>item.id);
    expect(sections).toContain('reports');
    expect(sections).not.toContain('audit');
    expect((await mod.call('/api/panel/list/audit')).status).toBe(404);
    expect((await mod.call('/api/admin/economy')).status).toBe(404);
    expect((await eco.call('/api/admin/economy')).status).toBe(200);
    expect((await mod.act({kind:'money',character:player.id,amountMinor:500,reason:'deneme'})).status).toBe(404);
    expect((await eco.act({kind:'erase',user:player.user,confirm:player.email})).status).toBe(404);
    expect(((await boss.call('/api/panel/status')).body as PanelStatus).players!.accounts).toBeGreaterThan(3);

    // Money goes through the ledger, and never below zero.
    const wallet=async()=>Number((await db.query('SELECT balance_minor AS b FROM life_state WHERE character_id=$1',[player.id])).rows[0]!.b);
    const before=await wallet();
    expect((await eco.act({kind:'money',character:player.id,amountMinor:500,reason:'telafi'})).status).toBe(200);
    expect(await wallet()).toBe(before+500);
    expect((await eco.act({kind:'money',character:player.id,amountMinor:-(before+501),reason:'geri alma'})).body).toEqual({code:'INSUFFICIENT_FUNDS'});
    expect((await db.query("SELECT count(*)::int AS n FROM ledger_transfers WHERE reason='admin_adjust' AND debit_account=$1",['wallet:'+player.id])).rows[0]!.n).toBe(1);

    // A closed product is refused by the server; a price change reaches every client.
    try {
      expect((await boss.act({kind:'setting',key:'off:premium:cabrio',value:false})).status).toBe(200);
      expect((await player.call('/api/premium/buy',{item:'cabrio'})).body).toEqual({code:'SWITCHED_OFF'});
      expect((await boss.act({kind:'setting',key:'price:water',value:1_000})).status).toBe(200);
      expect((await player.call('/api/settings')).body['price:water']).toBe(1_000);
      expect((await boss.act({kind:'setting',key:'price:water',value:1})).body).toEqual({code:'OUT_OF_RANGE'});
      expect((await mod.act({kind:'setting',key:'price:water',value:900})).status).toBe(404);
    } finally {
      await boss.act({kind:'setting',key:'off:premium:cabrio',value:null});
      await boss.act({kind:'setting',key:'price:water',value:null});
    }

    expect((await mod.act({kind:'suspend',user:mod.user,reason:'kendim'})).body).toEqual({code:'OWN_ACCOUNT'});
    expect((await mod.act({kind:'suspend',user:player.user,reason:'kural ihlali'})).status).toBe(200);
    expect((await player.call('/api/life')).status).toBe(401);
    const login=()=>server.inject({method:'POST',url:'/api/login',headers:write,payload:{email:player.email,password}});
    expect((await login()).json()).toEqual({code:'ACCOUNT_SUSPENDED'});
    expect((await mod.act({kind:'unsuspend',user:player.user})).status).toBe(200);
    expect((await login()).statusCode).toBe(200);

    expect((await boss.act({kind:'erase',user:player.user,confirm:'yanlis@example.test'})).body).toEqual({code:'CONFIRM_MISMATCH'});
    expect((await boss.act({kind:'erase',user:mod.user,confirm:mod.email})).body).toEqual({code:'HAS_ROLE'});
    expect((await boss.act({kind:'erase',user:player.user,confirm:player.email})).status).toBe(200);
    expect((await login()).statusCode).toBe(401);
    expect((await db.query('SELECT name FROM characters WHERE id=$1',[player.id])).rows[0]!.name).toMatch(/^Silinmiş [a-p]{12}$/);
    const log=(await boss.call('/api/panel/list/audit?q=erase')).body as PanelList;
    expect(log.rows.some(row=>row.cells[3]!.includes(player.user))).toBe(true);
    expect(JSON.stringify(log)).not.toContain(player.email);
    for(const name of ['players','characters','companies','properties','npc','events']) expect((await boss.call(`/api/panel/list/${name}?q=a`)).status).toBe(200);
    expect((await boss.call('/api/panel/settings')).status).toBe(200);
    expect((await boss.call('/api/panel/taxes')).status).toBe(200);
    expect((await eco.act({kind:'tax',tax:'income',rate:500})).status).toBe(200);
  } finally {
    await db.query("DELETE FROM fiscal_rate_changes WHERE record_id IS NULL");
    await server.close();
  }
},60_000);
