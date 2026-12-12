import {driveRules,movementRules,type DriveModelId} from '@life/game-config';
import type {HoodZone,Passage,Zone} from '@life/shared';
import type {Controls,StepRecord} from './scene-state';

type Ack = {seq:number; zone:Zone; origin?:HoodZone; place?:string; x:number; z:number; dropped:number; drive?:{id:string;h:number;v:number}};
type VehicleReply = {seq:number; problem:string};
export type VehicleRequest = {action:'take'|'enter'|'leave'|'ride'|'open'|'close'; model?:DriveModelId; vehicleId?:string; garage?:string};
export type RoomLike = {send:(type:string,message:unknown)=>void; onMessage:(type:string,callback:(message:never)=>void)=>unknown};
type Batch = {seq:number; zone:Zone; x:number; z:number; steps:{dx:number;dz:number}[]; portal:boolean; skip:boolean; drive:boolean; h?:number; v?:number};
type Pending = StepRecord & {stale?:boolean};

/**
 * Input stream, prediction and reconciliation. The scene predicts every 1/60 s step locally and reports it
 * through `controls.onTick`. Steps are sent to the city room in small batches; the room replays them with
 * the same Rapier controller and answers with its own position. When the answer differs from what this
 * client predicted for that batch, the character snaps to the server's position and the steps the server
 * has not answered yet are played again on top of it.
 */
export function createMoveNet(controls:Controls) {
  let room:RoomLike|undefined;
  let seq=0, timer=0;
  let outbox:Pending[]=[];
  let inflight:Batch[]=[];
  let waiters:{seq:number;done:()=>void}[]=[];
  const answers=new Map<number,(problem:string)=>void>();
  const stats={corrections:0,acks:0};

  function release(upTo:number) {
    waiters=waiters.filter(waiter=>{if(waiter.seq<=upTo) {waiter.done();return false;}return true;});
  }

  function flush() {
    if(!room) return;
    while(outbox.length) {
      const first=outbox[0];
      let count=1;
      while(count<outbox.length&&count<movementRules.maxTicksPerMessage
        &&outbox[count].zone===first.zone&&outbox[count].sprint===first.sprint&&outbox[count].riding===first.riding&&Boolean(outbox[count].drive)===Boolean(first.drive)) count++;
      const steps=outbox.splice(0,count);
      const end=steps[steps.length-1];
      inflight.push({seq:++seq,zone:first.zone,x:end.x,z:end.z,steps:steps.map(step=>({dx:step.dx,dz:step.dz})),
        drive:Boolean(first.drive),h:end.h,v:end.v,portal:false,skip:steps.some(step=>step.stale)});
      room.send('input',{seq,zone:first.zone,sprint:first.sprint,riding:first.riding,...first.drive?{drive:true}:{},
        ticks:steps.map(step=>[step.dx/step.reach,step.dz/step.reach])});
    }
  }

  function onAck(ack:Ack) {
    stats.acks++;
    const index=inflight.findIndex(batch=>batch.seq===ack.seq);
    if(index<0) {release(ack.seq);return;}
    const batch=inflight[index], later=inflight.slice(index+1);
    inflight=later;
    release(ack.seq);
    if(batch.skip) return;
    const off=ack.zone!==batch.zone||!(Math.hypot(ack.x-batch.x,ack.z-batch.z)<=movementRules.correctionDistance)||Boolean(ack.drive)!==batch.drive
      ||batch.drive&&(Math.abs(Math.sin((ack.drive!.h-batch.h!)/2))*2>driveRules.headingTolerance||Math.abs(ack.drive!.v-batch.v!)>driveRules.speedTolerance);
    if(!off) return;
    // Everything after the answered batch is replayed on the server's position, as long as it stays in that zone.
    const replay:{dx:number;dz:number}[]=[];
    let open=true;
    for(const next of later) {
      if(next.portal||next.zone!==ack.zone||next.drive!==Boolean(ack.drive)) {open=false;break;}
      replay.push(...next.steps);
    }
    if(open) for(const step of outbox) {if(step.zone!==ack.zone||Boolean(step.drive)!==Boolean(ack.drive)) break;replay.push({dx:step.dx,dz:step.dz});}
    for(const next of later) next.skip=true;
    for(const step of outbox) step.stale=true;
    stats.corrections++;
    if(import.meta.env.DEV) console.warn('Sunucu konumu düzeltti: girdi',JSON.stringify({seq:ack.seq,zone:[batch.zone,ack.zone],predicted:[batch.x,batch.z],server:[ack.x,ack.z],dropped:ack.dropped,steps:batch.steps.length,replay:replay.length}));
    controls.correction={zone:ack.zone,origin:ack.origin,place:ack.place,x:ack.x,z:ack.z,replay,drive:ack.drive};
  }

  controls.onTick=step=>{if(room) outbox.push(step);};

  return {
    get attached() {return room!==undefined;},
    stats,
    attach(next:RoomLike) {
      this.detach();
      room=next;
      next.onMessage('ack',onAck as never);
      // A passenger sends no steps; the room says where the vehicle has taken them.
      next.onMessage('carried',((to:{zone:Zone;origin?:HoodZone;x:number;z:number})=>{controls.correction={...to};}) as never);
      for(const type of ['vehicle','travel']) next.onMessage(type,((reply:VehicleReply)=>{answers.get(reply.seq)?.(reply.problem);answers.delete(reply.seq);}) as never);
      timer=window.setInterval(flush,50);
    },
    detach() {
      window.clearInterval(timer);
      room=undefined;outbox=[];inflight=[];
      for(const waiter of waiters) waiter.done();
      waiters=[];
      for(const done of answers.values()) done('FAILED');
      answers.clear();
      controls.driving=undefined;
    },
    /** A door crossing: the steps before it go first, then the request, in order on the same socket. */
    portal(way:Passage,before:{zone:Zone},after:{zone:Zone;position:{x:number;z:number}}) {
      if(!room) return;
      flush();
      inflight.push({seq:++seq,zone:after.zone,x:after.position.x,z:after.position.z,steps:[],drive:false,portal:true,skip:false});
      room.send('portal',{seq,zone:before.zone,way});
    },
    /** Getting in or out: the server answers with the new place, which the character takes over as a correction. */
    vehicle(request:VehicleRequest) {return this.ask('vehicle',request);},
    /** Gate, metro or taxi: the server moves the character (and the vehicle) to the other neighbourhood. */
    travel(way:Passage) {return this.ask('portal',{zone:controls.pose?.().zone,way});},
    async ask(type:'vehicle'|'portal',request:object) {
      if(!room) return 'FAILED';
      await this.settle();
      if(!room) return 'FAILED';
      const mine=++seq;
      const live=room;
      const unanswered=new Promise<string>(resolve=>{
        const timer=window.setTimeout(()=>{answers.delete(mine);resolve('FAILED');},5000);
        answers.set(mine,problem=>{window.clearTimeout(timer);resolve(problem);});
      });
      // Whatever the answer is, it always replaces the predicted pose.
      inflight.push({seq:mine,zone:controls.pose?.().zone??'district',x:NaN,z:NaN,steps:[],drive:false,portal:false,skip:false});
      live.send(type,{seq:mine,...request});
      return unanswered;
    },
    /** Sends what is pending and waits (briefly) until the server has answered it. Task requests call this. */
    settle() {
      if(!room) return Promise.resolve();
      flush();
      if(!inflight.length) return Promise.resolve();
      const target=inflight[inflight.length-1].seq;
      return new Promise<void>(resolve=>{
        const timeout=window.setTimeout(resolve,1500);
        waiters.push({seq:target,done:()=>{window.clearTimeout(timeout);resolve();}});
      });
    },
  };
}
export type MoveNet = ReturnType<typeof createMoveNet>;
