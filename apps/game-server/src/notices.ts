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
      ('saver',EXISTS(SELECT 1 FROM life_state WHERE character_id=$1 AND balance_minor+bank_balance_minor>=$3))
    ) AS v(name,earned) WHERE v.earned ON CONFLICT DO NOTHING`,[id,work,savingsGoalMinor,'wallet:'+id]);
  const {rows:items}=await client.query<{id:string;kind:NoticeState['items'][number]['kind'];subject:string;at:Date;read:boolean}>(
    `SELECT id,kind,subject,created_at AS at,read_at IS NOT NULL AS read FROM notifications WHERE character_id=$1 ORDER BY id DESC LIMIT 30`,[id]);
  const {rows:[{unread}]}=await client.query<{unread:number}>('SELECT count(*)::int AS unread FROM notifications WHERE character_id=$1 AND read_at IS NULL',[id]);
  const {rows:earned}=await client.query<{achievement:string}>('SELECT achievement FROM character_achievements WHERE character_id=$1 ORDER BY earned_at',[id]);
  return {unread,items:items.map(item=>({...item,id:Number(item.id),at:new Date(item.at).toISOString()})),earned:earned.map(row=>row.achievement)};
}

export function registerNotices(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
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
