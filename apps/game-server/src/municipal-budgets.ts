import type {PoolClient} from 'pg';
import type {MunicipalAllocation,MunicipalBudget,MunicipalBudgetCommand} from '@life/shared';
import {businessRules,gameDayIndex,municipalProjectKinds,municipalWageMinor} from '@life/game-config';
import {isOutdoor,specOf} from '@life/world-system';
import {Refused} from './finance.ts';
import {districtCommitments} from './municipal-staff.ts';

type Db=Pick<PoolClient,'query'>;

export const allocationSchema=[
  {type:'object',additionalProperties:false,required:['kind','allocationId'],properties:{
    kind:{const:'publish_municipal_tender'},allocationId:{type:'string',format:'uuid'},
  }},
  {type:'object',additionalProperties:false,required:['kind','proposalId','amountMinor'],properties:{
    kind:{const:'request_municipal_allocation'},proposalId:{type:'string',format:'uuid'},amountMinor:{type:'integer',minimum:1,maximum:2147483647},
  }},
  {type:'object',additionalProperties:false,required:['kind','allocationId','approve'],properties:{
    kind:{const:'decide_municipal_allocation'},allocationId:{type:'string',format:'uuid'},approve:{type:'boolean'},
  }},
];

async function requireOffice(client:Db,office:string,character:string) {
  const {rowCount}=await client.query(
    'SELECT 1 FROM government_offices WHERE office_id=$1 AND character_id=$2 FOR SHARE',[office,character]);
  if(!rowCount) throw new Refused('MUNICIPAL_BUDGET_PERMISSION');
}

async function checkAvailable(client:Db,district:string,amount:number) {
  // Every approval uses the same district lock before reading approved commitments.
  const {rows:[budget]}=await client.query<{ceiling_minor:number}>(
    'SELECT ceiling_minor FROM municipal_budgets WHERE district_id=$1 FOR UPDATE',[district]);
  if(amount+await districtCommitments(client,district)>budget.ceiling_minor) throw new Refused('MUNICIPAL_BUDGET_LIMIT');
}

export async function actMunicipalBudget(client:Db,character:string,body:MunicipalBudgetCommand) {
  if(body.kind==='request_municipal_allocation') {
    const {rows:[proposal]}=await client.query<{district_id:string}>(`
      SELECT district_id FROM municipal_project_proposals WHERE id=$1 AND status='reviewed' FOR SHARE`,[body.proposalId]);
    if(!proposal) throw new Refused('MUNICIPAL_PROJECT_NOT_REVIEWED');
    const district=proposal.district_id;
    await requireOffice(client,`mayor_${district}`,character);
    await checkAvailable(client,district,body.amountMinor);
    const {rowCount}=await client.query(`
      INSERT INTO municipal_allocations(proposal_id,amount_minor,proposer_id)
      VALUES($1,$2,$3) ON CONFLICT DO NOTHING`,[body.proposalId,body.amountMinor,character]);
    if(!rowCount) throw new Refused('MUNICIPAL_ALLOCATION_EXISTS');
    return;
  }

  if(body.kind==='publish_municipal_tender') {
    const {rows:[allocation]}=await client.query<{
      district_id:string;amount_minor:number;hood:string;kind:keyof typeof municipalProjectKinds
    }>(`
      SELECT p.district_id,p.hood,p.kind,a.amount_minor FROM municipal_allocations a
      JOIN municipal_project_proposals p ON p.id=a.proposal_id
      WHERE a.id=$1 AND a.status='approved' FOR SHARE OF a`,[body.allocationId]);
    if(!allocation||!isOutdoor(allocation.hood)) throw new Refused('MUNICIPAL_TENDER_NEEDS_ALLOCATION');
    await requireOffice(client,`mayor_${allocation.district_id}`,character);
    const day=gameDayIndex(Date.now());
    const closes=day+businessRules.tender.openDays;
    const title=`${specOf[allocation.hood].name} · ${municipalProjectKinds[allocation.kind]}`;
    const {rowCount}=await client.query(`
      INSERT INTO tenders(day,kind,title,quantity,max_minor,closes_day,due_day,municipal_allocation_id)
      VALUES($1,'municipal',$2,1,$3,$4,$5,$6) ON CONFLICT(municipal_allocation_id) DO NOTHING`,
    [day,title,allocation.amount_minor,closes,closes+businessRules.tender.deliverDays,body.allocationId]);
    if(!rowCount) throw new Refused('MUNICIPAL_TENDER_EXISTS');
    return;
  }

  await requireOffice(client,'minister_finance',character);
  const {rows:[allocation]}=await client.query<{district_id:string;amount_minor:number;proposer_id:string}>(`
    SELECT p.district_id,a.amount_minor,a.proposer_id FROM municipal_allocations a
    JOIN municipal_project_proposals p ON p.id=a.proposal_id
    WHERE a.id=$1 AND a.status='pending' FOR UPDATE OF a`,[body.allocationId]);
  if(!allocation) throw new Refused('MUNICIPAL_ALLOCATION_CLOSED');
  if(allocation.proposer_id===character) throw new Refused('MUNICIPAL_BUDGET_PERMISSION');
  if(body.approve) await checkAvailable(client,allocation.district_id,allocation.amount_minor);
  await client.query(`
    UPDATE municipal_allocations SET status=$2,decided_by=$3,decided_at=clock_timestamp() WHERE id=$1`,
  [body.allocationId,body.approve?'approved':'rejected',character]);
}

export async function municipalBudgetState(client:Db,character:string|null) {
  const {rows:budgets}=await client.query<MunicipalBudget&{approved:string;pending:string}>(`
    SELECT b.district_id AS "districtId",b.ceiling_minor AS "ceilingMinor",
      coalesce(sum(CASE WHEN t.status IN ('void','failed') THEN 0 WHEN t.status='delivered' THEN bid.amount_minor ELSE a.amount_minor END)
        FILTER(WHERE a.status='approved'),0)
      + $1::bigint*coalesce((SELECT sum(CASE WHEN v.state IN ('open','active') THEN v.shifts ELSE v.paid_shifts END)
        FROM municipal_vacancies v WHERE v.district_id=b.district_id),0) AS approved,
      coalesce(sum(a.amount_minor) FILTER(WHERE a.status='pending'),0) AS pending
    FROM municipal_budgets b
    LEFT JOIN municipal_project_proposals p ON p.district_id=b.district_id
    LEFT JOIN municipal_allocations a ON a.proposal_id=p.id
    LEFT JOIN tenders t ON t.municipal_allocation_id=a.id
    LEFT JOIN tender_bids bid ON bid.tender_id=t.id AND bid.status='delivered'
    GROUP BY b.district_id,b.ceiling_minor ORDER BY b.district_id`,[municipalWageMinor]);
  const {rows:allocations}=await client.query<MunicipalAllocation>(`
    SELECT a.id,p.id AS "proposalId",p.district_id AS "districtId",p.kind AS project,p.hood,
           a.amount_minor AS "amountMinor",a.status,author.name AS proposer,reviewer.name AS "decidedBy",t.status AS "tenderStatus",
           t.id AS "tenderId",coalesce(t.municipal_progress,0) AS progress,c.name AS contractor,
           CASE WHEN t.status='delivered' THEN b.amount_minor END AS "paidMinor",inspector.name AS "acceptedBy",
           coalesce(c.owner_id=$1,false) OR EXISTS(
             SELECT 1 FROM company_staff s WHERE s.company_id=c.id AND s.character_id=$1 AND s.ended_at IS NULL
           ) AS crew,
           EXISTS(SELECT 1 FROM municipal_tender_work w WHERE w.tender_id=t.id AND w.character_id=$1
             AND w.step=t.municipal_progress+1 AND w.done_at IS NULL) AS "workStarted",
           EXISTS(SELECT 1 FROM government_offices g WHERE g.office_id='kaymakam_'||p.district_id AND g.character_id=$1)
           AND NOT EXISTS(SELECT 1 FROM municipal_tender_work w WHERE w.tender_id=t.id AND w.character_id=$1 AND w.done_at IS NOT NULL)
           AS "canInspect"
    FROM municipal_allocations a JOIN municipal_project_proposals p ON p.id=a.proposal_id
    JOIN characters author ON author.id=a.proposer_id LEFT JOIN characters reviewer ON reviewer.id=a.decided_by
    LEFT JOIN tenders t ON t.municipal_allocation_id=a.id
    LEFT JOIN tender_bids b ON b.tender_id=t.id AND b.status IN ('won','delivered')
    LEFT JOIN companies c ON c.id=b.company_id
    LEFT JOIN characters inspector ON inspector.id=t.municipal_accepted_by
    ORDER BY (t.status='awarded') DESC NULLS LAST,a.status='pending' DESC,a.proposed_at DESC,a.id LIMIT 40`,[character]);
  return {budgets:budgets.map(({districtId,ceilingMinor,approved,pending})=>({
    districtId,ceilingMinor,approvedMinor:Number(approved),pendingMinor:Number(pending),
  })),allocations};
}
