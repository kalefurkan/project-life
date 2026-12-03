import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool} from 'pg';
import type {GameCalendar} from '@life/shared';
import {readCalendar} from './character.ts';
import {transaction} from './transaction.ts';

/** The management panel. Accounts become managers only in the database; nothing in the game can grant it. */
export function registerAdmin(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const manager=async(request:FastifyRequest)=>{
    const user=await identity(request);
    if(!user) return undefined;
    return (await db.query('SELECT 1 FROM users WHERE id=$1 AND is_admin',[user.id])).rowCount?user.id:undefined;
  };
  // Everyone else gets the answer of a page that does not exist.
  api.get('/admin/calendar',async(request,reply)=>await manager(request)?readCalendar(db):reply.code(404).send({code:'NOT_FOUND'}));
  api.post<{Body:{minutesPerDay:number;paused:boolean}}>('/admin/calendar',{schema:{body:{type:'object',additionalProperties:false,required:['minutesPerDay','paused'],
    properties:{minutesPerDay:{type:'number',minimum:10,maximum:1440},paused:{type:'boolean'}}}}},async(request,reply)=>{
    const id=await manager(request);
    if(!id) return reply.code(404).send({code:'NOT_FOUND'});
    const {minutesPerDay,paused}=request.body;
    return transaction(db,async client=>{
      const before:GameCalendar=await readCalendar(client);
      await client.query('SELECT set_game_calendar($1,days_per_year,$2) FROM game_calendar',[minutesPerDay,paused]);
      await client.query("INSERT INTO admin_audit(user_id,event,detail) VALUES ($1,'calendar',$2)",[id,JSON.stringify({from:before,to:{minutesPerDay,paused}})]);
      return readCalendar(client);
    });
  });
}
