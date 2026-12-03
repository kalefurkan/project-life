import {jobGates,jobMinAge,missing,type Trade} from '@life/game-config';
import type {PoolClient} from 'pg';
import {ageSql} from './age.ts';
import {documentsOf} from './documents.ts';

/** Why this character may not start this job: too young for it, retired, or without its licence. */
export async function workPermit(client:PoolClient,id:string,trade:Trade):Promise<string|null> {
  const {rows:[profile]}=await client.query<{age:number;retired:boolean}>(
    `SELECT ${ageSql} AS age,retired_at IS NOT NULL AS retired FROM characters WHERE id=$1`,[id]);
  if(!profile||profile.age<jobMinAge[trade]) return 'TOO_YOUNG';
  if(profile.retired) return 'RETIRED';
  const gate=jobGates[trade];
  if(!gate||!missing(gate,await documentsOf(client,id),{}).length) return null;
  return trade==='courier'?'LICENCE_REQUIRED':'SAFETY_REQUIRED';
}
