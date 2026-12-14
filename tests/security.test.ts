import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {counter} from '../apps/game-server/src/security';
import {testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};
const password='Security-passphrase-4';

test('a counter forgets the oldest key when it is full',()=>{
  const c=counter(60_000,2);
  c.add('a');c.add('b');c.add('b');c.add('c');
  expect([c.count('a'),c.count('b'),c.count('c')]).toEqual([0,2,1]);
});

run('guessing is stopped, sessions are capped, sign-ups per network are limited and listed',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  // Its own address, so other tests on 127.0.0.1 do not count here.
  const remoteAddress=`10.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}.7`;
  const post=(url:string,payload:object,cookie='',address=remoteAddress)=>server.inject({method:'POST',url,headers:{...write,cookie},payload,remoteAddress:address});
  try {
    process.env.LIFE_SIGNUPS_PER_DAY='3';
    const emails=[1,2,3].map(()=>`${randomUUID()}@example.test`), cookies:string[]=[];
    for(const email of emails) {
      const r=await post('/api/register',{email,password});
      expect(r.statusCode).toBe(201);
      expect(r.headers['x-frame-options']).toBe('DENY');
      cookies.push(String(r.headers['set-cookie']).split(';')[0]!);
    }
    expect((await post('/api/register',{email:`${randomUUID()}@example.test`,password})).statusCode).toBe(429);
    const stored=await db.query('SELECT ip_hash FROM account_origins o JOIN users u ON u.id=o.user_id WHERE u.email=ANY($1)',[emails]);
    expect(new Set(stored.rows.map(r=>r.ip_hash)).size).toBe(1);
    expect(stored.rows[0]!.ip_hash).toMatch(/^[0-9a-f]{64}$/);

    await db.query("UPDATE users SET admin_role='support' WHERE email=$1",[emails[0]]);
    const list=await server.inject({url:`/api/panel/list/networks?q=${emails[1]}`,headers:{cookie:cookies[0]}});
    expect(list.statusCode).toBe(200);
    expect(JSON.stringify(list.json())).toContain(emails[2]);

    await db.query(`INSERT INTO sessions(token_hash,user_id,expires_at) SELECT md5(g::text||$1)||md5($1||g::text),id,now()+interval '1 hour' FROM users,generate_series(1,15) g WHERE email=$1`,[emails[2]]);
    expect((await post('/api/login',{email:emails[2],password})).statusCode).toBe(200);
    expect((await db.query('SELECT count(*)::int AS n FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.email=$1',[emails[2]])).rows[0]!.n).toBe(10);

    // Ten wrong passwords lock the account for a while, from any address.
    for(let i=0;i<10;i++) expect((await post('/api/login',{email:emails[1],password:'wrong'},'',`10.1.1.${i}`)).statusCode).toBe(401);
    expect((await post('/api/login',{email:emails[1],password},'','10.1.2.1')).statusCode).toBe(429);
    // Without the game's own header a write from another site is refused.
    expect((await server.inject({method:'POST',url:'/api/logout',headers:{cookie:cookies[0]}})).statusCode).toBe(403);
    // Text that looks like SQL is only text.
    expect((await server.inject({url:`/api/panel/list/players?q=${encodeURIComponent("' OR 1=1 --")}`,headers:{cookie:cookies[0]}})).json().rows).toEqual([]);
  } finally {delete process.env.LIFE_SIGNUPS_PER_DAY;await server.close();}
},60_000);
