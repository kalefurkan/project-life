import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {ageRequirements,country,decisions,deputyOf,districtOfRow,districts,governmentElectionFor,municipalProjectKinds,stateInstitutions,offices,type Office,type Power} from '@life/game-config';
import type {GovernmentCommand,GovernmentDecision,GovernmentState,MunicipalImprovement,MunicipalProjectProposal} from '@life/shared';
import {hoodIds,isOutdoor,isPublicFacility,municipalSite,publicFacilitySite,specOf} from '@life/world-system';
import {ageOf} from './age.ts';
import {Refused} from './finance.ts';
import {actMunicipalBudget,allocationSchema,municipalBudgetState} from './municipal-budgets.ts';
import {actMunicipalDelivery,municipalDeliverySchema} from './municipal-delivery.ts';
import {actMunicipalStaff,municipalStaffState} from './municipal-staff.ts';
import {actPublicRecord,publicAdministrationSchema,publicAdministrationState} from './public-administration.ts';
import {treasuryState} from './fiscal.ts';
import {transaction} from './transaction.ts';

type Db=Pick<PoolClient,'query'>;
/** Every office: the fixed ones and a headman for each neighbourhood. */
export const allOffices:Office[]=[...offices,...hoodIds.map(id=>({id:`headman_${id}`,title:`${specOf[id].name} Muhtarı`,institution:'headman' as const,level:'neighbourhood' as const,area:id,powers:[] as Power[]}))];
const publicOffices=allOffices.map(office=>({
  id:office.id,institution:office.institution,level:office.level,area:office.institution==='headman'&&isOutdoor(office.area)
    ?districtOfRow(specOf[office.area].row).id:office.area,
}));
const officeOf=new Map(allOffices.map(item=>[item.id,item]));

/** Lets open decisions run out; a decision past its time without every yes is expired. */
async function expire(client:Db) {
  await client.query("UPDATE government_decisions SET status='expired',decided_at=clock_timestamp() WHERE status='open' AND expires_at<clock_timestamp()");
}
async function holderOf(client:Db,officeId:string) {
  const {rows:[row]}=await client.query<{id:string}>('SELECT character_id AS id FROM government_offices WHERE office_id=$1 AND character_id IS NOT NULL',[officeId]);
  return row?.id;
}
async function officesOf(client:Db,character:string) {
  return (await client.query<{id:string}>('SELECT office_id AS id FROM government_offices WHERE character_id=$1',[character])).rows.map(row=>row.id);
}

/** Puts a passed decision into effect; the value was checked against its bounds when it was proposed. */
async function apply(client:Db,power:Power,value:number) {
  if(power==='npc_share') await client.query('UPDATE supply_settings SET npc_share=$1,updated_at=clock_timestamp()',[value/100]);
}

async function act(client:PoolClient,character:string,body:GovernmentCommand) {
  await expire(client);
  const mine=await officesOf(client,character);
  switch(body.kind) {
  case 'create_public_record':
  case 'vote_public_record':
  case 'complete_public_record':
  case 'discuss_public_record':
    return actPublicRecord(client,character,mine,body,publicOffices,appoint);
  case 'open_municipal_vacancy':
  case 'apply_municipal_vacancy':
  case 'hire_municipal_worker':
  case 'end_municipal_vacancy':
  case 'start_municipal_shift':
  case 'finish_municipal_shift':
    return actMunicipalStaff(client,character,body);
  case 'start_municipal_work':
  case 'finish_municipal_work':
  case 'accept_municipal_delivery':
    return actMunicipalDelivery(client,character,body);
  case 'publish_municipal_tender':
  case 'request_municipal_allocation':
  case 'decide_municipal_allocation':
    return actMunicipalBudget(client,character,body);
  case 'propose_municipal_project': {
    if(!isOutdoor(body.hood)) throw new Refused('PROJECT_WRONG_DISTRICT');
    const district=districtOfRow(specOf[body.hood].row);
    if(isPublicFacility(body.project)&&!publicFacilitySite(body.hood,body.project)) throw new Refused('PUBLIC_FACILITY_SITE');
    const mayor=await client.query("SELECT 1 FROM government_offices WHERE office_id=$1 AND character_id=$2 FOR SHARE",
      [`mayor_${district.id}`,character]);
    if(!mayor.rowCount) throw new Refused('PROJECT_WRONG_DISTRICT');
    if(body.project==='new_road'||body.project==='new_park') {
      if(!municipalSite(body.hood,body.project)) throw new Refused('MUNICIPAL_NEW_SITE_UNAVAILABLE');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`municipal-site:${body.hood}:${body.project}`]);
      const existing=await client.query(`
        SELECT 1 FROM municipal_project_proposals p LEFT JOIN municipal_allocations a ON a.proposal_id=p.id AND a.status='approved'
        LEFT JOIN tenders t ON t.municipal_allocation_id=a.id
        WHERE p.hood=$1 AND p.kind=$2 AND p.status<>'returned' AND coalesce(t.status,'open') NOT IN ('void','failed')`,
      [body.hood,body.project]);
      if(existing.rowCount) throw new Refused('PROJECT_ALREADY_SUBMITTED');
    }
    const proposed=await client.query(`
      INSERT INTO municipal_project_proposals(district_id,hood,kind,proposer_id)
      VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,[district.id,body.hood,body.project,character]);
    if(!proposed.rowCount) throw new Refused('PROJECT_ALREADY_SUBMITTED');
    return;
  }
  case 'review_municipal_project': {
    const {rows:[proposal]}=await client.query<{district_id:string;status:string}>(`
      SELECT district_id,status FROM municipal_project_proposals WHERE id=$1 FOR UPDATE`,[body.proposalId]);
    if(!proposal||proposal.status!=='submitted') throw new Refused('PROJECT_REVIEW_CLOSED');
    const reviewer=await client.query("SELECT 1 FROM government_offices WHERE office_id=$1 AND character_id=$2 FOR SHARE",
      [`kaymakam_${proposal.district_id}`,character]);
    if(!reviewer.rowCount) throw new Refused('PROJECT_REVIEW_PERMISSION');
    await client.query(`
      UPDATE municipal_project_proposals SET status=$2,reviewed_by=$3,reviewed_at=clock_timestamp() WHERE id=$1`,
    [body.proposalId,body.approve?'reviewed':'returned',character]);
    return;
  }
  case 'resign': {
    if(!mine.length) throw new Refused('OFFICE_NONE');
    await client.query('DELETE FROM government_offices WHERE character_id=$1',[character]);
    return;
  }
  case 'propose': {
    const rule=decisions[body.power as Power];
    if(!rule) throw new Refused('POWER_UNKNOWN');
    const office=mine.map(id=>officeOf.get(id)!).find(item=>item?.powers.includes(body.power as Power));
    if(!office) throw new Refused('POWER_NOT_HELD');
    if(!Number.isInteger(body.value)||body.value<rule.min||body.value>rule.max) throw new Refused('POWER_BOUNDS');
    const {rows:[open]}=await client.query('SELECT 1 FROM government_decisions WHERE power=$1 AND status=$2',[body.power,'open']);
    if(open) throw new Refused('DECISION_OPEN');
    await client.query(`INSERT INTO government_decisions(power,value,proposer_office,proposer_id,expires_at) VALUES ($1,$2,$3,$4,clock_timestamp()+make_interval(hours=>$5))`,
      [body.power,body.value,office.id,character,rule.hours]);
    return;
  }
  case 'vote': {
    const {rows:[decision]}=await client.query<{power:Power;value:string;status:string}>('SELECT power,value,status FROM government_decisions WHERE id=$1 FOR UPDATE',[body.decisionId]);
    if(!decision) throw new Refused('DECISION_UNKNOWN');
    if(decision.status!=='open') throw new Refused('DECISION_CLOSED');
    const rule=decisions[decision.power];
    const seat=rule.approvers.find(id=>mine.includes(id));
    if(!seat) throw new Refused('VOTE_NOT_ALLOWED');
    const {rowCount}=await client.query('INSERT INTO government_votes(decision_id,office_id,character_id,approve) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',[body.decisionId,seat,character,body.approve]);
    if(!rowCount) throw new Refused('VOTE_CAST');
    if(!body.approve) {await client.query("UPDATE government_decisions SET status='rejected',decided_at=clock_timestamp() WHERE id=$1",[body.decisionId]);return;}
    const {rows:[{n}]}=await client.query<{n:number}>('SELECT count(*)::int AS n FROM government_votes WHERE decision_id=$1 AND approve',[body.decisionId]);
    if(n===rule.approvers.length) {
      await client.query("UPDATE government_decisions SET status='passed',decided_at=clock_timestamp() WHERE id=$1",[body.decisionId]);
      await apply(client,decision.power,Number(decision.value));
    }
    return;
  }
  }
}

export async function governmentState(client:Db,character:string|null):Promise<GovernmentState> {
  await expire(client);
  const {rows:held}=await client.query<{office:string;name:string;since:Date}>(
    'SELECT g.office_id AS office,c.name,g.appointed_at AS since FROM government_offices g JOIN characters c ON c.id=g.character_id');
  const byOffice=new Map(held.map(row=>[row.office,row]));
  const {rows:list}=await client.query<{id:string;power:Power;value:string;proposer:string;status:GovernmentDecision['status'];createdAt:Date;expiresAt:Date}>(
    `SELECT d.id,d.power,d.value,c.name AS proposer,d.status,d.created_at AS "createdAt",d.expires_at AS "expiresAt"
     FROM government_decisions d JOIN characters c ON c.id=d.proposer_id ORDER BY d.status='open' DESC,d.created_at DESC LIMIT 8`);
  const {rows:votes}=list.length?await client.query<{decision:string;office:string;approve:boolean}>(
    'SELECT decision_id AS decision,office_id AS office,approve FROM government_votes WHERE decision_id=ANY($1::uuid[])',[list.map(item=>item.id)]):{rows:[]};
  const {rows:councilMemberships}=character?await client.query<{districtId:string;termEndsAt:Date}>(`
    SELECT district_id AS "districtId",term_ends_at AS "termEndsAt" FROM municipal_council_members
    WHERE character_id=$1 AND term_ends_at>clock_timestamp()`,[character]):{rows:[]};
  const {rows:municipalProjects}=await client.query<MunicipalProjectProposal>(`
    SELECT p.id,p.district_id AS "districtId",p.hood,p.kind,author.name AS proposer,p.status,reviewer.name AS reviewer
    FROM municipal_project_proposals p JOIN characters author ON author.id=p.proposer_id
    LEFT JOIN characters reviewer ON reviewer.id=p.reviewed_by
    ORDER BY (p.status='submitted' AND EXISTS(
      SELECT 1 FROM government_offices g WHERE g.character_id=$1 AND g.office_id='kaymakam_'||p.district_id
    )) DESC,p.status='submitted' DESC,p.created_at DESC,p.id LIMIT 40`,[character]);
  const current=character?await officesOf(client,character):[];
  return {country:country.name,provinces:country.provinces,municipalProjects,
    ...await publicAdministrationState(client,character,current),vacancies:await municipalStaffState(client,character),...await municipalBudgetState(client,character),councilMemberships:councilMemberships.map(row=>({
    districtId:row.districtId,termEndsAt:row.termEndsAt.toISOString(),
  })),
    districts:districts.map(d=>({id:d.id,name:d.name,municipality:d.municipality,hoods:hoodIds.filter(id=>districtOfRow(specOf[id].row).id===d.id).map(id=>({id,name:specOf[id].name}))})),
    offices:allOffices.map(o=>{const h=byOffice.get(o.id);return {id:o.id,title:o.title,institution:o.institution,institutionName:stateInstitutions[o.institution].name,level:o.level,area:o.area,selection:governmentElectionFor(o.id)?'elected':'appointed',
      holder:h?{name:h.name,since:new Date(h.since).toISOString()}:null,deputy:deputyOf(o.id),powers:o.powers};}),
    mine:current,
    decisions:list.map(d=>({id:d.id,power:d.power,name:decisions[d.power]?.name??d.power,value:Number(d.value),proposer:d.proposer,status:d.status,
      createdAt:new Date(d.createdAt).toISOString(),expiresAt:new Date(d.expiresAt).toISOString(),
      votes:decisions[d.power].approvers.map(office=>{const v=votes.find(row=>row.decision===d.id&&row.office===office);
        return {office,title:officeOf.get(office)!.title,approve:v?v.approve:null,npc:!byOffice.has(office)};})}))};
}

/** Manager appointment until §22 elections: by exact character name, or empty to hand the office back to the NPC deputy. */
export async function appoint(client:Db,officeId:string,name:string|null,by:string) {
  if(!officeOf.has(officeId)) throw new Refused('OFFICE_UNKNOWN');
  const election=governmentElectionFor(officeId);
  if(election) {
    const results=election+'_election_results';
    await client.query('LOCK TABLE government_offices IN SHARE ROW EXCLUSIVE MODE');
    const elected=await client.query(`
      SELECT 1 FROM ${results} WHERE office_id=$1 AND term_ends_at>clock_timestamp() LIMIT 1`,[officeId]);
    if(elected.rowCount) throw new Refused('OFFICE_ELECTED_TERM');
  }
  if(name===null) {await client.query('DELETE FROM government_offices WHERE office_id=$1',[officeId]);return;}
  const {rows:[c]}=await client.query<{id:string;age:number}>(`SELECT id,${ageOf('')} AS age FROM characters WHERE name=$1`,[name]);
  if(!c) throw new Refused('CHARACTER_UNKNOWN');
  if(c.age<ageRequirements.politicalParticipation) throw new Refused('TOO_YOUNG');
  const now=await holderOf(client,officeId);
  if(now===c.id) return;
  if((await officesOf(client,c.id)).length) throw new Refused('OFFICE_HELD');
  await client.query(`INSERT INTO government_offices(office_id,character_id,appointed_by) VALUES ($1,$2,$3)
    ON CONFLICT (office_id) DO UPDATE SET character_id=EXCLUDED.character_id,appointed_at=clock_timestamp(),appointed_by=EXCLUDED.appointed_by,elected_at=NULL`,[officeId,c.id,by]);
}

const schema={oneOf:[
  ...allocationSchema,
  ...publicAdministrationSchema,
  municipalDeliverySchema,
  {type:'object',additionalProperties:false,required:['kind','project','hood'],
    properties:{kind:{const:'propose_municipal_project'},project:{enum:Object.keys(municipalProjectKinds)},hood:{enum:hoodIds}}},
  {type:'object',additionalProperties:false,required:['kind','proposalId','approve'],
    properties:{kind:{const:'review_municipal_project'},proposalId:{type:'string',format:'uuid'},approve:{type:'boolean'}}},

  {type:'object',additionalProperties:false,required:['kind','power','value'],properties:{kind:{const:'propose'},power:{enum:Object.keys(decisions)},value:{type:'integer',minimum:0,maximum:1000}}},
  {type:'object',additionalProperties:false,required:['kind','decisionId','approve'],properties:{kind:{const:'vote'},decisionId:{type:'string',format:'uuid'},approve:{type:'boolean'}}},
  {type:'object',additionalProperties:false,required:['kind'],properties:{kind:{const:'resign'}}},
]};

export function registerGovernment(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return null;
    const {rows:[c]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    return c?.id??null;
  }
  api.get<{Querystring:{hood:string}}>('/government/improvements',{
    schema:{querystring:{type:'object',required:['hood'],properties:{hood:{enum:hoodIds}}}},
  },async(request)=>{
    const {rows}=await db.query<{kind:MunicipalImprovement}>(`
      SELECT DISTINCT p.kind FROM municipal_project_proposals p
      JOIN municipal_allocations a ON a.proposal_id=p.id
      JOIN tenders t ON t.municipal_allocation_id=a.id
      WHERE p.hood=$1 AND t.kind='municipal' AND t.status='delivered'
      ORDER BY p.kind`,[request.query.hood]);
    return rows.map(row=>row.kind);
  });
  api.get('/government/treasury',()=>treasuryState(db));
  api.get('/government',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const id=await who(request);
    return transaction(db,client=>governmentState(client,id));
  });
  api.post<{Body:GovernmentCommand}>('/government/action',{schema:{body:schema}},async(request,reply)=>{
    const id=await who(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    try {return await transaction(db,async client=>{await act(client,id,request.body);return governmentState(client,id);});}
    catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
  });
}
