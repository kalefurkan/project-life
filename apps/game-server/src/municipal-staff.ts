import type {PoolClient} from 'pg';
import {ageRequirements,buildRules,districtOfRow,gameDayIndex,municipalWageMinor} from '@life/game-config';
import type {MunicipalVacancy,PublicAdministrationCommand} from '@life/shared';
import {isOutdoor,specOf} from '@life/world-system';
import {ageSql} from './age.ts';
import {incomeTax} from './fiscal.ts';
import {afterWage,Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {seats} from './seats.ts';

type Db=Pick<PoolClient,'query'>;
type StaffCommand=Exclude<PublicAdministrationCommand,{kind:'create_public_record'|'vote_public_record'|'complete_public_record'|'discuss_public_record'}>;

export async function lockOffice(client:Db,office:string,character:string) {
  const found=await client.query('SELECT 1 FROM government_offices WHERE office_id=$1 AND character_id=$2 FOR SHARE',[office,character]);
  if(!found.rowCount) throw new Refused('PUBLIC_PERMISSION');
}

export async function districtCommitments(client:Db,district:string) {
  const {rows:[row]}=await client.query<{amount:string}>(`
    SELECT coalesce((SELECT sum(CASE WHEN t.status IN ('void','failed') THEN 0
        WHEN t.status='delivered' THEN b.amount_minor ELSE a.amount_minor END) FROM municipal_allocations a
      JOIN municipal_project_proposals p ON p.id=a.proposal_id
      LEFT JOIN tenders t ON t.municipal_allocation_id=a.id
      LEFT JOIN tender_bids b ON b.tender_id=t.id AND b.status='delivered' WHERE p.district_id=$1 AND a.status='approved'),0)
    + $2::bigint*coalesce((SELECT sum(CASE WHEN state IN ('open','active') THEN shifts ELSE paid_shifts END)
      FROM municipal_vacancies WHERE district_id=$1),0) AS amount`,[district,municipalWageMinor]);
  return Number(row.amount);
}

async function eligible(client:Db,character:string) {
  const {rows:[row]}=await client.query<{age:number}>(`SELECT ${ageSql} AS age FROM characters WHERE id=$1`,[character]);
  if(!row||row.age<ageRequirements.adultWork) throw new Refused('TOO_YOUNG');
}

async function onDuty(client:Db,character:string,district:string) {
  const seat=seats.get(character)??(await client.query<{zone:string}>(
    'SELECT zone FROM character_positions WHERE character_id=$1',[character])).rows[0];
  if(!seat||!isOutdoor(seat.zone)||districtOfRow(specOf[seat.zone].row).id!==district) throw new Refused('MUNICIPAL_SHIFT_LOCATION');
}

export async function actMunicipalStaff(client:PoolClient,character:string,body:StaffCommand) {
  if(body.kind==='open_municipal_vacancy') {
    await lockOffice(client,`mayor_${body.district}`,character);
    const {rows:[budget]}=await client.query<{ceiling_minor:number}>(
      'SELECT ceiling_minor FROM municipal_budgets WHERE district_id=$1 FOR UPDATE',[body.district]);
    if(await districtCommitments(client,body.district)+body.shifts*municipalWageMinor>budget.ceiling_minor) {
      throw new Refused('MUNICIPAL_BUDGET_LIMIT');
    }
    const result=await client.query(`
      INSERT INTO municipal_vacancies(district_id,role,shifts,created_by) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
    [body.district,body.role,body.shifts,character]);
    if(!result.rowCount) throw new Refused('MUNICIPAL_VACANCY_EXISTS');
    return;
  }

  const {rows:[job]}=await client.query<{
    district_id:string;state:string;hired_id:string|null;active_day:string|null;last_paid_day:string|null;ready:boolean;
  }>(`SELECT district_id,state,hired_id,active_day,last_paid_day,ready_at<=clock_timestamp() AS ready
      FROM municipal_vacancies WHERE id=$1 FOR UPDATE`,[body.id]);
  if(!job||!['open','active'].includes(job.state)) throw new Refused('MUNICIPAL_VACANCY_CLOSED');

  if(body.kind==='apply_municipal_vacancy') {
    if(job.state!=='open') throw new Refused('MUNICIPAL_VACANCY_CLOSED');
    await eligible(client,character);
    await client.query('INSERT INTO municipal_applications(vacancy_id,character_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[body.id,character]);
    return;
  }
  if(body.kind==='hire_municipal_worker'||body.kind==='end_municipal_vacancy') {
    await lockOffice(client,`mayor_${job.district_id}`,character);
    if(body.kind==='end_municipal_vacancy') {
      const day=gameDayIndex(Date.now());
      if(job.active_day!==null&&Number(job.active_day)===day) throw new Refused('MUNICIPAL_SHIFT_ACTIVE');
      await client.query("UPDATE municipal_vacancies SET state='cancelled',active_day=NULL,ready_at=NULL WHERE id=$1",[body.id]);
      return;
    }
    if(job.state!=='open'||character===body.candidateId) throw new Refused('PUBLIC_PERMISSION');
    await client.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[body.candidateId]);
    await eligible(client,body.candidateId);
    const candidate=await client.query(`
      SELECT 1 FROM municipal_applications a WHERE a.vacancy_id=$1 AND a.character_id=$2
       AND NOT EXISTS(SELECT 1 FROM municipal_vacancies j WHERE j.hired_id=$2 AND j.state='active')`,[body.id,body.candidateId]);
    if(!candidate.rowCount) throw new Refused('MUNICIPAL_APPLICANT_UNAVAILABLE');
    await client.query("UPDATE municipal_vacancies SET state='active',hired_id=$2 WHERE id=$1",[body.id,body.candidateId]);
    return;
  }

  if(job.state!=='active'||job.hired_id!==character) throw new Refused('PUBLIC_PERMISSION');
  await onDuty(client,character,job.district_id);
  const day=gameDayIndex(Date.now());
  if(job.last_paid_day!==null&&Number(job.last_paid_day)===day) throw new Refused('MUNICIPAL_SHIFT_PAID');
  if(body.kind==='start_municipal_shift') {
    if(job.active_day===null||Number(job.active_day)!==day) await client.query(`
      UPDATE municipal_vacancies SET active_day=$2,ready_at=clock_timestamp()+$3::int*interval '1 second' WHERE id=$1`,
    [body.id,day,buildRules.unitSeconds]);
    return;
  }
  if(job.active_day===null||Number(job.active_day)!==day||!job.ready) throw new Refused('WORK_NOT_READY');
  await lockState(client,character);
  await transfer(client,'wallet:'+character,'treasury',municipalWageMinor,'payroll');
  const net=municipalWageMinor-await incomeTax(client,character,municipalWageMinor,day);
  await client.query('UPDATE life_state SET balance_minor=balance_minor+$2,revision=revision+1 WHERE character_id=$1',[character,net]);
  await afterWage(client,character,net);
  await client.query(`
    UPDATE municipal_vacancies SET paid_shifts=paid_shifts+1,last_paid_day=$2,active_day=NULL,ready_at=NULL,
      state=CASE WHEN paid_shifts+1=shifts THEN 'completed' ELSE state END WHERE id=$1`,[body.id,day]);
}

export async function municipalStaffState(client:Db,character:string|null) {
  const {rows}=await client.query<MunicipalVacancy>(`
    SELECT v.id,v.district_id AS "districtId",v.role,v.shifts,v.paid_shifts AS "paidShifts",v.state,h.name AS hired,
      coalesce(v.hired_id=$1,false) AS mine,coalesce(v.active_day=$2,false) AS "workStarted",
      EXISTS(SELECT 1 FROM municipal_applications a WHERE a.vacancy_id=v.id AND a.character_id=$1) AS applied,
      CASE WHEN v.state='open' AND EXISTS(SELECT 1 FROM government_offices g WHERE g.character_id=$1 AND g.office_id='mayor_'||v.district_id)
        THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) ORDER BY ap.applied_at)
        FROM municipal_applications ap JOIN characters c ON c.id=ap.character_id WHERE ap.vacancy_id=v.id),'[]') ELSE '[]' END AS applicants
    FROM municipal_vacancies v LEFT JOIN characters h ON h.id=v.hired_id
    ORDER BY coalesce(v.hired_id=$1,false) DESC,(v.state IN ('open','active')) DESC,v.created_at DESC LIMIT 60`,
  [character,gameDayIndex(Date.now())]);
  return rows;
}
