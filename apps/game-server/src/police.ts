import {createHash} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {citationRules,incidentKinds,policeRules,violations,type IncidentKind,type ViolationKind} from '@life/game-config';
import type {HoodZone,Zone} from '@life/shared';
import {courierOf,distance,hoodIds,isOutdoor,lotsOf} from '@life/world-system';
import {heardFrom,pestersOf} from './chat-log.ts';
import {transfer} from './ledger.ts';
import {makeMini,solves,type MiniTask} from './minis.ts';
import {creditShift,employmentOf,hasAuthority,openShift} from './professions.ts';
import {seats} from './seats.ts';
import {transaction} from './transaction.ts';

/**
 * §25 police duties outside the station: NPC incidents appear in every neighbourhood slot by slot (the same for everyone,
 * derived from the clock), an officer on duty claims one, solves its mini task on the spot and files a report. A
 * superior with the `review` power approves or returns reports; lost property waits at the station until it is returned.
 */
type Db=Pick<PoolClient,'query'>;
export type PoliceCommand=
  |{kind:'claim';incident:string}
  |{kind:'solve';incident:string;answer:number[];report:string}
  |{kind:'review';incident:string;verdict:'approved'|'returned'}
  |{kind:'return_lost';item:number}
  |{kind:'complain';target:string}
  |{kind:'cite';target:string;violation:ViolationKind;detain?:boolean}
  |{kind:'pay_fine';citation:number}
  |{kind:'appeal';citation:number;text:string}
  |{kind:'decide';citation:number;verdict:'upheld'|'cancelled';text:string};
class Refused extends Error {}
const hoods=():HoodZone[]=>[...new Set(['district',...hoodIds])] as HoodZone[];
const slotNow=()=>Math.floor(Date.now()/60000/policeRules.slotMinutes);
const hash=(text:string)=>createHash('sha256').update(text).digest().readUInt32BE(0);
const kinds=Object.keys(incidentKinds) as IncidentKind[];

/** The incidents of a neighbourhood in one slot. Same input, same incidents, on every server. */
export function incidentsOf(hood:HoodZone,slot:number) {
  const spots=courierOf(hood);
  return Array.from({length:policeRules.perHood},(_,i)=>{
    const id=`${hood}:${slot}:${i}`, h=hash(id), spot=spots[(h>>>4)%spots.length];
    return {id,hood,kind:kinds[h%kinds.length],spot:spot.id,place:spot.name,point:spot.point};
  }).filter((item,i,list)=>list.findIndex(other=>other.spot===item.spot)===i);
}
function parse(id:string) {
  const [hood,slot,index]=id.split(':');
  const item=hoods().includes(hood as HoodZone)?incidentsOf(hood as HoodZone,Number(slot)).find(entry=>entry.id===id):undefined;
  return item&&Number(slot)>=slotNow()-1&&Number(index)>=0?item:undefined;
}
async function positionOf(client:Db,character:string) {
  const {rows:[stored]}=await client.query<{zone:Zone;origin:HoodZone;x:number;z:number}>('SELECT zone,origin,x,z FROM character_positions WHERE character_id=$1',[character]);
  return seats.get(character)??stored??{zone:'district' as Zone,origin:'district' as HoodZone,x:-4,z:1};
}
async function onDuty(client:Db,character:string) {
  const job=await employmentOf(client,character);
  return Boolean(job&&job.profession==='police'&&await openShift(client,character));
}
const near=(here:{zone:Zone;x:number;z:number},item:{hood:HoodZone;point:{x:number;z:number}})=>here.zone===item.hood&&distance(here,item.point)<=policeRules.reach;

async function citationsOf(client:Db,character:string) {
  const {rows}=await client.query<{id:number;kind:ViolationKind;fine:number;paid:number;status:string;until:string|null;created:string;decision:string|null}>(
    `SELECT id::int AS id,kind,fine_minor AS fine,paid_minor AS paid,status,detained_until AS until,created_at AS created,decision
     FROM police_citations WHERE target_id=$1 ORDER BY created_at DESC LIMIT 10`,[character]);
  return rows.map(row=>({...row,name:violations[row.kind].name}));
}
/** People standing near an officer, with what the server can prove against each of them right now. */
async function nearbyOf(client:Db,character:string) {
  const me=await positionOf(client,character);
  const {rows}=await client.query<{id:string;name:string;zone:Zone;x:number;z:number}>(
    `SELECT c.id,c.name,p.zone,p.x,p.z FROM character_positions p JOIN characters c ON c.id=p.character_id
     WHERE p.zone=$1 AND p.character_id<>$2 AND p.moved_at>clock_timestamp()-interval '30 minutes'`,[me.zone,character]);
  const list=rows.map(row=>({...row,...seats.get(row.id)??{}})).filter(row=>row.zone===me.zone&&distance(me,row)<=citationRules.reach)
    .sort((a,b)=>distance(me,a)-distance(me,b)).slice(0,8);
  return Promise.all(list.map(async row=>({id:row.id,name:row.name,
    proven:(await Promise.all((Object.keys(violations) as ViolationKind[]).map(async kind=>await evidenceOf(client,row.id,kind,character)?kind:undefined))).filter(Boolean) as ViolationKind[]})));
}
async function complainableOf(client:Db,character:string) {
  const list=pestersOf(character,citationRules.complaintMessages);
  if(!list.length) return [];
  const {rows}=await client.query<{id:string;name:string}>('SELECT id,name FROM characters WHERE id=ANY($1)',[list.map(item=>item.id)]);
  return rows.map(row=>({...row,messages:list.find(item=>item.id===row.id)!.messages}));
}
/** Closes a citation one way or the other. A cancelled one gives the money back and ends the detention. */
async function settleAppeal(client:PoolClient,id:number,verdict:'upheld'|'cancelled',judge:string|null,text:string) {
  const {rows:[row]}=await client.query<{target:string;paid:number}>(
    `UPDATE police_citations SET status=$2,decided_by=$3,decided_at=clock_timestamp(),decision=$4,
       detained_until=CASE WHEN $2='cancelled' THEN least(detained_until,clock_timestamp()) ELSE detained_until END
     WHERE id=$1 AND status='appealed' RETURNING target_id AS target,paid_minor AS paid`,[id,verdict,judge,text]);
  if(!row) return false;
  if(verdict==='cancelled'&&row.paid>0) {
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[row.target,row.paid]);
    await transfer(client,'wallet:'+row.target,'treasury',row.paid,'police_refund');
  }
  return true;
}
/**
 * Appeals no judge took up in time are decided by the server on the evidence kept with the fine: it stands when that
 * evidence still exists (the complaint, the land, the company or property record), and is cancelled when it does not.
 */
export async function decideOverdue(client:PoolClient) {
  const {rows}=await client.query<{id:string;kind:ViolationKind;evidence:Record<string,unknown>}>(
    "SELECT id,kind,evidence FROM police_citations WHERE status='appealed' AND appealed_at<clock_timestamp()-$1*interval '1 millisecond' ORDER BY appealed_at LIMIT 20 FOR UPDATE SKIP LOCKED",
    [citationRules.judgeWindowMs]);
  for(const row of rows) {
    const e=row.evidence, ref=e.complaint??e.company??e.property;
    const table=e.complaint?'police_complaints':e.company?'companies':'properties';
    const stands=ref!==undefined&&Boolean((await client.query(`SELECT 1 FROM ${table} WHERE id::text=$1`,[String(ref)])).rowCount);
    await settleAppeal(client,Number(row.id),stands?'upheld':'cancelled',null,
      stands?'Süre içinde hâkim incelemedi; sunucu kayıtlı kanıtı geçerli buldu.':'Süre içinde hâkim incelemedi; kayıtlı kanıt artık bulunmadığı için ceza iptal edildi.');
  }
}
async function appealsFor(client:Db,character:string) {
  if(!await hasAuthority(client,character,'judge')) return null;
  const {rows}=await client.query<{id:number;kind:ViolationKind;fine:number;appeal:string;evidence:unknown;officer:string;target:string;appealedAt:string}>(
    `SELECT p.id::int AS id,p.kind,p.fine_minor AS fine,p.appeal,p.evidence,o.name AS officer,t.name AS target,p.appealed_at AS "appealedAt"
     FROM police_citations p JOIN characters o ON o.id=p.officer_id JOIN characters t ON t.id=p.target_id
     WHERE p.status='appealed' AND $1 NOT IN (p.officer_id,p.target_id) ORDER BY p.appealed_at LIMIT 20`,[character]);
  return rows.map(row=>({...row,name:violations[row.kind].name}));
}
export async function policeState(client:Db,character:string) {
  const duty=await onDuty(client,character), slot=slotNow();
  const {rows:taken}=await client.query<{id:string}>('SELECT id FROM police_incidents WHERE id LIKE ANY($1)',[hoods().map(hood=>`${hood}:${slot}:%`)]);
  const busy=new Set(taken.map(row=>row.id));
  const {rows:[mine]}=await client.query<{id:string;task:MiniTask}>('SELECT id,task FROM police_incidents WHERE officer_id=$1 AND solved_at IS NULL',[character]);
  const open=mine&&parse(mine.id)?{...parse(mine.id)!,name:incidentKinds[parse(mine.id)!.kind].name,mini:mine.task.view}:null;
  const reviewer=await hasAuthority(client,character,'review');
  const {rows:reports}=reviewer?await client.query<{id:string;kind:IncidentKind;report:string;officer:string;solvedAt:string}>(
    `SELECT i.id,i.kind,i.report,c.name AS officer,i.solved_at AS "solvedAt" FROM police_incidents i JOIN characters c ON c.id=i.officer_id
     WHERE i.solved_at IS NOT NULL AND i.reviewed_at IS NULL AND i.officer_id<>$1 ORDER BY i.solved_at LIMIT 20`,[character]):{rows:[]};
  const {rows:lost}=await client.query<{id:number;item:string;owner:string}>('SELECT id::int AS id,item,owner FROM police_lost_items WHERE returned_at IS NULL ORDER BY id LIMIT 20');
  const {rows:mineDone}=await client.query<{id:string;kind:IncidentKind;review:string|null}>(
    'SELECT id,kind,review FROM police_incidents WHERE officer_id=$1 AND solved_at IS NOT NULL ORDER BY solved_at DESC LIMIT 5',[character]);
  return {
    onDuty:duty,reviewer,open,
    incidents:duty?hoods().flatMap(hood=>incidentsOf(hood,slot)).filter(item=>!busy.has(item.id)).map(item=>({...item,name:incidentKinds[item.kind].name,how:incidentKinds[item.kind].how})):[],
    reports:reports.map(row=>({...row,name:incidentKinds[row.kind].name})),lost,
    history:mineDone.map(row=>({...row,name:incidentKinds[row.kind].name})),
    citations:await citationsOf(client,character),appeals:await appealsFor(client,character),detainedUntil:await detainedUntil(client,character),
    nearby:duty?await nearbyOf(client,character):[],
    complainable:await complainableOf(client,character),
    nextSlotAt:new Date((slot+1)*policeRules.slotMinutes*60000).toISOString(),
  };
}

async function addXp(client:Db,character:string,xp:number) {
  await client.query(`INSERT INTO profession_progress(character_id,profession,xp,tasks) VALUES ($1,'police',$2,0)
    ON CONFLICT (character_id,profession) DO UPDATE SET xp=profession_progress.xp+$2`,[character,xp]);
}

/** Until when a character is held at the station, if at all. */
export async function detainedUntil(client:Db,character:string) {
  const {rows:[row]}=await client.query<{until:string}>(
    "SELECT max(detained_until) AS until FROM police_citations WHERE target_id=$1 AND detained_until>clock_timestamp() AND status<>'cancelled'",[character]);
  return row?.until??null;
}
/** The evidence for a violation, read from the server's own records; undefined when there is none. */
async function evidenceOf(client:Db,target:string,kind:ViolationKind,officer?:string):Promise<Record<string,unknown>|undefined> {
  if(kind==='business') {
    const {rows:[company]}=await client.query<{id:string;name:string;licensed:boolean;due:string}>(
      `SELECT c.id,c.name,EXISTS(SELECT 1 FROM company_licences l WHERE l.company_id=c.id AND l.licence=c.sector) AS licensed,c.corporate_tax_due_minor AS due
       FROM companies c WHERE c.owner_id=$1 AND c.closed_at IS NULL AND (NOT EXISTS(SELECT 1 FROM company_licences l WHERE l.company_id=c.id AND l.licence=c.sector) OR c.corporate_tax_due_minor>0) LIMIT 1`,[target]);
    if(company) return {company:company.id,name:company.name,licensed:company.licensed,taxDueMinor:Number(company.due)};
    const {rows:[home]}=await client.query<{id:string;due:string}>('SELECT id,tax_arrears_minor AS due FROM properties WHERE owner_id=$1 AND tax_arrears_minor>0 LIMIT 1',[target]);
    return home?{property:home.id,taxArrearsMinor:Number(home.due)}:undefined;
  }
  if(kind==='disorder') {
    const {rows:[complaint]}=await client.query<{id:string;messages:number}>(
      // An officer never fines on a complaint of their own.
      "SELECT id,messages FROM police_complaints WHERE target_id=$1 AND used_at IS NULL AND created_at>clock_timestamp()-interval '1 day' AND victim_id IS DISTINCT FROM $2 ORDER BY created_at LIMIT 1",[target,officer??null]);
    return complaint?{complaint:Number(complaint.id),messages:complaint.messages}:undefined;
  }
  const here=await positionOf(client,target);
  const lot=isOutdoor(here.zone)?lotsOf(here.zone as HoodZone).find(item=>Math.abs(here.x-item.x)<=item.w/2&&Math.abs(here.z-item.z)<=item.d/2):undefined;
  if(!lot) return undefined;
  const {rows:[owned]}=await client.query<{owner:string}>('SELECT owner_id AS owner FROM properties WHERE id=$1 AND owner_id IS NOT NULL AND owner_id<>$2 AND tenant_id IS DISTINCT FROM $2',[lot.id,target]);
  return owned?{property:lot.id,x:here.x,z:here.z}:undefined;
}
/** Takes what the wallet holds now, up to what is still owed. */
async function collect(client:PoolClient,citation:number,target:string,owed:number) {
  const {rows:[row]}=await client.query<{balance:number}>('SELECT balance_minor AS balance FROM life_state WHERE character_id=$1 FOR UPDATE',[target]);
  const paid=Math.min(owed,row?.balance??0);
  if(paid>0) {
    await client.query('UPDATE life_state SET balance_minor=balance_minor-$2 WHERE character_id=$1',[target,paid]);
    await transfer(client,'treasury','wallet:'+target,paid,'police_fine');
    await client.query('UPDATE police_citations SET paid_minor=paid_minor+$2 WHERE id=$1',[citation,paid]);
  }
  return paid;
}

export async function policeAction(client:PoolClient,character:string,command:PoliceCommand) {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['police:'+character]);
  if(command.kind==='complain') {
    if(command.target===character) throw new Refused('COMPLAINT_SELF');
    const messages=heardFrom(character,command.target);
    if(messages<citationRules.complaintMessages) throw new Refused('COMPLAINT_EVIDENCE');
    const {rowCount}=await client.query('INSERT INTO police_complaints(victim_id,target_id,messages) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[character,command.target,messages]);
    if(!rowCount) throw new Refused('COMPLAINT_OPEN');
    return;
  }
  if(command.kind==='appeal') {
    const text=command.text.trim();
    if(text.length<citationRules.appeal.min||text.length>citationRules.appeal.max) throw new Refused('APPEAL_LENGTH');
    const {rowCount}=await client.query(`UPDATE police_citations SET status='appealed',appeal=$3,appealed_at=clock_timestamp()
      WHERE id=$1 AND target_id=$2 AND status='active' AND created_at>clock_timestamp()-$4*interval '1 millisecond'`,[command.citation,character,text,citationRules.appealWindowMs]);
    if(!rowCount) throw new Refused('APPEAL_CLOSED');
    return;
  }
  if(command.kind==='decide') {
    const text=command.text.trim();
    if(command.verdict!=='upheld'&&command.verdict!=='cancelled') throw new Refused('VERDICT_UNKNOWN');
    if(!await hasAuthority(client,character,'judge')) throw new Refused('JUDGE_ONLY');
    if(text.length<citationRules.decision.min||text.length>citationRules.decision.max) throw new Refused('DECISION_LENGTH');
    const {rowCount}=await client.query("SELECT 1 FROM police_citations WHERE id=$1 AND $2 IN (officer_id,target_id)",[command.citation,character]);
    if(rowCount) throw new Refused('JUDGE_INVOLVED');
    if(!await settleAppeal(client,command.citation,command.verdict,character,text)) throw new Refused('APPEAL_MISSING');
    return;
  }
  if(command.kind==='pay_fine') {
    const {rows:[row]}=await client.query<{owed:number}>("SELECT fine_minor-paid_minor AS owed FROM police_citations WHERE id=$1 AND target_id=$2 AND status IN ('active','upheld') FOR UPDATE",[command.citation,character]);
    if(!row||row.owed<=0) throw new Refused('FINE_MISSING');
    if(!await collect(client,command.citation,character,row.owed)) throw new Refused('INSUFFICIENT_FUNDS');
    return;
  }
  if(command.kind==='cite') {
    const rule=violations[command.violation];
    if(!rule) throw new Refused('VIOLATION_UNKNOWN');
    if(command.target===character) throw new Refused('CITE_SELF');
    if(!await onDuty(client,character)) throw new Refused('POLICE_OFF_DUTY');
    if(!await hasAuthority(client,character,'fine')) throw new Refused('POLICE_RANK');
    if(command.detain&&(!rule.detain||!await hasAuthority(client,character,'arrest'))) throw new Refused('DETAIN_RANK');
    if(command.violation!=='business') {
      const [me,them]=[await positionOf(client,character),await positionOf(client,command.target)];
      if(me.zone!==them.zone||distance(me,them)>citationRules.reach) throw new Refused('TARGET_FAR');
    }
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['citation:'+command.target]);
    const repeat=await client.query("SELECT 1 FROM police_citations WHERE target_id=$1 AND kind=$2 AND status<>'cancelled' AND created_at>clock_timestamp()-$3*interval '1 millisecond'",
      [command.target,command.violation,citationRules.repeatMs]);
    if(repeat.rowCount) throw new Refused('CITE_REPEAT');
    const evidence=await evidenceOf(client,command.target,command.violation,character);
    if(!evidence) throw new Refused('EVIDENCE_MISSING');
    if(command.violation==='disorder') await client.query('UPDATE police_complaints SET used_at=clock_timestamp() WHERE id=$1',[evidence.complaint]);
    const {rows:[made]}=await client.query<{id:string}>(
      `INSERT INTO police_citations(kind,target_id,officer_id,evidence,fine_minor,detained_until) VALUES ($1,$2,$3,$4,$5,
        CASE WHEN $6 THEN clock_timestamp()+$7*interval '1 millisecond' END) RETURNING id`,
      [command.violation,command.target,character,evidence,rule.fineMinor,Boolean(command.detain),citationRules.detainMs]);
    await collect(client,Number(made.id),command.target,rule.fineMinor);
    return;
  }
  if(command.kind==='review') {
    if(command.verdict!=='approved'&&command.verdict!=='returned') throw new Refused('VERDICT_UNKNOWN');
    if(!await hasAuthority(client,character,'review')) throw new Refused('POLICE_RANK');
    const {rowCount}=await client.query(`UPDATE police_incidents SET reviewed_by=$2,reviewed_at=clock_timestamp(),review=$3
      WHERE id=$1 AND solved_at IS NOT NULL AND reviewed_at IS NULL AND officer_id<>$2`,[command.incident,character,command.verdict]);
    if(!rowCount) throw new Refused('REPORT_MISSING');
    await addXp(client,character,policeRules.reviewXp);
    return;
  }
  if(!await onDuty(client,character)) throw new Refused('POLICE_OFF_DUTY');
  const here=await positionOf(client,character);
  if(command.kind==='return_lost') {
    if(here.zone!=='w_station') throw new Refused('WRONG_PLACE');
    const {rowCount}=await client.query('UPDATE police_lost_items SET returned_by=$2,returned_at=clock_timestamp() WHERE id=$1 AND returned_at IS NULL',[command.item,character]);
    if(!rowCount) throw new Refused('LOST_MISSING');
    await addXp(client,character,Math.round(policeRules.xp/2));
    return;
  }
  const item=parse(command.incident);
  if(!item) throw new Refused('INCIDENT_MISSING');
  if(command.kind==='claim') {
    if(!near(here,item)) throw new Refused('WRONG_PLACE');
    const task=makeMini(incidentKinds[item.kind].mini);
    const {rowCount}=await client.query(`INSERT INTO police_incidents(id,kind,hood,spot,officer_id,task) SELECT $1,$2,$3,$4,$5,$6
      WHERE NOT EXISTS(SELECT 1 FROM police_incidents WHERE officer_id=$5 AND solved_at IS NULL) ON CONFLICT (id) DO NOTHING`,
      [item.id,item.kind,item.hood,item.spot,character,task]);
    if(!rowCount) throw new Refused('INCIDENT_TAKEN');
    return;
  }
  const report=command.report.trim();
  if(report.length<policeRules.report.min||report.length>policeRules.report.max) throw new Refused('REPORT_LENGTH');
  const {rows:[open]}=await client.query<{task:MiniTask;ms:number}>(
    'SELECT task,extract(epoch FROM clock_timestamp()-claimed_at)::float8*1000 AS ms FROM police_incidents WHERE id=$1 AND officer_id=$2 AND solved_at IS NULL',[item.id,character]);
  if(!open) throw new Refused('INCIDENT_MISSING');
  if(!near(here,item)) throw new Refused('WRONG_PLACE');
  if(open.ms<open.task.minMs||!solves(open.task,command.answer)) throw new Refused('MINI_WRONG');
  await client.query('UPDATE police_incidents SET solved_at=clock_timestamp(),report=$2,xp_awarded=$3 WHERE id=$1',[item.id,report,policeRules.xp]);
  if(item.kind==='lost') {
    const h=hash(item.id+':lost');
    await client.query('INSERT INTO police_lost_items(incident_id,item,owner) VALUES ($1,$2,$3)',
      [item.id,policeRules.lostItems[h%policeRules.lostItems.length],policeRules.owners[(h>>>8)%policeRules.owners.length]]);
  }
  await addXp(client,character,policeRules.xp);
  await creditShift(client,character);
}

export function registerPolice(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function handle(request:FastifyRequest,command?:PoliceCommand) {
    const user=await identity(request);
    if(!user) return {status:401,body:{code:'SIGN_IN'}};
    return transaction(db,async client=>{
      const {rows:[character]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
      if(!character) return {status:404,body:{code:'CHARACTER_REQUIRED'}};
      await decideOverdue(client);
      if(command) {
        await client.query('SAVEPOINT police');
        try {await policeAction(client,character.id,command);}
        catch(error) {
          if(!(error instanceof Refused)) throw error;
          await client.query('ROLLBACK TO SAVEPOINT police');
          return {status:409,body:{code:error.message,...await policeState(client,character.id)}};
        }
      }
      return {status:200,body:await policeState(client,character.id)};
    });
  }
  const schema={type:'object',required:['kind'],properties:{
    kind:{enum:['claim','solve','review','return_lost','complain','cite','pay_fine','appeal','decide']},text:{type:'string',maxLength:500},target:{type:'string',format:'uuid'},violation:{enum:Object.keys(violations)},detain:{type:'boolean'},citation:{type:'integer',minimum:1},incident:{type:'string',maxLength:80},item:{type:'integer',minimum:1},
    answer:{type:'array',maxItems:40,items:{type:'integer',minimum:-1,maximum:100}},report:{type:'string',maxLength:policeRules.report.max+40},verdict:{enum:['approved','returned','upheld','cancelled']},
  },additionalProperties:false};
  api.get('/police',async(request,reply)=>{const result=await handle(request);return reply.code(result.status).send(result.body);});
  api.post<{Body:PoliceCommand}>('/police/action',{schema:{body:schema}},async(request,reply)=>{const result=await handle(request,request.body);return reply.code(result.status).send(result.body);});
}
