import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {createRequire} from 'node:module';
import {migrate,migrationFiles} from '../apps/game-server/src/migrate';
import {refusal,seedDemo} from '../apps/game-server/src/seed-demo';
import {createServer} from '../apps/game-server/src/server';
import type {NoticeState} from '../packages/shared/src/index';
import {testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const require=createRequire(new URL('../apps/game-server/package.json',import.meta.url));
type Client={connect:()=>Promise<void>;end:()=>Promise<void>;query:(sql:string,values?:unknown[])=>Promise<{rows:Record<string,unknown>[];rowCount:number}>};
const {Client}=require('pg') as {Client:new(options:{connectionString:string})=>Client};
const write={'x-life-request':'1'};

test('the demo seed refuses production and databases elsewhere',()=>{
  expect(refusal('postgresql://u:p@127.0.0.1:5432/x','production')).toBeTruthy();
  expect(refusal('postgresql://u:p@db.example.com:5432/x','development')).toBeTruthy();
  expect(refusal('postgresql://u:p@localhost:5432/x','development')).toBeUndefined();
});

run('migrations apply once to an empty database, a hand-filled one needs a baseline, and the seed only adds',async()=>{
  const name='project_life_migrate_'+randomUUID().slice(0,8);
  const admin=new Client({connectionString:databaseUrl!});await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  const url=new URL(databaseUrl!);url.pathname='/'+name;
  const own=new Client({connectionString:url.href});
  try {
    expect(await migrate(url.href)).toEqual(migrationFiles());
    expect(await migrate(url.href)).toEqual([]);
    await own.connect();
    // Every foreign key has an index that starts with its column.
    const {rows:[bare]}=await own.query(`SELECT count(*)::int AS n FROM pg_constraint c WHERE c.contype='f' AND c.connamespace='public'::regnamespace
      AND NOT EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid=c.conrelid AND i.indkey[0]=c.conkey[1])`);
    expect(bare!.n).toBe(0);
    await own.query('DROP TABLE schema_migrations');
    await expect(migrate(url.href)).rejects.toThrow('--baseline');
    expect(await migrate(url.href,{baseline:migrationFiles().at(-1)!})).toEqual([]);
    expect(await seedDemo(url.href,'Demo-seed-passphrase-9')).toHaveLength(3);
    expect(await seedDemo(url.href,'Demo-seed-passphrase-9')).toEqual([]);
    expect((await own.query('SELECT count(*)::int AS n FROM companies')).rows[0]!.n).toBe(2);
  } finally {
    await own.end().catch(()=>undefined);
    await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);await admin.end();
  }
},60_000);

run('applications and friendships leave notifications, and firsts are earned once',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  try {
    const person=async(name:string)=>{
      const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Notice-test-passphrase-2'}});
      const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
      const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}})).json().character.id as string;
      await server.inject({method:'GET',url:'/api/life',headers});
      const notices=async()=>(await server.inject({method:'GET',url:'/api/notices',headers})).json() as NoticeState;
      return {id,headers,notices};
    };
    const boss=await person('Bora Patron'), worker=await person('Aslı Aday');
    const account='fixture-company:'+randomUUID();
    await db.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
    const {rows:[company]}=await db.query("INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor) VALUES ($1,$2,'sole','retail',$3,0) RETURNING id",[boss.id,'Haber '+randomUUID().slice(0,6),account]);
    const {rows:[listing]}=await db.query("INSERT INTO job_listings(company_id,title,wage_minor,slots) VALUES ($1,'Kasiyer',800,1) RETURNING id",[company.id]);
    await db.query('INSERT INTO job_applications(listing_id,character_id) VALUES ($1,$2)',[listing.id,worker.id]);
    await db.query("UPDATE job_applications SET status='rejected',decided_at=clock_timestamp() WHERE character_id=$1",[worker.id]);
    const [a,b]=[boss.id,worker.id].sort();
    await db.query('INSERT INTO friendships(a,b,requested_by) VALUES ($1,$2,$3)',[a,b,boss.id]);
    await db.query('UPDATE friendships SET accepted_at=clock_timestamp() WHERE a=$1 AND b=$2',[a,b]);
    const mine=await boss.notices();
    expect(mine.items.map(item=>item.kind)).toEqual(expect.arrayContaining(['application','friend_accepted','achievement']));
    expect(mine.earned).toEqual(expect.arrayContaining(['first_company','first_friend']));
    expect((await worker.notices()).items.map(item=>item.kind)).toEqual(expect.arrayContaining(['rejected','friend_request','achievement']));
    expect((await boss.notices()).items).toHaveLength(mine.items.length);
    const read=(await server.inject({method:'POST',url:'/api/notices/read',headers:boss.headers})).json() as NoticeState;
    expect(read.unread).toBe(0);
  } finally {await server.close();}
});
