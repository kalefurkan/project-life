/** §42: request limits, sign-in guessing, and accounts opened from one network. */
import type {Pool,PoolClient} from 'pg';

export const securityRules={requestsPerMinute:1200,loginFailures:10,loginWindowMs:15*60_000,originDays:30,sessionsPerAccount:10};
/** New accounts one network may open in a day. Production limits it; tests and local play do not unless asked to. */
export const signupsPerDay=()=>Number(process.env.LIFE_SIGNUPS_PER_DAY??(process.env.NODE_ENV==='production'?5:Infinity));

/** Counts per key inside a window; memory only, one server process. */
export function counter(windowMs:number,capacity=4096) {
  const entries=new Map<string,{count:number;expires:number}>();
  let cleaned=0;
  const live=(key:string)=>{
    const now=Date.now();
    if(now-cleaned>=windowMs) {for(const [k,entry] of entries) if(entry.expires<=now) entries.delete(k);cleaned=now;}
    const entry=entries.get(key);
    return entry&&entry.expires>now?entry:undefined;
  };
  return {
    count:(key:string)=>live(key)?.count??0,
    add(key:string) {
      const entry=live(key);
      if(entry) return ++entry.count;
      // A full table forgets its oldest key rather than shutting newcomers out.
      if(entries.size>=capacity) entries.delete(entries.keys().next().value!);
      entries.set(key,{count:1,expires:Date.now()+windowMs});
      return 1;
    },
    clear:(key:string)=>{entries.delete(key);},
  };
}

type Db=Pick<Pool|PoolClient,'query'>;
/** The network's keyed hash: the address itself is never stored. */
const hashed="encode(sha256(convert_to((SELECT value FROM server_secrets WHERE name='origin_key')||$1,'UTF8')),'hex')";
export async function signupsFrom(db:Db,ip:string) {
  const {rows:[row]}=await db.query<{n:number}>(`SELECT count(*)::int AS n FROM account_origins WHERE ip_hash=${hashed} AND created_at>now()-interval '1 day'`,[ip]);
  return row!.n;
}
export async function recordOrigin(db:Db,user:string,ip:string) {
  await db.query(`DELETE FROM account_origins WHERE created_at<now()-$1*interval '1 day'`,[securityRules.originDays]);
  await db.query(`INSERT INTO account_origins(user_id,ip_hash) VALUES ($2,${hashed}) ON CONFLICT DO NOTHING`,[ip,user]);
}
