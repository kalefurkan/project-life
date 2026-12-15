import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {credit,testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

async function person(server:ReturnType<typeof createServer>,name:string) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Contract-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  const id=created.json().character.id as string;
  const act=async(body:Record<string,unknown>)=>{const r=await server.inject({method:'POST',url:'/api/contracts/action',headers,payload:body});return {status:r.statusCode,body:r.json()};};
  const list=async()=>(await server.inject({method:'GET',url:'/api/contracts',headers})).json().contracts as {id:string;status:string}[];
  const bank=async()=>Number((await testDb().query('SELECT bank_balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b);
  return {headers,id,act,list,bank};
}
async function fund(p:Awaited<ReturnType<typeof person>>,amount:number) {
  await credit(p.headers,amount);
  await server_deposit(p,amount);
}
let current:ReturnType<typeof createServer>;
const server_deposit=(p:Awaited<ReturnType<typeof person>>,amount:number)=>
  current.inject({method:'POST',url:'/api/life/action',headers:p.headers,payload:{requestId:randomUUID(),kind:'deposit',amountMinor:amount}});

run('a player contract holds the money in escrow until the work is confirmed, refunded or released by the system',async()=>{
  const server=createServer(false,databaseUrl);current=server;
  try {
    const ada=await person(server,'Ada Sozlesme'), can=await person(server,'Can Sozlesme');
    await fund(ada,20_000);
    const base=await ada.bank();
    const propose=(extra:Record<string,unknown>={})=>ada.act({kind:'propose',otherId:can.id,payer:'me',title:'Duvar boyama',terms:'Oturma odasi iki kat boya',amountMinor:5_000,dueHours:24,...extra});
    expect((await ada.act({kind:'propose',otherId:ada.id,payer:'me',title:'Kendine',terms:'olmaz',amountMinor:10,dueHours:2})).body).toEqual({code:'CONTRACT_SELF'});
    expect((await propose()).status).toBe(200);
    const id=(await ada.list())[0].id;
    // Only the other side may accept; nothing moves until then.
    expect((await ada.act({kind:'accept',id})).body).toEqual({code:'CONTRACT_STATE'});
    expect(await ada.bank()).toBe(base);
    expect((await can.act({kind:'accept',id})).status).toBe(200);
    expect(await ada.bank()).toBe(base-5_000);
    // The payer cannot confirm what was not delivered, a stranger cannot touch it.
    expect((await ada.act({kind:'confirm',id})).body).toEqual({code:'CONTRACT_STATE'});
    const stranger=await person(server,'Yabanci Kisi');
    expect((await stranger.act({kind:'deliver',id})).body).toEqual({code:'CONTRACT_FORBIDDEN'});
    expect((await can.act({kind:'deliver',id})).status).toBe(200);
    const canBefore=await can.bank();
    await Promise.all([ada.act({kind:'confirm',id}),ada.act({kind:'confirm',id})]);
    expect(await can.bank()).toBe(canBefore+5_000);           // paid exactly once
    expect((await ada.list()).find(c=>c.id===id)?.status).toBe('completed');

    // The worker may always give the money back.
    await propose();
    const second=(await ada.list()).find(c=>c.status==='proposed')!.id;
    await can.act({kind:'accept',id:second});
    const afterEscrow=await ada.bank();
    expect((await can.act({kind:'refund',id:second})).status).toBe(200);
    expect(await ada.bank()).toBe(afterEscrow+5_000);

    // Deadline passed without delivery: the payer claims the money back.
    await propose({dueHours:1});
    const third=(await ada.list()).find(c=>c.status==='proposed')!.id;
    await can.act({kind:'accept',id:third});
    expect((await ada.act({kind:'claim_refund',id:third})).body).toEqual({code:'CONTRACT_STATE'});
    await testDb().query("UPDATE player_contracts SET due_at=now()-interval '1 minute' WHERE id=$1",[third]);
    const beforeClaim=await ada.bank();
    expect((await ada.act({kind:'claim_refund',id:third})).status).toBe(200);
    expect(await ada.bank()).toBe(beforeClaim+5_000);

    // Silence after delivery: the system pays the worker after the waiting time.
    await propose();
    const fourth=(await ada.list()).find(c=>c.status==='proposed')!.id;
    await can.act({kind:'accept',id:fourth});
    await can.act({kind:'deliver',id:fourth});
    const beforeRelease=await can.bank();
    await testDb().query("UPDATE player_contracts SET delivered_at=now()-interval '73 hours' WHERE id=$1",[fourth]);
    expect((await ada.list()).find(c=>c.id===fourth)?.status).toBe('completed');
    expect(await can.bank()).toBe(beforeRelease+5_000);

    // Not enough money: the payer's acceptance is refused and nothing moves.
    const poor=await person(server,'Fakir Kisi');
    await poor.act({kind:'propose',otherId:ada.id,payer:'me',title:'Pahali is',terms:'cok pahali',amountMinor:9_999_999,dueHours:5});
    const poorId=(await poor.list())[0].id;
    expect((await ada.act({kind:'accept',id:poorId})).body).toEqual({code:'CONTRACT_PAYER_FUNDS_LOW'});
    const {rows:[escrow]}=await testDb().query("SELECT coalesce(sum(CASE WHEN debit_account='player_contract_escrow' THEN amount_minor ELSE -amount_minor END),0)::int AS n FROM ledger_transfers WHERE debit_account='player_contract_escrow' OR credit_account='player_contract_escrow'");
    expect(escrow.n).toBe(0);                                 // every escrowed amount has left again
  } finally {await server.close();}
},30000);
