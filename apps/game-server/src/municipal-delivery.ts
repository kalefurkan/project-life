import type {PoolClient} from 'pg';
import {buildRules,gameDayIndex,municipalWorkReach,municipalWorkSteps} from '@life/game-config';
import type {MunicipalDeliveryCommand} from '@life/shared';
import {arrivalOf,isOutdoor,municipalSite,publicFacilitySite} from '@life/world-system';
import {receive} from './business.ts';
import {lockCompany,settlePayroll} from './company.ts';
import {Refused} from './finance.ts';
import {seats} from './seats.ts';

export const municipalDeliverySchema={
  type:'object',additionalProperties:false,required:['kind','tenderId'],properties:{
    kind:{enum:['start_municipal_work','finish_municipal_work','accept_municipal_delivery']},
    tenderId:{type:'string',format:'uuid'},
  },
};

async function requireSite(client:PoolClient,character:string,hood:string,kind:string) {
  if(!isOutdoor(hood)) throw new Refused('MUNICIPAL_WORK_SITE');
  const live=seats.get(character);
  const position=live??(await client.query<{zone:string;x:number;z:number}>(
    'SELECT zone,x,z FROM character_positions WHERE character_id=$1',[character])).rows[0];
  const site=(kind==='new_road'||kind==='new_park'?municipalSite(hood,kind):publicFacilitySite(hood,kind))??arrivalOf(hood);
  if(!position||position.zone!==hood||Math.hypot(position.x-site.x,position.z-site.z)>municipalWorkReach) {
    throw new Refused('MUNICIPAL_WORK_SITE');
  }
}

export async function actMunicipalDelivery(client:PoolClient,character:string,body:MunicipalDeliveryCommand) {
  const {rows:[winner]}=await client.query<{company_id:string}>(`
    SELECT b.company_id FROM tender_bids b JOIN tenders t ON t.id=b.tender_id
    WHERE t.id=$1 AND t.kind='municipal' AND t.status='awarded' AND b.status='won'`,[body.tenderId]);
  if(!winner) throw new Refused('TENDER_CLOSED');
  // Match bid placement, liquidation and expiry: company lock precedes tender lock.
  const company=await lockCompany(client,'id',winner.company_id);
  if(!company) throw new Refused('TENDER_CLOSED');
  const {rows:[job]}=await client.query<{
    bid:string;amount:number;bond:number;district:string;hood:string;
    kind:keyof typeof municipalWorkSteps;progress:number;due:string
  }>(`
    SELECT b.id AS bid,b.amount_minor AS amount,b.bond_minor AS bond,p.district_id AS district,p.hood,p.kind,
           t.municipal_progress AS progress,t.due_day AS due
    FROM tenders t JOIN tender_bids b ON b.tender_id=t.id
    JOIN municipal_allocations a ON a.id=t.municipal_allocation_id
    JOIN municipal_project_proposals p ON p.id=a.proposal_id
    WHERE t.id=$1 AND t.status='awarded' AND b.status='won' AND b.company_id=$2
    FOR UPDATE OF t,b`,[body.tenderId,company.id]);
  if(!job||Number(job.due)<gameDayIndex(Date.now())) throw new Refused('TENDER_CLOSED');

  const crew=company.ownerId===character||Boolean((await client.query(`
    SELECT 1 FROM company_staff WHERE company_id=$1 AND character_id=$2 AND ended_at IS NULL FOR SHARE`,
  [company.id,character])).rowCount);
  const steps=municipalWorkSteps[job.kind];
  if(body.kind==='accept_municipal_delivery') {
    const {rowCount:held}=await client.query(`
      SELECT 1 FROM government_offices WHERE office_id=$1 AND character_id=$2 FOR SHARE`,[`kaymakam_${job.district}`,character]);
    const {rowCount:worked}=await client.query(`
      SELECT 1 FROM municipal_tender_work WHERE tender_id=$1 AND character_id=$2 AND done_at IS NOT NULL`,[body.tenderId,character]);
    if(!held||crew||worked) throw new Refused('MUNICIPAL_ACCEPT_PERMISSION');
    if(job.progress!==steps.length) throw new Refused('MUNICIPAL_WORK_INCOMPLETE');
    await requireSite(client,character,job.hood,job.kind);
    const payment=await receive(client,company,'treasury',job.amount,'tender_payment');
    await receive(client,company,'tender_bonds',job.bond,'tender_refund');
    await client.query("UPDATE tender_bids SET status='delivered' WHERE id=$1",[job.bid]);
    await client.query(`
      UPDATE tenders SET status='delivered',municipal_accepted_by=$2,municipal_accepted_at=clock_timestamp(),
        municipal_payment_id=$3 WHERE id=$1`,[body.tenderId,character,payment]);
    await settlePayroll(client,company);
    return;
  }

  if(!crew) throw new Refused('MUNICIPAL_WORK_PERMISSION');
  if(job.progress>=steps.length) throw new Refused('MUNICIPAL_WORK_COMPLETE');
  await requireSite(client,character,job.hood,job.kind);
  const step=job.progress+1;
  if(body.kind==='start_municipal_work') {
    await client.query(`
      INSERT INTO municipal_tender_work(tender_id,character_id,step,ready_at)
      VALUES($1,$2,$3,clock_timestamp()+$4::int*interval '1 second') ON CONFLICT DO NOTHING`,
    [body.tenderId,character,step,buildRules.unitSeconds]);
    return;
  }
  const {rowCount}=await client.query(`
    UPDATE municipal_tender_work SET done_at=clock_timestamp()
    WHERE tender_id=$1 AND character_id=$2 AND step=$3 AND done_at IS NULL AND ready_at<=clock_timestamp()`,
  [body.tenderId,character,step]);
  if(!rowCount) throw new Refused('WORK_NOT_READY');
  await client.query('UPDATE tenders SET municipal_progress=$2 WHERE id=$1',[body.tenderId,step]);
}
