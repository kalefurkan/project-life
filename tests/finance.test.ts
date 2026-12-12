import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {creditScore,financeRules,gameDayMs,instalmentOf,loanTotal} from '../packages/game-config/src/index';
import type {BankState} from '../packages/shared/src/index';
import {afterWage,financeSweep} from '../apps/game-server/src/finance';
import {createServer} from '../apps/game-server/src/server';
import {transaction} from '../apps/game-server/src/transaction';
import {credit,testDb} from './support';

type Pool=Parameters<typeof financeSweep>[0];
const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};
const pool=()=>testDb() as unknown as Pool;

async function person(server:ReturnType<typeof createServer>,name:string) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Finance-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  const id=created.json().character.id as string;
  const bank=async(body?:Record<string,unknown>)=>{
    const response=body?await server.inject({method:'POST',url:'/api/bank/action',headers,payload:body})
      :await server.inject({method:'GET',url:'/api/bank',headers});
    return {status:response.statusCode,body:response.json()};
  };
  const money=async()=>(await testDb().query('SELECT balance_minor AS cash,bank_balance_minor AS bank FROM life_state WHERE character_id=$1',[id])).rows[0] as {cash:number;bank:number};
  const deposit=(amountMinor:number)=>server.inject({method:'POST',url:'/api/life/action',headers,payload:{requestId:randomUUID(),kind:'deposit',amountMinor}});
  return {headers,id,bank,money,deposit};
}
/** Test fixture only: records a wage as if a shift had paid it. */
async function wage(id:string,amount:number) {
  await testDb().query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[id,amount]);
  await testDb().query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',$2,'profession_work')",['wallet:'+id,amount]);
}

/** Test fixture only: spends everything a character holds, through the ledger so the books stay balanced. */
async function drain(id:string) {
  const {rows:[row]}=await testDb().query('SELECT balance_minor AS cash,bank_balance_minor AS bank FROM life_state WHERE character_id=$1',[id]);
  const {cash,bank}=row as {cash:number;bank:number};
  if(cash) await testDb().query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ('treasury',$1,$2,'market_buy')",['wallet:'+id,cash]);
  if(bank) await testDb().query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ('treasury',$1,$2,'market_buy')",['bank:'+id,bank]);
  await testDb().query('UPDATE life_state SET balance_minor=0,bank_balance_minor=0 WHERE character_id=$1',[id]);
}

run('players send money between bank accounts and the salary account moves wages to the bank',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const ada=await person(server,'Ada Banka'), can=await person(server,'Can Banka');
    await credit(ada.headers,50_000);
    expect((await ada.deposit(40_000)).statusCode).toBe(200);
    const target=(await can.bank()).body as BankState;
    expect(target.accountNo).toMatch(/^PL( [0-9A-F]{4}){4}$/);
    expect((await ada.bank({kind:'transfer',to:'PL 0000 0000 0000 0000',amountMinor:100})).body.code).toBe('BANK_ACCOUNT_UNKNOWN');
    expect((await ada.bank({kind:'transfer',to:(await ada.bank()).body.accountNo,amountMinor:100})).body.code).toBe('BANK_SELF');
    expect((await ada.bank({kind:'transfer',to:target.accountNo,amountMinor:999_999})).body.code).toBe('INSUFFICIENT_FUNDS');
    const sent=await ada.bank({kind:'transfer',to:target.accountNo,amountMinor:15_000});
    expect(sent.status).toBe(200);
    expect(sent.body.recipient).toBe('Can Banka');
    expect(sent.body.state.sentTodayMinor).toBe(15_000);
    expect((await can.money()).bank).toBe(15_000);
    expect((await ada.money()).bank).toBe(25_000);

    expect((await can.bank({kind:'salary_account',on:true})).body.state.salaryToBank).toBe(true);
    await wage(can.id,3_000);
    await transaction(pool(),client=>afterWage(client,can.id,3_000));
    expect((await can.money()).bank).toBe(18_000);
  } finally {await server.close();}
},60000);

run('term deposits pay interest from the treasury when they mature',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const ada=await person(server,'Ada Mevduat');
    await credit(ada.headers,100_000);await ada.deposit(100_000);
    expect((await ada.bank({kind:'open_deposit',term:'long',amountMinor:100})).body.code).toBe('DEPOSIT_TOO_SMALL');
    const opened=await ada.bank({kind:'open_deposit',term:'long',amountMinor:100_000});
    expect(opened.status).toBe(200);
    expect(opened.body.state.deposits[0]).toMatchObject({amountMinor:100_000,interestMinor:3_000,daysLeft:7});
    expect((await ada.money()).bank).toBe(0);
    await financeSweep(pool(),Date.now()+3*gameDayMs,[ada.id]);
    expect((await ada.money()).bank).toBe(0);
    await financeSweep(pool(),Date.now()+7*gameDayMs,[ada.id]);
    expect((await ada.money()).bank).toBe(103_000);
    expect((await ada.bank()).body.deposits).toEqual([]);
  } finally {await server.close();}
},60000);

run('loans follow income and payment history, and a missed instalment is taken from the next wage',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const ada=await person(server,'Ada Kredi');
    // No income yet, so nothing can be borrowed; closed kinds stay closed.
    expect((await ada.bank()).body.limits.personal).toBe(0);
    expect((await ada.bank({kind:'take_loan',loan:'personal',amountMinor:20_000,days:5})).body.code).toBe('LOAN_LIMIT');
    expect((await ada.bank({kind:'take_loan',loan:'mortgage',amountMinor:200_000,days:10})).body.code).toBe('LOAN_VIA_PROPERTY');
    expect((await ada.bank({kind:'take_loan',loan:'vehicle',amountMinor:200_000,days:10})).body.code).toBe('LOAN_VIA_GALLERY');
    expect((await ada.bank({kind:'take_loan',loan:'commercial',amountMinor:20_000,days:5})).body.code).toBe('LOAN_LIMIT');
    await wage(ada.id,20_000);
    const state=(await ada.bank()).body as BankState;
    expect(state.limits.personal).toBe(20_000*financeRules.loans.personal.incomeFactor);
    expect((await ada.bank({kind:'take_loan',loan:'personal',amountMinor:20_000,days:4})).body.code).toBe('LOAN_TERM');
    const taken=await ada.bank({kind:'take_loan',loan:'personal',amountMinor:30_000,days:5});
    expect(taken.status).toBe(200);
    expect(taken.body.state.loans[0]).toMatchObject({kind:'personal',principalMinor:30_000,totalMinor:loanTotal(30_000,'personal'),instalmentMinor:instalmentOf(30_000,'personal',5)});
    expect((await ada.money()).bank).toBe(30_000);
    expect((await ada.bank({kind:'take_loan',loan:'personal',amountMinor:10_000,days:5})).body.code).toBe('LOAN_OPEN');

    // Day one is paid from the bank on time.
    await financeSweep(pool(),Date.now()+gameDayMs,[ada.id]);
    let loan=((await ada.bank()).body as BankState).loans[0];
    expect(loan).toMatchObject({paidMinor:instalmentOf(30_000,'personal',5),onTime:1,missed:0,overdueMinor:0});

    // With no money anywhere the next instalment is missed: the score falls and new credit closes.
    await drain(ada.id);
    await financeSweep(pool(),Date.now()+2*gameDayMs,[ada.id]);
    const late=(await ada.bank()).body as BankState;
    loan=late.loans[0];
    expect(loan.missed).toBe(1);
    expect(loan.overdueMinor).toBe(instalmentOf(30_000,'personal',5));
    expect(late.score).toBe(creditScore(1,1));
    expect(late.limits.personal).toBe(0);

    // The next wage settles what is overdue.
    await wage(ada.id,50_000);
    await transaction(pool(),async client=>{await client.query('SELECT 1 FROM life_state WHERE character_id=$1 FOR UPDATE',[ada.id]);await afterWage(client,ada.id,50_000);});
    loan=((await ada.bank()).body as BankState).loans[0];
    expect(loan.overdueMinor).toBe(0);
    expect((await ada.money()).cash).toBe(50_000-instalmentOf(30_000,'personal',5));

    // Paying the rest closes the loan; the treasury got principal plus interest.
    await ada.deposit(40_000);
    const rest=loan.totalMinor-loan.paidMinor;
    expect((await ada.bank({kind:'repay',id:loan.id,amountMinor:rest})).status).toBe(200);
    expect(((await ada.bank()).body as BankState).loans).toEqual([]);
    const {rows:[paid]}=await testDb().query(`SELECT sum(t.amount_minor)::int AS v FROM ledger_transfers t WHERE t.reason='loan_repayment' AND t.credit_account IN ($1,$2)`,['bank:'+ada.id,'wallet:'+ada.id]);
    expect(paid.v).toBe(loanTotal(30_000,'personal'));
  } finally {await server.close();}
},60000);
