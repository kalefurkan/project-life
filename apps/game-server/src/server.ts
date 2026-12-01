import Fastify,{type FastifyError} from 'fastify';
import pg from 'pg';
import {registerAccounts} from './accounts.ts';
import {startRooms,type Rooms} from './rooms.ts';

export function createServer(logger=false, databaseUrl?:string, secureCookies=false, roomPort?:number) {
  const server=Fastify({logger,bodyLimit:8192,ajv:{customOptions:{removeAdditional:false,coerceTypes:false}}});
  server.get('/health',{
    schema:{response:{200:{
      type:'object',required:['status','mode'],
      properties:{status:{type:'string'},mode:{type:'string'}},
    }}},
  },async()=>({status:'ok',mode:'local'}));
  if(databaseUrl) {
    const pool=new pg.Pool({connectionString:databaseUrl,max:10,connectionTimeoutMillis:3000});
    pool.on('error',error=>server.log.error(error,'Idle database connection failed'));
    let rooms:Rooms|undefined;
    server.addHook('onClose',async()=>{await rooms?.close();await pool.end();});
    registerAccounts(server,pool,secureCookies);
    if(roomPort!==undefined) {
      server.addHook('onReady',async()=>{rooms=await startRooms(pool,roomPort);});
    }
  }
  server.setErrorHandler<FastifyError>((error,request,reply)=>{
    if(error.validation) return reply.code(400).send({code:'INVALID_INPUT'});
    if(error.statusCode && error.statusCode<500) return reply.code(error.statusCode).send({code:'REQUEST_REJECTED'});
    request.log.error({err:error},'Request failed');
    return reply.code(500).send({code:'SERVICE_ERROR'});
  });
  return server;
}
