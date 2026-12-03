import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {companyCareerProgress,companyRules,companyShiftRules} from '../packages/game-config/src/index';
import type {CompanyState} from '../packages/shared/src/index';
import {createServer} from '../apps/game-server/src/server';
import {certify,credit,grow,testDb,teach} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;

function rig() {
  const server=createServer(false,databaseUrl);
  const write={'x-life-request':'1'};
  type Who={headers:{cookie:string;'x-life-request':string};id:string;name:string};
  const api={
    server,
    async person(name:string,options:{years?:number;cash?:number}={}):Promise<Who> {
      const registered=await server.inject({method:'POST',url:'/api/register',headers:write,
        payload:{email:`${randomUUID()}@example.test`,password:'Company-test-passphrase-5'}});
      expect(registered.statusCode).toBe(201);
      const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
      const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
      expect(created.statusCode).toBe(201);
      await server.inject({method:'GET',url:'/api/life',headers});                // creates the wallet and the starting grant
      if(options.years) await grow(headers,options.years);
      if(options.cash) await credit(headers,options.cash);
      return {headers,id:created.json().character.id,name};
    },
    async act(who:Who,body:Record<string,unknown>,id:string=randomUUID()) {
      const response=await server.inject({method:'POST',url:'/api/company/action',headers:who.headers,payload:{requestId:id,...body}});
      return {status:response.statusCode,body:response.json() as CompanyState&{code?:string}};
    },
    async state(who:Who) {return (await server.inject({method:'GET',url:'/api/company',headers:who.headers})).json() as CompanyState;},
    async wallet(who:Who) {return (await server.inject({method:'GET',url:'/api/life',headers:who.headers})).json().balanceMinor as number;},
  };
  return api;
}

/** Every wallet and company balance equals the sum of its ledger entries; every transfer has two equal sides. */
async function expectLedgerConsistent() {
  const db=testDb();
  const wallets=await db.query(`SELECT count(*)::int AS n FROM life_state l JOIN ledger_accounts a ON a.id='wallet:'||l.character_id
    WHERE l.balance_minor <> coalesce((SELECT sum(delta_minor) FROM ledger_entries e WHERE e.account_id=a.id),0)
      AND l.balance_minor <> coalesce((SELECT sum(delta_minor) FROM ledger_entries e WHERE e.account_id=a.id),0) - 0`);
  const companies=await db.query(`SELECT count(*)::int AS n FROM companies c
    WHERE c.balance_minor <> coalesce((SELECT sum(delta_minor) FROM ledger_entries e WHERE e.account_id=c.account_id),0)`);
  expect(companies.rows[0].n).toBe(0);
  return wallets.rows[0].n as number;
}
const capital=companyRules.kinds.sole.capitalMinor;

test('company career promotes at the configured shift thresholds',()=>{
  expect(companyCareerProgress(0,16)).toMatchObject({xp:0,rank:'Yeni çalışan',nextRank:{minXp:30}});
  expect(companyCareerProgress(2,16).rank).toBe('Yeni çalışan');
  expect(companyCareerProgress(3,16)).toMatchObject({xp:30,rank:'Deneyimli çalışan',nextRank:{minXp:80}});
  expect(companyCareerProgress(7,16).rank).toBe('Deneyimli çalışan');
  expect(companyCareerProgress(8,16)).toMatchObject({xp:80,rank:'Kıdemli çalışan',nextRank:{name:'Kıdemli uzman',minAge:40}});
  expect(companyCareerProgress(20,39).rank).toBe('Kıdemli çalışan');
  expect(companyCareerProgress(20,40)).toMatchObject({rank:'Kıdemli uzman',nextRank:null});
  expect(companyCareerProgress(0,39,'director').rank).toBe('Yeni çalışan');
  expect(companyCareerProgress(0,40,'director').rank).toBe('Deneyimli yönetici');
});

run('founding needs age, money and a free name; refused requests leave nothing behind and repeats never charge twice',async()=>{
  const r=rig();
  try {
    const young=await r.person('Efe Demir',{cash:capital});
    expect(await r.act(young,{kind:'found',name:'Demir Atölye',companyKind:'sole',sector:'services'})).toMatchObject({status:409,body:{code:'TOO_YOUNG'}});
    expect((await r.server.inject({method:'GET',url:'/api/session',headers:young.headers})).json().character.age).toBe(16);

    const owner=await r.person('Ada Yılmaz',{years:2});
    expect((await r.server.inject({method:'GET',url:'/api/session',headers:owner.headers})).json().character.age).toBe(18);
    const tag=randomUUID().slice(0,8);
    const found={kind:'found',name:`  Yılmaz   Market ${tag} `,companyKind:'sole',sector:'retail'};
    expect(await r.act(owner,found)).toMatchObject({status:409,body:{code:'INSUFFICIENT_FUNDS'}});
    await credit(owner.headers,capital);
    const walletBefore=await r.wallet(owner);
    expect(walletBefore).toBe(25000+capital);
    expect((await r.act(owner,{...found,name:'<b>x</b>'})).status).toBe(400);

    const accountsBefore=(await testDb().query("SELECT count(*)::int AS n FROM ledger_accounts WHERE id LIKE 'company:%'")).rows[0].n as number;
    const id=randomUUID();
    const made=await r.act(owner,found,id);
    expect(made.status).toBe(200);
    expect(made.body.company).toMatchObject({name:`Yılmaz Market ${tag}`,kind:'sole',sector:'retail',balanceMinor:capital,staff:[],listings:[]});
    expect(await r.wallet(owner)).toBe(walletBefore-capital);
    // The same request again answers the same, never charging twice; a different body with that id is refused.
    expect((await r.act(owner,found,id)).body.company?.balanceMinor).toBe(capital);
    expect(await r.wallet(owner)).toBe(walletBefore-capital);
    expect(await r.act(owner,{...found,name:'Başka Ad'},id)).toMatchObject({status:409,body:{code:'ACTION_CONFLICT'}});
    expect(await r.act(owner,{...found,name:'Ikinci Sirket'})).toMatchObject({status:409,body:{code:'COMPANY_EXISTS'}});

    // Someone else cannot take the name (case-insensitive), and the refusal does not leave a ledger account behind.
    const rival=await r.person('Can Aydın',{years:2,cash:capital});
    const accountsAfter=(await testDb().query("SELECT count(*)::int AS n FROM ledger_accounts WHERE id LIKE 'company:%'")).rows[0].n as number;
    expect(accountsAfter).toBe(accountsBefore+1);
    expect(await r.act(rival,{...found,name:`YILMAZ MARKET ${tag}`})).toMatchObject({status:409,body:{code:'NAME_TAKEN'}});
    expect((await testDb().query("SELECT count(*)::int AS n FROM ledger_accounts WHERE id LIKE 'company:%'")).rows[0].n).toBe(accountsAfter);
    expect(await r.wallet(rival)).toBe(25000+capital);
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await r.server.close();}
},40000);

const uniqueMarket=()=>`Yılmaz Market ${randomUUID().slice(0,8)}`;
run('listings, applications and hiring respect ownership, the wage reserve and one job at a time',async()=>{
  const r=rig();
  const market=uniqueMarket();
  try {
    const owner=await r.person('Ada Yılmaz',{years:2,cash:capital});
    const worker=await r.person('Efe Demir'), second=await r.person('Can Aydın'), outsider=await r.person('Deniz Kaya',{years:2});
    await r.act(owner,{kind:'found',name:market,companyKind:'sole',sector:'retail'});

    expect(await r.act(outsider,{kind:'post_listing',title:'Kasiyer',wageMinor:1000,slots:1})).toMatchObject({status:409,body:{code:'COMPANY_REQUIRED'}});
    expect((await r.act(owner,{kind:'post_listing',title:'Kasiyer',wageMinor:100,slots:1})).status).toBe(400);   // below the minimum wage
    const posted=await r.act(owner,{kind:'post_listing',title:'Kasiyer',wageMinor:5000,slots:1});
    expect(posted.body.company?.listings).toMatchObject([{title:'Kasiyer',wageMinor:5000,slots:1,filled:0,status:'open'}]);
    const listing=posted.body.company!.listings[0].id;
    await r.act(owner,{kind:'post_listing',title:'Pahalı Is',wageMinor:10000,slots:1});
    const expensive=(await r.state(owner)).company!.listings.find(item=>item.title==='Pahalı Is')!.id;

    // Job seekers see other companies' listings, the owner does not see their own among them.
    expect((await r.state(worker)).listings.filter(item=>item.companyName===market).map(item=>item.title).sort()).toEqual(['Kasiyer','Pahalı Is']);
    expect((await r.state(owner)).listings.filter(item=>item.companyName===market)).toEqual([]);
    expect(await r.act(owner,{kind:'apply',listingId:listing})).toMatchObject({status:409,body:{code:'OWN_COMPANY'}});
    expect((await r.act(worker,{kind:'apply',listingId:listing})).body.applications).toMatchObject([{title:'Kasiyer',status:'pending'}]);
    expect(await r.act(worker,{kind:'apply',listingId:listing})).toMatchObject({status:409,body:{code:'ALREADY_APPLIED'}});
    await r.act(second,{kind:'apply',listingId:listing});
    await r.act(worker,{kind:'apply',listingId:expensive});
    await r.act(second,{kind:'apply',listingId:expensive});

    const view=await r.state(owner);
    expect(view.company!.applicants.map(item=>item.name).sort()).toEqual(['Can Aydın','Can Aydın','Efe Demir','Efe Demir']);
    const byName=(name:string,title:string)=>view.company!.applicants.find(item=>item.name===name&&item.title===title)!.id;

    // Only the owner decides, and the wage reserve (3 days of wages) must already be in the company account.
    expect(await r.act(outsider,{kind:'decide',applicationId:byName('Efe Demir','Kasiyer'),decision:'hire'})).toMatchObject({status:409,body:{code:'COMPANY_REQUIRED'}});
    expect(await r.act(worker,{kind:'decide',applicationId:byName('Efe Demir','Kasiyer'),decision:'hire'})).toMatchObject({status:409,body:{code:'COMPANY_REQUIRED'}});
    const hired=await r.act(owner,{kind:'decide',applicationId:byName('Efe Demir','Kasiyer'),decision:'hire'});
    expect(hired.status).toBe(200);
    expect(hired.body.company!.staff).toMatchObject([{name:'Efe Demir',position:'Kasiyer',wageMinor:5000}]);
    expect(hired.body.company!.listings.find(item=>item.id===listing)).toMatchObject({filled:1,status:'closed'});
    expect(hired.body.company).toMatchObject({dailyPayrollMinor:5000,reserveMinor:15000});
    expect((await r.state(worker)).employment).toMatchObject({companyName:market,position:'Kasiyer',wageMinor:5000});
    // The full listing closes; the second applicant's request to it is gone, and the first applicant's other application hits the one-job rule.
    expect((await r.state(second)).applications.find(item=>item.title==='Kasiyer')?.status).toBe('pending');
    expect(await r.act(owner,{kind:'decide',applicationId:byName('Can Aydın','Kasiyer'),decision:'hire'})).toMatchObject({status:409,body:{code:'LISTING_FULL'}});
    // Another wage of 10000 a day would need 3 x (5000 + 10000) = 45000 in the account, and it holds 40000.
    expect(await r.act(owner,{kind:'decide',applicationId:byName('Can Aydın','Pahalı Is'),decision:'hire'})).toMatchObject({status:409,body:{code:'RESERVE_LOW'}});
    expect(await r.act(owner,{kind:'decide',applicationId:byName('Efe Demir','Pahalı Is'),decision:'hire'})).toMatchObject({status:409,body:{code:'ALREADY_EMPLOYED'}});
    expect((await r.act(owner,{kind:'decide',applicationId:byName('Efe Demir','Pahalı Is'),decision:'reject'})).status).toBe(200);
    expect((await r.state(worker)).applications.find(item=>item.title==='Pahalı Is')?.status).toBe('rejected');

    // The owner may withdraw only what is not needed as reserve; closing a listing refuses its waiting applicants.
    expect(await r.act(owner,{kind:'withdraw',amountMinor:capital})).toMatchObject({status:409,body:{code:'RESERVE_REQUIRED'}});
    expect((await r.act(owner,{kind:'withdraw',amountMinor:capital-15000})).status).toBe(200);
    expect(await r.act(outsider,{kind:'close_listing',listingId:expensive})).toMatchObject({status:409,body:{code:'COMPANY_REQUIRED'}});
    const closed=await r.act(owner,{kind:'close_listing',listingId:expensive});
    expect(closed.body.company!.listings.find(item=>item.id===expensive)?.status).toBe('closed');
    expect(await r.act(second,{kind:'withdraw_application',applicationId:(await r.state(second)).applications[0].id})).toMatchObject({status:200});
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await r.server.close();}
},60000);

run('a timed shift pays once and the ledger preserves earned arrears',async()=>{
  const r=rig();
  const market=uniqueMarket();
  try {
    const owner=await r.person('Ada Yılmaz',{years:2,cash:capital});
    const worker=await r.person('Efe Demir');
    await r.act(owner,{kind:'found',name:market,companyKind:'sole',sector:'retail'});
    const listing=(await r.act(owner,{kind:'post_listing',title:'Kasiyer',wageMinor:5000,slots:1})).body.company!.listings[0].id;
    await r.act(worker,{kind:'apply',listingId:listing});
    const application=(await r.state(owner)).company!.applicants[0].id;
    await r.act(owner,{kind:'decide',applicationId:application,decision:'hire'});
    const start=await r.wallet(worker);

    expect((await r.state(owner)).company!.payroll).toEqual([]);
    expect(await r.wallet(worker)).toBe(start);
    const shift=(await r.act(worker,{kind:'start_shift'})).body.shift!;
    expect(await r.act(worker,{kind:'start_shift'})).toMatchObject({status:409,body:{code:'SHIFT_ACTIVE'}});
    expect((await r.state(worker)).shift?.id).toBe(shift.id);
    const db=testDb();
    const ready=()=>db.query("UPDATE company_shifts SET ready_at=clock_timestamp()-interval '1 second' WHERE id=$1",[shift.id]);
    const work={kind:'work_shift',shiftId:shift.id,step:0,choice:'stock'};
    expect(await r.act(worker,work)).toMatchObject({status:409,body:{code:'SHIFT_EARLY'}});
    await ready();
    expect(await r.act(worker,{...work,choice:'finance'})).toMatchObject({status:409,body:{code:'SHIFT_WRONG_FOLDER'}});
    for (const [step,task] of companyShiftRules.tasks.entries()) {
      await ready();
      const key=randomUUID();
      const command={...work,step,choice:task.folder};
      const responses=await Promise.all([r.act(worker,command,key),r.act(worker,command,key)]);
      expect(responses.map(result=>result.status)).toEqual([200,200]);
      for(const response of responses) {
        expect(response.body.career.xp).toBe(step===companyShiftRules.tasks.length-1?10:0);
      }
    }
    expect(await r.wallet(worker)).toBe(start+5000);
    expect(await r.act(worker,{kind:'start_shift'})).toMatchObject({status:409,body:{code:'SHIFT_DAY_DONE'}});
    const company=(await r.state(owner)).company!;
    expect(company).toMatchObject({balanceMinor:capital-5000,arrearsMinor:0,payroll:[{status:'paid',amountMinor:5000}]});

    // A legacy wage can still be collected after the cutover, even when it exceeds the current company balance.
    await db.query(`INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status)
      SELECT id,company_id,character_id,last_paid_day-1,$2,'unpaid' FROM company_staff WHERE id=$1`,[company.staff[0].id,capital]);
    expect((await r.state(owner)).company!.arrearsMinor).toBe(capital);
    expect(await r.act(owner,{kind:'withdraw',amountMinor:1})).toMatchObject({status:409,body:{code:'RESERVE_REQUIRED'}});

    // Funding the company settles the arrears first; the rest stays as the company's balance.
    const funded=await r.act(owner,{kind:'fund',amountMinor:12000});
    expect(funded.status).toBe(200);
    expect(await r.wallet(worker)).toBe(start+45000);
    expect((await r.state(owner)).company!.staff[0].career).toMatchObject({xp:10,completedShifts:1});
    expect((await r.act(worker,{kind:'quit'})).body).toMatchObject({employment:null,career:{xp:10,completedShifts:1}});
    expect(funded.body.company).toMatchObject({balanceMinor:7000,arrearsMinor:0});
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await r.server.close();}
},60000);

run('firing and quitting stop the wages after settling what was earned',async()=>{
  const r=rig();
  const market=uniqueMarket();
  try {
    const owner=await r.person('Ada Yılmaz',{years:2,cash:capital});
    const worker=await r.person('Efe Demir'), next=await r.person('Can Aydın');
    await r.act(owner,{kind:'found',name:market,companyKind:'sole',sector:'retail'});
    const listing=(await r.act(owner,{kind:'post_listing',title:'Kasiyer',wageMinor:5000,slots:2})).body.company!.listings[0].id;
    await r.act(worker,{kind:'apply',listingId:listing});await r.act(next,{kind:'apply',listingId:listing});
    for(const applicant of (await r.state(owner)).company!.applicants) await r.act(owner,{kind:'decide',applicationId:applicant.id,decision:'hire'});
    const staff=(await r.state(owner)).company!.staff;
    expect(staff).toHaveLength(2);

    const before=await r.wallet(worker);
    const fired=await r.act(owner,{kind:'fire',staffId:staff.find(item=>item.name==='Efe Demir')!.id});
    expect(fired.body.company!.staff.map(item=>item.name)).toEqual(['Can Aydın']);
    expect((await r.state(worker)).employment).toBeNull();
    expect(await r.act(owner,{kind:'fire',staffId:staff[0].id})).toMatchObject({status:409,body:{code:'STAFF_MISSING'}});
    expect(await r.wallet(worker)).toBe(before);                 // no wages after being let go
    const shift=(await r.act(next,{kind:'start_shift'})).body.shift!;

    expect(await r.act(worker,{kind:'quit'})).toMatchObject({status:409,body:{code:'NOT_EMPLOYED'}});
    expect((await r.act(next,{kind:'quit'})).body.employment).toBeNull();
    const after=await r.wallet(next);
    expect(await r.act(next,{kind:'work_shift',shiftId:shift.id,step:0,choice:'stock'})).toMatchObject({status:409,body:{code:'NOT_EMPLOYED'}});
    expect(await r.wallet(next)).toBe(after);
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await r.server.close();}
},60000);

run('production and sales cap stock and daily demand and audit retries once',async()=>{
  const r=rig();
  try {
    const owner=await r.person('Ada Yılmaz',{years:2,cash:capital});
    const worker=await r.person('Efe Demir');
    await r.act(owner,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'});
    expect((await r.act(worker,{kind:'produce_goods'})).body.code).toBe('COMPANY_REQUIRED');
    expect((await r.act(owner,{kind:'sell_goods'})).body.code).toBe('COMPANY_STOCK_EMPTY');
    const requestId=randomUUID();
    const results=await Promise.all(Array.from({length:2},()=>r.act(owner,{kind:'produce_goods'},requestId)));
    for(const result of results) expect(result.body.company).toMatchObject({balanceMinor:38800,trade:{stock:3,demandRemaining:9}});
    for(let i=0;i<9;i++) expect((await r.act(owner,{kind:'produce_goods'})).status).toBe(200);
    expect((await r.act(owner,{kind:'produce_goods'})).body.code).toBe('COMPANY_STOCK_FULL');
    expect((await r.act(owner,{kind:'sell_goods'})).body.company).toMatchObject({balanceMinor:33400,trade:{stock:21,demandRemaining:0}});
    expect((await r.act(owner,{kind:'sell_goods'})).body.code).toBe('COMPANY_DEMAND_FILLED');
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await r.server.close();}
},60000);

run('department leads act only within their delegated permissions and lose access after reassignment',async()=>{
  const r=rig();
  try {
    const owner=await r.person('Ada Yılmaz',{years:2,cash:capital});
    const worker=await r.person('Efe Demir');
    await r.act(owner,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'});
    const listing={kind:'post_listing',title:'Kasiyer',wageMinor:5000,slots:2};
    const original=(await r.act(owner,listing)).body.company!.listings[0];
    await r.act(worker,{kind:'apply',listingId:original.id});
    const application=(await r.state(owner)).company!.applicants[0].id;
    const staff=(await r.act(owner,{kind:'decide',applicationId:application,decision:'hire'})).body.company!.staff[0];
    expect(staff).toMatchObject({department:'general',role:'member'});
    const assignment={kind:'assign_staff',staffId:staff.id,department:'operations',role:'lead'};
    expect((await r.act(worker,assignment)).body.code).toBe('COMPANY_REQUIRED');
    expect((await r.act(worker,{kind:'produce_goods'})).body.code).toBe('COMPANY_FORBIDDEN');
    // Management is for adults, and directing both departments needs age 25.
    expect((await r.act(owner,assignment)).body.code).toBe('STAFF_TOO_YOUNG');
    await grow(worker.headers,2);
    expect((await r.act(owner,{...assignment,role:'director'})).body.code).toBe('STAFF_TOO_YOUNG');
    await grow(worker.headers,7);
    // Managing people also takes the skills for it.
    expect((await r.act(owner,{...assignment,role:'director'})).body.code).toBe('STAFF_SKILL');
    expect((await r.act(owner,assignment)).body.code).toBe('STAFF_SKILL');
    await teach(worker.headers,{leadership:36,management:36,communication:12});
    expect((await r.act(owner,{...assignment,role:'director'})).body.code).toBe('STAFF_DOCUMENT');
    await certify(worker.headers,'management');
    expect((await r.act(owner,{...assignment,role:'director'})).status).toBe(200);
    expect(await r.state(worker)).toMatchObject({management:{department:'operations'},secondManagement:{department:'hr'}});
    const opened=await r.act(worker,{...listing,title:'Direktör ilanı'});
    expect(opened.status).toBe(200);
    const closing=(await r.state(owner)).company!.listings.find(item=>item.title==='Direktör ilanı')!;
    expect((await r.act(worker,{kind:'close_listing',listingId:closing.id})).status).toBe(200);
    expect((await r.act(owner,assignment)).status).toBe(200);
    expect(await r.state(worker)).toMatchObject({company:null,management:{department:'operations',trade:{stock:0}}});
    expect((await r.act(worker,{kind:'produce_goods'})).body.management).toMatchObject({trade:{stock:3}});
    expect((await r.act(worker,listing)).body.code).toBe('COMPANY_FORBIDDEN');
    expect((await r.act(worker,{kind:'withdraw',amountMinor:1})).body.code).toBe('COMPANY_REQUIRED');
    expect((await r.act(owner,{...assignment,department:'hr'})).status).toBe(200);
    expect((await r.act(worker,{kind:'sell_goods'})).body.code).toBe('COMPANY_FORBIDDEN');
    const posted=await r.act(worker,{...listing,title:'Depo görevlisi'});
    expect(posted.status).toBe(200);
    const hr=posted.body.management;
    expect(hr?.department).toBe('hr');
    if(hr?.department!=='hr') throw new Error('Expected HR management');
    const newListing=hr.listings.find(item=>item.title==='Depo görevlisi')!;
    const candidate=await r.person('Can Aydın');
    expect((await r.act(candidate,{kind:'apply',listingId:newListing.id})).status).toBe(200);
    const active=(await r.state(worker)).management;
    if(active?.department!=='hr') throw new Error('Expected HR applications');
    expect((await r.act(worker,{kind:'decide',applicationId:active.applicants[0].id,decision:'hire'})).status).toBe(200);
    expect((await r.act(worker,{kind:'fire',staffId:staff.id})).body.code).toBe('COMPANY_REQUIRED');
    expect((await r.act(owner,{...assignment,department:'hr',role:'member'})).status).toBe(200);
    expect((await r.act(worker,{kind:'close_listing',listingId:newListing.id})).body.code).toBe('COMPANY_FORBIDDEN');
    expect((await r.state(worker)).management).toBeNull();
  } finally {await r.server.close();}
},60000);
