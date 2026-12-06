import type {PoolClient} from 'pg';

const order=(office:string)=>office==='president'?3:office.startsWith('deputy_')?2:1;

/** Caller holds the office write lock. One character keeps the most recent elected mandate. */
export async function assignElectedSeats(client:PoolClient,officeIds:string[],winners:{office:string;id:string}[],starts:Date) {
  await client.query('DELETE FROM government_offices WHERE office_id=ANY($1)',[officeIds]);
  for(const winner of winners) {
    const {rows:[other]}=await client.query<{office_id:string;elected_at:Date|null}>(
      'SELECT office_id,elected_at FROM government_offices WHERE character_id=$1',[winner.id]);
    const otherTime=other?.elected_at?.getTime();
    if(otherTime!==undefined&&(otherTime>starts.getTime()||otherTime===starts.getTime()&&order(other.office_id)>order(winner.office))) continue;
    if(other) await client.query('DELETE FROM government_offices WHERE character_id=$1',[winner.id]);
    await client.query('INSERT INTO government_offices(office_id,character_id,appointed_at,elected_at) VALUES ($1,$2,$3,$3)',
      [winner.office,winner.id,starts]);
  }
}
