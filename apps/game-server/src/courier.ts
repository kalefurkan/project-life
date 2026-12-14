import type {Performance} from './skills.ts';
import {motivatedXp} from './needs.ts';
import {boostedXp} from './premium.ts';
import {hasOpenConstruction} from './construction.ts';
import type {PoolClient} from 'pg';
import {courierRules} from '@life/game-config';
import type {CourierDelivery, CourierReceipt, LifeAction, LifeState} from '@life/shared';
import {courierDestinations} from '@life/world-system';
import {hasOpenHaircut} from './barber.ts';
import {hasOpenOffice} from './office.ts';
import {originOf} from './location.ts';
import {transfer} from './ledger.ts';

export type DeliveryAction=Extract<LifeAction,{kind:'accept_delivery'|'finish_delivery'}>;
type ActiveDelivery=CourierDelivery & {ready:boolean};

async function activeDelivery(client:PoolClient,character:string) {
  const {rows}=await client.query<ActiveDelivery>(
    `SELECT id,hood,destination_id AS "destinationId",ready_at AS "readyAt",ready_at<=clock_timestamp() AS ready
     FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL`,[character]
  );
  return rows[0];
}

async function lastReceipt(client:PoolClient,character:string) {
  const {rows}=await client.query<CourierReceipt>(
    `SELECT d.id,d.destination_id AS "destinationId",d.delivered_at AS "deliveredAt",d.xp_awarded AS xp,l.amount_minor AS "payMinor"
     FROM courier_deliveries d JOIN ledger_transfers l ON l.id=d.transfer_id
     WHERE d.character_id=$1 ORDER BY d.delivered_at DESC,d.id DESC LIMIT 1`,[character]
  );
  return rows[0];
}

export async function courierStatus(client:PoolClient,character:string) {
  const delivery=await activeDelivery(client,character);
  return {
    courierDelivery:delivery?{id:delivery.id,hood:delivery.hood,destinationId:delivery.destinationId,readyAt:delivery.readyAt}:null,
    courierReceipt:await lastReceipt(client,character)??null,
  };
}

export async function courierAction(client:PoolClient,character:string,
  state:Pick<LifeState,'balanceMinor'|'bankBalanceMinor'|'fullness'|'hydration'|'energy'|'motivation'>,action:DeliveryAction,skill:Performance)
  :Promise<{code:string}|{transferId:string|null}> {
  // The caller holds the character's life_state lock for this whole operation.
  const active=await activeDelivery(client,character);
  const {cost}=courierRules, seconds=skill.seconds(courierRules.seconds), payMinor=skill.pay(courierRules.payMinor), xp=await boostedXp(client,character,motivatedXp(courierRules.xp,state.motivation));
  if(action.kind==='accept_delivery') {
    if(active) return {code:'DELIVERY_ACTIVE'};
    if(await hasOpenConstruction(client,character)) return {code:'CONSTRUCTION_ACTIVE'};
    if(await hasOpenOffice(client,character)) return {code:'OFFICE_ACTIVE'};
    if(await hasOpenHaircut(client,character)) return {code:'BARBER_ACTIVE'};
    const shift=await client.query('SELECT 1 FROM market_shifts WHERE character_id=$1 AND completed_at IS NULL',[character]);
    if(shift.rowCount) return {code:'WORK_ACTIVE'};
    if(state.fullness<cost.fullness || state.hydration<cost.hydration || state.energy<cost.energy) return {code:'NEEDS_LOW'};
    const last=await lastReceipt(client,character);
    const previous=courierDestinations.findIndex(destination=>destination.id===last?.destinationId);
    const next=courierDestinations[(previous+1)%courierDestinations.length];
    await client.query(
      `INSERT INTO courier_deliveries(character_id,destination_id,hood,accepted_at,ready_at)
       SELECT $1,$2,$4,t,t+$3 * interval '1 second' FROM (SELECT clock_timestamp() AS t) stamp`,
      [character,next.id,seconds,await originOf(client,character)]
    );
    return {transferId:null};
  }

  if(!active || active.id!==action.deliveryId) return {code:'DELIVERY_MISSING'};
  if(active.destinationId!==action.destinationId) return {code:'DELIVERY_ADDRESS'};
  if(!active.ready) return {code:'DELIVERY_EARLY'};
  if(state.balanceMinor+state.bankBalanceMinor+payMinor>2_000_000_000) return {code:'WALLET_LIMIT'};

  const transferId=await transfer(client,'wallet:'+character,'treasury',payMinor,'courier_delivery');
  await client.query(
    `UPDATE life_state SET balance_minor=balance_minor+$2,courier_xp=courier_xp+$3,
     fullness=greatest(0,fullness-$4),hydration=greatest(0,hydration-$5),energy=greatest(0,energy-$6) WHERE character_id=$1`,
    [character,payMinor,xp,cost.fullness,cost.hydration,cost.energy]
  );
  await client.query(
    'UPDATE courier_deliveries SET delivered_at=clock_timestamp(), xp_awarded=$2,transfer_id=$3 WHERE id=$1',
    [active.id,xp,transferId]
  );
  return {transferId};
}
