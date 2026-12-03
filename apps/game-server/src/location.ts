import type {PoolClient} from 'pg';
import {presenceRules} from '@life/game-config';
import {seats} from './seats.ts';
import type {HoodZone,LifeAction,Point,Zone} from '@life/shared';
import {courierArrivalRadius,courierOf,distance,siteOf} from '@life/world-system';

const zoneFor:Partial<Record<LifeAction['kind'],Zone>>={
  buy:'market',start_work:'market',place_stock:'market',check_price:'market',finish_work:'market',accept_delivery:'market',
  accept_haircut:'barber',choose_haircut:'barber',cut_hair:'barber',finish_haircut:'barber',
  start_office:'office',process_document:'office',finish_office:'office',
};

/** The neighbourhood a character is in, also while inside a room. */
export async function originOf(client:Pick<PoolClient,'query'>,id:string):Promise<HoodZone> {
  const {rows:[row]}=await client.query<{origin:HoodZone}>('SELECT origin FROM character_positions WHERE character_id=$1',[id]);
  return seats.get(id)?.origin??row?.origin??'district';
}
/** Rejects task actions unless the authoritative position matches the place the task happens. */
export async function locationGuard(client:PoolClient,id:string,action:LifeAction):Promise<{code:string}|null> {
  const zone=zoneFor[action.kind];
  let point:{reach:number;target?:Point}|undefined=undefined, hood:HoodZone|undefined;
  if(action.kind==='start_construction'||action.kind==='pick_material'||action.kind==='place_material') {
    // A new job is taken at the site of the neighbourhood one stands in; an open one stays at its own site.
    const {rows:[job]}=action.kind==='start_construction'?{rows:[]}:await client.query<{hood:HoodZone}>('SELECT hood FROM construction_jobs WHERE character_id=$1 AND completed_at IS NULL',[id]);
    hood=job?.hood??await originOf(client,id);
    const site=siteOf(hood);
    point={reach:site.reach,target:action.kind==='place_material'?site.staging:site.depot};
  }
  if(action.kind==='finish_delivery') {
    // Ownership and address mismatches keep their own error codes; the position is judged against the assigned address.
    const {rows:[open]}=await client.query<{destinationId:string;hood:HoodZone}>(
      'SELECT hood,destination_id AS "destinationId" FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL',[id]);
    if(!open||open.destinationId!==action.destinationId) return null;
    hood=open.hood;
    point={reach:courierArrivalRadius,target:courierOf(open.hood).find(item=>item.id===open.destinationId)?.point};
  }
  if(!zone&&!point) return null;
  // A character connected to the city room is judged by where the room's simulation put it.
  const {rows:[stored]}=await client.query<{zone:Zone;x:number;z:number}>(
    'SELECT zone,x,z FROM character_positions WHERE character_id=$1',[id]
  );
  const row=seats.get(id)??stored;
  // A character that never reported a position is still at the spawn point in the district.
  const here=row??{zone:'district' as Zone,x:-4,z:1};
  if(zone) return here.zone===zone?null:{code:'WRONG_PLACE'};
  if(here.zone!==hood||!point?.target) return {code:'WRONG_PLACE'};
  return distance(here,point.target)<=point.reach+presenceRules.actionSlack?null:{code:'WRONG_PLACE'};
}
