import type {PoolClient} from 'pg';
import {ageRequirements,cabinetOffices,districts,gameDayIndex,fiscalRules,localFiscalRules,ministryDutyLimit,ministryDutyTargets,municipalJobs,publicActions,type FiscalKind,type PublicAction} from '@life/game-config';
import type {GovernmentOffice,PublicAdministrationCommand,PublicRecord} from '@life/shared';
import {ageSql} from './age.ts';
import {recordFiscalRate,reserveNationalTender} from './fiscal.ts';
import {Refused} from './finance.ts';
import {districtCommitments,lockOffice} from './municipal-staff.ts';

type Db=Pick<PoolClient,'query'>;
type Create=Extract<PublicAdministrationCommand,{kind:'create_public_record'}>;
type RecordCommand=Create|Extract<PublicAdministrationCommand,{kind:'vote_public_record'|'complete_public_record'|'discuss_public_record'}>;
type Appoint=(client:Db,office:string,name:string|null,by:string)=>Promise<void>;

const ids=districts.map(item=>item.id);
const ministries=cabinetOffices.map(item=>item.id);
const chamber=['deputy_1','deputy_2','deputy_3','deputy_4','deputy_5','deputy_6','deputy_7'];
const parliament={seats:chamber,quorum:4};
const approvals=(...seats:string[])=>({seats,quorum:seats.length});
const district={enum:ids}, uuid={type:'string',format:'uuid'};
const note={type:'string',minLength:3,maxLength:500};
export const publicAdministrationSchema=[
  {kind:'create_public_record',fields:{action:{enum:Object.keys(publicActions)},scope:{type:'string',maxLength:36},
    target:{type:'string',maxLength:36},title:{type:'string',minLength:3,maxLength:80},detail:note,
    value:{type:'integer',minimum:0,maximum:100000000}}},
  {kind:'vote_public_record',fields:{id:uuid,approve:{type:'boolean'}}},
  {kind:'complete_public_record',fields:{id:uuid,outcome:note}},
  {kind:'discuss_public_record',fields:{id:uuid,text:note}},
  {kind:'open_municipal_vacancy',fields:{district,role:{enum:Object.keys(municipalJobs)},shifts:{type:'integer',minimum:1,maximum:20}}},
  {kind:'hire_municipal_worker',fields:{id:uuid,candidateId:uuid}},
  ...['apply_municipal_vacancy','end_municipal_vacancy','start_municipal_shift','finish_municipal_shift'].map(kind=>({kind,fields:{id:uuid}})),
].map(({kind,fields})=>({type:'object',additionalProperties:false,required:['kind',...Object.keys(fields)],
  properties:{kind:{const:kind},...fields}}));

function voting(action:string) {
  switch(action) {
    case 'tax_law': return {seats:[...chamber,'minister_finance'],quorum:5};
    case 'local_tax': return {seats:[],quorum:3};
    case 'district_budget': case 'provincial_budget': return approvals('minister_finance');
    case 'ministry_budget': return approvals('president','speaker');
    case 'ministry_policy': return approvals('president');
    case 'presidential_direction': return approvals('speaker','minister_finance');
    case 'bill': case 'cabinet': case 'investment': case 'national_budget': return parliament;
    default: return undefined;
  }
}

function authorOffice(body:Create,mine:string[]) {
  const districtId=ids.find(id=>id===body.scope);
  const cabinet=ministries.includes(body.scope);
  let office:string|undefined;
  switch(body.action) {
    case 'service': case 'local_tax': if(districtId) office=`mayor_${districtId}`;break;
    case 'district_coordination': case 'district_inspection': case 'district_administration':
      if(districtId) office=`kaymakam_${districtId}`;break;
    case 'district_budget': if(districtId) office='governor';break;
    case 'project_audit': case 'provincial_coordination': case 'provincial_budget':
      if(body.scope==='cinar') office='governor';break;
    case 'ministry_budget': case 'ministry_policy': case 'ministry_duty':
      if(cabinet) office=body.scope;break;
    case 'cabinet': if(cabinet) office='president';break;
    case 'investment': if(districtId) office='president';break;
    case 'tax_law': case 'bill': if(body.scope==='national') office=mine.find(id=>chamber.includes(id));break;
    case 'national_budget': case 'presidential_direction': if(body.scope==='national') office='president';break;
  }
  if(!office||!mine.includes(office)) throw new Refused('PUBLIC_PERMISSION');
  return office;
}

function isBudget(action:string) {
  return ['district_budget','provincial_budget','ministry_budget','national_budget','investment'].includes(action);
}

async function targetOffice(client:Db,body:Create,offices:Pick<GovernmentOffice,'id'|'institution'|'area'|'level'>[]) {
  const target=offices.find(office=>office.id===body.target);
  switch(body.action) {
    case 'service': {
      const found=await client.query("SELECT 1 FROM municipal_vacancies WHERE id::text=$1 AND district_id=$2 AND state='active' FOR SHARE",[body.target,body.scope]);
      return Boolean(found.rowCount);
    }
    case 'project_audit': {
      const found=await client.query('SELECT 1 FROM municipal_project_proposals WHERE id::text=$1',[body.target]);
      return Boolean(found.rowCount);
    }
    case 'district_coordination': return target?.id===`mayor_${body.scope}`;
    case 'district_administration': case 'district_inspection':
      return target?.id===`mayor_${body.scope}`||target?.institution==='headman'&&target.area===body.scope;
    case 'provincial_coordination': return Boolean(target&&(target.institution==='district_governorship'||target.level==='province'&&target.id!=='governor'));
    case 'ministry_duty': return Boolean(target&&(target.id===body.scope||ministryDutyTargets[body.scope]?.includes(target.id)));
    case 'ministry_policy': return body.target==='duty_limit';
    case 'local_tax': return Object.hasOwn(localFiscalRules,body.target);
    case 'tax_law': return Object.hasOwn(fiscalRules,body.target);
    default: return body.target==='';
  }
}

async function voterOffice(client:Db,record:{action:string;scope:string;office_id:string},character:string|null,mine:string[],locked=false) {
  if(!character) return undefined;
  if(record.action==='local_tax') {
    // Council seats are tied to the current term, one vote per elected member.
    const member=await client.query(`
      SELECT 1 FROM municipal_council_members WHERE district_id=$1 AND character_id=$2 AND term_ends_at>clock_timestamp()`,
    [record.scope,character]);
    return member.rowCount?`council:${character}`:undefined;
  }
  const candidate=voting(record.action)?.seats.find(id=>mine.includes(id)&&id!==record.office_id);
  if(candidate&&locked) await lockOffice(client,candidate,character);
  return candidate;
}

async function completer(client:Db,record:{action:string;scope:string;target:string;office_id:string},character:string|null,mine:string[],locked=false) {
  if(!character) return false;
  if(record.action==='service') {
    const worker=await client.query(`
      SELECT 1 FROM municipal_vacancies WHERE id::text=$1 AND hired_id=$2 AND state IN ('active','completed')
      ${locked?'FOR SHARE':''}`,[record.target,character]);
    return Boolean(worker.rowCount);
  }
  const office=record.action==='ministry_policy'?record.scope:
    ['project_audit','district_inspection'].includes(record.action)?record.office_id:record.target;
  if(!mine.includes(office)) return false;
  if(locked) await lockOffice(client,office,character);
  return true;
}

async function applyBudget(client:Db,action:string,scope:string,value:number) {
  const {rows:limits}=await client.query<{scope:string;ceiling_minor:number}>(
    'SELECT scope,ceiling_minor FROM public_budget_limits ORDER BY scope FOR UPDATE');
  const {rows:districtBudgets}=await client.query<{district_id:string;ceiling_minor:number}>(
    'SELECT district_id,ceiling_minor FROM municipal_budgets ORDER BY district_id FOR UPDATE');
  const ceiling=(id:string)=>limits.find(limit=>limit.scope===id)!.ceiling_minor;
  const localTotal=districtBudgets.reduce((total,item)=>total+item.ceiling_minor,0);
  const ministryTotal=ministries.reduce((total,id)=>total+ceiling(id),0);
  let allowed=false;
  if(action==='national_budget') allowed=value>=ceiling('cinar')+ministryTotal;
  else if(action==='provincial_budget') allowed=value>=localTotal&&value+ministryTotal<=ceiling('national');
  else if(action==='ministry_budget') allowed=value+ministryTotal-ceiling(scope)+ceiling('cinar')<=ceiling('national');
  else {
    const current=districtBudgets.find(item=>item.district_id===scope)!.ceiling_minor;
    const next=action==='investment'?current+value:value;
    if(next<await districtCommitments(client,scope)||localTotal-current+next>ceiling('cinar')) {
      throw new Refused('PUBLIC_BUDGET_LIMIT');
    }
    await client.query('UPDATE municipal_budgets SET ceiling_minor=$2 WHERE district_id=$1',[scope,next]);
    return;
  }
  if(!allowed) throw new Refused('PUBLIC_BUDGET_LIMIT');
  await client.query('UPDATE public_budget_limits SET ceiling_minor=$2 WHERE scope=$1',[scope,value]);
  if(!await reserveNationalTender(client,0,gameDayIndex(Date.now()))) throw new Refused('PUBLIC_BUDGET_LIMIT');
}

export async function actPublicRecord(client:PoolClient,character:string,mine:string[],body:RecordCommand,
  offices:Pick<GovernmentOffice,'id'|'institution'|'area'|'level'>[],appoint:Appoint) {
  if(body.kind==='create_public_record') {
    const author=authorOffice(body,mine);
    await lockOffice(client,author,character);
    if(!await targetOffice(client,body,offices)) throw new Refused('PUBLIC_TARGET');
    const rate=body.action==='tax_law'?fiscalRules[body.target as FiscalKind]:undefined;
    const validValue=isBudget(body.action)?body.value>0:body.action==='local_tax'?body.value<=localFiscalRules[body.target as keyof typeof localFiscalRules]:
      rate?body.value>=rate.min&&body.value<=rate.max:
      body.action==='ministry_policy'?body.value>=ministryDutyLimit.min&&body.value<=ministryDutyLimit.max:body.value===0;
    if(body.action==='ministry_duty') {
      await client.query('SELECT scope FROM public_budget_limits WHERE scope=$1 FOR UPDATE',[body.scope]);
      const {rows:[{limit,count}]}=await client.query<{limit:number;count:number}>(`
        SELECT coalesce((SELECT value FROM public_administration WHERE action='ministry_policy' AND scope=$1
          AND status='completed' ORDER BY resolved_at DESC,id LIMIT 1),$2) AS limit,
          (SELECT count(*)::int FROM public_administration WHERE action='ministry_duty' AND scope=$1 AND status='assigned') AS count`,
      [body.scope,ministryDutyLimit.default]);
      if(count>=limit) throw new Refused('PUBLIC_DUTY_LIMIT');
    }
    if(!validValue||body.title.trim().length<3||body.detail.trim().length<3) throw new Refused('POWER_BOUNDS');
    if(body.action==='cabinet') {
      const {rows:[candidate]}=await client.query<{age:number;office_id:string|null}>(`
        SELECT ${ageSql} AS age,g.office_id FROM characters c LEFT JOIN government_offices g ON g.character_id=c.id
        WHERE c.name=$1`,[body.title.trim()]);
      if(!candidate) throw new Refused('CHARACTER_UNKNOWN');
      if(candidate.age<ageRequirements.politicalParticipation) throw new Refused('TOO_YOUNG');
      if(candidate.office_id) throw new Refused('OFFICE_HELD');
    }
    const rule=voting(body.action);
    await client.query(`
      INSERT INTO public_administration(action,scope,target,title,detail,value,author_id,office_id,status,expires_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,CASE WHEN $9='open' THEN clock_timestamp()+interval '7 days' END)`,
    [body.action,body.scope,body.target,body.title.trim(),body.detail.trim(),body.value,character,author,rule?'open':'assigned']);
    return;
  }

  const {rows:[record]}=await client.query<{
    action:PublicAction;scope:string;target:string;office_id:string;author_id:string;title:string;value:number;status:string;expired:boolean;
  }>(`SELECT *,expires_at<=clock_timestamp() AS expired FROM public_administration WHERE id=$1 FOR UPDATE`,[body.id]);
  if(!record) throw new Refused('PUBLIC_RECORD_CLOSED');
  if(body.kind==='discuss_public_record') {
    const deputy=mine.find(id=>chamber.includes(id));
    if(!deputy||record.action!=='national_budget') throw new Refused('PUBLIC_PERMISSION');
    if(record.status!=='open'||record.expired) throw new Refused('PUBLIC_RECORD_CLOSED');
    if(body.text.trim().length<3) throw new Refused('POWER_BOUNDS');
    await lockOffice(client,deputy,character);
    await client.query(`INSERT INTO public_budget_comments(record_id,character_id,comment) VALUES($1,$2,$3)
      ON CONFLICT(record_id,character_id) DO UPDATE SET comment=EXCLUDED.comment,updated_at=clock_timestamp()`,
    [body.id,character,body.text.trim()]);
    return;
  }
  if(body.kind==='complete_public_record') {
    if(record.status!=='assigned') throw new Refused('PUBLIC_RECORD_CLOSED');
    if(!await completer(client,record,character,mine,true)) throw new Refused('PUBLIC_PERMISSION');
    if(record.action==='ministry_policy') await client.query('SELECT scope FROM public_budget_limits WHERE scope=$1 FOR UPDATE',[record.scope]);
    if(body.outcome.trim().length<3) throw new Refused('POWER_BOUNDS');
    await client.query(`UPDATE public_administration SET status='completed',resolved_at=clock_timestamp(),
      resolved_by=$2,outcome=$3 WHERE id=$1`,[body.id,character,body.outcome.trim()]);
    return;
  }

  const rule=voting(record.action);
  if(record.status!=='open'||record.expired||!rule) throw new Refused('PUBLIC_RECORD_CLOSED');
  const seat=await voterOffice(client,record,character,mine,true);
  if(!seat||record.author_id===character) throw new Refused('PUBLIC_PERMISSION');
  const vote=await client.query(`
    INSERT INTO public_administration_votes(record_id,office_id,character_id,approve) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
  [body.id,seat,character,body.approve]);
  if(!vote.rowCount) throw new Refused('VOTE_CAST');
  const {rows:[count]}=await client.query<{yes:number;no:number;finance:boolean|null}>(`
    SELECT count(*) FILTER(WHERE approve)::int AS yes,count(*) FILTER(WHERE NOT approve)::int AS no,
           bool_or(approve) FILTER(WHERE office_id='minister_finance') AS finance
    FROM public_administration_votes WHERE record_id=$1`,[body.id]);
  const seats=record.action==='local_tax'?5:rule.seats.filter(id=>id!==record.office_id).length;
  const passed=count.yes>=rule.quorum&&(record.action!=='tax_law'||count.finance===true);
  const rejected=count.no>seats-rule.quorum||record.action==='tax_law'&&count.finance===false;
  if(!passed&&!rejected) return;
  if(passed&&['tax_law','local_tax'].includes(record.action)) {
    await recordFiscalRate(client,body.id,record.scope,record.target,record.value);
  }
  if(passed&&isBudget(record.action)) await applyBudget(client,record.action,record.scope,record.value);
  if(passed&&record.action==='cabinet') {
    const {rows:[author]}=await client.query<{user_id:string}>('SELECT user_id FROM characters WHERE id=$1',[record.author_id]);
    await client.query('SELECT id FROM characters WHERE name=$1 FOR UPDATE',[record.title]);
    await appoint(client,record.scope,record.title,author.user_id);
  }
  const execution=passed&&['ministry_policy','presidential_direction'].includes(record.action);
  const status=execution?'assigned':passed?'approved':'rejected';
  const target=execution&&record.action==='presidential_direction'?'minister_interior':record.target;
  await client.query(`UPDATE public_administration SET status=$2,target=$3,resolved_at=clock_timestamp(),resolved_by=$4 WHERE id=$1`,
  [body.id,status,target,character]);
}

export async function publicAdministrationState(client:Db,character:string|null,mine:string[]) {
  const {rows}=await client.query<Omit<PublicRecord,'canVote'|'canComplete'|'canDiscuss'|'quorum'>&{office_id:string;author_id:string;voted:boolean}>(`
    SELECT p.id,p.action,p.scope,p.target,p.title,p.detail,p.value,c.name AS author,p.office_id,p.author_id,
      CASE WHEN p.status='open' AND p.expires_at<=clock_timestamp()
        OR p.status='assigned' AND p.action='service' AND job.state='cancelled' THEN 'expired' ELSE p.status END AS status,p.outcome,
      coalesce(v.yes,0) AS yes,coalesce(v.no,0) AS no,coalesce(v.voted,false) AS voted,
      coalesce((SELECT jsonb_agg(jsonb_build_object('author',member.name,'text',d.comment) ORDER BY d.updated_at)
        FROM public_budget_comments d JOIN characters member ON member.id=d.character_id WHERE d.record_id=p.id),'[]') AS comments
    FROM public_administration p JOIN characters c ON c.id=p.author_id
    LEFT JOIN municipal_vacancies job ON p.action='service' AND job.id::text=p.target
    LEFT JOIN LATERAL (
      SELECT count(*) FILTER(WHERE approve)::int AS yes,count(*) FILTER(WHERE NOT approve)::int AS no,
             bool_or(character_id=$1) AS voted FROM public_administration_votes WHERE record_id=p.id
    ) v ON true
    ORDER BY (p.status='assigned' OR p.status='open' AND p.expires_at>clock_timestamp()) DESC,p.created_at DESC,p.id LIMIT 60`,[character]);
  const {rows:publicLimits}=await client.query<{scope:string;ceilingMinor:number}>(
    'SELECT scope,ceiling_minor AS "ceilingMinor" FROM public_budget_limits ORDER BY scope');
  const records=await Promise.all(rows.map(async({office_id,author_id,voted,...row})=>{
    const raw={...row,office_id};
    return {...row,quorum:voting(row.action)?.quorum??0,
      canVote:row.status==='open'&&!voted&&character!==author_id&&Boolean(await voterOffice(client,raw,character,mine)),
      canDiscuss:row.status==='open'&&row.action==='national_budget'&&mine.some(id=>chamber.includes(id)),
      canComplete:row.status==='assigned'&&await completer(client,raw,character,mine)};
  }));
  return {records,publicLimits};
}
