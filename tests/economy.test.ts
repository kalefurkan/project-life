import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {expect,test} from 'vitest';
import {companyForms,taxOf,taxRules} from '../packages/game-config/src/index';
import type {EconomyReport} from '../packages/shared/src/index';
import {createServer} from '../apps/game-server/src/server';
import {creditPremium,premiumBalance} from '../apps/game-server/src/premium';
import {transaction} from '../apps/game-server/src/transaction';
import {credit,grow,place,spots,testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

async function person(server:ReturnType<typeof createServer>,name:string) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Economy-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  return {headers,id:created.json().character.id as string};
}

run('the economy report is for managers only and reads money, flows, taxes and wealth from the ledger',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const owner=await person(server,'Ada Yılmaz');
    await grow(owner.headers,2);await credit(owner.headers,companyForms.sole.capitalMinor);
    // Nobody else is told the panel exists.
    expect((await server.inject({method:'GET',url:'/api/admin/economy',headers:owner.headers})).statusCode).toBe(404);
    await place(owner.headers,spots.hall);
    const act=(body:Record<string,unknown>)=>server.inject({method:'POST',url:'/api/company/action',headers:owner.headers,payload:{requestId:randomUUID(),...body}});
    expect((await act({kind:'found',name:`Vergi Büfe ${randomUUID().slice(0,6)}`,companyKind:'sole',sector:'retail',logo:'store',color:'green',site:'plaza',capitalMinor:companyForms.sole.capitalMinor})).statusCode).toBe(200);
    await act({kind:'produce_goods'});
    const before=await testDb().query(`SELECT coalesce(sum(amount_minor),0)::int AS v FROM ledger_transfers WHERE reason='vat'`);
    const sold=(await act({kind:'sell_goods'})).json();
    const {rows:[sale]}=await testDb().query(`SELECT t.amount_minor AS amount FROM ledger_transfers t JOIN companies c ON c.account_id=t.debit_account WHERE c.id=$1 AND t.reason='company_sale' ORDER BY t.created_at DESC LIMIT 1`,[sold.company.id]);
    const after=await testDb().query(`SELECT coalesce(sum(amount_minor),0)::int AS v FROM ledger_transfers WHERE reason='vat'`);
    expect(Number(after.rows[0].v)-Number(before.rows[0].v)).toBe(taxOf(Number(sale.amount),taxRules.vat));

    await testDb().query('UPDATE users SET is_admin=true WHERE id=(SELECT user_id FROM characters WHERE id=$1)',[owner.id]);
    // Money supply equals what characters, banks and companies hold in the ledger. Other test files move money at the
    // same time, so the report must fall between a count taken just before and one taken just after it.
    const heldNow=async()=>Number((await testDb().query(`SELECT coalesce(sum(e.delta_minor),0)::bigint AS v FROM ledger_entries e JOIN ledger_accounts a ON a.id=e.account_id
      WHERE a.character_id IS NOT NULL OR a.id LIKE 'bank:%' OR a.id LIKE 'term:%' OR EXISTS(SELECT 1 FROM companies c WHERE c.account_id=a.id)`)).rows[0].v);
    const low=await heldNow();
    const response=await server.inject({method:'GET',url:'/api/admin/economy',headers:owner.headers});
    const high=await heldNow();
    expect(response.statusCode).toBe(200);
    const report=response.json() as EconomyReport;
    if(low===high) expect(report.supplyMinor).toBe(low);
    else {expect(report.supplyMinor).toBeGreaterThanOrEqual(Math.min(low,high));expect(report.supplyMinor).toBeLessThanOrEqual(Math.max(low,high));}
    expect(report.day.netMinor).toBe(report.day.mintedMinor-report.day.spentMinor);
    expect(report.sinks.map(item=>item.reason)).toEqual(expect.arrayContaining(['vat','company_production']));
    expect(report.sources.map(item=>item.reason)).toEqual(expect.arrayContaining(['company_sale']));
    expect(report.taxMinor.vat).toBeGreaterThanOrEqual(taxOf(Number(sale.amount),taxRules.vat));
    expect(report.companyRevenueMinor).toBeGreaterThanOrEqual(Number(sale.amount));
    expect(report.priceIndex).toBe(100);
    expect(report.wealth.people).toBeGreaterThan(0);
    expect(report.wealth.brackets.reduce((sum,item)=>sum+item.people,0)).toBe(report.wealth.people);
    expect(report.wealth.gini).toBeGreaterThanOrEqual(0);
    expect(report.wealth.gini).toBeLessThanOrEqual(1);
  } finally {await server.close();}
},60000);

run('premium currency is credited only once per confirmed receipt and is kept apart from game money',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const buyer=await person(server,'Efe Demir'), other=await person(server,'Can Aydın');
    const wallet=async()=>(await server.inject({method:'GET',url:'/api/life',headers:buyer.headers})).json().balanceMinor as number;
    const money=await wallet();
    const pool=new (createRequire(new URL('../apps/game-server/package.json',import.meta.url))('pg') as {Pool:new(options:{connectionString?:string;max:number})=>import('../apps/game-server/node_modules/@types/pg/index.js').Pool}).Pool({connectionString:databaseUrl,max:4});
    try {
      const receipt=randomUUID();
      const first=await transaction(pool,client=>creditPremium(client,buyer.id,{provider:'test',receipt,amount:120}));
      // A store that sends the same receipt twice, even at once, credits it once.
      const again=await Promise.all([1,2].map(()=>transaction(pool,client=>creditPremium(client,buyer.id,{provider:'test',receipt,amount:120}))));
      expect(first.credited).toBe(true);
      expect(again.every(item=>!item.credited&&item.transferId===first.transferId)).toBe(true);
      await expect(transaction(pool,client=>creditPremium(client,other.id,{provider:'test',receipt,amount:120}))).rejects.toThrow('PREMIUM_RECEIPT_USED');
      await expect(transaction(pool,client=>creditPremium(client,buyer.id,{provider:'test',receipt:randomUUID(),amount:-5}))).rejects.toThrow('PREMIUM_AMOUNT');
      expect(await transaction(pool,client=>premiumBalance(client,buyer.id))).toBe(120);
      expect((await server.inject({method:'GET',url:'/api/premium',headers:buyer.headers})).json()).toEqual({balance:120,memberUntil:null,items:[],purchasesOpen:false});
      // Game money is untouched.
      expect(await wallet()).toBe(money);
    } finally {await pool.end();}
  } finally {await server.close();}
},60000);
