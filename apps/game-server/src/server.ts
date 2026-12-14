import Fastify,{type FastifyError} from 'fastify';
import pg from 'pg';
import {settlePartyElections} from './parties.ts';
import {registerAccounts} from './accounts.ts';
import {registerReplay} from './replay.ts';
import {loadSettings} from './settings.ts';
import {loadMap} from './map-layers.ts';
import {nationalKinds,settleNationalElection} from './national-results.ts';
import {settleMunicipalElections} from './municipal-results.ts';
import {startRooms,type Rooms} from './rooms.ts';

export function createServer(logger=false, databaseUrl?:string, secureCookies=false, roomPort?:number) {
  // Behind a reverse proxy the client's address is in X-Forwarded-For; trusted only when told so.
  const server=Fastify({trustProxy:process.env.TRUST_PROXY==='1',logger,bodyLimit:8192,ajv:{customOptions:{removeAdditional:false,coerceTypes:false}}});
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
    let electionTimer:ReturnType<typeof setInterval>|undefined;
    let pendingElection:Promise<void>|undefined;
    server.addHook('onReady',async()=>{await loadSettings(pool);await loadMap(pool);});
    server.addHook('onReady',async()=>{
      const settle=()=>{
        if(pendingElection) return pendingElection;
        pendingElection=Promise.allSettled([settleMunicipalElections(pool),settlePartyElections(pool),...nationalKinds.map(kind=>settleNationalElection(pool,kind))])
          .then(results=>{for(const result of results) if(result.status==='rejected') server.log.error({err:result.reason},'Election settlement failed');})
          .catch(error=>server.log.error({err:error},'Municipal election settlement failed'))
          .finally(()=>{pendingElection=undefined;});
        return pendingElection;
      };
      await settle();
      electionTimer=setInterval(()=>void settle(),15_000);
      electionTimer.unref();
    });
    server.addHook('onClose',async()=>{
      clearInterval(electionTimer);
      await pendingElection;
      await rooms?.close();
      await pool.end();
    });
    registerReplay(server,pool);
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
