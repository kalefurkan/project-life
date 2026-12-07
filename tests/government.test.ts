import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {expect,test} from 'vitest';
import {country,decisions,districtOfRow,districts,gameDayIndex,offices} from '../packages/game-config/src/index';
import type {GovernmentState} from '../packages/shared/src/index';
import {arrivalOf,hoodIds,specOf} from '../packages/world-system/src/index';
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
    expect((await improvements('district')).json()).toEqual([]);
    expect((await improvements('missing')).statusCode).toBe(400);
    expect((await db.query('SELECT balance_minor FROM companies WHERE id=$1',[company.id])).rows[0].balance_minor).toBe(fund+offer);
    expect((await db.query("SELECT amount_minor FROM ledger_transfers WHERE debit_account=$1 AND reason='tender_payment'",[account])).rows)
      .toEqual([{amount_minor:offer}]);

    expect((await mayor.look()).budgets.find(b=>b.districtId==='kiyi')).toMatchObject({ceilingMinor:2_500_000,approvedMinor:2_000_000});
  } finally {
    await db.query('DELETE FROM tender_bids WHERE tender_id IN (SELECT id FROM tenders WHERE municipal_allocation_id IN (SELECT id FROM municipal_allocations WHERE proposer_id=$1))',[mayor.id]);
    await db.query('DELETE FROM tenders WHERE municipal_allocation_id IN (SELECT id FROM municipal_allocations WHERE proposer_id=$1)',[mayor.id]);
    await db.query('DELETE FROM municipal_allocations WHERE proposer_id=$1',[mayor.id]);
    await db.query('DELETE FROM municipal_project_proposals WHERE proposer_id=$1',[mayor.id]);
    await db.query('DELETE FROM government_offices WHERE character_id=ANY($1)',[[mayor.id,reviewer.id,outsider.id]]);
    await server.close();
  }
});
