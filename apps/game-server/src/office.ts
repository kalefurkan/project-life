import type {Performance} from './skills.ts';
import {motivatedXp} from './needs.ts';
import {boostedXp} from './premium.ts';
import type {PoolClient} from 'pg';
import {officeTasks,taskSkill} from '@life/game-config';
import type {LifeAction,LifeState,OfficeReceipt,OfficeShift} from '@life/shared';
import {transfer} from './ledger.ts';

type OfficeAction=Extract<LifeAction,{kind:'start_office'|'process_document'|'finish_office'}>;
type ActiveShift=OfficeShift & {ready:boolean};

export async function hasOpenOffice(client:PoolClient,character:string) {
  const {rowCount}=await client.query('SELECT 1 FROM office_shifts WHERE character_id=$1 AND completed_at IS NULL',[character]);
  return Boolean(rowCount);
}
async function activeShift(client:PoolClient,character:string) {
  const {rows}=await client.query<ActiveShift>(
    `SELECT id,task,documents,completed,ready_at AS "readyAt",ready_at<=clock_timestamp() AS ready
     FROM office_shifts WHERE character_id=$1 AND completed_at IS NULL`,[character]
  );
  return rows[0];
}
export async function officeStatus(client:PoolClient,character:string) {
  const shift=await activeShift(client,character);
  const {rows}=await client.query<OfficeReceipt>(
    `SELECT s.id,s.task,s.completed_at AS "completedAt",s.xp_awarded AS xp,t.amount_minor AS "payMinor"
     FROM office_shifts s JOIN ledger_transfers t ON t.id=s.transfer_id
     WHERE s.character_id=$1 ORDER BY s.completed_at DESC,s.id DESC LIMIT 1`,[character]
  );
  return {officeShift:shift?{id:shift.id,task:shift.task,documents:shift.documents,completed:shift.completed,readyAt:shift.readyAt}:null,officeReceipt:rows[0]??null};
}
export async function officeAction(client:PoolClient,character:string,
  state:Pick<LifeState,'balanceMinor'|'bankBalanceMinor'|'fullness'|'hydration'|'energy'|'motivation'|'officeXp'>,action:OfficeAction,skill:Performance)
  :Promise<{code:string}|{transferId:string|null}> {
  const shift=await activeShift(client,character);
  if(action.kind==='start_office') {
    if(shift) return {code:'OFFICE_ACTIVE'};
    const {rows:[busy]}=await client.query<{market:boolean;courier:boolean;barber:boolean;construction:boolean}>(
      `SELECT EXISTS(SELECT 1 FROM market_shifts WHERE character_id=$1 AND completed_at IS NULL) AS market,
       EXISTS(SELECT 1 FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL) AS courier,
       EXISTS(SELECT 1 FROM barber_services WHERE character_id=$1 AND completed_at IS NULL) AS barber,
       EXISTS(SELECT 1 FROM construction_jobs WHERE character_id=$1 AND completed_at IS NULL) AS construction`,[character]
    );
    for(const key of ['market','courier','barber','construction'] as const) if(busy[key]) return {code:{market:'WORK_ACTIVE',courier:'DELIVERY_ACTIVE',barber:'BARBER_ACTIVE',construction:'CONSTRUCTION_ACTIVE'}[key]};
    const task=action.task??'sort_mail';
    const spec=officeTasks[task];
    if('minXp' in spec && state.officeXp<spec.minXp) return {code:'OFFICE_RANK_REQUIRED'};
    if(task==='file_records'&&skill.level(taskSkill.file_records.skill)<taskSkill.file_records.level) return {code:'SKILL_REQUIRED'};
    if(state.fullness<spec.cost.fullness||state.hydration<spec.cost.hydration||state.energy<spec.cost.energy) return {code:'NEEDS_LOW'};
    const documents=[...spec.documents];
    for(let i=documents.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[documents[i],documents[j]]=[documents[j],documents[i]];}
    await client.query(
      `INSERT INTO office_shifts(character_id,task,documents,started_at,ready_at)
       SELECT $1,$2,$3,t,t+$4 * interval '1 second' FROM (SELECT clock_timestamp() t) stamp`,
      [character,task,documents,skill.seconds(spec.seconds)]
    );
    return {transferId:null};
  }
  if(!shift||shift.id!==action.shiftId) return {code:'OFFICE_MISSING'};
  const spec=officeTasks[shift.task];
  if(action.kind==='process_document') {
    const document=shift.documents[shift.completed];
    if(document!==action.document) return {code:'OFFICE_DOCUMENT'};
    if(spec.folders[action.document as keyof typeof spec.folders]!==action.folder) return {code:'OFFICE_FOLDER'};
    await client.query('UPDATE office_shifts SET completed=completed+1 WHERE id=$1',[shift.id]);
    return {transferId:null};
  }
  if(shift.completed!==shift.documents.length) return {code:'OFFICE_INCOMPLETE'};
  if(!shift.ready) return {code:'OFFICE_EARLY'};
  const payMinor=skill.pay(spec.payMinor);
  if(state.balanceMinor+state.bankBalanceMinor+payMinor>2_000_000_000) return {code:'WALLET_LIMIT'};
  const xp=await boostedXp(client,character,motivatedXp(spec.xp,state.motivation));
  const transferId=await transfer(client,'wallet:'+character,'treasury',payMinor,'office_work');
  await client.query(
    `UPDATE life_state SET balance_minor=balance_minor+$2,office_xp=office_xp+$3,
     fullness=greatest(0,fullness-$4),hydration=greatest(0,hydration-$5),energy=greatest(0,energy-$6) WHERE character_id=$1`,
    [character,payMinor,xp,spec.cost.fullness,spec.cost.hydration,spec.cost.energy]
  );
  await client.query('UPDATE office_shifts SET completed_at=clock_timestamp(),xp_awarded=$2,transfer_id=$3 WHERE id=$1',[shift.id,xp,transferId]);
  return {transferId};
}
