import type {PoolClient} from 'pg';
import {applySettings,type Settings} from '@life/game-config';

/** §40: the stored changes to the game's numbers, applied to the running process. */
export async function loadSettings(db:Pick<PoolClient,'query'>):Promise<Settings> {
  const {rows}=await db.query<{key:string;value:number|false}>('SELECT key,value FROM game_settings');
  const settings=Object.fromEntries(rows.map(row=>[row.key,row.value]));
  applySettings(settings);
  return settings;
}
