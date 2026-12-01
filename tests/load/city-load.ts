/**
 * Local load and latency probe for the city room. Not part of `pnpm test`.
 *
 *   LIFE_TEST_DATABASE_URL=postgresql://… node --experimental-strip-types tests/load/city-load.ts [bots] [seconds]
 *
 * It starts the game server as a child process, creates throw-away characters straight in the TEST database,
 * connects every bot to the city room and walks them along the street by streaming 60 Hz input steps (the server simulates them with Rapier). All bots stay in one small area, which is the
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
type Ack={seq:number;x:number;z:number;dropped:number};
type Joined={leave:()=>Promise<unknown>;send:(type:string,message:unknown)=>void;onMessage:(type:string,h:(m:Ack)=>void)=>unknown};

const db=new Pool({connectionString:databaseUrl,max:4});
const pct=(values:number[],p:number)=>values.length?[...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))]:NaN;
const summary=(values:number[])=>({n:values.length,p50:pct(values,.5),p95:pct(values,.95),p99:pct(values,.99),max:values.reduce((a,b)=>Math.max(a,b),0)});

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
  const joinMs:number[]=[], ackMs:number[]=[], propagation:number[]=[];
  const outcomes:Record<string,number>={ackedBatches:0,droppedSteps:0};
  const sentAt=new Map<number,number>();       // bot 0's x (2 decimals) -> time its ack arrived
  const rooms_:Joined[]=[];
  const open:Joined[]=rooms_;
  let joined=0;
  const seqOf=new Map<number,number>();

  await Promise.all(made.map(async(bot,index)=>{
    await wait(Math.floor(index/20)*150);            // join in waves of 20 so the listen backlog is not the thing under test
    const started=performance.now();
    const issued=await post('presence/ticket',bot.token);
    const ticket=issued.json.ticket;
    if(!ticket) throw new Error(`Bot ${index} got no ticket: ${issued.status} ${JSON.stringify(issued.json)}`);
    const room=await client.joinOrCreate('city',{ticket});
    open[index]=room;joined++;joinMs.push(performance.now()-started);
    seqOf.set(index,0);
    if(index>0&&index<=5) {
      const callbacks=sdk.Callbacks.get(room);
      callbacks.onAdd('players',(entry,key)=>{
        if(key!==made[0].id) return;
        callbacks.onChange(entry,()=>{const at=sentAt.get(Math.round(entry.x*100)/100);if(at!==undefined){propagation.push(Date.now()-at);sentAt.delete(Math.round(entry.x*100)/100);}});
      });
    }
  }));
  await wait(1000);

  const stop=Date.now()+seconds*1000;
  await Promise.all(made.map(async(bot,index)=>{
    const room=open[index];
    const sentTimes=new Map<number,number>();
    let x=-10, direction=1, sequence=0;
    room.onMessage('ack',ack=>{
      const at=sentTimes.get(ack.seq);
      if(at!==undefined) {ackMs.push(performance.now()-at);sentTimes.delete(ack.seq);}
      outcomes.ackedBatches++;outcomes.droppedSteps+=ack.dropped;
      x=ack.x;
      if(x>-1) direction=-1; else if(x<-10) direction=1;
      if(index===0) sentAt.set(Math.round(ack.x*100)/100,Date.now());
    });
    await wait(index*(50/bots));                  // spread the batches over the interval
    while(Date.now()<stop) {
      const started=performance.now();
      sentTimes.set(++sequence,started);
      room.send('input',{seq:sequence,zone:'district',sprint:false,riding:false,ticks:[[direction,0],[direction,0],[direction,0]]});
      await wait(Math.max(0,50-(performance.now()-started)));
    }
  }));
  await wait(500);
  console.log(JSON.stringify({
    bots,seconds,joined,
    joinMs:summary(joinMs),
    inputToAckMs:summary(ackMs),
    inputOutcomes:outcomes,
    ackToObserverMs:summary(propagation),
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
