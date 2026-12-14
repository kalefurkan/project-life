import {expect} from '@playwright/test';
import {createRequire} from 'node:module';
import {tokenHash} from '../apps/game-server/src/credentials';
import type {Zone} from '../packages/shared/src/index';
import {courierDestinations,constructionPoints,isOutdoor,portals} from '../packages/world-system/src/index';

type Db = {query:(sql:string,values?:unknown[])=>Promise<{rows:Record<string,unknown>[]}>; end:()=>Promise<void>};
const require=createRequire(new URL('../apps/game-server/package.json',import.meta.url));
const {Pool}=require('pg') as {Pool:new(options:{connectionString:string;max:number})=>Db};
let pool:Db|undefined;
export function testDb() {
  return pool??=new Pool({connectionString:process.env.LIFE_TEST_DATABASE_URL!,max:6});
}

export type At = {zone:Zone; x:number; z:number};
export const spots={
  market:{zone:'market',...portals.market.spawn} as At,
  barber:{zone:'barber',...portals.barber.spawn} as At,
  office:{zone:'office',...portals.office.spawn} as At,
  depot:{zone:'district',...constructionPoints.depot} as At,
  staging:{zone:'district',...constructionPoints.staging} as At,
  park:{zone:'district',...courierDestinations[0].point} as At,
  hall:{zone:'w_hall',...portals.w_hall.spawn} as At,
  gallery:{zone:'w_gallery',...portals.w_gallery.spawn} as At,
  street:{zone:'district',x:-4,z:1} as At,
};

/** Test fixture only: puts a signed-in character at a place, bypassing movement rules. */
export async function place(headers:{cookie:string},at:At) {
  const token=headers.cookie.split('=')[1];
  const result=await testDb().query(
    `INSERT INTO character_positions(character_id,zone,origin,x,z)
     SELECT c.id,$2,$5,$3,$4 FROM characters c JOIN sessions s ON s.user_id=c.user_id WHERE s.token_hash=$1
     ON CONFLICT (character_id) DO UPDATE SET zone=EXCLUDED.zone,origin=EXCLUDED.origin,x=EXCLUDED.x,z=EXCLUDED.z,place='',sequence=character_positions.sequence,
       budget=4,moved_at=clock_timestamp() RETURNING character_id`,
    [tokenHash(token),at.zone,at.x,at.z,isOutdoor(at.zone)?at.zone:portals[at.zone].host]
  );
  if(result.rows.length!==1) throw new Error('No character for this session');
}

/** Test fixture only: sets the movement budget and how long ago the last accepted move happened. */
export async function setBudget(headers:{cookie:string},budget:number,secondsAgo:number) {
  await testDb().query(
    `UPDATE character_positions SET budget=$2,moved_at=clock_timestamp()-$3*interval '1 second'
     WHERE character_id=(SELECT c.id FROM characters c JOIN sessions s ON s.user_id=c.user_id WHERE s.token_hash=$1)`,
    [tokenHash(headers.cookie.split('=')[1]),budget,secondsAgo]
  );
}

/** Test fixture only: makes the character older by whole game years (the calendar counts from creation). */
export async function grow(headers:{cookie:string},years:number) {
  await testDb().query(
    `UPDATE characters SET born_year=born_year-$2::float8
     WHERE user_id=(SELECT user_id FROM sessions WHERE token_hash=$1)`,
    [tokenHash(headers.cookie.split('=')[1]),years]
  );
}

/** Test fixture only: pays money into a wallet from the treasury, with a matching ledger entry. */
export async function credit(headers:{cookie:string},amountMinor:number) {
  const db=testDb();
  const {rows:[row]}=await db.query(
    `SELECT c.id FROM characters c JOIN sessions s ON s.user_id=c.user_id WHERE s.token_hash=$1`,[tokenHash(headers.cookie.split('=')[1])]);
  const id=row.id as string;
  await db.query('UPDATE life_state SET balance_minor=balance_minor+$2 WHERE character_id=$1',[id,amountMinor]);
  await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',$2,'starting_grant')",['wallet:'+id,amountMinor]);
}

/** Test fixture only: gives a character the experience of a skill. */
export async function teach(headers:{cookie:string},xp:Record<string,number>) {
  for(const [skill,value] of Object.entries(xp)) await testDb().query(
    `INSERT INTO character_skills(character_id,skill,xp) SELECT c.id,$2,$3 FROM characters c JOIN sessions s ON s.user_id=c.user_id WHERE s.token_hash=$1
     ON CONFLICT (character_id,skill) DO UPDATE SET xp=$3`,[tokenHash(headers.cookie.split('=')[1]),skill,value]);
}

/** Test fixture only: hands over certificates or licences. */
export async function certify(headers:{cookie:string},...ids:string[]) {
  await testDb().query(
    `INSERT INTO character_certificates(character_id,certificate) SELECT c.id,unnest($2::text[]) FROM characters c JOIN sessions s ON s.user_id=c.user_id
     WHERE s.token_hash=$1 ON CONFLICT DO NOTHING`,[tokenHash(headers.cookie.split('=')[1]),ids]);
}

/** Test fixture only: opens neighbourhoods without the development they ask for. */
export async function unlock(headers:{cookie:string},...hoods:string[]) {
  await testDb().query(
    `INSERT INTO character_hoods(character_id,hood,reason,points) SELECT c.id,unnest($2::text[]),'growth',0 FROM characters c JOIN sessions s ON s.user_id=c.user_id
     WHERE s.token_hash=$1 ON CONFLICT DO NOTHING`,[tokenHash(headers.cookie.split('=')[1]),hoods]);
}

/**
 * Test fixture only: earlier runs leave the growth-area plots bought and built on. When few are left, every plot not held for
 * a tender goes back to the city as empty land, with its projects cancelled and its flats released.
 */
export async function recyclePlots(least=20) {
  const db=testDb();
  const {rows:[{free}]}=await db.query("SELECT 90-count(*)::int AS free FROM properties WHERE hood LIKE 'g\\_%' AND parent_id IS NULL AND (owner_id IS NOT NULL OR reserved OR type<>'land')");
  if(Number(free)>=least) return;
  const {rows}=await db.query(`SELECT id FROM properties WHERE hood LIKE 'g\\_%' AND parent_id IS NULL AND (NOT reserved OR NOT EXISTS (SELECT 1 FROM tenders t WHERE t.property_id=properties.id AND t.kind='build' AND t.status IN ('open','awarded')))
     AND (reserved OR owner_id IS NOT NULL OR type<>'land' OR build_type IS NOT NULL)
     -- A test running now keeps its plot: only owners made more than 3 minutes ago lose theirs.
     AND NOT EXISTS (SELECT 1 FROM characters c WHERE c.id=properties.owner_id AND c.created_at>now()-interval '3 minutes')`);
  for(const {id} of rows) {
    await db.query("UPDATE construction_projects SET status='cancelled' WHERE property_id=$1 AND status IN ('offered','active')",[id]);
    await db.query('UPDATE properties SET owner_id=NULL,tenant_id=NULL,parent_id=NULL WHERE parent_id=$1',[id]);
    await db.query("UPDATE properties SET owner_id=NULL,type='land',use='empty',development=0,build_type=NULL,reserved=false,sale_minor=NULL,rent_minor=NULL,tenant_id=NULL WHERE id=$1",[id]);
  }
}

/** The screen keeps its cards folded behind logos: unfold one, or pick an entry of the menu. */
export async function hud(page:import('@playwright/test').Page,logo:'Telefon'|'İhtiyaçlar'|'Görevler'|'Sana açık olanlar'|'Harita'|'Kamera') {
  const button=page.getByRole('button',{name:logo,exact:true});
  // On a wide screen the map, the needs and the task are out already and have no logo.
  if((logo==='İhtiyaçlar'||logo==='Görevler'||logo==='Harita')&&await page.evaluate(()=>matchMedia('(min-width:1000px) and (min-height:600px) and (pointer:fine)').matches)) return;
  if(await button.getAttribute('aria-expanded')!=='true') await button.click();
}
export async function menu(page:import('@playwright/test').Page,entry:string) {
  await hud(page,'Telefon');
  const app=({Devlet:'Belediye',Sohbet:'Mesajlar','Çanta':'Envanter','Mülkler':'Emlak','Şirket':'Şirket yönetimi',Kontroller:'Yardım merkezi'} as Record<string,string>)[entry]??entry;
  await page.locator('.phone-home').getByRole('button',{name:app,exact:true}).click();
}

/** A place with many choices shows one button; this opens its list. */
export async function choices(page:import('@playwright/test').Page,place:RegExp) {
  const button=page.getByRole('button',{name:place});
  await button.click({timeout:30_000});
  await expect(page.getByRole('button',{name:'Listeyi kapat'})).toBeVisible({timeout:30_000});
}
