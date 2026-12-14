import type {Performance} from './skills.ts';
import {motivatedXp} from './needs.ts';
import {boostedXp} from './premium.ts';
import {hasOpenConstruction} from './construction.ts';
import {hasOpenOffice} from './office.ts';
import type {PoolClient} from 'pg';
import {barberRules,barberStyles} from '@life/game-config';
import type {BarberReceipt,BarberService,LifeAction,LifeState} from '@life/shared';
import {transfer} from './ledger.ts';

type HaircutAction=Extract<LifeAction,{kind:'accept_haircut'|'choose_haircut'|'cut_hair'|'finish_haircut'}>;
type ActiveHaircut=BarberService & {ready:boolean};

export async function hasOpenHaircut(client:PoolClient,character:string) {
  const {rowCount}=await client.query('SELECT 1 FROM barber_services WHERE character_id=$1 AND completed_at IS NULL',[character]);
  return Boolean(rowCount);
}

async function activeHaircut(client:PoolClient,character:string) {
  const {rows}=await client.query<ActiveHaircut>(
    `SELECT id,style_id AS "styleId",ready_at AS "readyAt",ready_at<=clock_timestamp() AS ready,
     style_selected AS "styleSelected",steps,completed_steps AS "completedSteps"
     FROM barber_services WHERE character_id=$1 AND completed_at IS NULL`,[character]
  );
  return rows[0];
}

async function lastReceipt(client:PoolClient,character:string) {
  const {rows}=await client.query<BarberReceipt>(
    `SELECT s.id,s.style_id AS "styleId",s.completed_at AS "completedAt",s.xp_awarded AS xp,t.amount_minor AS "payMinor"
     FROM barber_services s JOIN ledger_transfers t ON t.id=s.transfer_id
     WHERE s.character_id=$1 ORDER BY s.completed_at DESC,s.id DESC LIMIT 1`,[character]
  );
  return rows[0];
}

export async function barberStatus(client:PoolClient,character:string) {
  const service=await activeHaircut(client,character);
  return {
    barberService:service?{
      id:service.id,styleId:service.styleId,readyAt:service.readyAt,styleSelected:service.styleSelected,
      steps:service.steps,completedSteps:service.completedSteps,
    }:null,
    barberReceipt:await lastReceipt(client,character)??null,
  };
}

export async function barberAction(client:PoolClient,character:string,
  state:Pick<LifeState,'balanceMinor'|'bankBalanceMinor'|'fullness'|'hydration'|'energy'|'motivation'>,action:HaircutAction,skill:Performance)
  :Promise<{code:string}|{transferId:string|null}> {
  // The life_state lock serializes all profession actions for this character.
  const service=await activeHaircut(client,character);
  const {cost}=barberRules, seconds=skill.seconds(barberRules.seconds), payMinor=skill.pay(barberRules.payMinor), xp=await boostedXp(client,character,motivatedXp(barberRules.xp,state.motivation));
  if(action.kind==='accept_haircut') {
    if(service) return {code:'BARBER_ACTIVE'};
    if(await hasOpenConstruction(client,character)) return {code:'CONSTRUCTION_ACTIVE'};
    if(await hasOpenOffice(client,character)) return {code:'OFFICE_ACTIVE'};
    const {rows:[busy]}=await client.query<{market:boolean;courier:boolean}>(
      `SELECT EXISTS(SELECT 1 FROM market_shifts WHERE character_id=$1 AND completed_at IS NULL) AS market,
       EXISTS(SELECT 1 FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL) AS courier`,[character]
    );
    if(busy.market) return {code:'WORK_ACTIVE'};
    if(busy.courier) return {code:'DELIVERY_ACTIVE'};
    if(state.fullness<cost.fullness || state.hydration<cost.hydration || state.energy<cost.energy) return {code:'NEEDS_LOW'};
    const last=await lastReceipt(client,character);
    const previous=barberStyles.findIndex(style=>style.id===last?.styleId);
    const style=barberStyles[(previous+1)%barberStyles.length];
    await client.query(
      `INSERT INTO barber_services(character_id,style_id,accepted_at,ready_at,steps)
       SELECT $1,$2,t,t+$3 * interval '1 second',$4 FROM (SELECT clock_timestamp() AS t) stamp`,
      [character,style.id,seconds,style.steps]
    );
    return {transferId:null};
  }

  if(!service || service.id!==action.serviceId) return {code:'BARBER_MISSING'};
  if(action.kind==='choose_haircut') {
    if(service.styleSelected) return {code:'BARBER_STYLE_SET'};
    if(service.styleId!==action.choice) return {code:'BARBER_WRONG_STYLE'};
    await client.query('UPDATE barber_services SET style_selected=true WHERE id=$1',[service.id]);
    return {transferId:null};
  }
  if(!service.styleSelected) return {code:'BARBER_STYLE_REQUIRED'};
  if(action.kind==='cut_hair') {
    if(service.completedSteps===service.steps.length) return {code:'BARBER_STEPS_DONE'};
    if(service.steps[service.completedSteps]!==action.choice) return {code:'BARBER_WRONG_TOOL'};
    await client.query('UPDATE barber_services SET completed_steps=completed_steps+1 WHERE id=$1',[service.id]);
    return {transferId:null};
  }
  if(service.completedSteps!==service.steps.length) return {code:'BARBER_STEPS_REQUIRED'};
  if(!service.ready) return {code:'BARBER_EARLY'};
  if(state.balanceMinor+state.bankBalanceMinor+payMinor>2_000_000_000) return {code:'WALLET_LIMIT'};

  const transferId=await transfer(client,'wallet:'+character,'treasury',payMinor,'barber_service');
  await client.query(
    `UPDATE life_state SET balance_minor=balance_minor+$2,barber_xp=barber_xp+$3,
     fullness=greatest(0,fullness-$4),hydration=greatest(0,hydration-$5),energy=greatest(0,energy-$6) WHERE character_id=$1`,
    [character,payMinor,xp,cost.fullness,cost.hydration,cost.energy]
  );
  await client.query(
    'UPDATE barber_services SET completed_at=clock_timestamp(), xp_awarded=$2,transfer_id=$3 WHERE id=$1',
    [service.id,xp,transferId]
  );
  return {transferId};
}
