import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {expect,test} from 'vitest';
import {country,decisions,districtOfRow,districts,gameDayIndex,gameDayMs,offices} from '../packages/game-config/src/index';
import type {GovernmentState} from '../packages/shared/src/index';
import {arrivalOf,hoodIds,municipalSite,publicFacilitySite,specOf} from '../packages/world-system/src/index';
import {collectCorporateTax} from '../apps/game-server/src/corporate-tax';
import {lockCompany} from '../apps/game-server/src/company';
import {incomeTax,propertyTaxBetween,rateOf} from '../apps/game-server/src/fiscal';
import {takeVehicle} from '../apps/game-server/src/vehicles';
import {transaction} from '../apps/game-server/src/transaction';
import {tenderSweep} from '../apps/game-server/src/business';
import {createServer} from '../apps/game-server/src/server';
import {grow,place,testDb} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

test('a fictional country with one played province, four districts covering every neighbourhood, and the asked institutions',()=>{
  expect(country.provinces.filter(p=>p.played)).toHaveLength(1);
  const counted=districts.map(d=>hoodIds.filter(id=>districtOfRow(specOf[id].row).id===d.id).length);
  expect(counted.every(n=>n>0)).toBe(true);
  expect(counted.reduce((a,b)=>a+b,0)).toBe(hoodIds.length);
  const kinds=new Set(offices.map(o=>o.institution));
  for(const kind of ['presidency','parliament','ministry','governorship','district_governorship','municipality','police','military','justice','tax','public_bank']) expect(kinds.has(kind as never)).toBe(true);
  // Critical decisions never rest with one office.
  for(const rule of Object.values(decisions)) expect(rule.approvers.length).toBeGreaterThanOrEqual(2);
});

async function person(server:ReturnType<typeof createServer>,name:string,years=20) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'State-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  if(years) await grow(headers,years);
  const act=async(body:Record<string,unknown>)=>{const r=await server.inject({method:'POST',url:'/api/government/action',headers,payload:body});return {status:r.statusCode,body:r.json()};};
  const look=async()=>(await server.inject({method:'GET',url:'/api/government',headers})).json() as GovernmentState;
  return {id:created.json().character.id as string,headers,act,look,name};
}

run('offices are appointed by a manager, a critical decision needs every approving office, and NPC deputies never decide',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  const before=(await db.query('SELECT npc_share AS v FROM supply_settings')).rows[0].v;
  const seats=['president','minister_finance','minister_economy'];
  try {
    await db.query('DELETE FROM government_votes WHERE decision_id IN (SELECT id FROM government_decisions WHERE power=$1)',['npc_share']);
    await db.query("DELETE FROM government_decisions WHERE power='npc_share'");
    await db.query('DELETE FROM government_offices WHERE office_id=ANY($1)',[seats]);
    const tag=[...randomUUID().replace(/-/g,'').slice(0,6)].map(ch=>'abcdefghjklmnoprstuvyz'[parseInt(ch,16)]).join('').replace(/^./,c=>c.toUpperCase());
    const admin=await person(server,'Yönetici '+tag), eco=await person(server,'Ekonomi '+tag), pres=await person(server,'Başkan '+tag), fin=await person(server,'Maliye '+tag);
    const young=await person(server,'Genç '+tag,0);
    const appoint=(officeId:string,name:string|null)=>server.inject({method:'POST',url:'/api/admin/government',headers:admin.headers,payload:{officeId,name}});
    expect((await appoint('president',pres.name)).statusCode).toBe(404); // not a manager yet
    await db.query('UPDATE users SET is_admin=true WHERE id=(SELECT user_id FROM characters WHERE id=$1)',[admin.id]);
    expect((await appoint('president',young.name)).json()).toEqual({code:'TOO_YOUNG'});
    expect((await appoint('nope','x')).json()).toEqual({code:'OFFICE_UNKNOWN'});
    expect((await appoint('minister_economy',eco.name)).statusCode).toBe(200);
    expect((await appoint('president',eco.name)).json()).toEqual({code:'OFFICE_HELD'});

    // The state as a citizen sees it: every neighbourhood has a headman's office kept by an NPC deputy.
    const seen=await young.look();
    expect(seen.country).toBe(country.name);
    expect(seen.offices.find(o=>o.id==='minister_economy')?.holder?.name).toBe(eco.name);
    expect(seen.offices.filter(o=>o.institution==='headman')).toHaveLength(hoodIds.length);
    expect(seen.mine).toEqual([]);
    expect((await young.act({kind:'propose',power:'npc_share',value:50})).body).toEqual({code:'POWER_NOT_HELD'});

    expect((await eco.act({kind:'propose',power:'npc_share',value:10})).body).toEqual({code:'POWER_BOUNDS'});
    const proposed=await eco.act({kind:'propose',power:'npc_share',value:60});
    expect(proposed.status).toBe(200);
    expect((await eco.act({kind:'propose',power:'npc_share',value:70})).body).toEqual({code:'DECISION_OPEN'});
    const open=(proposed.body as GovernmentState).decisions.find(d=>d.status==='open')!;
    // With the approving offices held by NPC deputies nothing passes.
    expect(open.votes.every(v=>v.npc&&v.approve===null)).toBe(true);
    expect((await eco.act({kind:'vote',decisionId:open.id,approve:true})).body).toEqual({code:'VOTE_NOT_ALLOWED'});

    expect((await appoint('president',pres.name)).statusCode).toBe(200);
    expect((await appoint('minister_finance',fin.name)).statusCode).toBe(200);
    expect((await pres.act({kind:'vote',decisionId:open.id,approve:true})).status).toBe(200);
    expect((await pres.act({kind:'vote',decisionId:open.id,approve:true})).body).toEqual({code:'VOTE_CAST'});
    expect(Number((await db.query('SELECT npc_share AS v FROM supply_settings')).rows[0].v)).not.toBe(.6);
    const passed=(await fin.act({kind:'vote',decisionId:open.id,approve:true})).body as GovernmentState;
    expect(passed.decisions.find(d=>d.id===open.id)?.status).toBe('passed');
    expect(Number((await db.query('SELECT npc_share AS v FROM supply_settings')).rows[0].v)).toBe(.6);

    // One no is enough to stop a proposal.
    const again=(await eco.act({kind:'propose',power:'npc_share',value:80})).body as GovernmentState;
    const second=again.decisions.find(d=>d.status==='open')!;
    expect((await fin.act({kind:'vote',decisionId:second.id,approve:false})).status).toBe(200);
    expect((await pres.act({kind:'vote',decisionId:second.id,approve:true})).body).toEqual({code:'DECISION_CLOSED'});
    expect(Number((await db.query('SELECT npc_share AS v FROM supply_settings')).rows[0].v)).toBe(.6);

    // Resigning hands the office back; the manager can also clear it.
    expect((await pres.act({kind:'resign'})).status).toBe(200);
    expect((await pres.look()).offices.find(o=>o.id==='president')?.holder).toBeNull();
    expect((await appoint('minister_economy',null)).statusCode).toBe(200);
    expect((await db.query("SELECT count(*)::int AS n FROM admin_audit WHERE event='government' AND user_id=(SELECT user_id FROM characters WHERE id=$1)",[admin.id])).rows[0].n).toBe(4);
  } finally {
    await db.query('DELETE FROM government_offices WHERE office_id=ANY($1)',[seats]);
    await db.query('UPDATE supply_settings SET npc_share=$1',[before]);
    await server.close();
  }
});

run('the mayor proposes within their district and only its district governor can review',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  const tag=[...randomUUID().slice(0,6)].map(ch=>'abcdefghijklmnop'[parseInt(ch,16)]).join('');
  const mayor=await person(server,'Başkan '+tag);
  const reviewer=await person(server,'Kaymakam '+tag);
  const outsider=await person(server,'Oyuncu '+tag);
  try {
    await db.query("INSERT INTO government_offices(office_id,character_id) VALUES ('mayor_kiyi',$1),('kaymakam_kiyi',$2)",[mayor.id,reviewer.id]);
    const proposal={kind:'propose_municipal_project',project:'park',hood:'n_marti'};
    expect((await outsider.act(proposal)).body).toEqual({code:'PROJECT_WRONG_DISTRICT'});
    expect((await mayor.act({...proposal,hood:'district'})).body).toEqual({code:'PROJECT_WRONG_DISTRICT'});
    expect((await mayor.act(proposal)).status).toBe(200);
    expect((await mayor.act(proposal)).body).toEqual({code:'PROJECT_ALREADY_SUBMITTED'});
    const project=(await outsider.look()).municipalProjects.find(p=>p.proposer===mayor.name)!;
    expect(project.status).toBe('submitted');
    const review={kind:'review_municipal_project',proposalId:project.id,approve:true};
    expect((await outsider.act(review)).body).toEqual({code:'PROJECT_REVIEW_PERMISSION'});
    expect((await mayor.act(review)).body).toEqual({code:'PROJECT_REVIEW_PERMISSION'});
    expect((await reviewer.act(review)).status).toBe(200);
    expect((await outsider.look()).municipalProjects.find(p=>p.id===project.id)).toMatchObject({status:'reviewed',reviewer:reviewer.name});
    expect((await reviewer.act(review)).body).toEqual({code:'PROJECT_REVIEW_CLOSED'});
    const request=(proposalId:string)=>({kind:'request_municipal_allocation',proposalId,amountMinor:2_000_000});
    expect((await outsider.act(request(project.id))).body).toEqual({code:'MUNICIPAL_BUDGET_PERMISSION'});
    expect((await mayor.act(request(project.id))).status).toBe(200);
    expect((await mayor.act(request(project.id))).body).toEqual({code:'MUNICIPAL_ALLOCATION_EXISTS'});
    const secondProposal=await mayor.act({...proposal,project:'public_space'});
    expect(secondProposal.status).toBe(200);
    const second=(await mayor.look()).municipalProjects.find(p=>p.proposer===mayor.name&&p.kind==='public_space')!;
    expect((await mayor.act(request(second.id))).body).toEqual({code:'MUNICIPAL_PROJECT_NOT_REVIEWED'});
    expect((await reviewer.act({...review,proposalId:second.id})).status).toBe(200);
    expect((await mayor.act(request(second.id))).status).toBe(200);
    const allocations=(await mayor.look()).allocations.filter(a=>a.proposer===mayor.name);
    const approve=(allocationId:string)=>({kind:'decide_municipal_allocation',allocationId,approve:true});
    expect((await reviewer.act(approve(allocations[0].id))).body).toEqual({code:'MUNICIPAL_BUDGET_PERMISSION'});
    await db.query("INSERT INTO government_offices(office_id,character_id) VALUES ('minister_finance',$1)",[outsider.id]);
    const decisions=await Promise.all(allocations.map(a=>outsider.act(approve(a.id))));
    expect(decisions.map(d=>d.status).sort()).toEqual([200,409]);
    expect(decisions.find(d=>d.status===409)?.body).toEqual({code:'MUNICIPAL_BUDGET_LIMIT'});
    const approved=(await mayor.look()).allocations.find(a=>a.proposer===mayor.name&&a.status==='approved')!;
    const pending=allocations.find(a=>a.id!==approved.id)!;
    const publish=(allocationId:string)=>({kind:'publish_municipal_tender',allocationId});
    expect((await mayor.act(publish(pending.id))).body).toEqual({code:'MUNICIPAL_TENDER_NEEDS_ALLOCATION'});
    expect((await outsider.act(publish(approved.id))).body).toEqual({code:'MUNICIPAL_BUDGET_PERMISSION'});
    const tenderResults=await Promise.all([mayor.act(publish(approved.id)),mayor.act(publish(approved.id))]);
    expect(tenderResults.map(result=>result.status).sort()).toEqual([200,409]);
    expect(tenderResults.find(result=>result.status===409)?.body).toEqual({code:'MUNICIPAL_TENDER_EXISTS'});
    expect((await mayor.look()).allocations.find(a=>a.id===approved.id)?.tenderStatus).toBe('open');
    const {rows}=await db.query("SELECT kind,max_minor,status FROM tenders WHERE municipal_allocation_id=$1",[approved.id]);
    expect(rows).toEqual([{kind:'municipal',max_minor:2_000_000,status:'open'}]);
    const tenderId=(await mayor.look()).allocations.find(a=>a.id===approved.id)!.tenderId!;
    const fund=500_000, offer=140_000, account='fixture-company:'+randomUUID();
    await db.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
    const {rows:[company]}=await db.query(
      "INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor) VALUES($1,$2,'sole','construction',$3,$4) RETURNING id",
      [outsider.id,'Yapı '+tag,account,fund]);
    await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES($1,'treasury',$2,'company_funding')",
      [account,fund]);
    await place(outsider.headers,{zone:'w_hall',x:0,z:0});
    const bid=await server.inject({method:'POST',url:'/api/company/action',headers:outsider.headers,
      payload:{kind:'bid_tender',tenderId,amountMinor:offer,requestId:randomUUID()}});
    expect(bid.statusCode,bid.body).toBe(200);
    const day=gameDayIndex(Date.now());
    await db.query('UPDATE tenders SET closes_day=$2 WHERE id=$1',[tenderId,day]);
    const {Pool}=createRequire(new URL('../apps/game-server/package.json',import.meta.url))('pg');
    const pool=new Pool({connectionString:databaseUrl,max:1});
    try {await tenderSweep(pool,day);} finally {await pool.end();}

    const improvements=(hood:string)=>server.inject({method:'GET',url:'/api/government/improvements?hood='+hood});
    expect((await improvements('n_marti')).json()).toEqual([]);
    const start={kind:'start_municipal_work',tenderId}, finish={kind:'finish_municipal_work',tenderId};
    const accept={kind:'accept_municipal_delivery',tenderId};
    expect((await mayor.act(start)).body).toEqual({code:'MUNICIPAL_WORK_PERMISSION'});
    expect((await outsider.act(start)).body).toEqual({code:'MUNICIPAL_WORK_SITE'});
    expect((await reviewer.act(accept)).body).toEqual({code:'MUNICIPAL_WORK_INCOMPLETE'});
    const site={zone:'n_marti' as const,...arrivalOf('n_marti')};
    await place(outsider.headers,site);
    for(let step=1;step<=3;step++) {
      expect((await outsider.act(start)).status).toBe(200);
      expect((await outsider.act(finish)).body).toEqual({code:'WORK_NOT_READY'});
      await db.query("UPDATE municipal_tender_work SET ready_at=clock_timestamp()-interval '1 second' WHERE tender_id=$1 AND step=$2",[tenderId,step]);
      expect((await outsider.act(finish)).status).toBe(200);
    }
    expect((await outsider.act(accept)).body).toEqual({code:'MUNICIPAL_ACCEPT_PERMISSION'});
    await place(reviewer.headers,{zone:'w_hall',x:0,z:0});
    expect((await reviewer.act(accept)).body).toEqual({code:'MUNICIPAL_WORK_SITE'});
    await place(reviewer.headers,site);
    const receipts=await Promise.all([reviewer.act(accept),reviewer.act(accept)]);
    expect(receipts.map(r=>r.status).sort()).toEqual([200,409]);
    expect((await outsider.look()).allocations.find(a=>a.id===approved.id)).toMatchObject({
      tenderStatus:'delivered',progress:3,paidMinor:offer,acceptedBy:reviewer.name,
    });
    expect((await improvements('n_marti')).json()).toEqual([approved.project]);
    const treasury=await server.inject({method:'GET',url:'/api/government/treasury'});
    expect(treasury.statusCode).toBe(200);
    expect(treasury.json().payments).toContainEqual({category:approved.project,amountMinor:offer});
    expect((await improvements('district')).json()).toEqual([]);
    expect((await improvements('missing')).statusCode).toBe(400);
    expect((await db.query('SELECT balance_minor FROM companies WHERE id=$1',[company.id])).rows[0].balance_minor).toBe(fund+offer);
    expect((await db.query("SELECT amount_minor FROM ledger_transfers WHERE debit_account=$1 AND reason='tender_payment'",[account])).rows)
      .toEqual([{amount_minor:offer}]);

    expect((await mayor.look()).budgets.find(b=>b.districtId==='kiyi')).toMatchObject({ceilingMinor:2_500_000,approvedMinor:offer});
  } finally {
    await db.query('DELETE FROM tender_bids WHERE tender_id IN (SELECT id FROM tenders WHERE municipal_allocation_id IN (SELECT id FROM municipal_allocations WHERE proposer_id=$1))',[mayor.id]);
    await db.query('DELETE FROM tenders WHERE municipal_allocation_id IN (SELECT id FROM municipal_allocations WHERE proposer_id=$1)',[mayor.id]);
    await db.query('DELETE FROM municipal_allocations WHERE proposer_id=$1',[mayor.id]);
    await db.query('DELETE FROM municipal_project_proposals WHERE proposer_id=$1',[mayor.id]);
    await db.query('DELETE FROM government_offices WHERE character_id=ANY($1)',[[mayor.id,reviewer.id,outsider.id]]);
    await server.close();
  }
});

run('public officers can staff services, review budgets, legislate and confirm cabinet appointments',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  const tag=[...randomUUID().slice(0,6)].map(ch=>'abcdefghijklmnop'[parseInt(ch,16)]).join('');
  const roles=['mayor_yayla','kaymakam_yayla','governor','president','minister_finance',
    'deputy_1','deputy_2','deputy_3','deputy_4','deputy_5'];
  const people=[];
  for(const [index] of [...roles,'worker','candidate'].entries()) {
    people.push(await person(server,`Kamu${'abcdefghijkl'[index]} ${tag}`));
  }
  const [mayor,county,governor,president,finance,...others]=people;
  const deputies=others.slice(0,5), [worker,candidate]=others.slice(5);
  const all=people.map(item=>item.id), fixtureElection=new Date('2090-01-01T00:00:00Z');
  const create=async(actor:typeof mayor,action:string,scope:string,target='',value=0,title=action.replaceAll('_',' '))=>{
    const result=await actor.act({kind:'create_public_record',action,scope,target,title,detail:'Yetki ve bütçe denetimi için gerekçe.',value});
    expect(result.status,JSON.stringify(result.body.code)).toBe(200);
    return (result.body as GovernmentState).records.find(row=>row.author===actor.name&&row.title===title&&row.scope===scope)!;
  };
  const vote=(actor:typeof mayor,id:string,approve=true)=>actor.act({kind:'vote_public_record',id,approve});
  const complete=(actor:typeof mayor,id:string)=>actor.act({kind:'complete_public_record',id,outcome:'Hizmet yerinde kontrol edilerek tamamlandı.'});
  try {
    for(const [index,office] of roles.entries()) {
      await db.query('INSERT INTO government_offices(office_id,character_id) VALUES($1,$2)',[office,people[index].id]);
    }
    const open={kind:'open_municipal_vacancy',district:'yayla',role:'parks',shifts:2};
    expect((await county.act(open)).body).toEqual({code:'PUBLIC_PERMISSION'});
    expect((await mayor.act({...open,district:'kiyi'})).body).toEqual({code:'PUBLIC_PERMISSION'});
    expect((await mayor.act(open)).status).toBe(200);
    const vacancy=(await worker.look()).vacancies.find(item=>item.role==='parks'&&item.districtId==='yayla')!;
    const hire={kind:'hire_municipal_worker',id:vacancy.id,candidateId:worker.id};
    expect((await mayor.act(hire)).body).toEqual({code:'MUNICIPAL_APPLICANT_UNAVAILABLE'});
    expect((await worker.act({kind:'apply_municipal_vacancy',id:vacancy.id})).status).toBe(200);
    expect((await worker.look()).vacancies.find(v=>v.id===vacancy.id)?.applicants).toEqual([]);
    expect((await mayor.look()).vacancies.find(v=>v.id===vacancy.id)?.applicants).toEqual([{id:worker.id,name:worker.name}]);
    expect((await mayor.act(hire)).status).toBe(200);
    const service=await create(mayor,'service','yayla',vacancy.id);
    expect((await complete(mayor,service.id)).body).toEqual({code:'PUBLIC_PERMISSION'});
    expect((await complete(worker,service.id)).status).toBe(200);
    const start={kind:'start_municipal_shift',id:vacancy.id}, finish={kind:'finish_municipal_shift',id:vacancy.id};
    await place(worker.headers,{zone:'district',x:0,z:0});
    expect((await worker.act(start)).body).toEqual({code:'MUNICIPAL_SHIFT_LOCATION'});
    await place(worker.headers,{zone:'n_karacam',...arrivalOf('n_karacam')});
    expect((await worker.act(start)).status).toBe(200);
    expect((await worker.act(finish)).body).toEqual({code:'WORK_NOT_READY'});
    await db.query("UPDATE municipal_vacancies SET ready_at=clock_timestamp()-interval '1 second' WHERE id=$1",[vacancy.id]);
    const payments=await Promise.all([worker.act(finish),worker.act(finish)]);
    expect(payments.map(result=>result.status).sort()).toEqual([200,409]);
    expect((await db.query("SELECT count(*)::int AS n FROM ledger_transfers WHERE debit_account=$1 AND reason='payroll'",['wallet:'+worker.id])).rows[0].n).toBe(1);

    const coordination=await create(county,'district_coordination','yayla','mayor_yayla');
    expect((await complete(governor,coordination.id)).body).toEqual({code:'PUBLIC_PERMISSION'});
    expect((await complete(mayor,coordination.id)).status).toBe(200);
    const provincial=await create(governor,'provincial_coordination','cinar','kaymakam_yayla');
    expect((await complete(county,provincial.id)).status).toBe(200);
    const inspection=await create(county,'district_inspection','yayla','mayor_yayla');
    expect((await complete(county,inspection.id)).status).toBe(200);
    const admin=await create(county,'district_administration','yayla','mayor_yayla');
    expect((await complete(mayor,admin.id)).status).toBe(200);
    expect((await mayor.act({kind:'propose_municipal_project',project:'park',hood:'n_karacam'})).status).toBe(200);
    const project=(await mayor.look()).municipalProjects.find(p=>p.proposer===mayor.name)!;
    const audit=await create(governor,'project_audit','cinar',project.id);
    expect((await complete(governor,audit.id)).status).toBe(200);

    const candidates=deputies.slice(0,3).map(d=>({candidateId:d.id,winner:true}));
    await db.query(`INSERT INTO municipal_council_results(election_at,district_id,term_ends_at,candidates)
      VALUES($1,'yayla',$1::timestamptz+interval '30 days',$2)`,[fixtureElection,JSON.stringify(candidates)]);
    expect((await mayor.act({kind:'create_public_record',action:'local_tax',scope:'yayla',target:'property',
      title:'Mülk oranı',detail:'Yerel vergi önerisi',value:501})).body).toEqual({code:'POWER_BOUNDS'});
    const localTax=await create(mayor,'local_tax','yayla','property',3);
    expect((await vote(finance,localTax.id)).body).toEqual({code:'PUBLIC_PERMISSION'});
    for(const deputy of deputies.slice(0,3)) expect((await vote(deputy,localTax.id)).status).toBe(200);
    expect((await mayor.look()).records.find(r=>r.id===localTax.id)?.status).toBe('approved');

    const {rows:[newCompany]}=await db.query("INSERT INTO ledger_accounts(id) VALUES($1) RETURNING id",['fixture-sites:'+randomUUID()]);
    const {rows:[contractor]}=await db.query(`INSERT INTO companies(owner_id,name,kind,sector,account_id)
      VALUES($1,$2,'sole','construction',$3) RETURNING id`,[candidate.id,'Kamu Yapı '+tag,newCompany.id]);
    for(const kind of ['new_road','new_park'] as const) {
      const hood='n_karacam', site=municipalSite(hood,kind)!;
      expect(site).toBeDefined();
      const proposal={kind:'propose_municipal_project',project:kind,hood};
      expect((await mayor.act(proposal)).status).toBe(200);
      expect((await mayor.act(proposal)).body).toEqual({code:'PROJECT_ALREADY_SUBMITTED'});
      const proposed=(await mayor.look()).municipalProjects.find(p=>p.kind===kind&&p.hood===hood)!;
      expect((await county.act({kind:'review_municipal_project',proposalId:proposed.id,approve:true})).status).toBe(200);
      expect((await mayor.act({kind:'request_municipal_allocation',proposalId:proposed.id,amountMinor:10000})).status).toBe(200);
      const allocation=(await mayor.look()).allocations.find(a=>a.proposalId===proposed.id)!;
      expect((await finance.act({kind:'decide_municipal_allocation',allocationId:allocation.id,approve:true})).status).toBe(200);
      expect((await mayor.act({kind:'publish_municipal_tender',allocationId:allocation.id})).status).toBe(200);
      const tenderId=(await mayor.look()).allocations.find(a=>a.id===allocation.id)!.tenderId!;
      await db.query("UPDATE tenders SET status='awarded' WHERE id=$1",[tenderId]);
      await db.query(`INSERT INTO tender_bids(tender_id,company_id,amount_minor,bond_minor,status)
        VALUES($1,$2,8000,1000,'won')`,[tenderId,contractor.id]);
      await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES('tender_bonds','treasury',1000,'tender_bond')");
      await place(candidate.headers,{zone:hood,...arrivalOf(hood)});
      const start={kind:'start_municipal_work',tenderId};
      expect((await candidate.act(start)).body).toEqual({code:'MUNICIPAL_WORK_SITE'});
      await place(candidate.headers,{zone:hood,x:site.x,z:site.z});
      await place(county.headers,{zone:hood,x:site.x,z:site.z});
      for(let i=0;i<3;i++) {
        expect((await candidate.act(start)).status).toBe(200);
        await db.query("UPDATE municipal_tender_work SET ready_at=clock_timestamp()-interval '1 second' WHERE tender_id=$1",[tenderId]);
        expect((await candidate.act({kind:'finish_municipal_work',tenderId})).status).toBe(200);
      }
      expect((await county.act({kind:'accept_municipal_delivery',tenderId})).status).toBe(200);
      expect((await mayor.act(proposal)).body).toEqual({code:'PROJECT_ALREADY_SUBMITTED'});
    }
    const completedSites=await server.inject({method:'GET',url:'/api/government/improvements?hood=n_karacam'});
    expect(completedSites.json()).toEqual(['new_park','new_road']);


    const law=await create(deputies[0],'tax_law','national','income',800,'Gelir vergisi yasası');
    const day=gameDayIndex(Date.now());
    for(const deputy of deputies.slice(1)) expect((await vote(deputy,law.id)).status).toBe(200);
    expect((await mayor.look()).records.find(r=>r.id===law.id)?.status).toBe('open');
    expect((await vote(finance,law.id)).status).toBe(200);
    const treasury=await server.inject({method:'GET',url:'/api/government/treasury'});
    expect(treasury.statusCode).toBe(200);
    expect(treasury.json().rates).toContainEqual({scope:'national',kind:'income',basisPoints:500,pending:800,effectiveDay:day+1});
    expect(treasury.json().rates).toContainEqual({scope:'yayla',kind:'property',basisPoints:0,pending:3,effectiveDay:day+1});
    expect((await president.act({kind:'transfer_treasury',amount:100000})).status).toBe(400);
    for(const kind of ['road','hospital','school','police_station','military_facility']) {
      const site=hoodIds.find(hood=>districtOfRow(specOf[hood].row).id==='yayla'&&publicFacilitySite(hood,kind));
      if(kind!=='road'&&!site) continue;
      expect((await mayor.act({kind:'propose_municipal_project',project:kind,hood:site??'n_karacam'})).status).toBe(200);
    }
    const invalidFacility=hoodIds.find(hood=>districtOfRow(specOf[hood].row).id==='yayla'&&!publicFacilitySite(hood,'military_facility'));
    expect((await mayor.act({kind:'propose_municipal_project',project:'military_facility',hood:invalidFacility})).body).toEqual({code:'PUBLIC_FACILITY_SITE'});
    const {Pool}=createRequire(new URL('../apps/game-server/package.json',import.meta.url))('pg');
    const pool=new Pool({connectionString:databaseUrl,max:2});
    try {
      expect(await rateOf(pool,'income',day)).toBe(500);
      expect(await rateOf(pool,'income',day+1)).toBe(800);
      expect(await propertyTaxBetween(pool,'n_karacam',100000,day,day+2)).toBe(230);
      expect(await propertyTaxBetween(pool,'district',100000,day,day+2)).toBe(200);
      await db.query("INSERT INTO character_certificates(character_id,certificate) VALUES($1,'driving_b')",[worker.id]);
      expect(await takeVehicle(pool,worker.id,{model:'car'})).toMatchObject({model:'car'});
      expect((await db.query("SELECT amount_minor FROM ledger_transfers WHERE reason='vehicle_tax' AND debit_account='treasury' AND credit_account=$1",['wallet:'+worker.id])).rows).toEqual([{amount_minor:25}]);

      const account='fixture-fiscal:'+randomUUID(), effective=new Date((day-1)*gameDayMs+1000);
      await db.query('INSERT INTO ledger_accounts(id) VALUES($1)',[account]);
      const {rows:[firm]}=await db.query(`INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor,corporate_tax_started_at)
        VALUES($1,$2,'sole','retail',$3,80000,$4) RETURNING id`,[worker.id,'Vergi '+tag,account,effective]);
      await db.query(`INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason,created_at)
        VALUES($1,'market',100000,'company_sale',$2),('market',$1,20000,'company_production',$2)`,[account,effective]);
      const collect=()=>transaction(pool,async client=>collectCorporateTax(client,(await lockCompany(client,'id',String(firm.id)))!,day-1));
      await Promise.all([collect(),collect()]);
      expect((await db.query("SELECT amount_minor FROM ledger_transfers WHERE reason='corporate_tax' AND debit_account='treasury' AND credit_account=$1",[account])).rows).toEqual([{amount_minor:4000}]);
      await transaction(pool,async client=>{
        await client.query('UPDATE fiscal_rate_changes SET effective_day=$1 WHERE record_id=$2',[day,law.id]);
        const tax=await incomeTax(client,worker.id,1000,day);
        expect(tax).toBe(80);
        await client.query('UPDATE life_state SET balance_minor=balance_minor-$2 WHERE character_id=$1',[worker.id,tax]);
      });
    } finally {await pool.end();}


    const tight=await create(governor,'district_budget','yayla','',7500,'Yetersiz bütçe');
    expect((await vote(finance,tight.id)).body).toEqual({code:'PUBLIC_BUDGET_LIMIT'});
    const local=await create(governor,'district_budget','yayla','',3000000);
    expect((await vote(finance,local.id)).status).toBe(200);
    expect((await mayor.look()).budgets.find(b=>b.districtId==='yayla')?.ceilingMinor).toBe(3000000);
    const province=await create(governor,'provincial_budget','cinar','',26000000);
    expect((await vote(finance,province.id)).status).toBe(200);
    const budget=await create(president,'national_budget','national','',100000000);
    expect((await deputies[0].act({kind:'discuss_public_record',id:budget.id,text:'İl bütçesi korunmalı.'})).status).toBe(200);
    expect((await vote(worker,budget.id)).body).toEqual({code:'PUBLIC_PERMISSION'});
    for(const deputy of deputies.slice(0,4)) expect((await vote(deputy,budget.id)).status).toBe(200);
    const bill=await create(deputies[0],'bill','national');
    expect((await vote(deputies[0],bill.id)).body).toEqual({code:'PUBLIC_PERMISSION'});
    expect((await vote(deputies[1],bill.id)).status).toBe(200);
    expect((await vote(deputies[1],bill.id)).body).toEqual({code:'VOTE_CAST'});
    for(const deputy of deputies.slice(2)) expect((await vote(deputy,bill.id)).status).toBe(200);
    const cabinet=await create(president,'cabinet','minister_interior','',0,candidate.name);
    for(const deputy of deputies.slice(0,4)) expect((await vote(deputy,cabinet.id)).status).toBe(200);
    expect((await candidate.look()).mine).toContain('minister_interior');

    const investment=await create(president,'investment','yayla','',100000);
    for(const deputy of deputies.slice(0,4)) expect((await vote(deputy,investment.id)).status).toBe(200);
    expect((await mayor.look()).budgets.find(b=>b.districtId==='yayla')?.ceilingMinor).toBe(3100000);
    const ministry=await create(candidate,'ministry_budget','minister_interior','',6000000);
    const mandate=await create(candidate,'ministry_policy','minister_interior','duty_limit',1);
    expect((await vote(president,mandate.id)).status).toBe(200);
    expect((await complete(candidate,mandate.id)).status).toBe(200);
    const duty=await create(candidate,'ministry_duty','minister_interior','governor');
    expect((await candidate.act({kind:'create_public_record',action:'ministry_duty',scope:'minister_interior',target:'police_chief',
      title:'İkinci görev',detail:'Sınır doluyken ek görev.',value:0})).body).toEqual({code:'PUBLIC_DUTY_LIMIT'});
    expect((await complete(governor,duty.id)).status).toBe(200);
    const direction=await create(president,'presidential_direction','national');
    // Give a previously unappointed participant the speakership for independent approval.
    await db.query("INSERT INTO government_offices(office_id,character_id) VALUES('speaker',$1)",[worker.id]);
    expect((await vote(worker,ministry.id)).status).toBe(200);
    expect((await vote(president,ministry.id)).status).toBe(200);
    expect((await vote(worker,direction.id)).status).toBe(200);
    expect((await vote(finance,direction.id)).status).toBe(200);
    expect((await complete(candidate,direction.id)).status).toBe(200);
    const state=await worker.look();
    expect(state.publicLimits.find(row=>row.scope==='minister_interior')?.ceilingMinor).toBe(6000000);
    expect(state.records.find(row=>row.id===bill.id)?.status).toBe('approved');
    expect(state.records.find(row=>row.id===budget.id)?.comments).toHaveLength(1);
    expect(state.records.find(row=>row.id===direction.id)?.status).toBe('completed');
  } finally {
    await db.query('DELETE FROM fiscal_rate_changes WHERE record_id IN(SELECT id FROM public_administration WHERE author_id=ANY($1))',[all]);
    await db.query('DELETE FROM public_budget_comments WHERE record_id IN(SELECT id FROM public_administration WHERE author_id=ANY($1))',[all]);
    await db.query('DELETE FROM public_administration_votes WHERE record_id IN(SELECT id FROM public_administration WHERE author_id=ANY($1))',[all]);
    await db.query('DELETE FROM public_administration WHERE author_id=ANY($1)',[all]);
    await db.query('DELETE FROM municipal_applications WHERE vacancy_id IN(SELECT id FROM municipal_vacancies WHERE created_by=ANY($1))',[all]);
    await db.query('DELETE FROM municipal_vacancies WHERE created_by=ANY($1)',[all]);
    await db.query(`DELETE FROM tender_bids WHERE tender_id IN(SELECT t.id FROM tenders t JOIN municipal_allocations a
      ON a.id=t.municipal_allocation_id WHERE a.proposer_id=ANY($1))`,[all]);
    await db.query('DELETE FROM tenders WHERE municipal_allocation_id IN(SELECT id FROM municipal_allocations WHERE proposer_id=ANY($1))',[all]);
    await db.query('DELETE FROM municipal_allocations WHERE proposer_id=ANY($1)',[all]);
    await db.query('DELETE FROM municipal_project_proposals WHERE proposer_id=ANY($1)',[all]);
    await db.query('DELETE FROM municipal_council_results WHERE election_at=$1 AND district_id=\'yayla\'',[fixtureElection]);
    await db.query('DELETE FROM government_offices WHERE character_id=ANY($1)',[all]);
    await db.query("UPDATE municipal_budgets SET ceiling_minor=2500000 WHERE district_id='yayla'");
    await db.query("UPDATE public_budget_limits SET ceiling_minor=25000000 WHERE scope='cinar'");
    await db.query("UPDATE public_budget_limits SET ceiling_minor=5000000 WHERE scope='minister_interior'");
    await server.close();
  }
},60000);

run('a citizen without the office cannot write any public budget, and nothing is recorded',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  try {
    const citizen=await person(server,'Vatandaş '+randomUUID().slice(0,4).replace(/[^a-z]/g,'x'));
    const before=(await db.query('SELECT count(*)::int AS n FROM government_decisions')).rows[0].n;
    // Every budget action, at every level: the author must hold the matching office.
    const attempts:[string,string][]=[['national_budget','national'],['provincial_budget','cinar'],['district_budget',districts[0]!.id],['ministry_budget','minister_finance'],['investment',districts[0]!.id]];
    for(const [action,scope] of attempts) {
      const r=await citizen.act({kind:'create_public_record',action,scope,target:'',title:'Yetkisiz bütçe',detail:'Deneme',value:1000});
      expect({status:r.status,body:r.body},action).toEqual({status:409,body:{code:'PUBLIC_PERMISSION'}});
    }
    // The tax treasury is untouched by a citizen's fake vote on a record that is not theirs to decide.
    expect((await citizen.act({kind:'vote_public_record',id:randomUUID(),approve:true})).status).toBeGreaterThanOrEqual(400);
    expect((await db.query('SELECT count(*)::int AS n FROM government_decisions')).rows[0].n).toBe(before);
  } finally {await server.close();}
});
