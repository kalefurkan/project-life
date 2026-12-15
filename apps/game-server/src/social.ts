import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {chatProblem,cityChatRules,friendRules,moderationRules,tidyChat} from '@life/game-config';
import type {ModerationCommand,ModerationState,PlayerProfile,PrivateMessage,SocialCommand,SocialState,GroupCommand,EventCommand} from '@life/shared';
import {ageSql} from './age.ts';
import {linesHeard} from './chat-log.ts';
import {eventAct,eventsFor} from './events.ts';
import {Refused} from './finance.ts';
import {channelsOf,groupAct,groupsOf} from './groups.ts';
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
/** Whether two characters are in the same age group: adults and the young never become friends or write privately. */
async function ages(db:Db,id:string,other:string) {
  const {rows}=await db.query<{id:string;age:number}>(`SELECT id,${ageSql} AS age FROM characters WHERE id=ANY($1::uuid[])`,[[id,other]]);
  const adult=(who:string)=>(rows.find(row=>row.id===who)?.age??0)>=cityChatRules.generalMinAge;
  return {mine:adult(id),same:adult(id)===adult(other)};
}
const pair=(x:string,y:string)=>x<y?[x,y]:[y,x];
const friendship=async(db:Db,id:string,other:string)=>(await db.query<{requested_by:string;accepted_at:Date|null}>(
  'SELECT requested_by,accepted_at FROM friendships WHERE a=$1 AND b=$2',pair(id,other))).rows[0];
const statusOf=(row:{requested_by:string;accepted_at:Date|null}|undefined,id:string)=>!row?null:row.accepted_at?'friend' as const:row.requested_by===id?'outgoing' as const:'incoming' as const;

const stateOf=async(db:Db,id:string):Promise<SocialState>=>({
  friends:(await db.query<SocialState['friends'][number]>(`WITH me AS (SELECT ${ageSql}>=$2 AS adult FROM characters WHERE id=$1)
    SELECT o.id,o.name,CASE WHEN f.accepted_at IS NOT NULL THEN 'friend' WHEN f.requested_by=$1 THEN 'outgoing' ELSE 'incoming' END AS status,
      (SELECT count(*)::int FROM private_messages m WHERE m.recipient_id=$1 AND m.sender_id=o.id AND m.read_at IS NULL) AS unread,
      f.accepted_at IS NOT NULL AND (character_age(o.age,o.born_year,o.activity_at)>=$2)=(SELECT adult FROM me) AS "canWrite"
    FROM friendships f JOIN characters o ON o.id=CASE WHEN f.a=$1 THEN f.b ELSE f.a END
    WHERE f.a=$1 OR f.b=$1 ORDER BY o.name`,[id,cityChatRules.generalMinAge])).rows,
  channels:await channelsOf(db,id),
  groups:await groupsOf(db,id),
  events:await eventsFor(db,id),
  following:(await db.query<{id:string}>('SELECT followed_id AS id FROM follows WHERE follower_id=$1',[id])).rows.map(row=>row.id),
  blocked:(await db.query<{id:string;name:string}>('SELECT c.id,c.name FROM character_blocks b JOIN characters c ON c.id=b.blocked_id WHERE b.blocker_id=$1 ORDER BY b.created_at',[id])).rows,
  mutedUntil:await mutedUntil(db,id),
});

async function act(client:PoolClient,id:string,body:SocialCommand) {
  if(body.target===id||!(await client.query('SELECT 1 FROM characters WHERE id=$1',[body.target])).rowCount) throw new Refused('NO_SUCH_PLAYER');
  // Both rows are locked in one order, so requests and messages between two players never cross each other.
  await client.query('SELECT 1 FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[id,body.target]]);
  if(body.kind==='block') {
    await client.query('INSERT INTO character_blocks(blocker_id,blocked_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[id,body.target]);
    await client.query('DELETE FROM friendships WHERE a=$1 AND b=$2',pair(id,body.target));
    await client.query('DELETE FROM follows WHERE (follower_id=$1 AND followed_id=$2) OR (follower_id=$2 AND followed_id=$1)',[id,body.target]);
  }
  else if(body.kind==='friend'||body.kind==='follow') {
    if((await cutOff(client,id)).has(body.target)) throw new Refused('NO_SUCH_PLAYER');
    if(body.kind==='follow') {await client.query('INSERT INTO follows(follower_id,followed_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[id,body.target]);return;}
    if(!(await ages(client,id,body.target)).same) throw new Refused('AGE_GROUP');
    const row=await friendship(client,id,body.target);
    if(row?.accepted_at||row?.requested_by===id) return;
    const {rows:[count]}=await client.query<{friends:number;pending:number}>(`SELECT count(*) FILTER (WHERE accepted_at IS NOT NULL)::int AS friends,
      count(*) FILTER (WHERE accepted_at IS NULL AND requested_by=$1)::int AS pending FROM friendships WHERE a=$1 OR b=$1`,[id]);
    if(count.friends>=friendRules.friendsMax||(!row&&count.pending>=friendRules.pendingMax)) throw new Refused('FRIEND_LIMIT');
    // Asking someone who already asked you accepts.
    if(row) await client.query('UPDATE friendships SET accepted_at=clock_timestamp() WHERE a=$1 AND b=$2',pair(id,body.target));
    else await client.query('INSERT INTO friendships(a,b,requested_by) VALUES ($1,$2,$3)',[...pair(id,body.target),id]);
  }
  else if(body.kind==='unfriend') await client.query('DELETE FROM friendships WHERE a=$1 AND b=$2',pair(id,body.target));
  else if(body.kind==='unfollow') await client.query('DELETE FROM follows WHERE follower_id=$1 AND followed_id=$2',[id,body.target]);
  else if(body.kind==='message') {
    if(!(await friendship(client,id,body.target))?.accepted_at) throw new Refused('NOT_FRIENDS');
    const age=await ages(client,id,body.target);
    if(!age.same) throw new Refused('AGE_GROUP');
    if(await mutedUntil(client,id)) throw new Refused('MUTED');
    let text:string|undefined;
    if(body.text===undefined) text=cityChatRules.phrases[body.phrase??-1];
    else {
      if(!age.mine) throw new Refused('PHRASES_ONLY');
      text=tidyChat(body.text);
      if(chatProblem(text)) throw new Refused('PERSONAL_DATA');
    }
    if(!text) throw new Refused('NOT_SENT');
    if((await client.query(`SELECT 1 FROM private_messages WHERE sender_id=$1 AND created_at>clock_timestamp()-make_interval(secs=>$2)`,
      [id,friendRules.messageCooldownMs/1000])).rowCount) throw new Refused('TOO_FAST');
    await client.query('INSERT INTO private_messages(sender_id,recipient_id,body) VALUES ($1,$2,$3)',[id,body.target,text]);
    await client.query('DELETE FROM private_messages WHERE (sender_id=$1 OR recipient_id=$1) AND created_at<clock_timestamp()-make_interval(days=>$2)',[id,friendRules.keepDays]);
  }
  else if(body.kind==='unblock') await client.query('DELETE FROM character_blocks WHERE blocker_id=$1 AND blocked_id=$2',[id,body.target]);
  else {
    // One report at a time per pair, and only so many a day.
    await client.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[id]);
    const {rows:[count]}=await client.query<{n:string}>("SELECT count(*) AS n FROM abuse_reports WHERE reporter_id=$1 AND created_at>clock_timestamp()-interval '1 day'",[id]);
    if(Number(count.n)>=moderationRules.reportsPerDay) throw new Refused('REPORT_LIMIT');
    // The evidence is what they said in the city chat lately and what they wrote privately in the last day.
    const {rows:written}=await client.query<{text:string;at:Date}>(`SELECT body AS text,created_at AS at FROM private_messages
      WHERE sender_id=$1 AND recipient_id=$2 AND created_at>clock_timestamp()-interval '1 day' ORDER BY id DESC LIMIT 20`,[body.target,id]);
    const {rows:titles}=await client.query<{text:string;at:Date}>(`SELECT 'Etkinlik: '||title AS text,created_at AS at FROM social_events
      WHERE host_id=$1 AND created_at>clock_timestamp()-interval '1 day' ORDER BY created_at DESC LIMIT 5`,[body.target]);
    written.unshift(...titles);
    const evidence=[...linesHeard(id,body.target),...written.reverse().map(line=>({text:line.text,at:line.at.toISOString()}))];
    const added=await client.query('INSERT INTO abuse_reports(reporter_id,target_id,reason,evidence) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
      [id,body.target,(body as {reason:string}).reason,JSON.stringify(evidence)]);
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
  api.get<{Params:{id:string}}>('/social/profile/:id',{schema:{params:{type:'object',required:['id'],properties:{id:uuid}}}},async(request,reply)=>{
    const id=await character(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    const other=request.params.id;
    const {rows:[row]}=await db.query<{name:string;home:string;friends:number;followers:number;followed:boolean}>(`SELECT c.name,c.home_hood AS home,
      (SELECT count(*)::int FROM friendships f WHERE (f.a=c.id OR f.b=c.id) AND f.accepted_at IS NOT NULL) AS friends,
      (SELECT count(*)::int FROM follows f WHERE f.followed_id=c.id) AS followers,
      EXISTS(SELECT 1 FROM follows f WHERE f.followed_id=c.id AND f.follower_id=$2) AS followed FROM characters c WHERE c.id=$1`,[other,id]);
    if(!row||other===id||(await cutOff(db,id)).has(other)) return reply.code(404).send({code:'NO_SUCH_PLAYER'});
    const profile:PlayerProfile={id:other,...row,status:statusOf(await friendship(db,id,other),id),canFriend:(await ages(db,id,other)).same};
    return profile;
  });
  api.get<{Params:{id:string}}>('/social/messages/:id',{schema:{params:{type:'object',required:['id'],properties:{id:uuid}}}},async(request,reply)=>{
    const id=await character(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    const other=request.params.id;
    if(!(await friendship(db,id,other))?.accepted_at||!(await ages(db,id,other)).same) return reply.code(409).send({code:'NOT_FRIENDS'});
    await db.query('UPDATE private_messages SET read_at=clock_timestamp() WHERE recipient_id=$1 AND sender_id=$2 AND read_at IS NULL',[id,other]);
    const {rows}=await db.query<{id:string;mine:boolean;text:string;at:Date}>(`SELECT id,sender_id=$1 AS mine,body AS text,created_at AS at FROM private_messages
      WHERE LEAST(sender_id,recipient_id)=LEAST($1::uuid,$2::uuid) AND GREATEST(sender_id,recipient_id)=GREATEST($1::uuid,$2::uuid) ORDER BY id DESC LIMIT $3`,[id,other,friendRules.historyLimit]);
    return {messages:rows.reverse().map((line):PrivateMessage=>({id:Number(line.id),mine:line.mine,text:line.text,at:line.at.toISOString()}))};
  });
  api.post<{Body:GroupCommand}>('/social/group',{schema:{body:{oneOf:[
    {type:'object',additionalProperties:false,required:['kind'],properties:{kind:{const:'create'},name:{type:'string',maxLength:200}}},
    {type:'object',additionalProperties:false,required:['kind','group','target'],properties:{kind:{enum:['invite','remove']},group:uuid,target:uuid}},
    {type:'object',additionalProperties:false,required:['kind','group'],properties:{kind:{enum:['accept','leave']},group:uuid}}]}}},async(request,reply)=>{
    const id=await character(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    try {await transaction(db,client=>groupAct(client,id,request.body));}
    catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
    return stateOf(db,id);
  });
  api.post<{Body:EventCommand}>('/social/event',{schema:{body:{oneOf:[
    {type:'object',additionalProperties:false,required:['kind','venue','hood','minutes'],properties:{kind:{const:'create'},venue:{enum:['cafe','restaurant','park']},hood:{type:'string',maxLength:40},minutes:{type:'integer'},title:{type:'string',maxLength:200},preset:{type:'integer',minimum:0}}},
    {type:'object',additionalProperties:false,required:['kind','event'],properties:{kind:{enum:['join','leave','cancel','arrive']},event:uuid}}]}}},async(request,reply)=>{
    const id=await character(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    try {await transaction(db,client=>eventAct(client,id,request.body));}
    catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
    return stateOf(db,id);
  });
  api.post<{Body:SocialCommand}>('/social/action',{schema:{body:{oneOf:[
    {type:'object',additionalProperties:false,required:['kind','target'],properties:{kind:{enum:['block','unblock','friend','unfriend','follow','unfollow']},target:uuid}},
    {type:'object',additionalProperties:false,required:['kind','target'],properties:{kind:{const:'message'},target:uuid,text:{type:'string',maxLength:1000},phrase:{type:'integer',minimum:0}}},
    {type:'object',additionalProperties:false,required:['kind','target','reason'],properties:{kind:{const:'report'},target:uuid,reason:{enum:Object.keys(moderationRules.reasons)}}}]}}},async(request,reply)=>{
    const id=await character(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    try {await transaction(db,client=>act(client,id,request.body));}
    catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
    if(request.body.kind==='block'||request.body.kind==='unblock') presenceBus.emit('blocks',id,request.body.target);
    return stateOf(db,id);
  });
}
