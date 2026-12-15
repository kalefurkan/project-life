import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {batchQuality,furnitureUnits,goods,npcShare,supplyRules} from '../packages/game-config/src/index';
import type {SupplyState} from '../packages/shared/src/index';
import {createServer} from '../apps/game-server/src/server';
import {credit,place,spots,testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

test('NPC share falls with each player producer, keeps a floor, and an admin override wins',()=>{
  expect(npcShare(0)).toBe(1);
  expect(npcShare(2)).toBeCloseTo(.7);
  expect(npcShare(20)).toBe(supplyRules.npc.minShare);
  expect(npcShare(3,0)).toBe(0);
  expect(npcShare(0,.5)).toBe(.5);
  expect(npcShare(0,7)).toBe(1);
});
test('batch quality follows the inputs and rises with twice the people',()=>{
  expect(batchQuality([],1,1)).toBe(1);
  expect(batchQuality([],2,1)).toBe(2);
  expect(batchQuality([3,3],1,1)).toBe(3);
  expect(batchQuality([3,3],4,1)).toBe(3);
  expect(batchQuality([1,2],1,2)).toBe(2);
  expect(furnitureUnits(600)).toBe(1);
  expect(furnitureUnits(30_000)).toBe(10);
});

async function person(server:ReturnType<typeof createServer>,name:string,walletMinor=0) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Supply-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  if(walletMinor) await credit(headers,walletMinor);
  const supply=async(body:Record<string,unknown>)=>{const r=await server.inject({method:'POST',url:'/api/supply/action',headers,payload:body});return {status:r.statusCode,body:r.json()};};
  const look=async()=>(await server.inject({method:'GET',url:'/api/supply',headers})).json() as SupplyState;
  return {id:created.json().character.id as string,headers,supply,look};
}
/** A company at the given premises, funded through the ledger so the books stay balanced. */
async function company(owner:string,sector:string,site:string,fundMinor:number) {
  const account='fixture-company:'+randomUUID(), db=testDb();
  await db.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
  const {rows:[row]}=await db.query("INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor) VALUES ($1,$2,'sole',$3,$4,$5) RETURNING id,account_id",
    [owner,'Tedarik '+randomUUID().slice(0,8),sector,account,fundMinor]);
  await db.query('INSERT INTO company_sites(company_id,site,main) VALUES ($1,$2,true)',[row.id,site]);
  await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',$2,'company_funding')",[account,fundMinor]);
  return {id:String(row.id),account};
}
const balanceOf=async(id:string)=>Number((await testDb().query('SELECT balance_minor AS b FROM companies WHERE id=$1',[id])).rows[0].b);
const ledgerOf=async(account:string)=>Number((await testDb().query('SELECT coalesce(sum(delta_minor),0) AS b FROM ledger_entries WHERE account_id=$1',[account])).rows[0].b);
const finish=async(companyId:string)=>{
  await testDb().query("UPDATE production_runs SET ready_at=clock_timestamp()-interval '1 second' WHERE company_id=$1 AND done_at IS NULL",[companyId]);
  await testDb().query("UPDATE supply_deliveries SET ready_at=clock_timestamp()-interval '1 second' WHERE company_id=$1 AND done_at IS NULL",[companyId]);
};

run('food chain: a farm grows wheat, a factory buys it carried by a logistics company and mills flour, a shop sells a sandwich',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  const before=(await db.query('SELECT npc_share AS v FROM supply_settings')).rows[0].v;
  try {
    // Players fill everything they can: the NPC producers step back for this test.
    await db.query('UPDATE supply_settings SET npc_share=0');
    // Farms and carriers left over from earlier runs (here or in the browser test) would undercut this one.
    await db.query("UPDATE companies SET closed_at=clock_timestamp() WHERE account_id LIKE 'fixture-company:%' AND (name LIKE 'Tedarik %' OR sector IN ('agriculture','logistics')) AND closed_at IS NULL");
    const fa=await person(server,'Fatma Çiftçi'), ok=await person(server,'Okan Fabrika'), le=await person(server,'Levent Nakliye'), su=await person(server,'Suna Market');
    const farm=await company(fa.id,'agriculture','farm',500_000), mill=await company(ok.id,'production','factory',500_000);
    const truck=await company(le.id,'logistics','rail',100_000), shop=await company(su.id,'retail','depot',500_000);
    await db.query("INSERT INTO company_vehicles(company_id,model) VALUES ($1,'truck')",[truck.id]);

    // The farm: what it can make, a wrong good, a batch, and the output after the run ends.
    expect((await fa.look()).company?.makeable).toEqual(expect.arrayContaining(['wheat','vegetables','timber']));
    expect((await fa.supply({kind:'produce',good:'flour',batches:1})).body).toEqual({code:'GOOD_NOT_MADE_HERE'});
    expect((await fa.supply({kind:'produce',good:'wheat',batches:2})).status).toBe(200);
    expect((await fa.supply({kind:'produce',good:'wheat',batches:1})).body).toEqual({code:'RUN_OPEN'});
    // Growing raw goods still costs a part of their price.
    expect(await balanceOf(farm.id)).toBe(500_000-Math.round(goods.wheat.priceMinor*supplyRules.rawCost)*goods.wheat.batch*2);
    await finish(farm.id);
    const grown=await fa.look();
    expect(grown.company?.goods).toEqual([{good:'wheat',quality:1,quantity:12}]);
    expect(grown.company?.runs).toEqual([]);
    expect((await fa.supply({kind:'price',good:'wheat',priceMinor:1})).body).toEqual({code:'PRICE_RANGE'});
    expect((await fa.supply({kind:'price',good:'wheat',priceMinor:50})).status).toBe(200);

    // The factory cannot mill without wheat, then buys the farm's wheat; the truck company earns the carrying.
    expect((await ok.supply({kind:'produce',good:'flour',batches:1})).body).toEqual({code:'INPUT_MISSING'});
    expect((await ok.supply({kind:'buy',good:'stone',quantity:1})).status).toBe(200); // stone: a cement input, from the NPC mine
    expect((await ok.supply({kind:'buy',good:'furniture',quantity:1})).body).toEqual({code:'GOOD_NOT_USED'});
    const farmBefore=await balanceOf(farm.id), truckBefore=await balanceOf(truck.id);
    expect((await ok.supply({kind:'buy',good:'wheat',quantity:4})).status).toBe(200);
    expect(await balanceOf(farm.id)).toBe(farmBefore+200);
    const {rows:[ship]}=await db.query('SELECT * FROM supply_shipments WHERE buyer_company=$1 AND good=$2',[mill.id,'wheat']);
    expect(ship).toMatchObject({seller_company:farm.id,carrier_company:truck.id,quantity:4,goods_minor:200,purpose:'input'});
    expect(ship.carry_minor).toBeGreaterThan(0);
    expect(await balanceOf(truck.id)).toBe(truckBefore+Number(ship.carry_minor));
    expect(await balanceOf(mill.id)).toBe(await ledgerOf(mill.account));
    expect((await fa.look()).company?.goods).toEqual([{good:'wheat',quality:1,quantity:8}]);
    // §19: the wheat is on the road first; the mill cannot use it until it arrives.
    const road=(await ok.look()).company;
    expect(road?.transit).toMatchObject([{good:'wheat',quantity:4}]);
    expect(road?.goods.find(item=>item.good==='wheat')).toBeUndefined();
    expect((await ok.supply({kind:'produce',good:'flour',batches:1})).body).toEqual({code:'INPUT_MISSING'});
    await finish(mill.id);
    expect((await ok.look()).company?.transit).toEqual([]);

    // Two batches of flour from four wheat; the output is quality 1 like its input.
    expect((await ok.supply({kind:'produce',good:'flour',batches:3})).body).toEqual({code:'INPUT_MISSING'});
    expect((await ok.supply({kind:'produce',good:'flour',batches:2})).status).toBe(200);
    await finish(mill.id);
    expect((await ok.look()).company?.goods).toEqual(expect.arrayContaining([{good:'flour',quality:1,quantity:6}]));

    // The shop stocks packaged food (no player makes it yet: the NPC factory does), then sells a sandwich over the counter.
    expect((await su.supply({kind:'buy',good:'wheat',quantity:1})).body).toEqual({code:'GOOD_NOT_USED'});
    expect((await su.supply({kind:'buy',good:'packaged_food',quantity:50})).status).toBe(200);
    const shopBefore=await balanceOf(shop.id);
    const buyer=await person(server,'Deniz Alıcı');
    await place(buyer.headers,spots.market);
    const bought=await server.inject({method:'POST',url:'/api/life/action',headers:buyer.headers,payload:{kind:'buy',sku:'sandwich',requestId:randomUUID()}});
    expect(bought.statusCode).toBe(200);
    expect(bought.json()).toMatchObject({balanceMinor:22800,inventory:[{sku:'sandwich',quantity:1}]});
    const {rows:[sale]}=await db.query('SELECT * FROM supply_shipments WHERE buyer_character=$1',[buyer.id]);
    expect(sale).toMatchObject({good:'packaged_food',purpose:'shelf',goods_minor:2200,carry_minor:0});
    if(sale.seller_company===shop.id) expect(await balanceOf(shop.id)).toBeGreaterThan(shopBefore); // VAT already taken out
    expect(await balanceOf(shop.id)).toBe(await ledgerOf(shop.account));
  } finally {
    await db.query('UPDATE supply_settings SET npc_share=$1',[before]);
    await server.close();
  }
});

run('without player stock the NPC producers fill the order at the usual price and nothing runs out',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const owner=await person(server,'Nur Fabrika');
    const factory=await company(owner.id,'production','factory',100_000);
    expect((await owner.supply({kind:'buy',good:'stone',quantity:6})).status).toBe(200);
    const state=await owner.look();
    expect(state.company?.goods.find(item=>item.good==='stone')?.quantity).toBe(6);
    expect(state.company?.used).toBe(6*goods.stone.bulk);
    expect(await balanceOf(factory.id)).toBe(100_000-6*goods.stone.priceMinor); // NPC stone: the usual price, no carrying
    expect((await owner.supply({kind:'buy',good:'stone',quantity:60})).status).toBe(200);
    expect((await owner.supply({kind:'buy',good:'stone',quantity:60})).body).toEqual({code:'STORE_FULL'});
    expect((await owner.supply({kind:'produce',good:'cement',batches:2})).status).toBe(200);
    expect((await owner.look()).company?.runs).toHaveLength(1);
  } finally {await server.close();}
});

run('only a manager sets the NPC share; empty goes back to the automatic rule and every change is audited',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  const before=(await db.query('SELECT npc_share AS v FROM supply_settings')).rows[0].v;
  try {
    const admin=await person(server,'Yönetici Yeşim');
    const get=()=>server.inject({method:'GET',url:'/api/admin/supply',headers:admin.headers});
    const set=(npcShare:unknown)=>server.inject({method:'POST',url:'/api/admin/supply',headers:admin.headers,payload:{npcShare}});
    expect((await get()).statusCode).toBe(404);
    expect((await set(.5)).statusCode).toBe(404);
    await db.query('UPDATE users SET is_admin=true WHERE id=(SELECT user_id FROM characters WHERE id=$1)',[admin.id]);
    expect((await set(1.5)).statusCode).toBe(400);
    const half=(await set(.5)).json();
    expect(half.override).toBe(.5);
    expect(half.goods).toHaveLength(13);
    expect(half.goods.every((item:{share:number})=>item.share===.5)).toBe(true);
    const auto=(await set(null)).json();
    expect(auto.override).toBeNull();
    expect(auto.goods.every((item:{producers:number;share:number})=>item.share===npcShare(item.producers))).toBe(true);
    expect((await db.query("SELECT 1 FROM admin_audit WHERE event='supply' AND user_id=(SELECT user_id FROM characters WHERE id=$1)",[admin.id])).rows).toHaveLength(2);
  } finally {
    await db.query('UPDATE supply_settings SET npc_share=$1',[before]);
    await server.close();
  }
});
