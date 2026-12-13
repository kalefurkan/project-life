import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {setTimeout as wait} from 'node:timers/promises';
import {expect,test} from 'vitest';
import {parseInput,parsePortal,parseVehicle} from '../apps/game-server/src/rooms';
import {createServer} from '../apps/game-server/src/server';
import {doors,garages,portals} from '../packages/world-system/src/index';
import type {CityChatMessage} from '../packages/shared/src/index';
import {certify,grow,place,spots,testDb,type At} from './support';

type Players = {get(id:string):{name:string;zone:string;x:number;z:number}|undefined; size:number; has(id:string):boolean; keys():Iterable<string>};
type Joined = {
  state:{players:Players}|undefined; sessionId:string; send:(type:string,message:unknown)=>void;
  onLeave:(callback:(code:number)=>void)=>unknown; onMessage:<K extends keyof RoomMessages>(type:K,callback:(message:RoomMessages[K])=>void)=>unknown;
  leave:()=>Promise<unknown>;
};
type Ack = {seq:number;zone:string;x:number;z:number;dropped:number;drive?:{id:string;h:number;v:number}};
type Cars={size:number;get(id:string):{model:string;driver:string;x:number;v:number}|undefined;keys():Iterable<string>};
type RoomMessages={ack:Ack;chat:CityChatMessage;chat_error:string;vehicle:{seq:number;problem:string}};
const sdk=createRequire(new URL('../apps/game-client/package.json',import.meta.url))('@colyseus/sdk') as
  {Client:new(endpoint:string)=>{joinOrCreate:(name:string,options:object)=>Promise<Joined>}};

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;

async function until(check:()=>boolean,label:string,timeout=5000) {
  const stop=Date.now()+timeout;
  while(!check()) {
    if(Date.now()>stop) throw new Error('Timed out waiting for '+label);
    await wait(25);
  }
}

test('input messages are checked structurally before they reach the simulation',()=>{
  const good={seq:1,zone:'district',sprint:false,riding:false,ticks:[[1,0],[0,-1]]};
  expect(parseInput(good)).toMatchObject({seq:1,ticks:[{x:1,z:0},{x:0,z:-1}]});
  for(const bad of [null,'x',{},{...good,seq:0},{...good,seq:1.5},{...good,zone:'moon'},{...good,sprint:1},{...good,ticks:'no'},
    {...good,ticks:Array.from({length:13},()=>[0,0])},{...good,ticks:[[1]]},{...good,ticks:[[1,'0']]},{...good,ticks:[[NaN,0]]},
    {...good,ticks:[[Infinity,0]]},{...good,ticks:[[9,0]]}]) expect(parseInput(bad)).toBeUndefined();
  expect(parsePortal({seq:2,zone:'district',way:{kind:'enter',room:'market'}})).toBeTruthy();
  expect(parsePortal({seq:2,zone:'district',way:{kind:'enter',room:'bank'}})).toBeUndefined();
  expect(parsePortal({seq:2,zone:'district',way:{kind:'sideways',room:'market'}})).toBeUndefined();
});

/** Test rig: accounts, a room client per character and a paced "walk" helper. */
function rig(port:number,reconnectSeconds?:string) {
  const previous=process.env.ROOM_RECONNECT_SECONDS;
  if(reconnectSeconds) process.env.ROOM_RECONNECT_SECONDS=reconnectSeconds;
  const server=createServer(false,databaseUrl,false,port);
  const write={'x-life-request':'1'};
  const opened:Joined[]=[];
  const client=new sdk.Client(`ws://127.0.0.1:${port}`);
  type Who={headers:{cookie:string;'x-life-request':string};id:string};
  return {
    server,write,
    async character(name:string,at?:At):Promise<Who> {
      const registered=await server.inject({method:'POST',url:'/api/register',headers:write,
        payload:{email:`${randomUUID()}@example.test`,password:'Rooms-test-passphrase-5'}});
      expect(registered.statusCode).toBe(201);
      const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
      const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
      expect(created.statusCode).toBe(201);
      if(at) await place(headers,at);
      return {headers,id:created.json().character.id as string};
    },
    async ticket(who:Who) {return (await server.inject({method:'POST',url:'/api/presence/ticket',headers:who.headers})).json().ticket as string;},
    async join(who:Who) {
      const room=await client.joinOrCreate('city',{ticket:await this.ticket(who)});
      opened.push(room);
      const acks:Ack[]=[];
      room.onMessage('ack',ack=>acks.push(ack));
      return {room,acks,seq:{n:0}};
    },
    client,opened,
    async close() {
      await Promise.all(opened.map(room=>room.leave().catch(()=>undefined)));
      await server.close();
      if(reconnectSeconds) {if(previous===undefined) delete process.env.ROOM_RECONNECT_SECONDS; else process.env.ROOM_RECONNECT_SECONDS=previous;}
    },
  };
}
type Bot = Awaited<ReturnType<ReturnType<typeof rig>['join']>>;

/** Sends `ticks` steps in the given direction at the pace of the game clock (6 steps every 100 ms). */
async function walk(bot:Bot,x:number,z:number,ticks:number,over:Partial<{zone:string;sprint:boolean;riding:boolean}>={}) {
  for(let left=ticks;left>0;left-=6) {
    bot.room.send('input',{seq:++bot.seq.n,zone:'district',sprint:false,riding:false,...over,ticks:Array.from({length:Math.min(6,left)},()=>[x,z])});
    await wait(100);
  }
  await wait(100);
}
const last=(bot:Bot)=>bot.acks[bot.acks.length-1];
const players=(room:Joined)=>room.state?.players;

run('the room simulates inputs, rejects speed bursts, walls, replays and forged messages',async()=>{
  const r=rig(2569);
  try {
    const ada=await r.character('Ada Yılmaz',{zone:'district',x:-4,z:3}), efe=await r.character('Efe Demir',{zone:'district',x:-4,z:5});
    expect((await r.server.inject({method:'POST',url:'/api/presence/ticket',headers:r.write})).statusCode).toBe(401);

    // Without a valid one-use ticket nobody enters.
    await expect(r.client.joinOrCreate('city',{})).rejects.toBeTruthy();
    await expect(r.client.joinOrCreate('city',{ticket:'0'.repeat(48)})).rejects.toBeTruthy();
    const spent=await r.ticket(ada);
    const first=await r.client.joinOrCreate('city',{ticket:spent});r.opened.push(first);
    await expect(r.client.joinOrCreate('city',{ticket:spent})).rejects.toBeTruthy();
    await first.leave();
    await wait(200);

    const a=await r.join(ada), e=await r.join(efe);
    await until(()=>players(a.room)?.size===2&&players(e.room)?.size===2,'both players');
    expect(players(e.room)?.get(ada.id)).toMatchObject({name:'Ada Yılmaz',zone:'district',x:-4,z:3});

    // Walking: 60 steps at 5 units/s = 5 units east in ~1 s, seen by the other player and acknowledged.
    await walk(a,1,0,60);
    expect(last(a)).toMatchObject({zone:'district',dropped:0});
    expect(last(a).x).toBeCloseTo(1,1);
    expect(last(a).z).toBeCloseTo(3,3);
    await until(()=>Math.abs((players(e.room)?.get(ada.id)?.x??0)-last(a).x)<.02,'efe sees ada walk');
    // Sprinting covers more ground with the same number of steps.
    const before=last(a).x;
    await walk(a,1,0,30,{sprint:true});
    expect(last(a).x-before).toBeCloseTo(4,1);          // 30 steps at 8 units/s

    // A rider flag without an open delivery changes nothing: the server does not allow riding.
    const beforeRide=last(a).x;
    await walk(a,-1,0,30,{riding:true});
    expect(beforeRide-last(a).x).toBeCloseTo(2.5,1);    // walking speed, 30 steps at 5 units/s

    // Steps cannot be saved up and spent in one burst: only the burst allowance is applied.
    const acksBefore=a.acks.length, startX=last(a).x;
    for(let index=0;index<5;index++) a.room.send('input',{seq:++a.seq.n,zone:'district',sprint:true,riding:false,ticks:Array.from({length:12},()=>[1,0])});
    await until(()=>a.acks.length>=acksBefore+5,'burst acknowledged');
    const burst=a.acks.slice(acksBefore).reduce((sum,ack)=>sum+ack.dropped,0);
    expect(burst).toBeGreaterThanOrEqual(30);
    expect(last(a).x-startX).toBeLessThanOrEqual(24*8/60+.5);

    // Replays and reordered messages are ignored.
    const replay=a.acks.length;
    a.room.send('input',{seq:1,zone:'district',sprint:false,riding:false,ticks:[[1,0]]});
    await wait(300);
    expect(a.acks.length).toBe(replay);

    // A forged message type disconnects only its sender.
    const can=await r.character('Can Aydın',{zone:'district',x:-4,z:7});
    const cheat=await r.join(can);
    let cheatCode=0;
    cheat.room.onLeave(code=>{cheatCode=code;});
    await until(()=>players(e.room)?.has(can.id)===true,'third player');
    cheat.room.send('move',{x:10,z:10,zone:'district'});
    await until(()=>cheatCode!==0,'cheater disconnected');
    expect(cheatCode).toBe(4002);
    await until(()=>players(e.room)?.has(can.id)===false,'cheater removed');
    expect(players(e.room)?.get(efe.id)).toMatchObject({x:-4,z:5});
  } finally {
    await r.close();
  }
},40000);

run('walls, doors, persistence and task rules all follow the room\'s own position',async()=>{
  const r=rig(2570);
  try {
    // Walls hold: pushing north into the barber shop (its south face is at z = -9) never gets inside.
    const ada=await r.character('Ada Yılmaz',{zone:'district',x:0,z:-8});
    const a=await r.join(ada);
    await walk(a,0,-1,90);
    expect(last(a).z).toBeGreaterThan(-8.9);
    expect(last(a).z).toBeLessThan(-8.4);
    // Sliding along the wall still works.
    const slideStart=last(a).x;
    await walk(a,1,-1,30);
    expect(last(a).x-slideStart).toBeGreaterThan(1);
    expect(last(a).z).toBeGreaterThan(-8.9);

    // While seated, HTTP position reports are refused and the API reports the room's position.
    const http=await r.server.inject({method:'POST',url:'/api/presence/move',headers:ada.headers,
      payload:{sequence:99,zone:'district',x:5,z:5}});
    expect(http.json()).toMatchObject({accepted:false,reason:'ROOM'});
    const seen=(await r.server.inject({method:'GET',url:'/api/presence',headers:ada.headers})).json();
    expect(seen.x).toBeCloseTo(last(a).x,2);

    // Task rules judge the room's position: the street is not the market.
    const buy=(who=ada)=>r.server.inject({method:'POST',url:'/api/life/action',headers:who.headers,payload:{requestId:randomUUID(),kind:'buy',sku:'water'}});
    expect((await buy()).json()).toEqual({code:'WRONG_PLACE'});

    // Doors: far away does nothing, at the door the room places the character inside.
    a.room.send('portal',{seq:++a.seq.n,zone:'district',way:{kind:'enter',room:'market'}});
    await until(()=>a.acks.length>0&&last(a).seq===a.seq.n,'far portal answered');
    expect(last(a)).toMatchObject({zone:'district'});

    const efe=await r.character('Efe Demir',{zone:'district',x:doors.district.x,z:doors.district.z+.8});
    const e=await r.join(efe);
    e.room.send('portal',{seq:++e.seq.n,zone:'district',way:{kind:'enter',room:'barber'}});   // wrong door
    await until(()=>e.acks.length>0,'wrong portal answered');
    expect(last(e)).toMatchObject({zone:'district'});
    e.room.send('portal',{seq:++e.seq.n,zone:'district',way:{kind:'enter',room:'market'}});
    await until(()=>last(e).zone==='market','entered market');
    expect(last(e)).toMatchObject({x:portals.market.spawn.x,z:portals.market.spawn.z});
    expect((await buy(efe)).statusCode).toBe(200);                       // now they are in the market
    e.room.send('input',{seq:++e.seq.n,zone:'district',sprint:false,riding:false,ticks:[[1,0]]});   // zone out of date
    await until(()=>last(e).seq===e.seq.n,'stale zone answered');
    expect(last(e)).toMatchObject({zone:'market',x:portals.market.spawn.x});

    // The position is saved when the connection ends.
    const savedId=efe.id;
    await e.room.leave();
    await until(()=>true,'noop');
    await wait(300);
    const row=(await testDb().query('SELECT zone,x,z FROM character_positions WHERE character_id=$1',[savedId])).rows[0];
    expect(row).toMatchObject({zone:'market'});
    expect(Number(row.x)).toBeCloseTo(portals.market.spawn.x,2);

    // Malformed input is counted, and a client that keeps sending it is dropped.
    const can=await r.character('Can Aydın',{zone:'district',x:-4,z:5});
    const c=await r.join(can);
    let code=0;
    c.room.onLeave(value=>{code=value;});
    for(let index=0;index<25;index++) {c.room.send('input',{seq:index+1,zone:'district',ticks:'no'});await wait(30);}
    await until(()=>code!==0,'malformed sender dropped');
    expect(code).toBe(4002);
  } finally {
    await r.close();
  }
},60000);

run('a character only receives characters nearby, and a dropped connection keeps its place',async()=>{
  const r=rig(2571,'2');
  try {
    const near=await r.character('Ada Yılmaz',{zone:'district',x:-4,z:8});
    const close=await r.character('Efe Demir',{zone:'district',x:-4,z:10});
    const far=await r.character('Can Aydın',{zone:'district',x:10.5,z:8});    // 14.5 away: just outside the entry radius
    const a=await r.join(near), b=await r.join(close), c=await r.join(far);
    const visible=(room:Joined)=>[...(players(room)?.keys()??[])];
    await until(()=>visible(a.room).length>=2&&visible(c.room).length>=1,'initial interest');
    expect(visible(a.room).sort()).toEqual([near.id,close.id].sort());
    expect(visible(c.room)).toEqual([far.id]);                                 // nobody nearby

    // Walking into range makes the far character appear; walking back out removes it again.
    await walk(c,-1,0,18);                                                     // 1.5 units west
    await until(()=>visible(a.room).includes(far.id)&&visible(c.room).includes(near.id),'far character arrives');
    await walk(c,1,0,60);                                                      // 5 units east: beyond the leave radius
    await until(()=>!visible(a.room).includes(far.id)&&!visible(c.room).includes(near.id),'far character leaves');

    // A dropped connection resumes with the same session and the same place in the city.
    const session=a.room.sessionId;
    (a.room as unknown as {reconnection:{minUptime:number}}).reconnection.minUptime=0;   // the SDK only resumes rooms that were up for 5 s
    (a.room as unknown as {connection:{close:(code:number)=>void}}).connection.close(4010);
    await wait(500);
    expect(visible(b.room)).toContain(near.id);                                // still in the city while reconnecting
    await until(()=>(a.room as unknown as {connection:{isOpen:boolean}}).connection.isOpen,'reconnected');
    await until(()=>visible(a.room).includes(close.id),'state after reconnect');
    expect(a.room.sessionId).toBe(session);
    // The simulation survived the drop: the character keeps walking from where it was.
    const resumed=a.acks.length;
    a.room.send('input',{seq:++a.seq.n,zone:'district',sprint:false,riding:false,ticks:[[0,1]]});
    await until(()=>a.acks.length>resumed,'input after reconnect');

    // Without a reconnect the place is released after the window.
    (b.room as unknown as {reconnection:{enabled:boolean}}).reconnection.enabled=false;
    (b.room as unknown as {connection:{close:(code:number)=>void}}).connection.close(4010);
    await until(()=>visible(a.room).includes(close.id)===false,'released after window',8000);
  } finally {
    await r.close();
  }
},60000);

run('chat validates phrases, throttles sends, and routes proximity by server position',async()=>{
  const r=rig(2572);
  try {
    const adult=await r.character('Ada Yılmaz',{zone:'district',x:-4,z:3});
    const ada=await r.join(adult);
    const efe=await r.join(await r.character('Efe Demir',{zone:'district',x:-4,z:5}));
    const can=await r.join(await r.character('Can Aydın',{zone:'district',x:21,z:16}));
    const close:string[]=[], distant:string[]=[], errors:string[]=[];
    efe.room.onMessage('chat',message=>close.push(message.channel+':'+message.text));
    can.room.onMessage('chat',message=>distant.push(message.channel+':'+message.text));
    ada.room.onMessage('chat',()=>undefined);
    ada.room.onMessage('chat_error',error=>errors.push(error));
    ada.room.send('chat',{channel:'nearby',phrase:0,x:21,z:16});
    ada.room.send('chat',{channel:'general',phrase:1});
    await until(()=>close.length===1&&errors.length===1,'nearby delivery and rate limit');
    await wait(1550);
    // A 16 year old can talk to people nearby but not to the whole city.
    ada.room.send('chat',{channel:'general',phrase:2});
    await until(()=>errors.length===2,'minor refused in the city channel');
    expect(errors[1]).toContain('18');
    expect(distant).toEqual([]);
    await grow(adult.headers,2);
    await wait(1550);
    ada.room.send('chat',{channel:'general',phrase:99,text:'invalid'});
    await wait(1550);
    ada.room.send('chat',{channel:'general',phrase:2});
    await until(()=>distant.length===1&&close.length===2,'general delivery');
    expect(close).toEqual(['nearby:Merhaba!','general:Teşekkürler!']);
    expect(distant).toEqual(['general:Teşekkürler!']);
  } finally {await r.close();}
},15000);

run('free text travels between adults only and never carries personal data',async()=>{
  const r=rig(2573);
  try {
    const writer=await r.character('Ada Yazar',{zone:'district',x:-4,z:3}), reader=await r.character('Efe Okur',{zone:'district',x:-4,z:5});
    const ada=await r.join(writer), efe=await r.join(reader);
    const can=await r.join(await r.character('Can Küçük',{zone:'district',x:-4,z:4}));
    const got:string[]=[], young:string[]=[], errors:string[]=[], refused:string[]=[];
    ada.room.onMessage('chat',()=>undefined);
    ada.room.onMessage('chat_error',error=>errors.push(error));
    efe.room.onMessage('chat',message=>got.push(message.text));
    can.room.onMessage('chat',message=>young.push(message.text));
    can.room.onMessage('chat_error',error=>refused.push(error));
    ada.room.send('chat',{channel:'nearby',text:'selam'});
    await until(()=>errors.length===1,'a minor cannot write');
    expect(errors[0]).toContain('hazır mesaj');
    await grow(writer.headers,2);
    await grow(reader.headers,2);
    await wait(1550);
    ada.room.send('chat',{channel:'nearby',text:'numaram 0532 123 45 67'});
    await until(()=>errors.length===2,'personal data refused');
    await wait(1550);
    ada.room.send('chat',{channel:'nearby',text:'  akşam   parkta buluşalım  '});
    await until(()=>got.length===1,'adult hears it');
    await wait(1550);
    ada.room.send('chat',{channel:'nearby',phrase:0});
    await until(()=>young.length===1&&got.length===2,'phrases reach everyone');
    expect(got).toEqual(['akşam parkta buluşalım','Merhaba!']);
    expect(young).toEqual(['Merhaba!']);
    can.room.send('chat',{channel:'nearby',text:'ben de'});
    await until(()=>refused.length===1,'minor refused');
  } finally {await r.close();}
},20000);

run('a job channel reaches its members wherever they stand and nobody else',async()=>{
  const r=rig(2575);
  try {
    const writer=await r.character('Ada Kurye',{zone:'district',x:-4,z:3}), mate=await r.character('Efe Kurye',{zone:'district',x:21,z:16});
    const ada=await r.join(writer), efe=await r.join(mate);
    const can=await r.join(await r.character('Can Komşu',{zone:'district',x:-4,z:4}));
    for(const member of [writer,mate]) await testDb().query(`INSERT INTO profession_employments(character_id,profession) VALUES ($1,'courier')`,[member.id]);
    const got:string[]=[], outside:string[]=[], refused:string[]=[];
    ada.room.onMessage('chat',()=>undefined);
    efe.room.onMessage('chat',message=>got.push(message.channel+':'+message.text));
    can.room.onMessage('chat',message=>outside.push(message.text));
    can.room.onMessage('chat_error',error=>refused.push(error));
    ada.room.send('chat',{channel:'trade:courier',phrase:0});
    await until(()=>got.length===1,'colleague hears it far away');
    can.room.send('chat',{channel:'trade:courier',phrase:0});
    await until(()=>refused.length===1,'outsider refused');
    expect(got).toEqual(['trade:courier:Merhaba!']);
    expect(outside).toEqual([]);
  } finally {await r.close();}
},15000);

run('vehicles are taken with the right papers, driven by the server and shared with everyone',async()=>{
  expect(parseVehicle({seq:1,action:'take',model:'car',garage:'west'})).toBeTruthy();
  for(const bad of [null,{seq:1,action:'steal'},{seq:0,action:'leave'},{seq:1,action:'take',model:'tank'},{seq:1,action:'enter',vehicleId:'x'}]) expect(parseVehicle(bad)).toBeUndefined();
  const r=rig(2574);
  try {
    const garage=garages[0], at:At={zone:'district',...garage.stand};
    const ada=await r.character('Ada Sürücü',at), efe=await r.character('Efe Yolcu',at);
    const a=await r.join(ada), e=await r.join(efe);
    const cars=(bot:Bot)=>(bot.room.state as unknown as {vehicles:Cars}|undefined)?.vehicles;
    const answers=new Map<Bot,{seq:number;problem:string}[]>();
    for(const bot of [a,e]) {const list:{seq:number;problem:string}[]=[];answers.set(bot,list);bot.room.onMessage('vehicle',reply=>list.push(reply));}
    const ask=async(bot:Bot,order:object)=>{
      const seq=++bot.seq.n;bot.room.send('vehicle',{seq,...order});
      await until(()=>answers.get(bot)!.some(reply=>reply.seq===seq),'vehicle answer');
      return answers.get(bot)!.find(reply=>reply.seq===seq)!.problem;
    };
    const drive=async(bot:Bot,gas:number,steer:number,ticks:number)=>{
      for(let left=ticks;left>0;left-=6) {bot.room.send('input',{seq:++bot.seq.n,zone:'district',sprint:false,riding:false,drive:true,ticks:Array.from({length:6},()=>[gas,steer])});await wait(100);}
      await wait(100);
    };
    expect(await ask(a,{action:'take',model:'car',garage:garage.id})).toBe('LICENCE_REQUIRED');
    expect(await ask(a,{action:'take',model:'truck',garage:garage.id})).toBe('VEHICLE_FOREIGN');
    expect(await ask(a,{action:'take',model:'bicycle',garage:'east'})).toBe('FAR');
    await certify(ada.headers,'driving_b');
    const money=async()=>(await testDb().query('SELECT balance_minor AS v FROM life_state WHERE character_id=$1',[ada.id])).rows[0].v as number;
    // The first life request opens the wallet.
    await r.server.inject({method:'GET',url:'/api/life',headers:ada.headers});
    const before=await money();
    expect(await ask(a,{action:'take',model:'car',garage:garage.id})).toBe('');
    expect(before-await money()).toBe(2525);   // rental fee plus the 1% vehicle tax
    expect(last(a).drive).toMatchObject({v:0});
    const id=last(a).drive!.id;
    await until(()=>cars(e)?.get(id)?.driver===ada.id,'efe sees the car');
    expect(await ask(a,{action:'take',model:'bicycle',garage:garage.id})).toBe('ALREADY_DRIVING');
    expect(await ask(e,{action:'enter',vehicleId:id})).toBe('VEHICLE_TAKEN');
    // Walking steps and doors do nothing inside a vehicle.
    const x=last(a).x;
    await walk(a,1,0,12);
    expect(last(a).x).toBe(x);
    await drive(a,1,0,36);
    expect(last(a).x-x).toBeGreaterThan(.5);expect(last(a).drive!.v).toBeGreaterThan(1.5);
    await until(()=>Math.abs((cars(e)?.get(id)?.x??0)-last(a).x)<.1,'efe sees the drive');
    expect(await ask(a,{action:'leave'})).toBe('VEHICLE_MOVING');
    await drive(a,0,0,120);
    expect(last(a).drive!.v).toBe(0);
    expect(await ask(a,{action:'leave'})).toBe('');
    expect(last(a).drive).toBeUndefined();
    await until(()=>cars(e)?.get(id)?.driver==='','the car is free');
    // Somebody else's rental stays closed; its driver may get back in. Leaving the game puts the car down.
    expect(await ask(e,{action:'enter',vehicleId:id})).not.toBe('');
    expect(await ask(a,{action:'enter',vehicleId:id})).toBe('');
    await a.room.leave();
    await until(()=>cars(e)?.get(id)?.driver==='','the car was left behind');
  } finally {await r.close();}
},30_000);
