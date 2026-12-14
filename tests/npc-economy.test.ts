import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import type {Pool} from '../apps/game-server/node_modules/@types/pg/index.js';
import {goods,npcDailyCap,npcEconomy} from '../packages/game-config/src/index';
import type {NpcRequestState,SupplyState} from '../packages/shared/src/index';
import {npcSweep} from '../apps/game-server/src/npc';
import {createServer} from '../apps/game-server/src/server';
import {credit,testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

test('NPC demand falls as players buy, down to a floor',()=>{
  expect(npcDailyCap(0)).toBe(npcEconomy.customer.dailyMinor);
  expect(npcDailyCap(1_000)).toBe(npcEconomy.customer.dailyMinor-1_000);
  expect(npcDailyCap(1_000_000)).toBe(npcEconomy.customer.dailyMinor*npcEconomy.customer.minShare);
});

async function person(server:ReturnType<typeof createServer>,name:string) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Npc-test-passphrase-7'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  const call=async(url:string,payload?:Record<string,unknown>)=>{const r=await server.inject({method:payload?'POST':'GET',url,headers,payload});return {status:r.statusCode,body:r.json()};};
  return {id:created.json().character.id as string,headers,call};
}
async function company(owner:string,sector:string,site:string,fundMinor:number) {
  const account='fixture-company:'+randomUUID(), db=testDb();
  await db.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
  const {rows:[row]}=await db.query("INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor) VALUES ($1,$2,'sole',$3,$4,$5) RETURNING id",
    [owner,'Komşu '+randomUUID().slice(0,8),sector,account,fundMinor]);
  await db.query('INSERT INTO company_sites(company_id,site,main) VALUES ($1,$2,true)',[row.id,site]);
  if(fundMinor) await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',$2,'company_funding')",[account,fundMinor]);
  return String(row.id);
}
const balanceOf=async(id:string)=>Number((await testDb().query('SELECT balance_minor AS b FROM companies WHERE id=$1',[id])).rows[0].b);

run('NPC workers fill missing hands for a daily wage and NPC customers buy up to the daily cap',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  try {
    const owner=await person(server,'Nuri Üretici'), farm=await company(owner.id,'production','factory',npcEconomy.worker.dailyWageMinor*3);
    const supply=(body:Record<string,unknown>)=>owner.call('/api/supply/action',body);
    const look=async()=>(await owner.call('/api/supply')).body as SupplyState;
    await db.query("INSERT INTO company_goods(company_id,good,quality,quantity) VALUES ($1,'flour',1,1),($1,'vegetables',1,1)",[farm]);
    // Packaged food needs two people: the owner alone cannot make it, an NPC hand can.
    expect((await supply({kind:'produce',good:'packaged_food',batches:1})).body).toEqual({code:'LABOR_SHORT'});
    expect((await supply({kind:'hire_npc'})).status).toBe(200);
    expect(await balanceOf(farm)).toBe(npcEconomy.worker.dailyWageMinor*2);
    expect((await supply({kind:'produce',good:'packaged_food',batches:1})).status).toBe(200);
    expect((await supply({kind:'hire_npc'})).status).toBe(200);
    expect((await supply({kind:'hire_npc'})).body).toEqual({code:'NPC_LIMIT'});

    // A worker whose day is over is paid; one the company cannot pay leaves.
    await db.query("UPDATE npc_workers SET paid_until=clock_timestamp()-interval '1 second' WHERE company_id=$1",[farm]);
    await npcSweep(db as unknown as Pool,[farm]);
    expect((await look()).company?.npcWorkers).toHaveLength(1);
    expect(await balanceOf(farm)).toBe(0);

    // Customers only take priced goods, never an overpriced one, and stop at the cap.
    await db.query("INSERT INTO company_goods(company_id,good,quality,quantity) VALUES ($1,'flour',1,100) ON CONFLICT (company_id,good,quality) DO UPDATE SET quantity=100",[farm]);
    await npcSweep(db as unknown as Pool,[farm]);
    expect(await balanceOf(farm)).toBe(0);
    await supply({kind:'price',good:'flour',priceMinor:goods.flour.priceMinor*2});
    await npcSweep(db as unknown as Pool,[farm]);
    expect(await balanceOf(farm)).toBe(0);
    await supply({kind:'price',good:'flour',priceMinor:goods.flour.priceMinor});
    for(let pass=0;pass<npcEconomy.customer.passes+3;pass++) await npcSweep(db as unknown as Pool,[farm]);
    const sales=(await look()).company!.npcSales;
    expect(sales.units).toBeGreaterThan(0);
    expect(sales.amountMinor).toBeLessThanOrEqual(npcEconomy.customer.dailyMinor);
    expect(sales.amountMinor).toBeGreaterThan(npcEconomy.customer.dailyMinor-goods.flour.priceMinor);
    expect(await balanceOf(farm)).toBe(sales.amountMinor);
  } finally {await server.close();}
});

run('the day brings NPC requests: an item from the bag or an errand across town, paid once',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  try {
    const me=await person(server,'Naz Komşu');
    await credit(me.headers,100_000);
    const list=async()=>(await me.call('/api/npc/requests')).body as NpcRequestState;
    const claim=(requestId:string)=>me.call('/api/npc/requests/claim',{requestId});
    const first=await list();
    expect(first.requests).toHaveLength(npcEconomy.request.perDay);
    expect((await list()).requests.map(item=>item.id)).toEqual(first.requests.map(item=>item.id));
    const [bring,,visit]=first.requests;
    expect((await claim(bring!.id)).body).toEqual({code:'REQUEST_ITEMS'});
    expect((await claim(visit!.id)).body).toEqual({code:'REQUEST_PLACE'});
    const {rows:[stored]}=await db.query('SELECT sku,hood FROM npc_requests WHERE id=$1',[bring!.id]);
    await db.query('INSERT INTO inventory_items(character_id,sku,quantity) VALUES ($1,$2,5)',[me.id,stored.sku]);
    const wallet=async()=>Number((await db.query('SELECT balance_minor AS b FROM life_state WHERE character_id=$1',[me.id])).rows[0].b);
    const before=await wallet();
    expect((await claim(bring!.id)).status).toBe(200);
    expect(await wallet()).toBe(before+bring!.rewardMinor);
    expect((await claim(bring!.id)).body).toEqual({code:'REQUEST_MISSING'});
    expect((await list()).requests[0]!.done).toBe(true);
  } finally {await server.close();}
});
