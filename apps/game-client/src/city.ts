import {Callbacks,Client,type Room} from '@colyseus/sdk';
import type {ActivityKind,CityChatChannel,CityChatMessage,HoodZone,Zone} from '@life/shared';
import {submitAccount} from './account';
import type {RoomLike} from './move-net';

export type Remote = {id:string; name:string; outfit:string; zone:Zone; x:number; z:number; appearance?:string; gesture?:string; vehicle?:string; activity?:ActivityKind|'lesson'};
export type RoomVehicle = {id:string; model:string; owner:string; label:string; driver:string; zone:HoodZone; x:number; z:number; h:number; v:number; fuel:number; service:number; open:boolean; riders:string};
type Entry = {id:string; name:string; outfit:string; zone:Zone; x:number; z:number; appearance?:string; gesture?:string; vehicle?:string; activity?:ActivityKind|'lesson'|''};

const endpoint=()=>`${location.protocol}//${location.host}/rooms`;
const retryMs=[1000,2000,4000,8000];

/**
 * Joins the shared city room and mirrors the other characters. The room is read-only for clients:
 * positions come from the server's own presence checks, never from this connection.
 */
export type CityHooks = {onNeeds?:()=>void;onRoom?:(room:RoomLike|undefined)=>void;onChat?:(message:CityChatMessage)=>void;onChatError?:(error:string)=>void;onReplaced?:()=>void;
  /** A vehicle appeared, left, or changed who may sit in it: its buttons are drawn again. */ onVehicles?:()=>void};
export function connectCity(mine:string,remotes:Map<string,Remote>,vehicles:Map<string,RoomVehicle>,hooks:CityHooks={}) {
  let stopped=false, room:Room|undefined, attempt=0, timer=0, joining=false;

  async function join() {
    if(joining||room) return;
    joining=true;
    try {
      const {ticket}=await submitAccount<{ticket:string}>('presence/ticket');
      if(stopped) return;
      const joined=await new Client(endpoint()).joinOrCreate('city',{ticket});
      if(stopped) {void joined.leave();return;}
      room=joined;attempt=0;
      joined.onMessage('chat',(message:CityChatMessage)=>hooks.onChat?.(message));
      joined.onMessage('chat_error',(error:string)=>hooks.onChatError?.(error));
      const callbacks=Callbacks.get(joined) as unknown as {
        onAdd:<E=Entry>(path:string,handler:(entry:E,key:string)=>void)=>unknown;
        onRemove:(path:string,handler:(entry:Entry,key:string)=>void)=>unknown;
        onChange:(entry:unknown,handler:()=>void)=>unknown;
      };
      callbacks.onAdd('players',(entry,key)=>{
        if(key===mine) return;
        const remote:Remote={id:key,name:entry.name,outfit:entry.outfit,appearance:entry.appearance,activity:entry.activity||undefined,gesture:entry.gesture||undefined,vehicle:entry.vehicle||undefined,zone:entry.zone,x:entry.x,z:entry.z};
        remotes.set(key,remote);
        callbacks.onChange(entry,()=>{remote.outfit=entry.outfit;remote.activity=entry.activity||undefined;remote.gesture=entry.gesture||undefined;remote.vehicle=entry.vehicle||undefined;remote.zone=entry.zone;remote.x=entry.x;remote.z=entry.z;});
      });
      const copy=(e:RoomVehicle):RoomVehicle=>({id:e.id,model:e.model,owner:e.owner,label:e.label,driver:e.driver,zone:e.zone,x:e.x,z:e.z,h:e.h,v:e.v,fuel:e.fuel,service:e.service,open:e.open,riders:e.riders});
      callbacks.onAdd<RoomVehicle>('vehicles',(entry,key)=>{
        const vehicle=copy(entry);
        vehicles.set(key,vehicle);hooks.onVehicles?.();
        const seats=()=>`${vehicle.driver}|${vehicle.open}|${vehicle.riders}`;
        callbacks.onChange(entry,()=>{const before=seats();Object.assign(vehicle,copy(entry));if(seats()!==before) hooks.onVehicles?.();});
      });
      callbacks.onRemove('vehicles',(_entry,key)=>{vehicles.delete(key);hooks.onVehicles?.();});
      callbacks.onRemove('players',(_entry,key)=>{remotes.delete(key);});
      hooks.onRoom?.(joined as unknown as RoomLike);
      joined.onLeave(()=>{remotes.clear();vehicles.clear();room=undefined;hooks.onRoom?.(undefined);if(!stopped) schedule();});
      // The character was opened in another window: this one stays out instead of fighting over it.
      joined.onMessage('replaced',()=>{stopped=true;joined.reconnection.enabled=false;hooks.onReplaced?.();});
      joined.onMessage('needs',()=>hooks.onNeeds?.());
      joined.onError(()=>undefined);
    } catch {
      if(!stopped) schedule();
    } finally {joining=false;}
  }
  function schedule() {
    // Fresh ticket and a growing delay: a dropped connection never hammers the server.
    timer=window.setTimeout(()=>void join(),retryMs[Math.min(attempt++,retryMs.length-1)]);
  }
  // Closing the tab is a deliberate leave: the character leaves the street at once instead of waiting out the reconnect window.
  const goodbye=()=>{void room?.leave();};
  window.addEventListener('pagehide',goodbye);
  // §43: back from the background or the network returned: no waiting for the next retry.
  const resume=()=>{if(stopped||room||joining) return;window.clearTimeout(timer);attempt=0;void join();};
  window.addEventListener('life-foreground',resume);window.addEventListener('online',resume);
  void join();
  return {sendChat(channel:CityChatChannel,line:number|string) {
    if(!room?.connection.isOpen) return false;
    room.send('chat',typeof line==='string'?{channel,text:line}:{channel,phrase:line});
    return true;
  },gesture(text:string) {if(room?.connection.isOpen) room.send('gesture',text);},stop() {stopped=true;window.removeEventListener('pagehide',goodbye);window.removeEventListener('life-foreground',resume);window.removeEventListener('online',resume);window.clearTimeout(timer);remotes.clear();vehicles.clear();hooks.onRoom?.(undefined);void room?.leave();}};
}
