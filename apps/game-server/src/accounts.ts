import {counter,recordOrigin,securityRules,signupsFrom,signupsPerDay} from './security.ts';
import {randomInt} from 'node:crypto';
import {arrivalOf,birthIds,hoodIds,isOutdoor} from '@life/world-system';
import {lockState} from './life.ts';
import type {FastifyInstance,FastifyReply,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {characterChoices,outfits,rules} from '@life/game-config';
import {ageSql} from './age.ts';
import type {AccountSession,CharacterProfile} from '@life/shared';
import {apiVersion,clientApiHeader,loginBody,registerBody} from '@life/shared';
import {transaction} from './transaction.ts';
import {registerLife} from './life.ts';
import {registerPresence} from './presence.ts';
import {registerCompany} from './company.ts';
import {registerEducation} from './education.ts';
import {registerAdmin} from './admin.ts';
import {registerPanel} from './panel.ts';
import {registerMap} from './map-layers.ts';
import {registerSocial} from './social.ts';
import {registerPremium} from './premium.ts';
import {registerPremiumCompany} from './premium-company.ts';
import {registerNews} from './news.ts';
import {registerPolice} from './police.ts';
import {registerMilitary} from './military.ts';
import {registerFinance} from './finance.ts';
import {registerProperty} from './property.ts';
import {registerContracting} from './contracting.ts';
import {registerContracts} from './contracts.ts';
import {registerSupply} from './supply.ts';
import {registerNpc} from './npc.ts';
import {registerNotices} from './notices.ts';
import {registerGoals} from './goals.ts';
import {registerCoop} from './coop.ts';
import {registerArena} from './arena.ts';
import {registerParties} from './parties.ts';
import {registerElections} from './elections.ts';
import {registerGovernment} from './government.ts';
import {registerProfessions} from './professions.ts';
import {registerVehicles} from './vehicles.ts';
import {registerSkills} from './skills.ts';
import {registerNeeds} from './needs.ts';
import {registerHoods} from './hoods.ts';
import {grantStart,registerCharacter} from './character.ts';
import type {HoodZone} from '@life/shared';
import {freshToken,hashPassword,tokenHash,verifyPassword} from './credentials.ts';

const sessionAge = 7 * 24 * 60 * 60;
// The stored age is the starting age; the character grows older with the game calendar.
const fields = `id, name, ${ageSql} AS age, outfit, customization`;
const cookieName = 'life_session';
const windowMs = 60_000;
type Account = {id:string; email:string; password_hash:string; suspended?:boolean};
type Identity = {id:string; email:string};
type PasswordInput = {email:string; password:string};
type CharacterInput = {name:string; outfit:string; customization?:Record<string,string>};

const credentials = registerBody;   // V2.1: one shared contract (packages/shared/src/contracts.ts)

function readToken(request:FastifyRequest) {
  return request.headers.cookie?.split(/;\s*/).find(part=>part.startsWith(cookieName+'='))
    ?.slice(cookieName.length+1).match(/^[a-f0-9]{64}$/)?.[0];
}

/** Where a new character begins. Tests fix it with LIFE_START_HOOD. */
function startHood():HoodZone {
  const fixed=process.env.LIFE_START_HOOD;
  return fixed&&isOutdoor(fixed)?fixed:birthIds[randomInt(birthIds.length)];
}

export function registerAccounts(server:FastifyInstance, db:Pool, secure:boolean) {
  const attempts = new Map<string,{count:number; expires:number}>();
  let lastCleanup=0;
  let activeDerivations=0;
  const requests=counter(60_000), failures=counter(securityRules.loginWindowMs);

  function throttle(request:FastifyRequest, reply:FastifyReply, done:()=>void) {
    const now = Date.now();
    if(now-lastCleanup>=windowMs) {
      for(const [ip,entry] of attempts) if(entry.expires<=now) attempts.delete(ip);
      lastCleanup=now;
    }
    const entry = attempts.get(request.ip);
    if(activeDerivations>=4 || (entry && entry.expires>now && entry.count>=12)
      || (!entry && attempts.size>=2048)) {
      reply.header('Retry-After','60').code(429).send({code:'TRY_LATER'});
      return;
    }
    if(!entry || entry.expires<=now) attempts.set(request.ip,{count:1,expires:now+windowMs});
    else entry.count++;
    done();
  }

  async function derive<T>(run:()=>Promise<T>) {
    activeDerivations++;
    try {return await run();}
    finally {activeDerivations--;}
  }

  function cookie(reply:FastifyReply, token:string, age:number) {
    reply.header('Set-Cookie',`${cookieName}=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${age}${secure?'; Secure':''}`);
  }

  async function identity(request:FastifyRequest) {
    const token = readToken(request);
    if(!token) return undefined;
    const {rows} = await db.query<Identity>(
      'SELECT u.id,u.email FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.suspended_at IS NULL',
      [tokenHash(token)]
    );
    return rows[0];
  }

  async function profile(user:Identity):Promise<AccountSession> {
    const {rows} = await db.query<CharacterProfile>(`SELECT ${fields} FROM characters WHERE user_id=$1`,[user.id]);
    return {email:user.email,character:rows[0]??null};
  }

  async function issue(client:PoolClient, userId:string, oldToken?:string) {
    if(oldToken) await client.query('DELETE FROM sessions WHERE token_hash=$1',[tokenHash(oldToken)]);
    await client.query('DELETE FROM sessions WHERE user_id=$1 AND expires_at<=now()',[userId]);
    const token = freshToken();
    await client.query(
      "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES ($1,$2,now()+$3 * interval '1 second')",
      [tokenHash(token),userId,sessionAge]
    );
    await client.query('DELETE FROM sessions WHERE user_id=$1 AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id=$1 ORDER BY expires_at DESC LIMIT $2)',
      [userId,securityRules.sessionsPerAccount]);
    return token;
  }

  server.register(async api=>{
    api.addHook('onRequest',async(request,reply)=>{
      reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff').header('X-Frame-Options','DENY')
        .header('Referrer-Policy','no-referrer').header('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
      if(requests.add(request.ip)>securityRules.requestsPerMinute) return reply.header('Retry-After','60').code(429).send({code:'TRY_LATER'});
      // V2.1 version gate: a client that says which API it speaks and is too old is refused with a clear code.
      const spoken=request.headers[clientApiHeader];
      if(spoken!==undefined&&!(Number(spoken)>=apiVersion.minimumClient)) return reply.header('X-Life-Api',String(apiVersion.current)).code(426).send({code:'CLIENT_TOO_OLD',minimum:apiVersion.minimumClient});
      reply.header('X-Life-Api',String(apiVersion.current));
      if(request.method!=='GET' && (request.headers['x-life-request']!=='1' || request.headers['sec-fetch-site']==='cross-site')) {
        return reply.code(403).send({code:'REQUEST_REJECTED'});
      }
    });

    api.get('/version',async()=>({api:apiVersion.current,minimumClient:apiVersion.minimumClient}));
    registerLife(api,db,identity);
    registerPresence(api,db,identity);
    registerCompany(api,db,identity);
    registerCharacter(api,db,identity);
    registerHoods(api,db,identity);
    registerNeeds(api,db,identity);
    registerSkills(api,db,identity);
    registerEducation(api,db,identity);
    registerAdmin(api,db,identity);
    registerPanel(api,db,identity);
    registerMap(api,db,identity);
    registerSocial(api,db,identity);
    registerPremium(api,db,identity);
    registerPremiumCompany(api,db,identity);
    registerNews(api,db,identity);
    registerNpc(api,db,identity);
    registerNotices(api,db,identity);
    registerGoals(api,db,identity);
    registerCoop(api,db,identity);
    registerArena(api,db,identity);
    registerPolice(api,db,identity);
    registerMilitary(api,db,identity);
    registerFinance(api,db,identity);
    registerProperty(api,db,identity);
    registerContracting(api,db,identity);
    registerContracts(api,db,identity);
    registerSupply(api,db,identity);
    registerGovernment(api,db,identity);
    registerElections(api,db,identity);
    registerParties(api,db,identity);
    registerProfessions(api,db,identity);
    registerVehicles(api,db,identity);

    api.get('/session',async(request,reply)=>{
      const user=await identity(request);
      if(!user) return reply.code(401).send({code:'SIGN_IN'});
      return profile(user);
    });

    api.post<{Body:PasswordInput}>('/register',{schema:{body:credentials},preHandler:throttle},async(request,reply)=>{
      const {password}=request.body;
      const email=request.body.email.toLowerCase();
      if(await signupsFrom(db,request.ip)>=signupsPerDay()) return reply.header('Retry-After','3600').code(429).send({code:'TRY_LATER'});
      const hash=await derive(()=>hashPassword(password));
      const result=await transaction(db,async client=>{
        const {rows}=await client.query<Identity>(
          'INSERT INTO users(email,password_hash) VALUES ($1,$2) ON CONFLICT (email) DO NOTHING RETURNING id,email',
          [email,hash]
        );
        const user=rows[0];
        if(!user) return undefined;
        const token=await issue(client,user.id,readToken(request));
        await client.query("INSERT INTO account_audit(user_id,event) VALUES ($1,'register')",[user.id]);
        await recordOrigin(client,user.id,request.ip);
        return {user,token};
      });
      if(!result) return reply.code(409).send({code:'EMAIL_IN_USE'});
      cookie(reply,result.token,sessionAge);
      return reply.code(201).send({email:result.user.email,character:null});
    });

    api.post<{Body:PasswordInput}>('/login',{schema:{body:loginBody},preHandler:throttle},async(request,reply)=>{
      // Guessing one account's password is stopped wherever the guesses come from.
      const name=request.body.email.toLowerCase();
      if(failures.count(name)>=securityRules.loginFailures) return reply.header('Retry-After','900').code(429).send({code:'TRY_LATER'});
      const {rows}=await db.query<Account>('SELECT id,email,password_hash,suspended_at IS NOT NULL AS suspended FROM users WHERE email=$1',[request.body.email.toLowerCase()]);
      const user=rows[0];
      // Check again after the database wait, before reserving a derivation slot.
      if(activeDerivations>=4) return reply.header('Retry-After','60').code(429).send({code:'TRY_LATER'});
      const valid=await derive(()=>verifyPassword(request.body.password,user?.password_hash));
      if(!valid || !user) {failures.add(name);return reply.code(401).send({code:'INVALID_CREDENTIALS'});}
      failures.clear(name);
      // Said only to someone who knows the password.
      if(user.suspended) return reply.code(403).send({code:'ACCOUNT_SUSPENDED'});
      const token=await transaction(db,async client=>{
        const token=await issue(client,user.id,readToken(request));
        await client.query("INSERT INTO account_audit(user_id,event) VALUES ($1,'login')",[user.id]);
        return token;
      });
      const session=await profile(user);
      cookie(reply,token,sessionAge);
      return session;
    });

    api.post('/logout',async(request,reply)=>{
      const token=readToken(request);
      if(token) {
        await db.query(`WITH revoked AS (
          DELETE FROM sessions WHERE token_hash=$1 RETURNING user_id
        ) INSERT INTO account_audit(user_id,event) SELECT user_id,'logout' FROM revoked`,[tokenHash(token)]);
      }
      cookie(reply,'',0);
      return reply.code(204).send();
    });

    api.post<{Body:CharacterInput}>('/character',{schema:{body:{
      type:'object',additionalProperties:false,required:['name','outfit'],
      properties:{
        name:{type:'string',maxLength:40},
        outfit:{type:'string',enum:outfits.map(o=>o.id)},
        customization:{type:'object',additionalProperties:false,properties:Object.fromEntries(
          Object.entries(characterChoices).map(([key,choice])=>[key,{type:'string',enum:choice.options}])
        )},
      },
    }}},async(request,reply)=>{
      const user=await identity(request);
      if(!user) return reply.code(401).send({code:'SIGN_IN'});
      const name=request.body.name.normalize('NFC').trim().replace(/ +/g,' ');
      if(name.length<3 || name.length>40 || !/^\p{L}+(?:[ '-]\p{L}+)+$/u.test(name)) {
        return reply.code(400).send({code:'INVALID_NAME'});
      }
      const home=startHood();
      const character=await transaction(db,async client=>{
        const {rows}=await client.query<CharacterProfile>(
          `INSERT INTO characters(user_id,name,age,outfit,customization,home_hood) VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (user_id) DO NOTHING RETURNING ${fields}`,
          [user.id,name,rules.startAge,request.body.outfit, Object.fromEntries(
            Object.entries(characterChoices).map(([key,choice])=>[key,request.body.customization?.[key]??choice.options[0]])
          ),home]
        );
        if(rows[0]) {
          // Everyone starts in a random neighbourhood of the city.
          const {x,z}=arrivalOf(home);
          await client.query("INSERT INTO character_hoods(character_id,hood,reason) VALUES ($1,$2,'home')",[rows[0].id,home]);
          await client.query('INSERT INTO character_positions(character_id,zone,origin,x,z) VALUES ($1,$2,$2,$3,$4)',[rows[0].id,home,x,z]);
          await grantStart(client,rows[0].id,request.body.outfit,home==='district'?null:home);
          await lockState(client,rows[0].id);
          await client.query('INSERT INTO ledger_accounts(id) VALUES ($1) ON CONFLICT DO NOTHING',['bank:'+rows[0].id]);
          await client.query("INSERT INTO account_audit(user_id,event) VALUES ($1,'character_created')",[user.id]);
        }
        return rows[0];
      });
      if(!character) return reply.code(409).send({code:'CHARACTER_EXISTS'});
      return reply.code(201).send({email:user.email,character});
    });
  },{prefix:'/api'});
}
