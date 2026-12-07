import type {PoolClient} from 'pg';
import type {MunicipalAllocation,MunicipalBudget,MunicipalBudgetCommand} from '@life/shared';
import {Refused} from './finance.ts';

type Db=Pick<PoolClient,'query'>;

export const allocationSchema=[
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
  const {rows:[used]}=await client.query<{amount:string}>(`
    SELECT coalesce(sum(a.amount_minor),0) AS amount FROM municipal_allocations a
    JOIN municipal_project_proposals p ON p.id=a.proposal_id
    WHERE p.district_id=$1 AND a.status='approved'`,[district]);
  if(amount+Number(used.amount)>budget.ceiling_minor) throw new Refused('MUNICIPAL_BUDGET_LIMIT');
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

export async function municipalBudgetState(client:Db) {
  const {rows:budgets}=await client.query<MunicipalBudget&{approved:string;pending:string}>(`
    SELECT b.district_id AS "districtId",b.ceiling_minor AS "ceilingMinor",
      coalesce(sum(a.amount_minor) FILTER(WHERE a.status='approved'),0) AS approved,
      coalesce(sum(a.amount_minor) FILTER(WHERE a.status='pending'),0) AS pending
    FROM municipal_budgets b
    LEFT JOIN municipal_project_proposals p ON p.district_id=b.district_id
    LEFT JOIN municipal_allocations a ON a.proposal_id=p.id
    GROUP BY b.district_id,b.ceiling_minor ORDER BY b.district_id`);
  const {rows:allocations}=await client.query<MunicipalAllocation>(`
    SELECT a.id,p.id AS "proposalId",p.district_id AS "districtId",p.kind AS project,p.hood,
           a.amount_minor AS "amountMinor",a.status,author.name AS proposer,reviewer.name AS "decidedBy"
    FROM municipal_allocations a JOIN municipal_project_proposals p ON p.id=a.proposal_id
    JOIN characters author ON author.id=a.proposer_id LEFT JOIN characters reviewer ON reviewer.id=a.decided_by
    ORDER BY a.status='pending' DESC,a.proposed_at DESC,a.id LIMIT 40`);
  return {budgets:budgets.map(({districtId,ceilingMinor,approved,pending})=>({
    districtId,ceilingMinor,approvedMinor:Number(approved),pendingMinor:Number(pending),
  })),allocations};
}
