import type {Trade} from '@life/game-config';
import type {PoolClient} from 'pg';

/** Every diploma, certificate and licence of a character. */
export async function documentsOf(client:Pick<PoolClient,'query'>,character:string) {
  const {rows}=await client.query<{v:string}>(
    'SELECT level AS v FROM character_education WHERE character_id=$1 UNION ALL SELECT certificate FROM character_certificates WHERE character_id=$1',[character]);
  return rows.map(row=>row.v);
}
export async function experienceOf(client:Pick<PoolClient,'query'>,character:string):Promise<Record<Trade,number>> {
  const {rows:[row]}=await client.query<Record<Trade,number>>(
    'SELECT market_xp AS market,barber_xp AS barber,office_xp AS office,courier_xp AS courier,construction_xp AS construction FROM life_state WHERE character_id=$1',[character]);
  return row??{market:0,barber:0,office:0,courier:0,construction:0};
}
