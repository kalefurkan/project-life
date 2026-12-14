import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {storePromotion} from '@life/game-config';
import {transfer} from './ledger.ts';
import {isMember,premiumAccount,premiumBalance} from './premium.ts';
import {transaction} from './transaction.ts';

/** §36: what stars and membership add to a company of one's own. */
export function registerPremiumCompany(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const owned=async(client:PoolClient,user:string)=>(await client.query<{character:string;id:string|null;name:string|null;account:string|null}>(
    `SELECT ch.id AS character,c.id,c.name,c.account_id AS account FROM characters ch LEFT JOIN companies c ON c.owner_id=ch.id AND c.closed_at IS NULL WHERE ch.user_id=$1`,[user])).rows[0];

  async function view(client:PoolClient,mine:{character:string;id:string|null;name:string|null;account:string|null}) {
    if(!mine.id) return {company:null};
    const {rows:listings}=await client.query(`SELECT l.id,l.title,p.until_at AS "featuredUntil" FROM job_listings l
      LEFT JOIN premium_promotions p ON p.target=l.id AND p.until_at>clock_timestamp() WHERE l.company_id=$1 AND l.status='open' ORDER BY l.created_at`,[mine.id]);
    const {rows:[advert]}=await client.query<{until:Date}>("SELECT until_at AS until FROM premium_promotions WHERE target=$1 AND kind='advert' AND until_at>clock_timestamp()",[mine.id]);
    // The advanced report and the staff overview belong to the membership.
    let report=null;
    if(await isMember(client,mine.character)) {
      const {rows:lines}=await client.query<{reason:string;amount:string}>(`SELECT t.reason,sum(e.delta_minor) AS amount FROM ledger_entries e JOIN ledger_transfers t ON t.id=e.transfer_id
        WHERE e.account_id=$1 AND t.created_at>clock_timestamp()-interval '30 days' GROUP BY t.reason,sign(e.delta_minor) ORDER BY abs(sum(e.delta_minor)) DESC`,[mine.account]);
      const {rows:staff}=await client.query(`SELECT ch.name,s.position,s.wage_minor::float8 AS "wageMinor" FROM company_staff s JOIN characters ch ON ch.id=s.character_id
        WHERE s.company_id=$1 AND s.ended_at IS NULL ORDER BY s.hired_at`,[mine.id]);
      report={lines:lines.map(line=>({reason:line.reason,amountMinor:Number(line.amount)})),staff};
    }
    return {company:{name:mine.name,listings,advertUntil:advert?.until??null,report}};
  }

  api.get('/premium/company',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    return transaction(db,async client=>{
      const mine=await owned(client,user.id);
      return mine?view(client,mine):reply.code(404).send({code:'CHARACTER_REQUIRED'});
    });
  });

  api.post<{Body:{kind:'listing'|'advert';listingId?:string}}>('/premium/promote',{schema:{body:{type:'object',additionalProperties:false,required:['kind'],
    properties:{kind:{enum:['listing','advert']},listingId:{type:'string',pattern:'^[0-9a-f-]{36}$'}}}}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    return transaction(db,async client=>{
      const mine=await owned(client,user.id);
      if(!mine?.id) return reply.code(409).send({code:'COMPANY_REQUIRED'});
      await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[mine.character]);
      const {kind,listingId}=request.body, target=kind==='advert'?mine.id:listingId;
      if(kind==='listing'&&!(await client.query("SELECT 1 FROM job_listings WHERE id=$1 AND company_id=$2 AND status='open'",[target??null,mine.id])).rowCount)
        return reply.code(409).send({code:'LISTING_MISSING'});
      // While it still runs, asking again costs nothing and changes nothing.
      if((await client.query('SELECT 1 FROM premium_promotions WHERE target=$1 AND until_at>clock_timestamp()',[target])).rowCount) return view(client,mine);
      const stars=kind==='advert'?storePromotion.advertStars:storePromotion.listingStars;
      if(await premiumBalance(client,mine.character)<stars) return reply.code(409).send({code:'STARS_SHORT'});
      await transfer(client,'premium_store',premiumAccount(mine.character),stars,'premium_spend');
      await client.query(`INSERT INTO premium_promotions(target,kind,company_id,until_at) VALUES ($1,$2,$3,clock_timestamp()+$4*interval '1 day')
        ON CONFLICT (target) DO UPDATE SET until_at=excluded.until_at`,[target,kind,mine.id,storePromotion.days]);
      return view(client,mine);
    });
  });
}
