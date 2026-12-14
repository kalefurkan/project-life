import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool} from 'pg';
import type {NewsItem} from '@life/shared';

/** §34 news: what the state has already made public. Nothing personal, nothing a player wrote freely. */
export function registerNews(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/news',async(request,reply)=>{
    if(!await identity(request)) return reply.code(401).send({code:'SIGN_IN'});
    const {rows}=await db.query<NewsItem>(`
      (SELECT 'mayor' AS kind,coalesce(c.name,'') AS subject,r.office_id AS detail,r.published_at AS at
         FROM municipal_election_results r LEFT JOIN characters c ON c.id=r.winner_id)
      UNION ALL (SELECT 'presidency',status,'',published_at FROM presidency_election_results)
      UNION ALL (SELECT 'tax',f.kind||':'||f.scope,f.basis_points::text,p.created_at
         FROM fiscal_rate_changes f JOIN public_administration p ON p.id=f.record_id)
      UNION ALL (SELECT 'project',title,'',municipal_accepted_at FROM tenders WHERE kind='municipal' AND status='delivered')
      UNION ALL (SELECT 'sponsor',c.name,'',p.until_at-interval '7 days' FROM premium_promotions p JOIN companies c ON c.id=p.company_id
         WHERE p.kind='advert' AND p.until_at>clock_timestamp() AND c.closed_at IS NULL)
      ORDER BY at DESC LIMIT 30`);
    return {items:rows};
  });
}
