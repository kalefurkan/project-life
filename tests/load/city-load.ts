/**
 * Local load and latency probe for the city room. Not part of `pnpm test`.
 *
 *   LIFE_TEST_DATABASE_URL=postgresql://… node --experimental-strip-types tests/load/city-load.ts [bots] [seconds]
 *
 * It starts the game server as a child process, creates throw-away characters straight in the TEST database,
 * connects every bot to the city room and walks them along the street. All bots stay in one small area, which is the
 * worst case for the room: everybody sees everybody. Numbers describe this machine and this run only.
 */
import {spawn,execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {tokenHash} from '../../apps/game-server/src/credentials.ts';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
if(!databaseUrl) throw new Error('Set LIFE_TEST_DATABASE_URL to a throw-away test database');
const bots=Number(process.argv[2]??50), seconds=Number(process.argv[3]??20);
const api=4411, rooms=4412;

type Db={query:(sql:string,values?:unknown[])=>Promise<{rows:Record<string,unknown>[]}>;end:()=>Promise<void>};
const serverRequire=createRequire(new URL('../../apps/game-server/package.json',import.meta.url));
const clientRequire=createRequire(new URL('../../apps/game-client/package.json',import.meta.url));
const {Pool}=serverRequire('pg') as {Pool:new(o:{connectionString:string;max:number})=>Db};
const sdk=clientRequire('@colyseus/sdk') as {
  Client:new(endpoint:string)=>{joinOrCreate:(name:string,options:object)=>Promise<Joined>};
  Callbacks:{get:(room:Joined)=>{onAdd:(path:string,h:(entry:Entry,key:string)=>void)=>unknown;onChange:(entry:Entry,h:()=>void)=>unknown}};
};
type Entry={x:number;z:number};
type Joined={leave:()=>Promise<unknown>};

const db=new Pool({connectionString:databaseUrl,max:4});
const pct=(values:number[],p:number)=>values.length?[...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))]:NaN;
const summary=(values:number[])=>({n:values.length,p50:pct(values,.5),p95:pct(values,.95),p99:pct(values,.99),max:Math.max(...values,0)});

async function createBots() {
  const made:{token:string;id:string;row:number}[]=[];
  for(let index=0;index<bots;index++) {
    const token=randomBytes(32).toString('hex');
    const user=(await db.query("INSERT INTO users(email,password_hash) VALUES ($1,'load-test') RETURNING id",[`load-${index}-${token.slice(0,8)}@example.test`])).rows[0].id as string;
    await db.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '1 hour')",[tokenHash(token),user]);
    const id=(await db.query("INSERT INTO characters(user_id,name,outfit,age) VALUES ($1,$2,'sage',16) RETURNING id",[user,`Bot ${index} Test`])).rows[0].id as string;
    // Start on the shared street row of this bot, inside the open part of the neighbourhood.
    const row=-5+(index%10)*.9;
    await db.query("INSERT INTO character_positions(character_id,zone,x,z) VALUES ($1,'district',-10,$2)",[id,row]);
    made.push({token,id,row});
  }
  return made;
}

async function post(path:string,token:string,body?:object) {
  const started=performance.now();
  const response=await fetch(`http://127.0.0.1:${api}/api/${path}`,{method:'POST',
    headers:{...(body?{'content-type':'application/json'}:{}),'x-life-request':'1',cookie:`life_session=${token}`},body:body?JSON.stringify(body):undefined});
  return {ms:performance.now()-started,status:response.status,json:await response.json().catch(()=>({}))};
}

const child=spawn(process.execPath,['--experimental-strip-types','apps/game-server/src/index.ts'],{
  env:{...process.env,DATABASE_URL:databaseUrl,PORT:String(api),ROOM_PORT:String(rooms)},stdio:['ignore','ignore','inherit']});
const samples:{cpu:number;rssMb:number}[]=[];
const monitor=setInterval(()=>{
  try {
    const [cpu,rss]=execFileSync('ps',['-o','%cpu=,rss=','-p',String(child.pid)]).toString().trim().split(/\s+/).map(Number);
    samples.push({cpu,rssMb:rss/1024});
  } catch {/* process gone */}
},1000);

try {
  for(let attempt=0;attempt<60;attempt++) {
    if(await fetch(`http://127.0.0.1:${api}/health`).then(r=>r.ok,()=>false)) break;
    await wait(250);
  }
  const made=await createBots();
  const client=new sdk.Client(`ws://127.0.0.1:${rooms}`);
  const joinMs:number[]=[], moveMs:number[]=[], propagation:number[]=[];
  const outcomes:Record<string,number>={};
  const sent=new Map<number,number>();        // bot 0's x -> time its move was accepted
  const open:Joined[]=[];
  let joined=0;

  await Promise.all(made.map(async(bot,index)=>{
    await wait(Math.floor(index/20)*150);            // join in waves of 20 so the listen backlog is not the thing under test
    const started=performance.now();
    const issued=await post('presence/ticket',bot.token);
    const ticket=issued.json.ticket;
    if(!ticket) throw new Error(`Bot ${index} got no ticket: ${issued.status} ${JSON.stringify(issued.json)}`);
    const room=await client.joinOrCreate('city',{ticket});
    open.push(room);joined++;joinMs.push(performance.now()-started);
    if(index>0&&index<=5) {
      const callbacks=sdk.Callbacks.get(room);
      callbacks.onAdd('players',(entry,key)=>{
        if(key!==made[0].id) return;
        callbacks.onChange(entry,()=>{const at=sent.get(entry.x);if(at!==undefined){propagation.push(Date.now()-at);sent.delete(entry.x);}});
      });
    }
  }));
  await wait(1000);

  const stop=Date.now()+seconds*1000;
  await Promise.all(made.map(async(bot,index)=>{
    let x=-10, direction=1, sequence=0;
    await wait(index*(250/bots));                 // spread the reports over the interval
    // (every request below reuses keep-alive sockets)
    while(Date.now()<stop) {
      x+=direction;
      if(x>-1||x<-10) {direction=-direction;x+=2*direction;}
      const result=await post('presence/move',bot.token,{sequence:++sequence,zone:'district',x:Math.round(x*100)/100,z:bot.row});
      moveMs.push(result.ms);
      const key=result.status!==200?String(result.status):result.json.accepted?'accepted':'rejected:'+result.json.reason;
      outcomes[key]=(outcomes[key]??0)+1;
      if(index===0&&result.json.accepted) sent.set(Math.round(x*100)/100,Date.now());
      await wait(Math.max(0,250-result.ms));
    }
  }));
  await wait(500);
  console.log(JSON.stringify({
    bots,seconds,joined,
    joinMs:summary(joinMs),
    moveRequestMs:summary(moveMs),
    moveOutcomes:outcomes,
    acceptToObserverMs:summary(propagation),
    serverCpuPercent:{avg:samples.reduce((a,s)=>a+s.cpu,0)/Math.max(1,samples.length),max:Math.max(...samples.map(s=>s.cpu),0)},
    serverRssMb:{max:Math.max(...samples.map(s=>s.rssMb),0)},
  },null,2));
  await Promise.all(open.map(room=>room.leave().catch(()=>undefined)));
} finally {
  clearInterval(monitor);
  child.kill('SIGTERM');
  await db.query("DELETE FROM users WHERE email LIKE 'load-%@example.test'");
  await db.end();
}
