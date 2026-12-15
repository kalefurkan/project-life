import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {npcEconomy,professions,taxOf,taxRules,businessRules,companyCampaigns,companyForms,companySites,companyVehicles,foundingCost,formOf,gameDayIndex,priceFactor,sectorGoods,sectorLicences,sectorSkills,sitesFor,companyCareerRules,companyCriteria,companyPerformance,companyRules,companyShiftRules} from '../packages/game-config/src/index';
import type {CompanyState} from '../packages/shared/src/index';
import {createServer} from '../apps/game-server/src/server';
import {businessSweep,tenderSweep} from '../apps/game-server/src/business';
import {certify,credit,grow,place,spots,testDb,teach} from './support';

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
    async act(who:Who,request:Record<string,unknown>,id:string=randomUUID()) {
      let body=request;
      if(body.kind==='found') {
        body={logo:'store',color:'green',site:'plaza',capitalMinor:formOf(body.companyKind as string).capitalMinor,...body};
        if(body.elsewhere) delete body.elsewhere; else await place(who.headers,spots.hall);
      }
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
const capital=companyForms.sole.capitalMinor, {registration,licence,site}=foundingCost('retail','plaza'), papers=registration+licence+site;

test('the company ladder has nine titles and every criterion counts',()=>{
  const {ranks}=companyCareerRules;
  expect(ranks.map(rank=>rank.name)).toEqual(['Stajyer','Junior Çalışan','Uzman','Kıdemli Uzman','Takım Lideri','Müdür','Direktör','Genel Müdür','CEO']);
  ranks.slice(1).forEach((rank,i)=>expect(rank.minXp>ranks[i].minXp&&rank.records>ranks[i].records&&rank.performance>ranks[i].performance-1).toBe(true));
  const best={xp:9999,records:999,competence:10,performance:100,rating:5,age:60,documents:['uni_business','management'],role:'director',seatsTaken:0};
  for(let rank=0;rank<8;rank++) {expect(companyCriteria(rank,best)).toHaveLength(7);expect(companyCriteria(rank,best).every(item=>item.ok)).toBe(true);}
  expect(companyCriteria(8,best)).toEqual([]);
  const fails=(rank:number,change:object)=>companyCriteria(rank,{...best,...change}).filter(item=>!item.ok).map(item=>item.key);
  expect(fails(4,{xp:0})).toEqual(['experience']);expect(fails(4,{records:0})).toEqual(['tasks']);expect(fails(4,{competence:1})).toEqual(['skill']);
  expect(fails(4,{documents:[]})).toEqual(['education']);expect(fails(4,{performance:10})).toEqual(['performance']);expect(fails(4,{rating:null})).toEqual(['rating']);
  for(const change of [{role:'member'},{seatsTaken:2}]) expect(fails(4,change)).toEqual(['position']);
  expect(fails(5,{role:'lead'})).toEqual(['position']);expect(fails(5,{age:24})).toEqual(['position']);
  expect(fails(2,{age:39,documents:[]})).toEqual(['education']);expect(fails(2,{age:20})).toEqual([]);
  expect(fails(0,{rating:null})).toEqual([]);expect(fails(0,{rating:2})).toEqual(['rating']);
  expect(companyPerformance([0,0])).toBe(100);expect(companyPerformance([5,9])).toBe(0);expect(companyPerformance([])).toBe(0);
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
    expect(await r.wallet(owner)).toBe(walletBefore-capital-papers);
    // The same request again answers the same, never charging twice; a different body with that id is refused.
    expect((await r.act(owner,found,id)).body.company?.balanceMinor).toBe(capital);
    expect(await r.wallet(owner)).toBe(walletBefore-capital-papers);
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
    // The wage is paid in full by the company; income tax is withheld from it for the treasury.
    expect(await r.wallet(worker)).toBe(start+5000-taxOf(5000,taxRules.income));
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
    expect(await r.wallet(worker)).toBe(start+45000-taxOf(5000,taxRules.income)-taxOf(capital,taxRules.income));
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
    expect((await r.act(owner,{kind:'sell_goods'})).body.company).toMatchObject({balanceMinor:33400-taxOf(5400,taxRules.vat),trade:{stock:21,demandRemaining:0}});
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

run('titles come by themselves or from the owner, who also marks the work',async()=>{
  const r=rig(), db=testDb();
  try {
    const owner=await r.person('Ada Yılmaz',{years:2,cash:capital*2}), worker=await r.person('Efe Demir',{years:3}), rival=await r.person('Can Aydın',{years:2,cash:capital});
    await r.act(owner,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'});
    await r.act(rival,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'});
    const listing=(await r.act(owner,{kind:'post_listing',title:'Kasiyer',wageMinor:5000,slots:1})).body.company!.listings[0].id;
    await r.act(worker,{kind:'apply',listingId:listing});
    const staff=(await r.act(owner,{kind:'decide',applicationId:(await r.state(owner)).company!.applicants[0].id,decision:'hire'})).body.company!.staff[0];
    expect(staff.career).toMatchObject({level:0,rank:'Stajyer',nextRank:{name:'Junior Çalışan',mode:'auto'}});
    expect((await r.act(owner,{kind:'review_staff',staffId:staff.id,score:5})).body.code).toBe('REVIEW_NO_WORK');
    /** Finished shifts on earlier days. */
    const past=async(count:number,from:number)=>{for(let i=0;i<count;i++) await db.query(
      `WITH pay AS (INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status) SELECT id,company_id,character_id,$2,1,'unpaid' FROM company_staff WHERE id=$1 RETURNING id)
       INSERT INTO company_shifts(staff_id,day,completed_steps,ready_at,payroll_id) SELECT $1,$2,3,now(),id FROM pay`,[staff.id,from+i]);};
    const work=async(mistake=false)=>{
      await db.query('UPDATE payroll_records SET day=day-100000 WHERE staff_id=$1 AND day>100000',[staff.id]);await db.query('UPDATE company_shifts SET day=day-100000 WHERE staff_id=$1 AND day>100000',[staff.id]);
      await db.query('UPDATE life_state SET fullness=100,hydration=100,energy=100,health=100 WHERE character_id=$1',[worker.id]);
      let last=await r.act(worker,{kind:'start_shift'});expect(last.status).toBe(200);
      const id=last.body.shift!.id;
      for(const [step,task] of companyShiftRules.tasks.entries()) {
        await db.query("UPDATE company_shifts SET ready_at=now()-interval '1 second' WHERE id=$1",[id]);
        if(mistake) expect((await r.act(worker,{kind:'work_shift',shiftId:id,step,choice:task.folder==='stock'?'finance':'stock'})).body.code).toBe('SHIFT_WRONG_FOLDER');
        last=await r.act(worker,{kind:'work_shift',shiftId:id,step,choice:task.folder});
      }
      expect(last.status).toBe(200);
      return last.body.career;
    };
    await past(2,1);
    // A wrong folder lowers the mark of that shift, and the third shift still promotes by itself, with a raise.
    const first=await work(true);
    expect(first).toMatchObject({level:1,rank:'Junior Çalışan',completedShifts:3,performance:80,last:{name:'Junior Çalışan',status:'approved',automatic:true}});
    expect((await r.state(worker)).employment!.wageMinor).toBe(5400);
    expect((await r.act(worker,{kind:'request_promotion'})).body.code).toBe('PROMOTION_UNQUALIFIED');
    // Marks: one a day, only from the own boss.
    expect((await r.act(rival,{kind:'review_staff',staffId:staff.id,score:1})).body.code).toBe('STAFF_MISSING');
    expect((await r.act(owner,{kind:'review_staff',staffId:staff.id,score:6})).status).toBe(400);
    expect((await r.act(owner,{kind:'review_staff',staffId:staff.id,score:4})).body.company!.staff[0].career).toMatchObject({rating:4,reviewedToday:true});
    expect((await r.act(owner,{kind:'review_staff',staffId:staff.id,score:5})).body.code).toBe('REVIEW_DONE');
    // With automatic titles off, the same step needs a request and an answer.
    expect((await r.act(owner,{kind:'set_auto_promotions',enabled:false})).body.company!.autoPromotions).toBe(false);
    await past(6,10);await teach(worker.headers,{trade:5000,communication:5000,persuasion:5000,finance:5000,management:5000,leadership:5000,computer:5000,technical:5000,stamina:5000,handcraft:5000,creativity:5000});
    const waiting=await work();
    expect(waiting).toMatchObject({level:1,canRequest:true,nextRank:{mode:'employer'}});
    const asked=await r.act(worker,{kind:'request_promotion'});
    expect(asked.body.career.pending).toMatchObject({name:'Uzman'});
    expect((await r.act(worker,{kind:'request_promotion'})).body.code).toBe('PROMOTION_PENDING');
    const id=asked.body.career.pending!.id;
    expect((await r.act(rival,{kind:'decide_promotion',promotionId:id,decision:'approve'})).body.code).toBe('PROMOTION_MISSING');
    expect((await r.act(worker,{kind:'decide_promotion',promotionId:id,decision:'approve'})).body.code).toBe('COMPANY_REQUIRED');
    expect((await r.act(owner,{kind:'decide_promotion',promotionId:id,decision:'refuse'})).status).toBe(200);
    expect((await r.state(worker)).career).toMatchObject({level:1,pending:null,canRequest:false,last:{status:'refused'}});
    expect((await r.act(worker,{kind:'request_promotion'})).body.code).toBe('PROMOTION_TOMORROW');
    await db.query('UPDATE company_promotions SET day=day-1 WHERE staff_id=$1',[staff.id]);
    const again=(await r.act(worker,{kind:'request_promotion'})).body.career.pending!.id;
    expect((await r.act(owner,{kind:'decide_promotion',promotionId:again,decision:'approve'})).body.company!.staff[0]).toMatchObject({wageMinor:5832,career:{level:2,rank:'Uzman'}});
    // A leading title needs the owner's mark, the role and a free post.
    await db.query('UPDATE company_staff SET rank=3 WHERE id=$1',[staff.id]);await past(13,30);
    expect((await r.state(worker)).career.criteria.filter(item=>!item.ok).map(item=>item.key)).toEqual(['position']);
    expect((await r.act(owner,{kind:'assign_staff',staffId:staff.id,department:'operations',role:'lead'})).status).toBe(200);
    const lead=(await r.act(worker,{kind:'request_promotion'})).body.career.pending!;
    expect(lead.name).toBe('Takım Lideri');
    expect((await r.act(owner,{kind:'decide_promotion',promotionId:lead.id,decision:'approve'})).body.company!.staff[0].career.rank).toBe('Takım Lideri');
    // Losing the role takes the title back to the specialist post.
    expect((await r.act(owner,{kind:'assign_staff',staffId:staff.id,department:'general',role:'member'})).body.company!.staff[0].career.rank).toBe('Kıdemli Uzman');
    expect(await r.act(worker,{kind:'quit'})).toMatchObject({body:{career:{level:3,nextRank:null}}});
  } finally {await r.server.close();}
},60000);

test('every company form, sector, premises and licence of the plan exists',()=>{
  expect(Object.values(companyForms).map(form=>form.name)).toEqual(['Şahıs işletmesi','Limited şirket','Anonim şirket','Holding','İnşaat şirketi','Teknoloji şirketi','Lojistik şirketi','Perakende şirketi','Üretim şirketi','Hizmet şirketi','Restoran zinciri','Otel işletmesi','Emlak şirketi','Tarım işletmesi']);
  for(const sector of Object.keys(companyRules.sectors) as (keyof typeof sectorGoods)[]) {
    expect(sitesFor(sector).length).toBeGreaterThanOrEqual(4);
    expect(sectorLicences[sector].feeMinor).toBeGreaterThan(0);expect(sectorSkills[sector]).toBeTruthy();
    expect(sectorGoods[sector].unitPriceMinor).toBeGreaterThan(sectorGoods[sector].unitCostMinor);
  }
  for(const form of Object.keys(companyForms)) {
    const {sector,branches}=formOf(form);
    for(const at of sector?[sector]:Object.keys(companyRules.sectors)) expect(sitesFor(at).length).toBeGreaterThanOrEqual(Math.min(branches,3)+1);
  }
  expect(priceFactor(600,600)).toBe(1);expect(priceFactor(1200,600)).toBeLessThan(.3);expect(priceFactor(360,600)).toBeGreaterThan(1);
});

run('founding checks the place, the capital, the sector, the licence and the holding',async()=>{
  const r=rig(), db=testDb();
  try {
    const owner=await r.person('Ada Yılmaz',{years:6,cash:5_000_000});
    const base={kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'};
    await place(owner.headers,spots.street);
    expect((await r.act(owner,{...base,elsewhere:true})).body.code).toBe('WRONG_PLACE');
    expect((await r.act(owner,{...base,capitalMinor:100})).body.code).toBe('CAPITAL_LOW');
    expect((await r.act(owner,{...base,site:'farm'})).body.code).toBe('COMPANY_SITE');
    expect((await r.act(owner,{...base,companyKind:'restaurant'})).body.code).toBe('COMPANY_SECTOR');
    expect((await r.act(owner,{...base,companyKind:'construction',sector:'construction'})).body.code).toBe('COMPANY_DOCUMENT');
    expect((await r.act(owner,{...base,companyKind:'holding'})).body.code).toBe('COMPANY_DOCUMENT');
    expect((await r.act(owner,{...base,logo:'x'})).status).toBe(400);
    const first=(await r.act(owner,{...base,logo:'leaf',color:'blue',capitalMinor:2_000_000})).body.company!;
    expect(first).toMatchObject({balanceMinor:2_000_000,business:{logo:'leaf',color:'blue',licences:['İşyeri açma ruhsatı'],sites:[{site:'plaza',main:true,owned:false}]}});
    expect(first.business.taxNo).toMatch(/^\d{10}$/);expect(first.business.bankNo).toMatch(/^PL /);
    expect(first.business.entries).toMatchObject([{reason:'company_capital',amountMinor:2_000_000}]);
    // The form grows step by step; the holding needs its document and then takes a second company.
    expect((await r.act(owner,{kind:'convert_company'})).body.company!.kind).toBe('limited');
    expect((await r.act(owner,{kind:'convert_company'})).body.company!.kind).toBe('joint');
    expect((await db.query(`SELECT t.debit_account,t.amount_minor FROM ledger_transfers t
      WHERE t.reason='company_fee' AND t.credit_account IN (
        SELECT account_id FROM companies WHERE id=$1 UNION ALL SELECT 'wallet:'||owner_id FROM companies WHERE id=$1
      ) ORDER BY t.created_at`,[first.id])).rows).toEqual(Array.from({length:3},()=>({
        debit_account:'treasury',amount_minor:registration,
      })));

    expect((await r.act(owner,{kind:'convert_company'})).body.code).toBe('COMPANY_DOCUMENT');
    expect((await r.act(owner,{...base,name:uniqueMarket()})).body.code).toBe('COMPANY_EXISTS');
    await certify(owner.headers,'management');
    expect((await r.act(owner,{kind:'convert_company'})).body).toMatchObject({canFound:true,company:{kind:'holding'}});
    const two=await r.act(owner,{...base,name:uniqueMarket(),companyKind:'agriculture',sector:'agriculture',site:'farm'});
    expect(two.body.company!.kind).toBe('agriculture');expect(two.body.companies).toHaveLength(2);
    expect((await r.act(owner,{kind:'switch_company',companyId:first.id})).body.company!.id).toBe(first.id);
    expect((await r.act(owner,{kind:'close_company'})).body.code).toBe('HOLDING_HAS_COMPANIES');
    expect((await r.act(owner,{kind:'offer_company',priceMinor:5000})).body.code).toBe('HOLDING_HAS_COMPANIES');
    expect((await r.act(owner,{kind:'switch_company',companyId:two.body.company!.id})).body.company!.id).toBe(two.body.company!.id);
    const closed=await r.act(owner,{kind:'close_company'});
    expect(closed.body).toMatchObject({company:{id:first.id},lastClosed:{reason:'closed'}});
    expect(await expectLedgerConsistent()).toBe(0);
    expect((await db.query('SELECT count(*)::int AS n FROM company_licences WHERE company_id=$1',[first.id])).rows[0].n).toBe(1);
  } finally {await r.server.close();}
},60000);

/** An owner with one hired worker. */
async function firm(r:ReturnType<typeof rig>,cash=2_000_000) {
  const owner=await r.person('Ada Yılmaz',{years:6,cash:cash+50_000}), worker=await r.person('Efe Demir',{years:3});
  await r.act(owner,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail',capitalMinor:cash});
  const listing=(await r.act(owner,{kind:'post_listing',title:'Kasiyer',wageMinor:3000,slots:1})).body.company!.listings[0].id;
  await r.act(worker,{kind:'apply',listingId:listing});
  const staff=(await r.act(owner,{kind:'decide',applicationId:(await r.state(owner)).company!.applicants[0].id,decision:'hire'})).body.company!.staff[0];
  return {owner,worker,staff};
}

run('the owner sets wages, posts, departments, prices, places, vehicles and advertising',async()=>{
  const r=rig(), db=testDb();
  try {
    const {owner,worker,staff}=await firm(r);
    expect((await r.act(worker,{kind:'set_wage',staffId:staff.id,wageMinor:9000})).body.code).toBe('COMPANY_FORBIDDEN');
    expect((await r.act(owner,{kind:'set_wage',staffId:staff.id,wageMinor:4000})).body.company!.staff[0].wageMinor).toBe(4000);
    await r.act(worker,{kind:'start_shift'});
    expect((await r.act(owner,{kind:'set_wage',staffId:staff.id,wageMinor:3000})).body.code).toBe('WAGE_SHIFT_OPEN');
    const unit=(await r.act(owner,{kind:'add_unit',name:'Satış ekibi',area:'operations'})).body.company!.business.units[0];
    expect((await r.act(owner,{kind:'add_unit',name:'Satış ekibi',area:'hr'})).body.code).toBe('UNIT_EXISTS');
    expect((await r.act(owner,{kind:'set_unit',staffId:staff.id,unitId:unit.id})).body.company!.staff[0]).toMatchObject({unitId:unit.id,department:'operations',role:'member'});
    expect((await r.act(owner,{kind:'assign_staff',staffId:staff.id,department:'hr',role:'member'})).body.company!.staff[0].unitId).toBeNull();
    expect((await r.act(owner,{kind:'remove_unit',unitId:unit.id})).body.company!.business.units).toEqual([]);
    const post=(await r.act(owner,{kind:'add_position',title:'Vardiya amiri',wageMinor:5000})).body.company!.business.positions[0];
    expect((await r.act(owner,{kind:'set_position',staffId:staff.id,positionId:post.id})).body.company!.staff[0].position).toBe('Vardiya amiri');
    expect((await r.act(owner,{kind:'promote_staff',staffId:staff.id})).body.code).toBe('PROMOTION_UNQUALIFIED');
    await db.query(`WITH days AS (INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status) SELECT s.id,s.company_id,s.character_id,n,1,'unpaid' FROM company_staff s,generate_series(1,3) n WHERE s.id=$1 RETURNING id,day)
      INSERT INTO company_shifts(staff_id,day,completed_steps,ready_at,payroll_id) SELECT $1,day,3,now(),id FROM days`,[staff.id]);
    expect((await r.state(owner)).company!.staff[0].promotable).toBe(true);
    expect((await r.act(owner,{kind:'promote_staff',staffId:staff.id})).body.company!.staff[0]).toMatchObject({wageMinor:4320,career:{rank:'Junior Çalışan'}});

    expect((await r.act(owner,{kind:'set_price',priceMinor:5000})).body.code).toBe('PRICE_RANGE');
    expect((await r.act(owner,{kind:'set_price',priceMinor:1200})).body.company!.trade).toMatchObject({unitPriceMinor:1200,demand:1});
    await r.act(owner,{kind:'set_price',priceMinor:600});
    expect((await r.act(owner,{kind:'open_branch',site:'depot'})).body.company!.trade).toMatchObject({demand:15,stockLimit:50});
    expect((await r.act(owner,{kind:'open_branch',site:'cafe'})).body.code).toBe('BRANCH_LIMIT');
    expect((await r.act(owner,{kind:'close_branch',site:'plaza'})).body.code).toBe('MAIN_SITE');
    await place(owner.headers,spots.street);
    expect((await r.act(owner,{kind:'buy_property',site:'plaza'})).body.code).toBe('WRONG_PLACE');
    await place(owner.headers,spots.hall);
    const bought=(await r.act(owner,{kind:'buy_property',site:'plaza'})).body.company!;
    expect(bought).toMatchObject({trade:{stockLimit:60},business:{assetsMinor:companySites.plaza.propertyMinor*.8}});
    // §17: the premises are an entry in the land registry, owned by the company and not for sale to others.
    const {rows:[entry]}=await testDb().query("SELECT id,type,owner_id,company_id FROM properties WHERE company_id=$1",[bought.id]);
    expect(entry).toMatchObject({type:'office',owner_id:null});
    const {rows:[linked]}=await testDb().query("SELECT property_id FROM company_sites WHERE company_id=$1 AND site='plaza'",[bought.id]);
    expect(linked.property_id).toBe(entry.id);
    const listed=(await r.server.inject({method:'GET',url:'/api/property?hood='+String(entry.id).split(':')[0],headers:owner.headers})).json().hood.find((item:{id:string})=>item.id===entry.id);
    expect(listed).toMatchObject({owner:expect.any(String),cityOwned:false,saleMinor:null});
    expect((await r.server.inject({method:'POST',url:'/api/property/action',headers:owner.headers,payload:{kind:'buy',id:entry.id}})).json().code).toBe('PROPERTY_NOT_FOR_SALE');
    expect((await r.act(owner,{kind:'buy_vehicle',model:'van'})).body.code).toBe('WRONG_PLACE');
    await place(owner.headers,spots.gallery);
    expect((await r.act(owner,{kind:'buy_vehicle',model:'van'})).body.code).toBe('VEHICLE_DRIVER');
    await certify(worker.headers,'driving_b');
    const van=(await r.act(owner,{kind:'buy_vehicle',model:'van'})).body.company!;
    expect(van.trade.demand).toBe(15+companyVehicles.van.demand);
    expect((await r.act(owner,{kind:'advertise',campaign:'flyer'})).body.company!.trade.demand).toBe(19+companyCampaigns.flyer.demand);
    expect((await r.act(owner,{kind:'advertise',campaign:'radio'})).body.code).toBe('ADVERT_RUNNING');
    const before=(await r.state(owner)).company!.balanceMinor;
    expect((await r.act(owner,{kind:'sell_vehicle',vehicleId:van.business.vehicles[0].id})).body.company!.balanceMinor).toBe(before+20_000);
    expect((await r.act(owner,{kind:'sell_property',site:'plaza'})).body.company!.balanceMinor).toBe(before+20_000+72_000);
    expect((await testDb().query('SELECT 1 FROM properties WHERE company_id=$1',[bought.id])).rows).toHaveLength(0);
    expect((await r.act(owner,{kind:'close_branch',site:'depot'})).body.company!.trade.stockLimit).toBe(30);
    // Nothing may be bought with the money kept for wages.
    const now=(await r.state(owner)).company!;
    await r.act(owner,{kind:'withdraw',amountMinor:now.withdrawableMinor>1_000_000?1_000_000:now.withdrawableMinor});
    const rest=(await r.state(owner)).company!.withdrawableMinor;
    if(rest) await r.act(owner,{kind:'withdraw',amountMinor:rest});
    expect((await r.act(owner,{kind:'open_branch',site:'depot'})).body.code).toBe('COMPANY_FUNDS_LOW');
    expect((await r.state(owner)).company!.business.sites).toHaveLength(1);
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await r.server.close();}
},60000);

run('companies trade with each other and one can be sold to another player',async()=>{
  const r=rig();
  try {
    const a=await firm(r), b=await r.person('Can Aydın',{years:3,cash:500_000});
    const buyer=(await r.act(b,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'})).body.company!;
    for(let i=0;i<2;i++) await r.act(a.owner,{kind:'produce_goods'});
    expect((await r.act(a.owner,{kind:'offer_deal',partnerId:(await r.state(a.owner)).company!.id,side:'sell',quantity:3,unitMinor:500})).body.code).toBe('DEAL_PARTNER');
    const deal=(await r.act(a.owner,{kind:'offer_deal',partnerId:buyer.id,side:'sell',quantity:5,unitMinor:500})).body.company!;
    const id=deal.business.deals[0].id;
    expect((await r.act(a.owner,{kind:'decide_deal',dealId:id,decision:'accept'})).body.code).toBe('DEAL_MISSING');
    const twice=await Promise.all([r.act(b,{kind:'decide_deal',dealId:id,decision:'accept'}),r.act(b,{kind:'decide_deal',dealId:id,decision:'accept'})]);
    expect(twice.map(item=>item.status).sort()).toEqual([200,409]);
    expect((await r.state(b)).company).toMatchObject({balanceMinor:capital-2500,trade:{stock:5}});
    expect((await r.state(a.owner)).company).toMatchObject({balanceMinor:deal.balanceMinor+2500,trade:{stock:1}});
    const big=(await r.act(b,{kind:'offer_deal',partnerId:deal.id,side:'buy',quantity:9,unitMinor:500})).body.company!.business.deals[0].id;
    expect((await r.act(a.owner,{kind:'decide_deal',dealId:big,decision:'accept'})).body.code).toBe('DEAL_STOCK');
    expect((await r.act(b,{kind:'decide_deal',dealId:big,decision:'withdraw'})).status).toBe(200);

    expect((await r.act(a.owner,{kind:'offer_company',priceMinor:2_000_000_000})).body.code).toBe('ASKING_HIGH');
    expect((await r.act(b,{kind:'offer_company',priceMinor:200_000})).body.company!.business.askingMinor).toBe(200_000);
    const rich=await r.person('Deniz Kaya',{years:3,cash:300_000}), poor=await r.person('Ece Ak',{years:3});
    expect((await r.state(rich)).forSale.find(item=>item.id===buyer.id)).toMatchObject({priceMinor:200_000,staff:0});
    const buy={kind:'buy_company',companyId:buyer.id,priceMinor:200_000};
    expect((await r.act(rich,buy)).body.code).toBe('WRONG_PLACE');
    for(const who of [rich,poor]) await place(who.headers,spots.hall);
    expect((await r.act(poor,buy)).body.code).toBe('INSUFFICIENT_FUNDS');
    expect((await r.act(rich,{...buy,priceMinor:1000})).body.code).toBe('SALE_MISSING');
    const [seller,wallet]=[await r.wallet(b),await r.wallet(rich)];
    expect((await r.act(rich,buy)).body.company).toMatchObject({id:buyer.id,business:{askingMinor:null}});
    expect(await r.wallet(b)).toBe(seller+200_000);expect(await r.wallet(rich)).toBe(wallet-200_000);
    expect((await r.state(b)).company).toBeNull();
    expect((await r.act(b,{kind:'withdraw',amountMinor:1})).body.code).toBe('COMPANY_REQUIRED');
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await r.server.close();}
},60000);

run('public tenders go to the lowest bid, and a failed delivery costs the bond',async()=>{
  const r=rig(), db=testDb();
  const {Pool}=(await import('node:module')).createRequire(new URL('../apps/game-server/package.json',import.meta.url))('pg');
  const pool=new Pool({connectionString:databaseUrl,max:3});
  try {
    const day=gameDayIndex(Date.now())+1, tender=randomUUID();
    const a=await firm(r), b=await r.person('Can Aydın',{years:3,cash:500_000});
    await r.act(b,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'});
    // A tender of its own, on a day no other test uses.
    const add=async(id:string,offset:number)=>db.query("INSERT INTO tenders(id,day,title,quantity,max_minor,closes_day,due_day) VALUES ($1,$2,'Deneme alımı',3,2400,$3,$4)",[id,-Math.floor(Math.random()*1e9)-offset,day,day+3]);
    await add(tender,0);
    const bid={kind:'bid_tender',tenderId:tender,amountMinor:2000};
    await place(a.owner.headers,spots.street);
    expect((await r.act(a.owner,bid)).body.code).toBe('WRONG_PLACE');
    await place(a.owner.headers,spots.hall);await place(b.headers,spots.hall);
    expect((await r.act(a.owner,{...bid,amountMinor:2401})).body.code).toBe('TENDER_MAX');
    const start=(await r.state(a.owner)).company!.balanceMinor;
    expect((await r.act(a.owner,bid)).body.company!.balanceMinor).toBe(start-240);
    expect((await r.act(a.owner,bid)).body.code).toBe('TENDER_BID_DONE');
    await r.act(b,{...bid,amountMinor:2300});
    expect((await r.act(a.owner,{kind:'deliver_tender',tenderId:tender})).body.code).toBe('TENDER_CLOSED');
    const close=async()=>{await db.query('UPDATE tenders SET closes_day=$2 WHERE id=$1',[tender,day-1]);await tenderSweep(pool,day-1);};
    await close();
    const status=async()=>(await db.query('SELECT status FROM tenders WHERE id=$1',[tender])).rows[0].status;
    expect(await status()).toBe('awarded');
    expect((await r.state(b)).company!.balanceMinor).toBe(capital);                 // the bond came back
    expect((await r.act(b,{kind:'deliver_tender',tenderId:tender})).body.code).toBe('TENDER_CLOSED');
    expect((await r.act(a.owner,{kind:'deliver_tender',tenderId:tender})).body.code).toBe('TENDER_STOCK');
    await r.act(a.owner,{kind:'produce_goods'});
    expect((await r.act(a.owner,{kind:'deliver_tender',tenderId:tender})).body.company).toMatchObject({balanceMinor:start-1200+2000,trade:{stock:0}});
    expect(await status()).toBe('delivered');
    const late=randomUUID();
    await add(late,1);
    await r.act(b,{kind:'bid_tender',tenderId:late,amountMinor:2000});
    await db.query('UPDATE tenders SET closes_day=$2,due_day=$2 WHERE id=$1',[late,day-1]);
    await tenderSweep(pool,day-1);await db.query('UPDATE tenders SET due_day=$2 WHERE id=$1',[late,day-2]);
    await tenderSweep(pool,day-1);
    expect((await db.query('SELECT t.status,b.status AS bid FROM tenders t JOIN tender_bids b ON b.tender_id=t.id WHERE t.id=$1',[late])).rows[0]).toEqual({status:'failed',bid:'failed'});
    expect((await r.state(b)).company!.balanceMinor).toBe(capital-240);
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await pool.end();await r.server.close();}
},60000);

run('a bankrupt company pays earned wages from its assets and then from the guarantee fund',async()=>{
  const r=rig(), db=testDb();
  const {Pool}=(await import('node:module')).createRequire(new URL('../apps/game-server/package.json',import.meta.url))('pg');
  const pool=new Pool({connectionString:databaseUrl,max:3});
  try {
    const {owner,worker,staff}=await firm(r,capital);
    const id=(await r.state(owner)).company!.id;
    // Open work is paid for the finished part: one of three steps.
    const shift=(await r.act(worker,{kind:'start_shift'})).body.shift!;
    await db.query("UPDATE company_shifts SET ready_at=now()-interval '1 second' WHERE id=$1",[shift.id]);
    await r.act(worker,{kind:'work_shift',shiftId:shift.id,step:0,choice:'stock'});
    await r.act(owner,{kind:'produce_goods'});
    await db.query("INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status,created_at) SELECT id,company_id,character_id,1,38000,'unpaid',now()-interval '20 hours' FROM company_staff WHERE id=$1",[staff.id]);
    await db.query("INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status,created_at) SELECT id,company_id,character_id,2,5000,'unpaid',now()-interval '20 hours' FROM company_staff WHERE id=$1",[staff.id]);
    const warned=(await r.state(owner)).company!;
    expect(warned).toMatchObject({arrearsMinor:5000,balanceMinor:800,business:{insolventHours:4}});
    expect((await r.act(worker,{kind:'sell_goods'})).body.code).toBe('COMPANY_FORBIDDEN');
    await businessSweep(pool,Date.now(),[id]);
    expect((await r.state(owner)).company).not.toBeNull();
    await db.query("UPDATE payroll_records SET created_at=now()-interval '25 hours' WHERE company_id=$1 AND status='unpaid'",[id]);
    const [ownerWallet,workerWallet]=[await r.wallet(owner),await r.wallet(worker)];
    // The fund itself is never empty here: founding paid into it.
    await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ('wage_guarantee','treasury',20000,'starting_grant')");
    await businessSweep(pool,Date.now(),[id]);
    expect(await r.state(owner)).toMatchObject({company:null,lastClosed:{reason:'bankrupt'}});
    expect(await r.wallet(worker)).toBe(workerWallet+5000+1000);
    expect(await r.wallet(owner)).toBe(ownerWallet);
    expect((await r.state(worker)).employment).toBeNull();
    expect((await db.query("SELECT count(*)::int AS n FROM payroll_records WHERE company_id=$1 AND status='unpaid'",[id])).rows[0].n).toBe(0);
    // A company without money for the wage cannot let anyone work.
    const poor=await firm(r,capital);
    await db.query("INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status) SELECT id,company_id,character_id,1,50000,'unpaid' FROM company_staff WHERE id=$1",[poor.staff.id]);
    expect((await r.act(poor.worker,{kind:'start_shift'})).body.code).toBe('COMPANY_CANNOT_PAY');
    expect(await expectLedgerConsistent()).toBe(0);
  } finally {await pool.end();await r.server.close();}
},60000);

run('a job advert carries hours, place, paper, skill and benefits, and applicants must meet them',async()=>{
  const r=rig();
  try {
    const owner=await r.person('Ada Yılmaz',{years:2,cash:capital});
    const seeker=await r.person('Efe Demir',{years:2});
    await r.act(owner,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'});
    const terms={hours:'evening',site:'plaza',education:'management',skill:'trade',skillLevel:3,benefits:['meal','health']};
    // The advert can only name a place the company has.
    expect((await r.act(owner,{kind:'post_listing',title:'Satış uzmanı',wageMinor:5000,slots:1,...terms,site:'port'})).body.code).toBe('COMPANY_SITE');
    expect((await r.act(owner,{kind:'post_listing',title:'Satış uzmanı',wageMinor:5000,slots:1,...terms,skillLevel:null})).body.code).toBe('LISTING_SKILL');
    expect((await r.act(owner,{kind:'post_listing',title:'Satış uzmanı',wageMinor:5000,slots:1,...terms})).status).toBe(200);
    const board=(await r.state(seeker)).listings.find(item=>item.title==='Satış uzmanı')!;
    expect(board).toMatchObject({companyName:expect.any(String),wageMinor:5000,slotsLeft:1,...terms});
    expect((await r.act(seeker,{kind:'apply',listingId:board.id})).body.code).toBe('LISTING_EDUCATION');
    await certify(seeker.headers,'management');
    expect((await r.act(seeker,{kind:'apply',listingId:board.id})).body.code).toBe('LISTING_SKILL');
    await teach(seeker.headers,{trade:36});
    expect((await r.act(seeker,{kind:'apply',listingId:board.id})).status).toBe(200);
    // The company reviews the papers and the skill the advert asked for.
    const [applicant]=(await r.state(owner)).company!.applicants;
    expect(applicant.documents).toContain('management');
    expect(applicant.skillLevel).toBe(3);
    // An advert without terms still works and names the main site.
    expect((await r.act(owner,{kind:'post_listing',title:'Kasiyer',wageMinor:5000,slots:1})).status).toBe(200);
    expect((await r.state(owner)).company!.listings.find(item=>item.title==='Kasiyer')).toMatchObject({hours:'morning',site:'plaza',education:null,skill:null,benefits:[]});
  } finally {await r.server.close();}
},60000);

run('eight departments: each lead acts only within their own powers and never on other managers',async()=>{
  const r=rig();
  try {
    const owner=await r.person('Ada Yılmaz',{years:2,cash:capital*3});
    await r.act(owner,{kind:'found',name:uniqueMarket(),companyKind:'sole',sector:'retail'});
    await r.act(owner,{kind:'fund',amountMinor:capital});
    const hire=async(name:string)=>{
      const who=await r.person(name,{years:3});
      const listing=(await r.act(owner,{kind:'post_listing',title:'Uzman '+name.split(' ')[0],wageMinor:5000,slots:1})).body.company!.listings[0];
      await r.act(who,{kind:'apply',listingId:listing.id});
      const application=(await r.state(owner)).company!.applicants.find(item=>item.name===name)!.id;
      const staff=(await r.act(owner,{kind:'decide',applicationId:application,decision:'hire'})).body.company!.staff.find(item=>item.name===name)!;
      return {who,staff};
    };
    const marketer=await hire('Can Aydın'), techie=await hire('Ece Kaya'), clerk=await hire('Mert Şahin'), banker=await hire('Lale Koç');
    await teach(marketer.who.headers,{creativity:12});await teach(techie.who.headers,{computer:12});await teach(banker.who.headers,{finance:12});
    // A lead needs the department's own skill.
    expect((await r.act(owner,{kind:'assign_staff',staffId:marketer.staff.id,department:'sales',role:'lead'})).body.code).toBe('STAFF_SKILL');
    for(const [person,department] of [[marketer,'marketing'],[techie,'it'],[banker,'finance']] as const)
      expect((await r.act(owner,{kind:'assign_staff',staffId:person.staff.id,department,role:'lead'})).status).toBe(200);
    const desk=(await r.state(marketer.who)).desk!;
    expect(desk.powers).toEqual(['advertise']);
    expect(desk.company.name).toBeTruthy();
    // Marketing runs adverts and nothing else.
    expect((await r.act(marketer.who,{kind:'advertise',campaign:Object.keys(companyCampaigns)[0]})).status).toBe(200);
    expect((await r.act(marketer.who,{kind:'set_price',priceMinor:sectorGoods.retail.unitPriceMinor})).body.code).toBe('COMPANY_FORBIDDEN');
    expect((await r.act(marketer.who,{kind:'post_listing',title:'Yeni ilan',wageMinor:5000,slots:1})).body.code).toBe('COMPANY_FORBIDDEN');
    expect((await r.act(marketer.who,{kind:'withdraw',amountMinor:1})).body.code).toBe('COMPANY_REQUIRED');
    // IT keeps the company's structure: units and who belongs to them.
    expect((await r.act(techie.who,{kind:'add_unit',name:'Yazılım ekibi',area:'it'})).status).toBe(200);
    const unit=(await r.state(owner)).company!.business.units.find(item=>item.name==='Yazılım ekibi')!;
    expect((await r.act(techie.who,{kind:'set_unit',staffId:clerk.staff.id,unitId:unit.id})).status).toBe(200);
    // Managers cannot move themselves or another manager.
    expect((await r.act(techie.who,{kind:'set_unit',staffId:techie.staff.id,unitId:unit.id})).body.code).toBe('COMPANY_FORBIDDEN');
    expect((await r.act(techie.who,{kind:'set_unit',staffId:banker.staff.id,unitId:unit.id})).body.code).toBe('COMPANY_FORBIDDEN');
    // Finance sets pay for ordinary staff only.
    expect((await r.act(banker.who,{kind:'set_wage',staffId:clerk.staff.id,wageMinor:5500})).status).toBe(200);
    expect((await r.act(banker.who,{kind:'set_wage',staffId:marketer.staff.id,wageMinor:9000})).body.code).toBe('COMPANY_FORBIDDEN');
    expect((await r.act(banker.who,{kind:'set_wage',staffId:banker.staff.id,wageMinor:9000})).body.code).toBe('COMPANY_FORBIDDEN');
    expect((await r.act(banker.who,{kind:'advertise',campaign:Object.keys(companyCampaigns)[0]})).body.code).toBe('COMPANY_FORBIDDEN');
    // Ordinary staff have no desk.
    expect((await r.state(clerk.who)).desk).toBeNull();
    await expectLedgerConsistent();
  } finally {await r.server.close();}
},90000);

run('§37: NPC employers fill a thin job board with open posts the character is old enough for, and none once the board is full',async()=>{
  const {npcAds}=await import('../apps/game-server/src/company');
  const day=gameDayIndex(Date.now());
  const young=npcAds(0,16,day), old=npcAds(0,30,day);
  expect(old.length).toBeGreaterThan(0);
  expect(old.length).toBeLessThanOrEqual(npcEconomy.jobAds.fillTo);
  expect(young.every(item=>item.minAge<=16)).toBe(true);
  expect(old.length).toBeGreaterThanOrEqual(young.length);
  expect(new Set(old.map(item=>item.profession)).size).toBe(old.length);
  for(const item of old) expect(professions[item.profession].entry).toBe('open');
  expect(npcAds(npcEconomy.jobAds.fillTo-2,30,day).length).toBeLessThanOrEqual(2);
  expect(npcAds(npcEconomy.jobAds.fillTo,30,day)).toEqual([]);
  // The pick turns with the day.
  expect(npcAds(0,30,day+1).map(item=>item.profession)).not.toEqual(old.map(item=>item.profession));
});
