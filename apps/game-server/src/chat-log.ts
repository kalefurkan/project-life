/** Who heard whose chat messages lately, kept in memory only: the evidence a harassment complaint (§25) rests on. */
const windowMs=10*60_000;
const log:{sender:string;heard:string[];text:string;at:number}[]=[];
export function recordChat(sender:string,heard:string[],text:string) {
  const now=Date.now();
  log.push({sender,heard,text,at:now});
  while(log.length&&log[0].at<now-windowMs) log.shift();
}
/** How many messages of `sender` reached `victim` in the last ten minutes. */
export const heardFrom=(victim:string,sender:string)=>log.filter(item=>item.sender===sender&&item.at>=Date.now()-windowMs&&item.heard.includes(victim)).length;
/** What `sender` said that reached `victim` lately: kept with a report. */
export const linesHeard=(victim:string,sender:string)=>log.filter(item=>item.sender===sender&&item.at>=Date.now()-windowMs&&item.heard.includes(victim)).slice(-20).map(item=>({text:item.text,at:new Date(item.at).toISOString()}));
/** Senders that reached `victim` often enough lately for a complaint. */
export function pestersOf(victim:string,min:number) {
  const since=Date.now()-windowMs, counts=new Map<string,number>();
  for(const item of log) if(item.at>=since&&item.heard.includes(victim)) counts.set(item.sender,(counts.get(item.sender)??0)+1);
  return [...counts].filter(([,n])=>n>=min).map(([id,n])=>({id,messages:n}));
}
