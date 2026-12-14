import {createHash} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool} from 'pg';

/**
 * §38 duplicate actions. A write that carries `X-Request-Id` is done once: sent again (the answer was lost on the way),
 * it gets the first answer back. Kept per session, so one player's id means nothing to another.
 */
const keepMinutes=10;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sha=(value:string)=>createHash('sha256').update(value).digest('hex');
type Claim={owner:string;id:string};

export function registerReplay(api:FastifyInstance,db:Pool) {
  const claims=new WeakMap<FastifyRequest,Claim>();
  api.addHook('preHandler',async(request,reply)=>{
    const id=request.headers['x-request-id'], cookie=request.headers.cookie;
    if(request.method!=='POST'||typeof id!=='string'||!uuid.test(id)||!cookie) return;
    const owner=sha(cookie);
    // A request id inside the body is made anew for each try; it is not part of what is asked.
    const body=request.body&&typeof request.body==='object'?{...request.body as object,requestId:undefined}:request.body;
    const digest=sha(request.url+JSON.stringify(body??null));
    const fresh=await db.query('INSERT INTO request_replays(owner,request_id,digest) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[owner,id,digest]);
    if(fresh.rowCount) {claims.set(request,{owner,id});return;}
    const {rows:[past]}=await db.query<{digest:string;status:number|null;body:string|null}>(
      'SELECT digest,status,body FROM request_replays WHERE owner=$1 AND request_id=$2',[owner,id]);
    if(!past||past.digest!==digest) return reply.code(409).send({code:'REQUEST_ID_REUSED'});
    if(past.status===null) return reply.code(409).send({code:'REQUEST_IN_PROGRESS'});
    reply.code(past.status).header('x-replayed','1');
    if(past.body) reply.type('application/json; charset=utf-8');
    return reply.send(past.body??undefined);
  });
  api.addHook('onSend',async(request,reply,payload)=>{
    const claim=claims.get(request);
    if(!claim) return payload;
    claims.delete(request);
    // A fault rolled the work back: the same id may try again. A session cookie cannot be replayed (sign-in, sign-out).
    if(reply.statusCode>=500||reply.hasHeader('set-cookie')) await db.query('DELETE FROM request_replays WHERE owner=$1 AND request_id=$2',[claim.owner,claim.id]);
    else await db.query('UPDATE request_replays SET status=$3,body=$4 WHERE owner=$1 AND request_id=$2',
      [claim.owner,claim.id,reply.statusCode,typeof payload==='string'?payload:null]);
    return payload;
  });
  const timer=setInterval(()=>{void db.query(`DELETE FROM request_replays WHERE created_at<clock_timestamp()-interval '${keepMinutes} minutes'`)
    .catch(error=>api.log.error(error,'Pruning request replays failed'));},60_000);
  timer.unref();
  api.addHook('onClose',async()=>{clearInterval(timer);});
}
