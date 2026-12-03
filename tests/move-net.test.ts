import {beforeEach,expect,test} from 'vitest';
import {createMoveNet,type RoomLike} from '../apps/game-client/src/move-net';
import type {Controls,StepRecord} from '../apps/game-client/src/scene-state';

// The module schedules timers through `window`; a bare Node test provides a minimal one.
beforeEach(()=>{
  Object.assign(globalThis,{window:{setInterval:()=>0,clearInterval:()=>undefined,
    setTimeout:(callback:()=>void,ms:number)=>setTimeout(callback,ms),clearTimeout:(id:number)=>clearTimeout(id)}});
});

type Sent = {type:string;message:{seq:number;zone:string;sprint:boolean;riding:boolean;ticks:number[][]}};
function setup() {
  const sent:Sent[]=[];
  let ack:((message:{seq:number;zone:string;x:number;z:number;dropped:number})=>void)|undefined;
  const room:RoomLike={send:(type,message)=>{sent.push({type,message:message as Sent['message']});},
    onMessage:(type,callback)=>{if(type==='ack') ack=callback as typeof ack;}};
  const controls={} as Controls;
  const net=createMoveNet(controls);
  net.attach(room);
  const step=(over:Partial<StepRecord>={}):StepRecord=>({dx:.08,dz:0,reach:.08,sprint:false,riding:false,zone:'district',x:0,z:0,...over});
  const walk=(count:number,over:Partial<StepRecord>={})=>{
    for(let index=1;index<=count;index++) controls.onTick!(step({...over,x:(over.x??0)+index*.08}));
  };
  return {net,controls,sent,walk,ack:(message:{seq:number;zone:string;x:number;z:number;dropped?:number})=>ack!({dropped:0,...message}),step};
}

test('steps go out as fractions of a stride, in batches of one mode and at most twelve steps',async()=>{
  const {net,sent,walk,controls,step}=setup();
  walk(30);
  controls.onTick!(step({sprint:true,dx:.13,reach:.13,x:9}));
  await net.settle().catch(()=>undefined);
  const inputs=sent.filter(entry=>entry.type==='input').map(entry=>entry.message);
  expect(inputs.map(message=>message.ticks.length)).toEqual([12,12,6,1]);
  expect(inputs.map(message=>message.seq)).toEqual([1,2,3,4]);
  expect(inputs[0].ticks[0]).toEqual([1,0]);
  expect(inputs[3]).toMatchObject({sprint:true});
});

test('an answer that matches the prediction changes nothing; one that differs snaps and replays what is still in flight',()=>{
  const {sent,walk,controls,ack,net}=setup();
  walk(12);                                   // batch 1 ends at x = .96
  walk(6,{x:.96});                            // batch 2 (sent below) ends at x = 1.44
  void net.settle();
  expect(sent.filter(entry=>entry.type==='input')).toHaveLength(2);
  ack({seq:1,zone:'district',x:.96,z:0});
  expect(controls.correction).toBeUndefined();
  expect(net.stats).toMatchObject({acks:1,corrections:0});

  // The server answers batch 2 somewhere else: snap there; batch 3 is still in flight and is replayed on top.
  walk(3,{x:1.44});
  void net.settle();
  ack({seq:2,zone:'district',x:1.2,z:0,dropped:4});
  expect(controls.correction).toMatchObject({zone:'district',x:1.2,z:0});
  expect(controls.correction?.replay).toHaveLength(3);
  expect(net.stats.corrections).toBe(1);
  // Batch 3 was predicted before the snap, so its own answer is not held against the client.
  ack({seq:3,zone:'district',x:1.44,z:0});
  expect(net.stats.corrections).toBe(1);
});

test('a refused zone change is corrected and nothing after it is replayed',()=>{
  const {sent,controls,ack,net,step}=setup();
  controls.onTick!(step({x:.5}));
  net.portal({kind:'enter',room:'market'},{zone:'district'},{zone:'market',position:{x:0,z:3.3}});
  expect(sent.map(entry=>entry.type)).toEqual(['input','portal']);
  controls.onTick!(step({zone:'market',x:.1,z:3.3}));
  ack({seq:1,zone:'district',x:.5,z:0});
  ack({seq:2,zone:'district',x:.5,z:0});      // the door was refused: still in the street
  expect(controls.correction).toMatchObject({zone:'district',x:.5,z:0});
  expect(controls.correction?.replay).toEqual([]);   // the step taken inside the shop is not played in the street
});

test('settle waits for the server answer and gives up after a moment',async()=>{
  const {net,sent,walk,ack}=setup();
  expect(await Promise.race([net.settle().then(()=>'done'),new Promise(resolve=>setTimeout(()=>resolve('waiting'),10))])).toBe('done');
  walk(3);
  let finished=false;
  const waiting=net.settle().then(()=>{finished=true;});
  await new Promise(resolve=>setTimeout(resolve,20));
  expect(finished).toBe(false);
  ack({seq:sent[sent.length-1].message.seq,zone:'district',x:.24,z:0});
  await waiting;
  expect(finished).toBe(true);
  net.detach();
  expect(net.attached).toBe(false);
});
