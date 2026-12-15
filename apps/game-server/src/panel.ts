import type {FastifyInstance,FastifyReply,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {adminMoneyLimit,adminRoles,canEdit,canView,fiscalRules,gameDayIndex,panelSections,switches,tunables,
  type AdminRole,type PanelSection,type Settings} from '@life/game-config';
import {hoodIds,specOf} from '@life/world-system';
import type {PanelList,PanelMe,PanelSettings,PanelStatus} from '@life/shared';
import {Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {presenceBus} from './presence-bus.ts';
import {seats} from './seats.ts';
import {loadSettings} from './settings.ts';
import {transaction} from './transaction.ts';

type Identity=(request:FastifyRequest)=>Promise<{id:string}|undefined>;
export type Manager={id:string;role:AdminRole};
export const roleSql="CASE WHEN suspended_at IS NULL THEN coalesce(admin_role,CASE WHEN is_admin THEN 'super' END) END";

/** The signed-in manager, only if their role reaches this part of the panel. */
export function managers(db:Pool,identity:Identity) {
  return async(request:FastifyRequest,section?:PanelSection,edit=false):Promise<Manager|undefined>=>{
    const user=await identity(request);
    if(!user) return undefined;
    const {rows:[row]}=await db.query<{role:AdminRole|null}>(`SELECT ${roleSql} AS role FROM users WHERE id=$1`,[user.id]);
    if(!row?.role||section&&!(edit?canEdit:canView)(row.role,section)) return undefined;
    return {id:user.id,role:row.role};
  };
}
export const audit=(client:Pick<PoolClient,'query'>,user:string,event:string,detail:unknown)=>
  client.query('INSERT INTO admin_audit(user_id,event,detail) VALUES ($1,$2,$3)',[user,event,JSON.stringify(detail)]);

const hoodSwitches=()=>hoodIds.filter(id=>!specOf[id]?.growth).map(id=>({key:`off:hood:${id}`,section:'map' as const,label:`Mahalle: ${specOf[id]?.name??id} · giriş`}));

type ListDef={section:PanelSection;columns:string[];sql:string};
/** Every list takes the search text as $1 and answers `id` followed by the columns in order. */
const lists:Record<string,ListDef>={
  players:{section:'players',columns:['E-posta','Karakter','Rol','Askı','Kayıt'],
    sql:`SELECT u.id,u.email,c.name,coalesce(u.admin_role,CASE WHEN u.is_admin THEN 'super' END,''),
      CASE WHEN u.erased_at IS NOT NULL THEN 'Silindi' ELSE coalesce(u.suspended_reason,'') END,to_char(u.created_at,'YYYY-MM-DD')
      FROM users u LEFT JOIN characters c ON c.user_id=u.id WHERE u.email ILIKE $1 OR c.name ILIKE $1 ORDER BY u.created_at DESC`},
  characters:{section:'characters',columns:['Ad','Yaş','Mahalle','Meslek','Cüzdan (₺)','Banka (₺)'],
    sql:`SELECT c.id,c.name,c.age::text,c.home_hood,coalesce(e.profession,''),(coalesce(s.balance_minor,0)/100.0)::numeric(14,2)::text,(coalesce(s.bank_balance_minor,0)/100.0)::numeric(14,2)::text
      FROM characters c LEFT JOIN life_state s ON s.character_id=c.id LEFT JOIN profession_employments e ON e.character_id=c.id AND e.ended_at IS NULL
      WHERE c.name ILIKE $1 ORDER BY c.created_at DESC`},
  companies:{section:'companies',columns:['Şirket','Sahibi','Sektör','Kasa (₺)','Durum'],
    sql:`SELECT c.id,c.name,o.name,c.sector,(c.balance_minor/100.0)::numeric(14,2)::text,CASE WHEN c.closed_at IS NULL THEN 'Açık' ELSE 'Kapalı' END
      FROM companies c JOIN characters o ON o.id=c.owner_id WHERE c.name ILIKE $1 OR o.name ILIKE $1 ORDER BY c.created_at DESC`},
  properties:{section:'properties',columns:['Mülk','Tür','Sahibi','Kiracı'],
    sql:`SELECT p.id,p.id,p.type,coalesce(o.name,''),coalesce(t.name,'') FROM properties p LEFT JOIN characters o ON o.id=p.owner_id LEFT JOIN characters t ON t.id=p.tenant_id
      WHERE p.id ILIKE $1 OR o.name ILIKE $1 OR t.name ILIKE $1 ORDER BY p.id`},
  npc:{section:'npc',columns:['Şirket','NPC çalışan'],
    sql:`SELECT c.id,c.name,count(*)::text FROM npc_workers w JOIN companies c ON c.id=w.company_id WHERE c.name ILIKE $1 GROUP BY c.id,c.name ORDER BY c.name`},
  networks:{section:'players',columns:['Ağ','Hesap sayısı','Hesaplar','Son kayıt'],
    sql:`SELECT o.ip_hash,left(o.ip_hash,8),count(*)::text,string_agg(u.email,', ' ORDER BY o.created_at),to_char(max(o.created_at),'YYYY-MM-DD HH24:MI')
      FROM account_origins o JOIN users u ON u.id=o.user_id WHERE o.created_at>now()-interval '30 days' AND u.erased_at IS NULL
      GROUP BY o.ip_hash HAVING count(*)>=3 AND string_agg(u.email,' ') ILIKE $1 ORDER BY count(*) DESC,max(o.created_at) DESC`},
  events:{section:'events',columns:['Etkinlik','Düzenleyen','Yer','Başlangıç','Durum'],
    sql:`SELECT e.id,e.title,h.name,e.venue,to_char(e.starts_at,'YYYY-MM-DD HH24:MI'),
      CASE WHEN e.cancelled_at IS NOT NULL THEN 'İptal' WHEN e.ends_at<now() THEN 'Bitti' ELSE 'Açık' END
      FROM social_events e JOIN characters h ON h.id=e.host_id WHERE e.title ILIKE $1 OR h.name ILIKE $1 ORDER BY e.starts_at DESC`},
  audit:{section:'audit',columns:['Zaman','Yönetici','İşlem','Ayrıntı'],
    sql:`SELECT id::text,to_char(created_at,'YYYY-MM-DD HH24:MI:SS'),coalesce(actor,''),event,coalesce(detail::text,'') FROM admin_audit
      WHERE actor ILIKE $1 OR event ILIKE $1 OR detail::text ILIKE $1 ORDER BY created_at DESC`},
};

/** Erasure cannot be undone: the person's data goes, while the ledger keeps balancing under a nameless character. */
async function erase(client:PoolClient,userId:string,confirm:string) {
  const {rows:[user]}=await client.query<{email:string;role:string|null;erased:boolean}>(
    "SELECT email,coalesce(admin_role,CASE WHEN is_admin THEN 'super' END) AS role,erased_at IS NOT NULL AS erased FROM users WHERE id=$1 FOR UPDATE",[userId]);
  if(!user||user.erased) throw new Refused('NOT_FOUND');
  if(user.role) throw new Refused('HAS_ROLE');
  if(confirm!==user.email) throw new Refused('CONFIRM_MISMATCH');
  const {rows:[me]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1 FOR UPDATE',[userId]);
  if(me) {
    if((await client.query('SELECT 1 FROM companies WHERE owner_id=$1 AND closed_at IS NULL',[me.id])).rowCount) throw new Refused('OWNS_COMPANY');
    if((await client.query('SELECT 1 FROM government_offices WHERE character_id=$1',[me.id])).rowCount) throw new Refused('HOLDS_OFFICE');
    for(const [table,columns] of [['friendships',['a','b']],['follows',['follower_id','followed_id']],['private_messages',['sender_id','recipient_id']],
      ['chat_groups',['owner_id']],['chat_group_members',['character_id']],['character_blocks',['blocker_id','blocked_id']],['abuse_reports',['reporter_id','target_id']],
      ['social_events',['host_id']],['event_attendees',['character_id']],['property_guests',['guest_id','invited_by']],['notifications',['character_id']]] as const)
      await client.query(`DELETE FROM ${table} WHERE ${columns.map(column=>`${column}=$1`).join(' OR ')}`,[me.id]);
    // Names allow no digits, so the random part is spelled in letters.
    const tag=[...me.id.replaceAll('-','').slice(0,12)].map(hex=>'abcdefghijklmnop'[parseInt(hex,16)]).join('');
    await client.query("UPDATE characters SET name=$2,customization='{}' WHERE id=$1",[me.id,`Silinmiş ${tag}`]);
  }
  await client.query('DELETE FROM sessions WHERE user_id=$1',[userId]);
  await client.query('DELETE FROM account_audit WHERE user_id=$1',[userId]);
  await client.query('DELETE FROM account_origins WHERE user_id=$1',[userId]);
  await client.query('DELETE FROM push_tokens WHERE user_id=$1',[userId]);
  await client.query("UPDATE users SET email=$2,password_hash='erased',erased_at=now(),suspended_at=now(),suspended_reason='Silindi' WHERE id=$1",[userId,`erased-${userId}@erased.invalid`]);
  return me?.id;
}

async function adjust(client:PoolClient,character:string,amountMinor:number) {
  const {rows:[wallet]}=await client.query<{balance:string}>('SELECT balance_minor AS balance FROM life_state WHERE character_id=$1 FOR UPDATE',[character]);
  if(!wallet) throw new Refused('NOT_FOUND');
  const next=Number(wallet.balance)+amountMinor;
  if(next<0) throw new Refused('INSUFFICIENT_FUNDS');
  if(next>2_000_000_000) throw new Refused('WALLET_LIMIT');
  await client.query('UPDATE life_state SET balance_minor=$2,revision=revision+1 WHERE character_id=$1',[character,next]);
  await client.query('INSERT INTO ledger_accounts(id,character_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',['wallet:'+character,character]);
  if(amountMinor>0) await transfer(client,'wallet:'+character,'system:admin',amountMinor,'admin_adjust');
  else await transfer(client,'system:admin','wallet:'+character,-amountMinor,'admin_adjust');
}

type Action=
  |{kind:'suspend';user:string;reason:string}|{kind:'unsuspend';user:string}|{kind:'erase';user:string;confirm:string}
  |{kind:'role';user:string;role:AdminRole|null}|{kind:'rename';character:string;name:string}
  |{kind:'money';character:string;amountMinor:number;reason:string}|{kind:'cancel_event';event:string}|{kind:'dismiss_npc';company:string}
  |{kind:'tax';tax:keyof typeof fiscalRules;rate:number}|{kind:'setting';key:string;value:number|false|null};

const uuid={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
const shape=(kind:string,properties:Record<string,object>)=>({type:'object',additionalProperties:false,required:['kind',...Object.keys(properties)],properties:{kind:{const:kind},...properties}});
const reason={type:'string',minLength:3,maxLength:200};
const actionBody={oneOf:[
  shape('suspend',{user:uuid,reason}),shape('unsuspend',{user:uuid}),shape('erase',{user:uuid,confirm:{type:'string',maxLength:254}}),
  shape('role',{user:uuid,role:{enum:[...Object.keys(adminRoles),null]}}),shape('rename',{character:uuid,name:{type:'string',minLength:3,maxLength:40,pattern:"^[\\p{L}][\\p{L} .'-]+$"}}),
  shape('money',{character:uuid,amountMinor:{type:'integer',minimum:-adminMoneyLimit,maximum:adminMoneyLimit,not:{const:0}},reason}),
  shape('cancel_event',{event:uuid}),shape('dismiss_npc',{company:uuid}),shape('tax',{tax:{enum:Object.keys(fiscalRules)},rate:{type:'integer',minimum:0,maximum:20_000}}),
  shape('setting',{key:{type:'string',maxLength:80},value:{anyOf:[{type:'integer'},{const:false},{type:'null'}]}}),
]};

export function registerPanel(api:FastifyInstance,db:Pool,identity:Identity) {
  const manager=managers(db,identity);
  const hidden=(reply:FastifyReply)=>reply.code(404).send({code:'NOT_FOUND'});
  // The changed numbers are public: every client needs them to show the right prices.
  api.get('/settings',async():Promise<Settings>=>loadSettings(db));

  api.get('/panel/me',async(request,reply):Promise<PanelMe|unknown>=>{
    const me=await manager(request);
    if(!me) return hidden(reply);
    return {role:me.role,sections:(Object.keys(panelSections) as PanelSection[]).filter(id=>canView(me.role,id)).map(id=>({id,name:panelSections[id].name,edit:canEdit(me.role,id)}))};
  });

  api.get<{Params:{name:string};Querystring:{q?:string;page?:string}}>('/panel/list/:name',async(request,reply):Promise<PanelList|unknown>=>{
    const def=Object.hasOwn(lists,request.params.name)?lists[request.params.name]:undefined;
    const me=def&&await manager(request,def.section);
    if(!def||!me) return hidden(reply);
    const text=String(request.query.q??'').slice(0,80).replace(/[\\%_]/g,'\\$&'), page=Math.min(1000,Math.max(0,Math.trunc(Number(request.query.page)||0)));
    const {rows}=await db.query<string[]>({text:`${def.sql} LIMIT 51 OFFSET ${page*50}`,values:[`%${text}%`],rowMode:'array'});
    return {columns:def.columns,rows:rows.slice(0,50).map(([id,...cells])=>({id,cells:cells.map(cell=>cell??'')})),more:rows.length>50};
  });

  api.get('/panel/settings',async(request,reply):Promise<PanelSettings|unknown>=>{
    const me=await manager(request);
    if(!me) return hidden(reply);
    const current=await loadSettings(db), mine=(item:{section:PanelSection})=>canView(me.role,item.section);
    return {numbers:tunables().filter(mine).map(item=>({...item,value:typeof current[item.key]==='number'?current[item.key] as number:null})),
      switches:[...switches(),...hoodSwitches()].filter(mine).map(item=>({...item,off:current[item.key]===false}))};
  });

  api.get('/panel/taxes',async(request,reply)=>{
    if(!await manager(request,'taxes')) return hidden(reply);
    const {rows}=await db.query<{kind:string;rate:number;day:string}>(`SELECT DISTINCT ON(kind) kind,basis_points AS rate,effective_day::text AS day FROM fiscal_rate_changes
      WHERE scope='national' ORDER BY kind,effective_day DESC,sequence DESC`);
    return Object.entries(fiscalRules).map(([id,rule])=>({id,name:rule.name,min:rule.min,max:rule.max,rate:rows.find(row=>row.kind===id)?.rate??rule.initial}));
  });

  api.get('/panel/status',async(request,reply):Promise<PanelStatus|unknown>=>{
    const me=await manager(request,'status');
    if(!me) return hidden(reply);
    const started=performance.now();
    const {rows:[dbRow]}=await db.query('SELECT pg_database_size(current_database())::float8 AS size,(SELECT count(*)::int FROM schema_migrations) AS migrations')
      .catch(()=>db.query('SELECT pg_database_size(current_database())::float8 AS size,null::int AS migrations'));
    const server={uptimeSeconds:Math.round(process.uptime()),memoryMb:Math.round(process.memoryUsage.rss()/1048576),online:seats.size,
      databaseMb:Math.round(dbRow.size/1048576),databaseMs:Math.round(performance.now()-started),migrations:dbRow.migrations,connections:db.totalCount,waiting:db.waitingCount};
    if(!canView(me.role,'analytics')) return {server,players:null};
    const {rows:[players]}=await db.query(`SELECT
      (SELECT count(*)::int FROM users WHERE erased_at IS NULL) AS accounts,
      (SELECT count(*)::int FROM users WHERE created_at>now()-interval '1 day') AS "newDay",
      (SELECT count(*)::int FROM users WHERE created_at>now()-interval '7 days') AS "newWeek",
      (SELECT count(DISTINCT user_id)::int FROM account_audit WHERE created_at>now()-interval '1 day') AS "activeDay",
      (SELECT count(DISTINCT user_id)::int FROM account_audit WHERE created_at>now()-interval '7 days') AS "activeWeek",
      (SELECT count(*)::int FROM users WHERE suspended_at IS NOT NULL AND erased_at IS NULL) AS suspended,
      (SELECT count(*)::int FROM characters) AS characters,
      (SELECT count(*)::int FROM companies WHERE closed_at IS NULL) AS companies,
      (SELECT count(*)::int FROM abuse_reports WHERE reviewed_at IS NULL) AS "openReports"`);
    return {server,players};
  });

  api.post<{Body:Action}>('/panel/action',{schema:{body:actionBody}},async(request,reply)=>{
    const body=request.body;
    const sectionOf:Record<Exclude<Action['kind'],'setting'>,PanelSection>={suspend:'players',unsuspend:'players',erase:'players',role:'players',
      rename:'characters',money:'money',cancel_event:'events',dismiss_npc:'npc',tax:'taxes'};
    let section:PanelSection;
    if(body.kind==='setting') {
      const known=[...tunables(),...switches(),...hoodSwitches()].find(item=>item.key===body.key);
      if(!known) return reply.code(400).send({code:'INVALID_INPUT'});
      section=known.section;
    } else section=sectionOf[body.kind];
    const me=await manager(request,section,true);
    // Erasure and roles belong to the Super Admin alone.
    if(!me||(body.kind==='erase'||body.kind==='role')&&me.role!=='super') return hidden(reply);
    let touched:string|undefined, kicked:string|undefined;
    try {
      await transaction(db,async client=>{
        const found=(result:{rowCount:number|null})=>{if(!result.rowCount) throw new Refused('NOT_FOUND');};
        const characterOf=async(user:string)=>(await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user])).rows[0]?.id;
        if(('user' in body)&&body.user===me.id) throw new Refused('OWN_ACCOUNT');
        switch(body.kind) {
          case 'suspend':
            // A role must be taken away (by the Super Admin) before its holder can be suspended.
            found(await client.query('UPDATE users SET suspended_at=now(),suspended_reason=$2 WHERE id=$1 AND erased_at IS NULL AND admin_role IS NULL AND NOT is_admin',[body.user,body.reason]));
            await client.query('DELETE FROM sessions WHERE user_id=$1',[body.user]);
            kicked=await characterOf(body.user);
            break;
          case 'unsuspend':
            found(await client.query('UPDATE users SET suspended_at=NULL,suspended_reason=NULL WHERE id=$1 AND erased_at IS NULL',[body.user]));
            break;
          case 'erase': kicked=await erase(client,body.user,body.confirm);break;
          case 'role':
            found(await client.query('UPDATE users SET admin_role=$2,is_admin=false WHERE id=$1 AND erased_at IS NULL',[body.user,body.role]));
            break;
          case 'rename': {
            if((await client.query('SELECT 1 FROM characters WHERE lower(name)=lower($1) AND id<>$2',[body.name,body.character])).rowCount) throw new Refused('NAME_TAKEN');
            found(await client.query('UPDATE characters SET name=$2 WHERE id=$1',[body.character,body.name]));
            kicked=body.character;
            break;
          }
          case 'money': await adjust(client,body.character,body.amountMinor);touched=body.character;break;
          case 'cancel_event': found(await client.query('UPDATE social_events SET cancelled_at=now() WHERE id=$1 AND cancelled_at IS NULL AND ends_at>now()',[body.event]));break;
          case 'dismiss_npc': found(await client.query('DELETE FROM npc_workers WHERE company_id=$1',[body.company]));break;
          case 'tax': {
            const rule=fiscalRules[body.tax];
            if(body.rate<rule.min||body.rate>rule.max) throw new Refused('OUT_OF_RANGE');
            await client.query("INSERT INTO fiscal_rate_changes(scope,kind,basis_points,effective_day) VALUES ('national',$1,$2,$3)",[body.tax,body.rate,gameDayIndex(Date.now())+1]);
            break;
          }
          case 'setting': {
            const number=tunables().find(item=>item.key===body.key);
            if(body.value!==null&&(number?body.value===false||body.value<number.min||body.value>number.max:body.value!==false)) throw new Refused('OUT_OF_RANGE');
            if(body.value===null) await client.query('DELETE FROM game_settings WHERE key=$1',[body.key]);
            else await client.query('INSERT INTO game_settings(key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',[body.key,JSON.stringify(body.value)]);
          }
        }
        // The confirmation is the erased address itself; it must not live on in the record.
        await audit(client,me.id,body.kind,body.kind==='erase'?{user:body.user}:body);
      });
    } catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
    if(body.kind==='setting') await loadSettings(db);
    if(touched) presenceBus.emit('life',touched);
    if(kicked) presenceBus.emit('kick',kicked);
    return {ok:true};
  });
}
