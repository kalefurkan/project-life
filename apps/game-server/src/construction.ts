import type {Performance} from './skills.ts';
import {motivatedXp} from './needs.ts';
import {hastened,premiumRules} from '@life/game-config';
import {boostedXp,isMember} from './premium.ts';
import type {PoolClient} from 'pg';
import {constructionMaterials,constructionRules} from '@life/game-config';
import type {ConstructionJob,ConstructionReceipt,LifeAction,LifeState} from '@life/shared';
import {originOf} from './location.ts';
import {transfer} from './ledger.ts';
import {hasOpenOffice} from './office.ts';

type ConstructionAction=Extract<LifeAction,{kind:'start_construction'|'pick_material'|'place_material'}>;
type ActiveJob=ConstructionJob & {ready:boolean|null};

async function activeJob(client:PoolClient,id:string) {
  const {rows}=await client.query<ActiveJob>(
    `SELECT id,hood,materials,placed,carry_ready_at AS "carryReadyAt",carry_ready_at<=clock_timestamp() AS ready
     FROM construction_jobs WHERE character_id=$1 AND completed_at IS NULL`,[id]
  );
  return rows[0];
}

export async function hasOpenConstruction(client:PoolClient,id:string) {
  const {rowCount}=await client.query('SELECT 1 FROM construction_jobs WHERE character_id=$1 AND completed_at IS NULL',[id]);
  return Boolean(rowCount);
}

export async function constructionStatus(client:PoolClient,id:string) {
  const job=await activeJob(client,id);
  const {rows}=await client.query<ConstructionReceipt>(
    `SELECT c.id,c.completed_at AS "completedAt",c.xp_awarded AS xp,t.amount_minor AS "payMinor"
     FROM construction_jobs c JOIN ledger_transfers t ON t.id=c.transfer_id
     WHERE c.character_id=$1 ORDER BY c.completed_at DESC,c.id DESC LIMIT 1`,[id]
  );
  return {
    constructionJob:job?{id:job.id,hood:job.hood,materials:job.materials,placed:job.placed,carryReadyAt:job.carryReadyAt}:null,
    constructionReceipt:rows[0]??null,
  };
}

export async function constructionAction(client:PoolClient,id:string,
  state:Pick<LifeState,'balanceMinor'|'bankBalanceMinor'|'fullness'|'hydration'|'energy'|'motivation'>,action:ConstructionAction,skill:Performance)
  :Promise<{code:string}|{transferId:string|null}> {
  const job=await activeJob(client,id);
  const {cost}=constructionRules, carrySeconds=skill.seconds(constructionRules.carrySeconds), payMinor=skill.pay(constructionRules.payMinor), xp=await boostedXp(client,id,motivatedXp(constructionRules.xp,state.motivation));
  if(action.kind==='start_construction') {
    if(job) return {code:'CONSTRUCTION_ACTIVE'};
    const {rows:[busy]}=await client.query<{market:boolean;courier:boolean;barber:boolean}>(
      `SELECT EXISTS(SELECT 1 FROM market_shifts WHERE character_id=$1 AND completed_at IS NULL) AS market,
       EXISTS(SELECT 1 FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL) AS courier,
       EXISTS(SELECT 1 FROM barber_services WHERE character_id=$1 AND completed_at IS NULL) AS barber`,[id]
    );
    if(busy.market) return {code:'WORK_ACTIVE'};
    if(busy.courier) return {code:'DELIVERY_ACTIVE'};
    if(busy.barber) return {code:'BARBER_ACTIVE'};
    if(await hasOpenOffice(client,id)) return {code:'OFFICE_ACTIVE'};
    if(state.fullness<cost.fullness || state.hydration<cost.hydration || state.energy<cost.energy) return {code:'NEEDS_LOW'};
    await client.query('INSERT INTO construction_jobs(character_id,materials,hood) VALUES ($1,$2,$3)',[
      id,constructionMaterials.map(material=>material.id),await originOf(client,id),
    ]);
    return {transferId:null};
  }

  if(!job || job.id!==action.jobId) return {code:'CONSTRUCTION_MISSING'};
  if(job.materials[job.placed]!==action.material) return {code:'CONSTRUCTION_MATERIAL'};
  if(action.kind==='pick_material') {
    if(job.carryReadyAt) return {code:'CONSTRUCTION_CARRYING'};
    await client.query("UPDATE construction_jobs SET carry_ready_at=clock_timestamp()+$2 * interval '1 second' WHERE id=$1",
      [job.id,await isMember(client,id)?hastened(carrySeconds,premiumRules.bonus.construction):carrySeconds]);
    return {transferId:null};
  }

  if(!job.carryReadyAt) return {code:'CONSTRUCTION_PICK_FIRST'};
  if(!job.ready) return {code:'CONSTRUCTION_EARLY'};
  if(job.placed+1<job.materials.length) {
    await client.query('UPDATE construction_jobs SET placed=placed+1,carry_ready_at=NULL WHERE id=$1',[job.id]);
    return {transferId:null};
  }

  if(state.balanceMinor+state.bankBalanceMinor+payMinor>2_000_000_000) return {code:'WALLET_LIMIT'};
  const transferId=await transfer(client,'wallet:'+id,'treasury',payMinor,'construction_work');
  await client.query(
    `UPDATE life_state SET balance_minor=balance_minor+$2,construction_xp=construction_xp+$3,
     fullness=greatest(0,fullness-$4),hydration=greatest(0,hydration-$5),energy=greatest(0,energy-$6) WHERE character_id=$1`,
    [id,payMinor,xp,cost.fullness,cost.hydration,cost.energy]
  );
  await client.query(
    `UPDATE construction_jobs SET placed=placed+1,carry_ready_at=NULL,completed_at=clock_timestamp(),
      xp_awarded=$2,transfer_id=$3 WHERE id=$1`,[job.id,xp,transferId]
  );
  return {transferId};
}
