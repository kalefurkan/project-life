import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {testDb} from './support';

/**
 * V2 F1-03: synthetic agents against the real server. Runs only with LIFE_ECONOMY_LOAD=<agents,...>, e.g. "1,10,50".
 * Every agent registers, creates a character, buys and drinks, and the books must balance afterwards:
 * each wallet equals what the ledger says it holds. Latency is wall time through the in-process server, not a network test.
 */
const sizes=(process.env.LIFE_ECONOMY_LOAD??'').split(',').map(Number).filter(Boolean);
const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl&&sizes.length?test:test.skip;
const write={'x-life-request':'1'};
// Every agent comes from an address of its own, so the per-address limits of the real server (a security feature) stay on.
let next=0;
const address=()=>{const n=++next;return `10.${(n>>8)&255}.${n&255}.${(n>>16)+1}`;};
const percentile=(list:number[],p:number)=>[...list].sort((a,b)=>a-b)[Math.min(list.length-1,Math.floor(list.length*p))];

run('synthetic agents keep the books balanced and the server answering',async()=>{
  const server=createServer(false,databaseUrl);
  const report:string[]=[];
  try {
    for(const agents of sizes) {
      const latency:number[]=[], ids:string[]=[];
      const timed=async<T>(work:()=>Promise<T>)=>{const t=performance.now();const r=await work();latency.push(performance.now()-t);return r;};
      const started=performance.now();
      await Promise.all(Array.from({length:agents},async(_,i)=>{
        const remoteAddress=address();
        const registered=await timed(()=>server.inject({method:'POST',url:'/api/register',remoteAddress,headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Load-test-passphrase-9'}}));
        const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
        const created=await timed(()=>server.inject({method:'POST',url:'/api/character',remoteAddress,headers,payload:{name:'Yuk '+[...randomUUID().replace(/-/g,'').slice(0,8)].map(ch=>'abcdefghjklmnoprstuvyz'[parseInt(ch,16)]).join(''),outfit:'sage'}}));
        if(created.statusCode!==201) throw new Error('character '+created.statusCode+' '+created.body+' register '+registered.statusCode+' '+registered.body);
        ids.push(created.json().character.id);
        await timed(()=>server.inject({method:'GET',url:'/api/life',remoteAddress,headers}));
        for(const sku of ['water','sandwich','apple']) {
          await timed(()=>server.inject({method:'POST',url:'/api/life/action',remoteAddress,headers,payload:{requestId:randomUUID(),kind:'buy',sku}}));
          await timed(()=>server.inject({method:'POST',url:'/api/life/action',remoteAddress,headers,payload:{requestId:randomUUID(),kind:'consume',sku}}));
        }
      }));
      const seconds=(performance.now()-started)/1000;
      const {rows:[check]}=await testDb().query(`
        WITH books AS (SELECT account,sum(amount) AS net FROM (
            SELECT debit_account AS account,amount_minor AS amount FROM ledger_transfers WHERE debit_account=ANY($2::text[])
            UNION ALL SELECT credit_account,-amount_minor FROM ledger_transfers WHERE credit_account=ANY($2::text[])) t GROUP BY account)
        SELECT count(*)::int AS wallets,count(*) FILTER (WHERE b.net IS DISTINCT FROM s.balance_minor)::int AS wrong,coalesce(sum(s.balance_minor),0)::float8 AS held
        FROM life_state s LEFT JOIN books b ON b.account='wallet:'||s.character_id WHERE s.character_id=ANY($1::uuid[])`,[ids,ids.map(id=>'wallet:'+id)]);
      expect(check.wallets).toBe(agents);
      expect(check.wrong).toBe(0);
      report.push(`${agents} ajan: ${latency.length} istek, ${seconds.toFixed(1)} sn, p50 ${percentile(latency,.5).toFixed(0)} ms, p95 ${percentile(latency,.95).toFixed(0)} ms, kitaplar tutuyor (${check.wallets} cüzdan)`);
    }
  } finally {await server.close();mkdirSync('.local',{recursive:true});writeFileSync('.local/economy-load.txt',report.join('\n')+'\n');}
},590000);
