import type {PortalName,Point,PresenceReply,Zone} from '@life/shared';
import {submitAccount} from './account';

export type Pose = {zone:Zone; position:Point};
export type Presence = {flush:()=>Promise<void>; portal:(portal:PortalName,direction:'enter'|'exit',pose:Pose)=>void; stop:()=>void};

let active:Presence|undefined;
let settleInput:(()=>Promise<void>)|undefined;
/** The input stream to the city room registers itself here so task requests wait for it as well. */
export const setInputSettle=(settle:(()=>Promise<void>)|undefined)=>{settleInput=settle;};
/** Sends the latest position now. Task requests call this so the server judges them against where the player stands. */
export const flushPresence=async()=>{await Promise.all([active?.flush(),settleInput?.()]);};

const interval=250;
const moved=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)>.02;

/**
 * Reports where the client believes the character is. The server owns the truth:
 * a rejected report returns the last accepted position and `correct` snaps the character back to it.
 */
export function createPresence(read:()=>Pose|undefined,correct:(state:PresenceReply)=>void,start?:PresenceReply):Presence {
  let sequence=start?.sequence??0;
  let confirmed:Pose|undefined=start&&{zone:start.zone,position:{x:start.x,z:start.z}};
  let tail:Promise<unknown>=Promise.resolve();
  let stopped=false;

  function queue(job:()=>Promise<void>) {
    const run=tail.then(job,job);
    tail=run.catch(()=>undefined);
    return run;
  }
  function settle(reply:PresenceReply) {
    sequence=Math.max(sequence,reply.sequence);
    // The city room owns the position while the character is connected to it: nothing to correct here.
    if(reply.reason==='ROOM') return;
    if(reply.accepted||reply.reason==='STALE') {
      if(reply.accepted) confirmed={zone:reply.zone,position:{x:reply.x,z:reply.z}};
      return;
    }
    confirmed={zone:reply.zone,position:{x:reply.x,z:reply.z}};
    correct(reply);
  }
  async function send(path:string,body:object) {
    try {settle(await submitAccount<PresenceReply>(path,body));}
    catch {/* A dropped report is sent again with the next position; task requests are judged on the server's last known position. */}
  }
  function report() {
    const pose=read();
    // Zone changes only travel through portal requests, so wait until the server has caught up.
    if(stopped||!pose) return Promise.resolve();
    if(confirmed&&(pose.zone!==confirmed.zone||!moved(pose.position,confirmed.position))) return Promise.resolve();
    return send('presence/move',{sequence:++sequence,zone:pose.zone,x:pose.position.x,z:pose.position.z});
  }
  const timer=window.setInterval(()=>void queue(report),interval);
  const presence:Presence={
    flush:()=>queue(report),
    portal(portal,direction,pose) {
      void queue(()=>send('presence/portal',{sequence:++sequence,zone:pose.zone,x:pose.position.x,z:pose.position.z,portal,direction}));
    },
    stop() {stopped=true;window.clearInterval(timer);if(active===presence) active=undefined;},
  };
  active=presence;
  return presence;
}
