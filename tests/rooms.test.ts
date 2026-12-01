import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {setTimeout as wait} from 'node:timers/promises';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {place,setBudget,spots} from './support';

type Players = {get(id:string):{name:string;zone:string;x:number;z:number}|undefined; size:number; has(id:string):boolean};
type Joined = {state:{players:Players}|undefined; sessionId:string; send:(type:string,message:unknown)=>void; onLeave:(callback:(code:number)=>void)=>unknown; leave:()=>Promise<unknown>};
const sdk=createRequire(new URL('../apps/game-client/package.json',import.meta.url))('@colyseus/sdk') as
  {Client:new(endpoint:string)=>{joinOrCreate:(name:string,options:object)=>Promise<Joined>}};

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const port=2569;

async function until(check:()=>boolean,label:string,timeout=5000) {
  const stop=Date.now()+timeout;
  while(!check()) {
    if(Date.now()>stop) throw new Error('Timed out waiting for '+label);
    await wait(25);
  }
}

run('two characters see each other in the city room and only the server moves them',async()=>{
  const server=createServer(false,databaseUrl,false,port);
  const write={'x-life-request':'1'};
  const opened:Joined[]=[];
  try {
    async function character(name:string) {
      const registered=await server.inject({method:'POST',url:'/api/register',headers:write,
        payload:{email:`${randomUUID()}@example.test`,password:'Rooms-test-passphrase-5'}});
      expect(registered.statusCode).toBe(201);
      const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
      const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
      expect(created.statusCode).toBe(201);
      return {headers,id:created.json().character.id as string};
    }
    const ticket=async(who:{headers:Record<string,string>})=>(await server.inject({method:'POST',url:'/api/presence/ticket',headers:who.headers})).json().ticket as string;
    const client=new sdk.Client(`ws://127.0.0.1:${port}`);
    const join=async(who:{headers:Record<string,string>})=>{
      const room=await client.joinOrCreate('city',{ticket:await ticket(who)});
      opened.push(room);
      return room;
    };

    const ada=await character('Ada Yılmaz'), efe=await character('Efe Demir');
    expect((await server.inject({method:'POST',url:'/api/presence/ticket',headers:write})).statusCode).toBe(401);

    // Without a valid one-use ticket nobody enters.
    await expect(client.joinOrCreate('city',{})).rejects.toBeTruthy();
    await expect(client.joinOrCreate('city',{ticket:'0'.repeat(48)})).rejects.toBeTruthy();
    const spent=await ticket(ada);
    const first=await client.joinOrCreate('city',{ticket:spent});opened.push(first);
    await expect(client.joinOrCreate('city',{ticket:spent})).rejects.toBeTruthy();

    await place(ada.headers,{zone:'district',x:-4,z:1});
    const room=first;
    await until(()=>Boolean(room.state?.players?.has(ada.id)),'own player');
    expect(room.state!.players.get(ada.id)).toMatchObject({name:'Ada Yılmaz',zone:'district'});

    const other=await join(efe);
    await until(()=>other.state?.players?.size===2&&room.state?.players?.size===2,'both players');
    expect(room.state!.players.get(efe.id)).toMatchObject({name:'Efe Demir',zone:'district'});

    // A legal move reported through the validated presence API reaches the other player.
    await setBudget(ada.headers,4,0);
    const moved=await server.inject({method:'POST',url:'/api/presence/move',headers:ada.headers,payload:{sequence:1,zone:'district',x:-3,z:1}});
    expect(moved.json()).toMatchObject({accepted:true});
    await until(()=>other.state?.players?.get(ada.id)?.x===-3,'moved position');
    expect(other.state!.players.get(ada.id)).toMatchObject({x:-3,z:1,zone:'district'});

    // A refused report and a position message sent straight to the room change nothing.
    const refused=await server.inject({method:'POST',url:'/api/presence/move',headers:ada.headers,payload:{sequence:2,zone:'district',x:10,z:10}});
    expect(refused.json()).toMatchObject({accepted:false,reason:'SPEED'});
    // The room has no position message: an unknown message disconnects only the sender.
    const can=await character('Can Aydın');
    const cheat=await join(can);
    let cheatCode=0;
    cheat.onLeave(code=>{cheatCode=code;});
    await until(()=>other.state?.players?.has(can.id)===true,'third player');
    cheat.send('move',{x:10,z:10,zone:'district'});
    await until(()=>cheatCode!==0,'cheater disconnected');
    expect(cheatCode).toBe(4002);
    await until(()=>other.state?.players?.has(can.id)===false,'cheater removed');
    expect(other.state!.players.get(ada.id)).toMatchObject({x:-3,z:1});
    expect(other.state!.players.get(efe.id)).toMatchObject({x:-4,z:1});

    // A door crossing shows the new zone to everyone.
    await place(ada.headers,{zone:'market',x:spots.market.x,z:spots.market.z});
    await setBudget(ada.headers,4,0);
    const exit=await server.inject({method:'POST',url:'/api/presence/portal',headers:ada.headers,
      payload:{sequence:3,zone:'market',x:spots.market.x,z:spots.market.z+.8,portal:'market',direction:'exit'}});
    expect(exit.json()).toMatchObject({accepted:true,zone:'district'});
    await until(()=>other.state?.players?.get(ada.id)?.zone==='district'&&other.state?.players?.get(ada.id)?.x===-11,'door crossing');

    // Leaving removes the character; a second window replaces the first.
    await first.leave();
    await until(()=>other.state?.players?.has(ada.id)===false,'leave');
    const again=await join(efe);
    await until(()=>again.state?.players?.size===1,'replacement');
    await wait(200);
    expect(again.state!.players.has(efe.id)).toBe(true);
  } finally {
    await Promise.all(opened.map(room=>room.leave().catch(()=>undefined)));
    await server.close();
  }
},30000);

run('a character only receives characters nearby, and a dropped connection keeps its place',async()=>{
  const previous=process.env.ROOM_RECONNECT_SECONDS;
  process.env.ROOM_RECONNECT_SECONDS='2';
  const server=createServer(false,databaseUrl,false,port+1);
  const write={'x-life-request':'1'};
  const opened:Joined[]=[];
  try {
    async function character(name:string,at:{zone:'district'|'market'|'barber'|'office';x:number;z:number}) {
      const registered=await server.inject({method:'POST',url:'/api/register',headers:write,
        payload:{email:`${randomUUID()}@example.test`,password:'Rooms-test-passphrase-5'}});
      const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
      const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
      expect(created.statusCode).toBe(201);
      await place(headers,at);
      return {headers,id:created.json().character.id as string};
    }
    const client=new sdk.Client(`ws://127.0.0.1:${port+1}`);
    const join=async(who:{headers:{cookie:string}})=>{
      const ticket=(await server.inject({method:'POST',url:'/api/presence/ticket',headers:who.headers})).json().ticket;
      const room=await client.joinOrCreate('city',{ticket});
      opened.push(room);
      return room;
    };
    const visible=(room:Joined)=>[...(room.state?.players as unknown as Map<string,unknown>|undefined)?.keys()??[]];
    let sequence=0;
    const step=async(who:{headers:{cookie:string}},x:number,z:number)=>{
      await setBudget(who.headers,4,0);
      return (await server.inject({method:'POST',url:'/api/presence/move',headers:who.headers,payload:{sequence:++sequence+1000,zone:'district',x,z}})).json();
    };

    const near=await character('Ada Yılmaz',{zone:'district',x:-4,z:2});
    const close=await character('Efe Demir',{zone:'district',x:-4,z:4});
    const far=await character('Can Aydın',{zone:'district',x:21,z:-6});
    const a=await join(near), b=await join(close), c=await join(far);
    await until(()=>visible(a).length>=2&&visible(c).length>=1,'initial interest');
    expect(visible(a).sort()).toEqual([near.id,close.id].sort());
    expect(visible(b).sort()).toEqual([near.id,close.id].sort());
    expect(visible(c)).toEqual([far.id]);                       // nobody nearby

    // Walking into range makes the far character appear, walking out removes it.
    await place(far.headers,{zone:'district',x:-4,z:6});
    expect(await step(far,-4,6.5)).toMatchObject({accepted:true});
    await until(()=>visible(a).includes(far.id)&&visible(c).includes(near.id),'far character arrives');
    await place(far.headers,{zone:'district',x:21,z:-6});
    expect(await step(far,21,-5.5)).toMatchObject({accepted:true});
    await until(()=>!visible(a).includes(far.id)&&!visible(c).includes(near.id),'far character leaves');

    // A dropped connection resumes with the same session and the same place in the city.
    const session=a.sessionId;
    (a as unknown as {reconnection:{minUptime:number}}).reconnection.minUptime=0;   // the SDK only resumes rooms that were up for 5 s
    (a as unknown as {connection:{close:(code:number)=>void}}).connection.close(4010);
    await wait(500);
    expect(visible(b)).toContain(near.id);                      // still in the city while reconnecting
    await until(()=>(a as unknown as {connection:{isOpen:boolean}}).connection.isOpen,'reconnected');
    await until(()=>visible(a).includes(close.id),'state after reconnect');
    expect(a.sessionId).toBe(session);
    expect(visible(b)).toContain(near.id);

    // Without a reconnect the place is released after the window.
    (b as unknown as {reconnection:{enabled:boolean}}).reconnection.enabled=false;
    (b as unknown as {connection:{close:(code:number)=>void}}).connection.close(4010);
    await until(()=>visible(a).includes(close.id)===false,'released after window',8000);
  } finally {
    await Promise.all(opened.map(room=>room.leave().catch(()=>undefined)));
    await server.close();
    if(previous===undefined) delete process.env.ROOM_RECONNECT_SECONDS; else process.env.ROOM_RECONNECT_SECONDS=previous;
  }
},40000);
