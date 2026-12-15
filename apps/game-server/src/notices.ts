import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {savingsGoalMinor} from '@life/game-config';
import type {NoticeState} from '@life/shared';
import {transaction} from './transaction.ts';

/** §39: the kept notifications and the achievements of one character. */
const work=['market_work','courier_delivery','barber_service','construction_work','office_work','payroll','profession_work','construction_wage'];

async function state(client:PoolClient,id:string):Promise<NoticeState> {
  await client.query(`INSERT INTO character_achievements(character_id,achievement)
    SELECT $1,v.name FROM (VALUES
      ('first_pay',EXISTS(SELECT 1 FROM ledger_entries e JOIN ledger_transfers t ON t.id=e.transfer_id WHERE e.account_id=$4 AND e.delta_minor>0 AND t.reason=ANY($2))),
      ('first_friend',EXISTS(SELECT 1 FROM friendships WHERE (a=$1 OR b=$1) AND accepted_at IS NOT NULL)),
      ('first_help',EXISTS(SELECT 1 FROM npc_requests WHERE character_id=$1 AND done_at IS NOT NULL)),
      ('first_diploma',EXISTS(SELECT 1 FROM character_certificates WHERE character_id=$1)),
      ('first_vehicle',EXISTS(SELECT 1 FROM owned_vehicles WHERE character_id=$1)),
      ('first_home',EXISTS(SELECT 1 FROM properties WHERE owner_id=$1)),
      ('first_company',EXISTS(SELECT 1 FROM companies WHERE owner_id=$1)),
      ('saver',EXISTS(SELECT 1 FROM life_state WHERE character_id=$1 AND balance_minor+bank_balance_minor>=$3)),
      ('work_10',(SELECT count(*) FROM ledger_transfers WHERE debit_account=$4 AND reason=ANY($2))>=10),
      ('career_up',EXISTS(SELECT 1 FROM character_careers WHERE character_id=$1 AND rank>=1)),
      ('career_top',EXISTS(SELECT 1 FROM character_careers WHERE character_id=$1 AND rank>=2)),
      ('diplomas_3',(SELECT count(*) FROM character_certificates WHERE character_id=$1)>=3),
      ('employer',EXISTS(SELECT 1 FROM company_staff s JOIN companies c ON c.id=s.company_id WHERE c.owner_id=$1 AND s.character_id<>$1)),
      ('builder',EXISTS(SELECT 1 FROM construction_projects WHERE client_id=$1 AND status='done')),
      ('voter',EXISTS(SELECT 1 FROM characters ch WHERE ch.id=$1 AND (EXISTS(SELECT 1 FROM municipal_vote_receipts r WHERE r.user_id=ch.user_id)
        OR EXISTS(SELECT 1 FROM parliament_vote_receipts r WHERE r.user_id=ch.user_id) OR EXISTS(SELECT 1 FROM presidency_vote_receipts r WHERE r.user_id=ch.user_id)))),
      ('host',EXISTS(SELECT 1 FROM social_events WHERE host_id=$1)),
      ('guest',EXISTS(SELECT 1 FROM event_attendees WHERE character_id=$1 AND present_at IS NOT NULL)),
      ('explorer',(SELECT count(*) FROM character_visits WHERE character_id=$1)>=8),
      ('collector',(SELECT count(*) FROM character_wardrobe WHERE character_id=$1)>=8),
      ('landlord',(SELECT count(*) FROM properties WHERE owner_id=$1)>=3),
      ('goals_10',(SELECT count(*) FROM character_goal_claims WHERE character_id=$1)>=10)
    ) AS v(name,earned) WHERE v.earned ON CONFLICT DO NOTHING`,[id,work,savingsGoalMinor,'wallet:'+id]);
  const {rows:items}=await client.query<{id:string;kind:NoticeState['items'][number]['kind'];subject:string;at:Date;read:boolean}>(
    `SELECT id,kind,subject,created_at AS at,read_at IS NOT NULL AS read FROM notifications WHERE character_id=$1 ORDER BY id DESC LIMIT 30`,[id]);
  const {rows:[{unread}]}=await client.query<{unread:number}>('SELECT count(*)::int AS unread FROM notifications WHERE character_id=$1 AND read_at IS NULL',[id]);
  const {rows:earned}=await client.query<{achievement:string}>('SELECT achievement FROM character_achievements WHERE character_id=$1 ORDER BY earned_at',[id]);
  return {unread,items:items.map(item=>({...item,id:Number(item.id),at:new Date(item.at).toISOString()})),earned:earned.map(row=>row.achievement)};
}

export function registerNotices(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  // §43: the app tells the server which device to reach. One token belongs to one account; a newer sign-in takes it over.
  api.post<{Body:{token:string;platform:'ios'|'android'|'web'}}>('/push/token',{schema:{body:{type:'object',additionalProperties:false,required:['token','platform'],
    properties:{token:{type:'string',minLength:16,maxLength:400},platform:{enum:['ios','android','web']}}}}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    await db.query(`INSERT INTO push_tokens(token,user_id,platform) VALUES ($1,$2,$3)
      ON CONFLICT (token) DO UPDATE SET user_id=EXCLUDED.user_id,platform=EXCLUDED.platform,created_at=clock_timestamp()`,[request.body.token,user.id,request.body.platform]);
    await db.query('DELETE FROM push_tokens WHERE user_id=$1 AND token NOT IN (SELECT token FROM push_tokens WHERE user_id=$1 ORDER BY created_at DESC LIMIT 5)',[user.id]);
    return reply.code(204).send();
  });
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return {status:404,code:'CHARACTER_REQUIRED',id:null};
    return {status:200,code:'',id:character.id};
  }
  api.get('/notices',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,client=>state(client,id));
  });
  api.post('/notices/read',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,async client=>{
      await client.query('UPDATE notifications SET read_at=clock_timestamp() WHERE character_id=$1 AND read_at IS NULL',[id]);
      return state(client,id);
    });
  });
}
