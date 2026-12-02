import {randomBytes} from 'node:crypto';

export type Ticket = {characterId:string; name:string; outfit:string; customization?:Record<string,string>};
const lifetimeMs=30_000, capacity=10_000;
const open=new Map<string,Ticket&{expires:number}>();

/** One-use join ticket for the city room. The room never sees the session cookie. */
export function issueTicket(info:Ticket) {
  const now=Date.now();
  for(const [token,entry] of open) if(entry.expires<=now) open.delete(token);
  if(open.size>=capacity) return undefined;
  const token=randomBytes(24).toString('hex');
  open.set(token,{...info,expires:now+lifetimeMs});
  return token;
}

export function consumeTicket(token:unknown):Ticket|undefined {
  if(typeof token!=='string') return undefined;
  const entry=open.get(token);
  open.delete(token);
  return entry&&entry.expires>Date.now()?{characterId:entry.characterId,name:entry.name,outfit:entry.outfit,customization:entry.customization}:undefined;
}
