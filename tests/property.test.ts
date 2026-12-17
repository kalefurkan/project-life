import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {furniture,gameDayMs,propertyRules,propertyStock,propertyTypes,propertyValue} from '../packages/game-config/src/index';
import type {PropertyState} from '../packages/shared/src/index';
import {propertySweep} from '../apps/game-server/src/property';
import {createServer} from '../apps/game-server/src/server';
import {credit,recyclePlots,testDb} from './support';

type Pool=Parameters<typeof propertySweep>[0];
const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};
const pool=()=>testDb() as unknown as Pool;

async function person(server:ReturnType<typeof createServer>,name:string,bankMinor=0) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Property-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  const id=created.json().character.id as string;
  if(bankMinor) {
    await credit(headers,bankMinor);
    for(let left=bankMinor;left>0;left-=1_000_000)
      await server.inject({method:'POST',url:'/api/life/action',headers,payload:{requestId:randomUUID(),kind:'deposit',amountMinor:Math.min(left,1_000_000)}});
  }
  const act=async(body:Record<string,unknown>)=>{const r=await server.inject({method:'POST',url:'/api/property/action',headers,payload:body});return {status:r.statusCode,body:r.json()};};
  const look=async(hood:string)=>(await server.inject({method:'GET',url:'/api/property?hood='+hood,headers})).json() as PropertyState;
  const bank=async()=>Number((await testDb().query('SELECT bank_balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b);
  return {id,act,look,bank,headers};
}
/** Each test works in its own neighbourhood's stock so that runs do not meet. */
async function freeHood(type:string) {
  if(type==='land') await recyclePlots();
  const hoods=['n_karacam','n_maden','n_baraj','n_goknar','n_baglar','n_harman','n_bilgi','n_yesilvadi','n_demirkoy','n_hangar','n_gokkapi','n_devre','n_cumhuriyet','n_kuleler','n_altinkopru','n_zafer','n_tashan','n_sifa','n_yildiz','n_isiklar','n_nobettepe','n_perde','n_marti','n_kumsal','n_yelken','n_liman','n_pruva','n_burun',
    // Land is sold only in the growth areas outside the city.
    'g_yeniufuk','g_filizli','g_fidanlik','g_tomurcuk','g_gelecek','g_kuzeyyaka'];
  // Any free one at random, so tests running side by side rarely pick the same one.
  {
    for(const item of hoods.flatMap(propertyStock).filter(item=>item.type===type).sort(()=>Math.random()-.5)) {
      const {rows}=await testDb().query('SELECT 1 FROM properties WHERE id=$1 AND (owner_id IS NOT NULL OR development>0 OR reserved)',[item.id]);
      if(!rows.length) return item.id;
    }
  }
  // Earlier runs used them all: the fixture hands the first one back to the city, as it stood at the start.
  // A plot the city has put out to tender is left alone.
  const {rows:held}=await testDb().query('SELECT id FROM properties WHERE reserved');
  const item=hoods.flatMap(propertyStock).find(stock=>stock.type===type&&!held.some(row=>row.id===stock.id));
  if(!item) throw new Error('no property of this type');
  await testDb().query("UPDATE construction_projects SET status='cancelled' WHERE property_id=$1 AND status IN ('offered','active')",[item.id]);
  await testDb().query("UPDATE properties SET owner_id=NULL,type=$2,use=$3,development=0,build_type=NULL,reserved=false,sale_minor=NULL,rent_minor=NULL,tenant_id=NULL WHERE id=$1",[item.id,type,propertyTypes[type].uses[0]]);
  await testDb().query('UPDATE properties SET owner_id=NULL WHERE parent_id=$1',[item.id]);
  return item.id;
}

run('every neighbourhood has the same stock with all property data',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const ada=await person(server,'Ada Tapu');
    const a=await ada.look('n_kuleler'), b=await ada.look('n_marti');
    expect(a.hood.length).toBe(Object.keys(propertyTypes).length-1);
    expect(a.hood.map(item=>item.type)).toEqual(b.hood.map(item=>item.type));
    expect(a.hood[0]).toMatchObject({floors:expect.any(Number),area:expect.any(Number),valueMinor:expect.any(Number),baseRentMinor:expect.any(Number),
      upkeepMinor:expect.any(Number),taxMinor:expect.any(Number),development:0,use:expect.any(String),lot:expect.any(String),furniture:{}});
    expect((await ada.act({kind:'buy',id:'nowhere:villa:1'})).body.code).toBe('PROPERTY_UNKNOWN');
  } finally {await server.close();}
},60000);

run('one property cannot be sold to two players at once',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const id=await freeHood('apartment');
    const ada=await person(server,'Ada Yarış',500_000), can=await person(server,'Can Yarış',500_000);
    const [x,y]=await Promise.all([ada.act({kind:'buy',id}),can.act({kind:'buy',id})]);
    expect([x.status,y.status].sort()).toEqual([200,409]);
    expect([x.body.code,y.body.code]).toContain('PROPERTY_NOT_FOR_SALE');
    const {rows}=await testDb().query('SELECT owner_id FROM properties WHERE id=$1',[id]);
    expect(rows).toHaveLength(1);
    const price=propertyValue('apartment',0);
    expect((await ada.bank())+(await can.bank())).toBe(1_000_000-price);
  } finally {await server.close();}
},60000);

run('owners sell to players, rent out, develop, change use and furnish; tenants pay daily rent',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const id=await freeHood('shop');
    const ada=await person(server,'Ada Mülk',600_000), can=await person(server,'Can Kiracı',50_000), ece=await person(server,'Ece Alıcı',400_000);
    expect((await ada.act({kind:'buy',id})).status).toBe(200);
    expect((await ada.act({kind:'buy',id})).body.code).toBe('PROPERTY_OWN');
    expect((await can.act({kind:'buy',id})).body.code).toBe('PROPERTY_NOT_FOR_SALE');
    expect((await ada.act({kind:'rent_out',id,rentMinor:propertyTypes.shop.rentMinor*10})).body.code).toBe('RENT_TOO_HIGH');
    expect((await ada.act({kind:'rent_out',id,rentMinor:2_000})).status).toBe(200);
    expect((await can.act({kind:'rent',id})).status).toBe(200);
    expect(await can.bank()).toBe(48_000);
    expect((await ece.act({kind:'rent',id})).body.code).toBe('PROPERTY_RENTED');
    // The tenant furnishes inside; the wrong room is refused.
    expect((await can.act({kind:'furnish',id,item:'bed'})).body.code).toBe('FURNITURE_SLOT');
    expect((await can.act({kind:'furnish',id,item:'counter'})).status).toBe(200);
    // Two days on: two days' rent, and the owner paid upkeep and tax.
    const before=await ada.bank();
    await propertySweep(pool(),Date.now()+2*gameDayMs,[id]);
    expect(await can.bank()).toBe(48_000-2*2_000-furniture.counter.priceMinor);
    const cost=propertyTypes.shop.upkeepMinor+Math.floor(propertyValue('shop',0)*propertyRules.taxRate);
    expect(await ada.bank()).toBe(before+4_000-2*cost);
    expect((await ada.act({kind:'change_use',id,use:'restaurant'})).body.code).toBe('PROPERTY_RENTED');
    expect((await can.act({kind:'end_lease',id})).status).toBe(200);
    expect((await ada.act({kind:'change_use',id,use:'farm'})).body.code).toBe('PROPERTY_USE');
    expect((await ada.act({kind:'change_use',id,use:'restaurant'})).status).toBe(200);
    expect((await ada.act({kind:'develop',id})).status).toBe(200);
    const mine=(await ada.look(id.split(':')[0])).owned.find(item=>item.id===id)!;
    expect(mine).toMatchObject({development:1,use:'restaurant',valueMinor:propertyValue('shop',1),furniture:{front:'counter'}});
    // A sale between players moves the deed and the money once.
    expect((await ada.act({kind:'list_sale',id,priceMinor:250_000})).status).toBe(200);
    const adaBefore=await ada.bank();
    expect((await ece.act({kind:'buy',id})).status).toBe(200);
    expect(await ada.bank()).toBe(adaBefore+250_000);
    expect(await ece.bank()).toBe(150_000);
    expect((await ece.look(id.split(':')[0])).owned.map(item=>item.id)).toContain(id);
    // Back to the city at the buy-back price.
    expect((await ece.act({kind:'sell_city',id})).status).toBe(200);
    expect(await ece.bank()).toBe(150_000+Math.round(propertyValue('shop',1)*propertyRules.cityBuyBack));
  } finally {await server.close();}
},60000);

run('land is built on by a contractor, and a mortgage pays for a home',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const land=await freeHood('land');
    const ada=await person(server,'Ada İnşa',400_000);
    expect((await ada.act({kind:'buy',id:land})).status).toBe(200);
    // §18: the owner alone cannot build; a construction company does it under a contract (tests/contracting.test.ts).
    expect((await ada.act({kind:'build',id:land,type:'house'})).body.code).toBe('BUILD_VIA_CONTRACTOR');

    const home=await freeHood('apartment');
    const can=await person(server,'Can Konut',60_000);
    const price=propertyValue('apartment',0);
    // No income yet: the bank gives no mortgage. With a wage, the loan covers what the down payment leaves.
    expect((await can.act({kind:'buy',id:home,mortgageDays:10,downMinor:1_000})).body.code).toBe('MORTGAGE_DOWN');
    expect((await can.act({kind:'buy',id:home,mortgageDays:10,downMinor:30_000})).body.code).toBe('LOAN_LIMIT');
    await testDb().query('UPDATE life_state SET balance_minor=balance_minor+20000 WHERE character_id=$1',[can.id]);
    await testDb().query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',20000,'profession_work')",['wallet:'+can.id]);
    expect((await can.act({kind:'buy',id:home,mortgageDays:10,downMinor:30_000})).status).toBe(200);
    expect(await can.bank()).toBe(60_000-30_000);
    const {rows:[loan]}=await testDb().query("SELECT principal_minor::int AS p,property_id FROM bank_loans WHERE character_id=$1 AND kind='mortgage'",[can.id]);
    expect(loan).toEqual({p:price-30_000,property_id:home});
    expect((await can.act({kind:'list_sale',id:home,priceMinor:200_000})).body.code).toBe('PROPERTY_MORTGAGED');
  } finally {await server.close();}
},60000);

run('§37: the NPC estate agent lets city-owned premises; rent goes to the market and a let place cannot be bought',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const id=await freeHood('shop');
    const can=await person(server,'Can Emlak',50_000), ece=await person(server,'Ece Emlak',400_000);
    const stockHood=id.split(':')[0];
    const item=(await can.look(stockHood)).hood.find(entry=>entry.id===id)!;
    expect(item).toMatchObject({cityOwned:true,rentMinor:propertyTypes.shop.rentMinor});
    expect((await can.act({kind:'rent',id})).status).toBe(200);
    expect(await can.bank()).toBe(50_000-propertyTypes.shop.rentMinor);
    expect((await ece.act({kind:'rent',id})).body.code).toBe('PROPERTY_RENTED');
    expect((await ece.act({kind:'buy',id})).body.code).toBe('PROPERTY_RENTED');
    const before=await can.bank();
    await propertySweep(pool(),Date.now()+2*gameDayMs,[id]);
    const after=await can.act({kind:'end_lease',id});
    expect(after.status).toBe(200);
    expect(await can.bank()).toBeLessThanOrEqual(before);
    const {rows:[sum]}=await testDb().query("SELECT coalesce(sum(amount_minor),0)::int AS s FROM ledger_transfers WHERE reason='property_rent' AND credit_account=$1",['bank:'+can.id]);
    expect(Number(sum.s)).toBeGreaterThanOrEqual(propertyTypes.shop.rentMinor);
  } finally {await server.close();}
},60000);

run('§17: the city plan counts player listings and own places per neighbourhood',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const id=await freeHood('shop'), hood=id.split(':')[0];
    const ada=await person(server,'Ada İlan',600_000), can=await person(server,'Can İlan');
    expect((await ada.act({kind:'buy',id})).status).toBe(200);
    expect((await ada.act({kind:'rent_out',id,rentMinor:2_000})).status).toBe(200);
    const marks=async(who:{headers:Record<string,string>})=>(await server.inject({method:'GET',url:'/api/property/marks',headers:who.headers})).json()[hood];
    // Other tests may list in the same neighbourhood at the same time, so only the lower bounds are exact.
    expect((await marks(can)).rent).toBeGreaterThanOrEqual(1);
    expect((await marks(can)).mine).toBe(0);
    expect((await marks(ada)).mine).toBe(1);
  } finally {await server.close();}
},60000);

run('§31: a home holds up to three copies of a piece and gives part of the price back when one is taken out',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const id=await freeHood('apartment');
    const ada=await person(server,'Ada Mobilya',900_000);
    expect((await ada.act({kind:'buy',id})).status).toBe(200);
    const start=await ada.bank();
    for(let i=0;i<3;i++) expect((await ada.act({kind:'furnish',id,item:'sofa'})).status).toBe(200);
    expect((await ada.act({kind:'furnish',id,item:'sofa'})).body.code).toBe('PIECE_LIMIT');
    const slots=async()=>(await testDb().query('SELECT slot FROM property_furniture WHERE property_id=$1 ORDER BY slot',[id])).rows.map(row=>row.slot as string);
    expect(await slots()).toEqual(['sofa','sofa#2','sofa#3']);
    expect(await ada.bank()).toBe(start-3*furniture.sofa.priceMinor);
    expect((await ada.act({kind:'remove_piece',id,slot:'sofa#2'})).status).toBe(200);
    expect(await ada.bank()).toBe(start-3*furniture.sofa.priceMinor+furniture.sofa.priceMinor*propertyRules.pieceRefund);
    expect((await ada.act({kind:'remove_piece',id,slot:'sofa#2'})).body.code).toBe('FURNITURE_UNKNOWN');
    // The freed copy name is used again.
    expect((await ada.act({kind:'furnish',id,item:'sofa'})).status).toBe(200);
    expect(await slots()).toEqual(['sofa','sofa#2','sofa#3']);
    // Someone else cannot remove it.
    const eve=await person(server,'Ece Yabancı');
    expect((await eve.act({kind:'remove_piece',id,slot:'sofa'})).body.code).toBe('PROPERTY_NOT_OWNER');
  } finally {await server.close();}
},60000);

run('V2.1 §14: levels 4 and 5 are projects the owner opens and anybody pays into; the building keeps its owner and id',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const id=await freeHood('shop');
    const owner=await person(server,'Proje Sahibi',3_000_000), helper=await person(server,'Proje Destek',3_000_000), stranger=await person(server,'Proje Yabancı');
    expect((await owner.act({kind:'buy',id})).status).toBe(200);
    expect((await owner.act({kind:'start_upgrade',id})).body.code).toBe('PROPERTY_SMALL_WORKS');
    for(let level=1;level<=propertyRules.maxDevelopment;level++) expect((await owner.act({kind:'develop',id})).status).toBe(200);
    expect((await owner.act({kind:'develop',id})).body.code).toBe('PROPERTY_MAX_LEVEL');
    expect((await helper.act({kind:'start_upgrade',id})).body.code).toBe('PROPERTY_NOT_OWNER');
    expect((await helper.act({kind:'fund_upgrade',id,amountMinor:1_000})).body.code).toBe('UPGRADE_MISSING');
    expect((await owner.act({kind:'start_upgrade',id})).status).toBe(200);
    expect((await owner.act({kind:'start_upgrade',id})).body.code).toBe('UPGRADE_OPEN');
    const need=Math.round(propertyTypes.shop.valueMinor*propertyRules.projectCost*4);
    const open=(await owner.look(id.split(':')[0])).hood.find(item=>item.id===id)!;
    expect(open.upgrade).toMatchObject({targetLevel:4,requiredMinor:need,fundedMinor:0,contributors:0});
    expect((await helper.act({kind:'fund_upgrade',id,amountMinor:need+1})).body.code).toBe('UPGRADE_OVER');
    const poorBefore=await stranger.bank();
    expect((await stranger.act({kind:'fund_upgrade',id,amountMinor:1_000})).body.code).toBe('INSUFFICIENT_FUNDS');
    expect(await stranger.bank()).toBe(poorBefore);
    const helperBefore=await helper.bank();
    expect((await helper.act({kind:'fund_upgrade',id,amountMinor:Math.floor(need/2)})).status).toBe(200);
    expect(await helper.bank()).toBe(helperBefore-Math.floor(need/2));
    let seen=(await owner.look(id.split(':')[0])).owned.find(item=>item.id===id)!;
    expect(seen.development).toBe(3); expect(seen.upgrade).toMatchObject({fundedMinor:Math.floor(need/2),contributors:1});
    expect((await owner.act({kind:'fund_upgrade',id,amountMinor:need-Math.floor(need/2)})).status).toBe(200);
    seen=(await owner.look(id.split(':')[0])).owned.find(item=>item.id===id)!;
    expect(seen).toMatchObject({development:4,upgrade:null,owner:'Proje Sahibi',id});
    expect((await helper.act({kind:'fund_upgrade',id,amountMinor:1_000})).body.code).toBe('UPGRADE_MISSING');
    // Level 5 is the last one; after it nothing more can be opened.
    expect((await owner.act({kind:'start_upgrade',id})).status).toBe(200);
    const last=Math.round(propertyTypes.shop.valueMinor*propertyRules.projectCost*5);
    expect((await owner.act({kind:'fund_upgrade',id,amountMinor:last})).status).toBe(200);
    expect((await owner.look(id.split(':')[0])).owned.find(item=>item.id===id)!.development).toBe(5);
    expect((await owner.act({kind:'start_upgrade',id})).body.code).toBe('PROPERTY_MAX_LEVEL');
  } finally {await server.close();}
},60000);
