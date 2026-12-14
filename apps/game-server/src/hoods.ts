import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {professions,skillLevel,switchedOff,type Profession} from '@life/game-config';
import type {HoodZone,HoodsState} from '@life/shared';
import {growthPoints,hoodIds,isOutdoor,lockOf,portals,specOf,spotOf,workplaces,type Growth} from '@life/world-system';
import {transaction} from './transaction.ts';

type Db=Pick<PoolClient,'query'>;
/** Everything that counts as development, read from the records themselves. */
async function growthOf(db:Db,id:string):Promise<Growth&{home:HoodZone}> {
  const {rows:[row]}=await db.query<{home:HoodZone;skill:number;job:number;wealth:number;documents:number;profession:string|null;rank:number|null;pxp:number;company:boolean;quests:number}>(
    `SELECT c.home_hood AS home,
      (SELECT coalesce(sum(xp),0)::float8 FROM character_skills WHERE character_id=c.id) AS skill,
      coalesce(s.market_xp+s.barber_xp+s.office_xp+s.courier_xp+s.construction_xp,0)::float8 AS job,
      coalesce(s.balance_minor+s.bank_balance_minor,0)::float8 AS wealth,
      ((SELECT count(*) FROM character_education WHERE character_id=c.id AND level<>'basic')+(SELECT count(*) FROM character_certificates WHERE character_id=c.id))::int AS documents,
      e.profession,p.rank,(SELECT coalesce(sum(xp),0)::float8 FROM profession_progress WHERE character_id=c.id) AS pxp,
      EXISTS(SELECT 1 FROM companies WHERE owner_id=c.id AND closed_at IS NULL) AS company,
      (SELECT count(*)::int FROM character_quests WHERE character_id=c.id) AS quests
     FROM characters c LEFT JOIN life_state s ON s.character_id=c.id
      LEFT JOIN profession_employments e ON e.character_id=c.id AND e.ended_at IS NULL
      LEFT JOIN profession_progress p ON p.character_id=c.id AND p.profession=e.profession WHERE c.id=$1`,[id]);
  const {rows:skills}=await db.query<{skill:string;xp:number}>('SELECT skill,xp FROM character_skills WHERE character_id=$1',[id]);
  return {home:row.home,xp:row.skill+row.job,wealthMinor:row.wealth,documents:row.documents,employed:Boolean(row.profession),rank:row.rank??0,professionXp:row.pxp,
    company:row.company,quests:row.quests,workplace:row.profession?professions[row.profession]?.workplace:undefined,skills:Object.fromEntries(skills.map(item=>[item.skill,skillLevel(item.xp)]))};
}
/** Every neighbourhood with its demand. What has been reached once is written down and stays open. */
export async function hoodsOf(db:Db,id:string):Promise<HoodsState> {
  const growth=await growthOf(db,id), points=growthPoints(growth), total=Object.values(points).reduce((a,b)=>a+b,0);
  const locks=hoodIds.map(hood=>lockOf(growth.home,hood,growth));
  const {rows}=await db.query<{hood:HoodZone}>('SELECT hood FROM character_hoods WHERE character_id=$1',[id]);
  const open=new Set(rows.map(row=>row.hood)), fresh=locks.filter(lock=>lock.open&&!open.has(lock.hood)).map(lock=>lock.hood);
  if(fresh.length) await db.query(
    `INSERT INTO character_hoods(character_id,hood,reason,points) SELECT $1,h,CASE WHEN h=$2 THEN 'home' ELSE 'growth' END,$3 FROM unnest($4::text[]) AS list(h) ON CONFLICT DO NOTHING`,
    [id,growth.home,total,fresh]);
  for(const hood of fresh) open.add(hood);
  return {home:growth.home,open:hoodIds.filter(hood=>open.has(hood)),points,locks:locks.map(lock=>({...lock,open:open.has(lock.hood)}))};
}
export async function hoodOpen(db:Db,id:string,hood:HoodZone) {
  // Growth areas belong to no neighbourhood: their land is open to everyone (§18).
  if(specOf[hood]?.growth) return true;
  // A neighbourhood closed from the panel (§40) stays open only to those who live there.
  if(switchedOff(`hood:${hood}`)&&!(await db.query('SELECT 1 FROM characters WHERE id=$1 AND home_hood=$2',[id,hood])).rowCount) return false;
  const {rowCount}=await db.query('SELECT 1 FROM character_hoods WHERE character_id=$1 AND hood=$2',[id,hood]);
  return Boolean(rowCount)||(await hoodsOf(db,id)).open.includes(hood);
}
/** The neighbourhoods a profession cannot do without: those with the only door or the only yard it works at. */
export function hoodsForWork(p:Profession):HoodZone[] {
  const list=new Set<HoodZone>();
  const add=(zone:string)=>{if(isOutdoor(zone)) {if(p.workplace!=='street') list.add(zone);} else {const host=portals[zone as keyof typeof portals].host;if(host!=='district') list.add(host);}};
  add(workplaces[p.workplace].zone);
  for(const duty of p.duties) for(const step of duty.steps) {const {zone}=spotOf(p.workplace,step.spot);if(!step.spot.startsWith('street.')) add(zone);}
  return [...list];
}

export function registerHoods(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/hoods',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const state=await transaction(db,async client=>{
      const {rows:[me]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
      return me&&hoodsOf(client,me.id);
    });
    return state??reply.code(404).send({code:'CHARACTER_REQUIRED'});
  });
}
