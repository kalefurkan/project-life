import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {moderationRules} from '@life/game-config';
import type {ModerationCommand,ModerationState,SocialCommand,SocialState} from '@life/shared';
import {linesHeard} from './chat-log.ts';
import {Refused} from './finance.ts';
import {presenceBus} from './presence-bus.ts';
import {transaction} from './transaction.ts';

type Db=Pick<PoolClient,'query'>;
const uuid={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};

/** Everybody this character does not exchange messages with: whom they blocked and who blocked them. */
export async function cutOff(db:Db,id:string) {
  const {rows}=await db.query<{other:string}>('SELECT blocked_id AS other FROM character_blocks WHERE blocker_id=$1 UNION SELECT blocker_id FROM character_blocks WHERE blocked_id=$1',[id]);
  return new Set(rows.map(row=>row.other));
}
export async function mutedUntil(db:Db,id:string) {
  const {rows:[row]}=await db.query<{until:Date|null}>('SELECT max(until) AS until FROM character_mutes WHERE character_id=$1 AND lifted_at IS NULL AND until>clock_timestamp()',[id]);
  return row?.until?.toISOString()??null;
}
const stateOf=async(db:Db,id:string):Promise<SocialState>=>({
  blocked:(await db.query<{id:string;name:string}>('SELECT c.id,c.name FROM character_blocks b JOIN characters c ON c.id=b.blocked_id WHERE b.blocker_id=$1 ORDER BY b.created_at',[id])).rows,
  mutedUntil:await mutedUntil(db,id),
});

async function act(client:PoolClient,id:string,body:SocialCommand) {
  if(body.target===id||!(await client.query('SELECT 1 FROM characters WHERE id=$1',[body.target])).rowCount) throw new Refused('NO_SUCH_PLAYER');
  if(body.kind==='block') await client.query('INSERT INTO character_blocks(blocker_id,blocked_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[id,body.target]);
  else if(body.kind==='unblock') await client.query('DELETE FROM character_blocks WHERE blocker_id=$1 AND blocked_id=$2',[id,body.target]);
  else {
    // One report at a time per pair, and only so many a day.
    await client.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[id]);
    const {rows:[count]}=await client.query<{n:string}>("SELECT count(*) AS n FROM abuse_reports WHERE reporter_id=$1 AND created_at>clock_timestamp()-interval '1 day'",[id]);
    if(Number(count.n)>=moderationRules.reportsPerDay) throw new Refused('REPORT_LIMIT');
    const added=await client.query('INSERT INTO abuse_reports(reporter_id,target_id,reason,evidence) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
      [id,body.target,(body as {reason:string}).reason,JSON.stringify(linesHeard(id,body.target))]);
    if(!added.rowCount) throw new Refused('ALREADY_REPORTED');
    await autoMute(client,body.target);
  }
}
async function autoMute(client:PoolClient,target:string) {
  const {reporters,windowHours,hours}=moderationRules.autoMute;
  // The row lock makes two reports arriving together count each other.
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[target]);
  const {rows:[row]}=await client.query<{n:string}>(`SELECT count(DISTINCT reporter_id) AS n FROM abuse_reports
    WHERE target_id=$1 AND reviewed_at IS NULL AND jsonb_array_length(evidence)>0 AND created_at>clock_timestamp()-make_interval(hours=>$2)`,[target,windowHours]);
  if(Number(row.n)>=reporters&&!await mutedUntil(client,target))
    await client.query('INSERT INTO character_mutes(character_id,until,automatic) VALUES ($1,clock_timestamp()+make_interval(hours=>$2),true)',[target,hours]);
}

export async function moderationState(db:Db):Promise<ModerationState> {
  const {rows}=await db.query<ModerationState['reports'][number]>(`SELECT r.id,a.name AS reporter,r.target_id AS "targetId",t.name AS target,r.reason,r.evidence,r.created_at AS at,
      (SELECT count(DISTINCT o.reporter_id)::int FROM abuse_reports o WHERE o.target_id=r.target_id AND o.reviewed_at IS NULL) AS reporters
    FROM abuse_reports r JOIN characters a ON a.id=r.reporter_id JOIN characters t ON t.id=r.target_id WHERE r.reviewed_at IS NULL ORDER BY r.created_at LIMIT 50`);
  const muted=(await db.query<ModerationState['muted'][number]>(`SELECT c.id,c.name,max(m.until) AS until,bool_and(m.automatic) AS automatic FROM character_mutes m
    JOIN characters c ON c.id=m.character_id WHERE m.lifted_at IS NULL AND m.until>clock_timestamp() GROUP BY c.id,c.name ORDER BY c.name`)).rows;
  return {reports:rows,muted};
}
/** A manager's decision on a report, or lifting a silence. */
export async function moderate(client:PoolClient,body:ModerationCommand) {
  if(body.kind==='lift') {await client.query('UPDATE character_mutes SET lifted_at=clock_timestamp() WHERE character_id=$1 AND lifted_at IS NULL',[body.character]);return;}
  const {rows:[report]}=await client.query<{target:string}>('SELECT target_id AS target FROM abuse_reports WHERE id=$1 AND reviewed_at IS NULL FOR UPDATE',[body.report]);
  if(!report) throw new Refused('REPORT_CLOSED');
  if(body.kind==='dismiss') {await client.query("UPDATE abuse_reports SET reviewed_at=clock_timestamp(),outcome='dismissed' WHERE id=$1",[body.report]);return;}
  // The manager's length replaces whatever silence ran before, and settles every open report about this player.
  await client.query('UPDATE character_mutes SET lifted_at=clock_timestamp() WHERE character_id=$1 AND lifted_at IS NULL',[report.target]);
  await client.query('INSERT INTO character_mutes(character_id,until,automatic) VALUES ($1,clock_timestamp()+make_interval(hours=>$2),false)',[report.target,body.hours]);
  await client.query("UPDATE abuse_reports SET reviewed_at=clock_timestamp(),outcome='muted' WHERE target_id=$1 AND reviewed_at IS NULL",[report.target]);
}

export function registerSocial(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const character=async(request:FastifyRequest)=>{
    const user=await identity(request);
    return user?(await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id])).rows[0]?.id:undefined;
  };
  api.get('/social',async(request,reply)=>{
    const id=await character(request);
    return id?stateOf(db,id):reply.code(401).send({code:'SIGN_IN'});
  });
  api.post<{Body:SocialCommand}>('/social/action',{schema:{body:{oneOf:[
    {type:'object',additionalProperties:false,required:['kind','target'],properties:{kind:{enum:['block','unblock']},target:uuid}},
    {type:'object',additionalProperties:false,required:['kind','target','reason'],properties:{kind:{const:'report'},target:uuid,reason:{enum:Object.keys(moderationRules.reasons)}}}]}}},async(request,reply)=>{
    const id=await character(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    try {await transaction(db,client=>act(client,id,request.body));}
    catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
    if(request.body.kind!=='report') presenceBus.emit('blocks',id,request.body.target);
    return stateOf(db,id);
  });
}
