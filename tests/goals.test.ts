import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {dailyGoals,goalRules,weeklyGoals} from '../packages/game-config/src/index';
import type {GoalState} from '../packages/shared/src/index';
import {pick} from '../apps/game-server/src/goals';
import {createServer} from '../apps/game-server/src/server';
import {testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

test('goals are three a day and three a week, one per kind, the same for the same person and period',()=>{
  const a=pick(dailyGoals,'char-1','d:2026-12-15');
  expect(a.length).toBe(goalRules.perPeriod);
  expect(a).toEqual(pick(dailyGoals,'char-1','d:2026-12-15'));
  expect(new Set(a.map(goal=>goal.metric)).size).toBe(a.length);
  expect(pick(weeklyGoals,'char-1','w:2026-12-14').length).toBe(goalRules.perPeriod);
  expect(new Set(Array.from({length:30},(_,n)=>pick(dailyGoals,'c'+n,'d:x').map(goal=>goal.id).join())).size).toBeGreaterThan(1);
});

run('a goal pays once and only when it is finished; an unfinished one costs nothing',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  try {
    const metricOf=(id:string)=>dailyGoals.find(goal=>goal.id===id)!.metric;
    // A day holds three of five kinds of deed; try characters until one has the work goal, which can be earned for real here.
    for(let attempt=0;attempt<12;attempt++) {
      const registered=await server.inject({method:'POST',url:'/api/register',headers:{...write,'x-forwarded-for':'10.9.9.9'},payload:{email:`${randomUUID()}@example.test`,password:'Goals-passphrase-4'},remoteAddress:`10.${attempt}.${Math.floor(Math.random()*250)}.9`});
      expect(registered.statusCode).toBe(201);
      const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]!};
      expect((await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Hedef Avcısı',outfit:'sage'}})).statusCode).toBe(201);
      const read=async()=>(await server.inject({url:'/api/goals',headers})).json() as GoalState;
      const first=await read();
      expect(first.goals.length).toBe(goalRules.perPeriod*2);
      const work=first.goals.find(goal=>goal.period==='day'&&metricOf(goal.id)==='work');
      const other=first.goals.find(goal=>goal.period==='day'&&goal!==work)!;
      // Nothing done yet: a claim is refused.
      expect((await server.inject({method:'POST',url:'/api/goals/claim',headers,payload:{goal:other.id}})).statusCode).toBe(409);
      expect((await server.inject({method:'POST',url:'/api/goals/claim',headers,payload:{goal:'nope'}})).statusCode).toBe(409);
      if(!work) continue;
      const {rows:[me]}=await db.query('SELECT c.id FROM characters c JOIN sessions s ON s.user_id=c.user_id WHERE s.token_hash=$1',[
        (await import('../apps/game-server/src/credentials')).tokenHash(headers.cookie.split('=')[1]!)]);
      const id=String(me!.id);
      // Real earnings: the ledger and the wallet move together, so the books stay balanced for the other tests.
      for(let n=0;n<work.target;n++) {
        await db.query(`INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',100,'market_work')`,['wallet:'+id]);
        await db.query('UPDATE life_state SET balance_minor=balance_minor+100 WHERE character_id=$1',[id]);
      }
      const before=await db.query('SELECT balance_minor FROM life_state WHERE character_id=$1',[id]);
      const claimed=await server.inject({method:'POST',url:'/api/goals/claim',headers,payload:{goal:work.id}});
      expect(claimed.statusCode).toBe(200);
      expect((claimed.json() as GoalState).goals.find(goal=>goal.id===work.id)!.claimed).toBe(true);
      const after=await db.query('SELECT balance_minor FROM life_state WHERE character_id=$1',[id]);
      expect(Number(after.rows[0]!.balance_minor)-Number(before.rows[0]!.balance_minor)).toBe(goalRules.dailyRewardMinor);
      // A second claim of the same goal pays nothing.
      expect((await server.inject({method:'POST',url:'/api/goals/claim',headers,payload:{goal:work.id}})).statusCode).toBe(409);
      const notices=(await server.inject({url:'/api/notices',headers})).json() as {earned:string[]};
      expect(notices.earned).toContain('first_pay');
      return;
    }
    throw new Error('no character got a work goal in twelve tries');
  } finally {await server.close();}
});
