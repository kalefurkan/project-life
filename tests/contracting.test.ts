import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {buildMachines,buildRules,buildStages,gameDayIndex,gameDayMs,materialCost,projectMaterials,propertyTypes,stageWork,taxOf,taxRules} from '../packages/game-config/src/index';
import type {ConstructionState,PlotStage,Zone} from '../packages/shared/src/index';
import {buildTenderSweep} from '../apps/game-server/src/contracting';
import {createServer} from '../apps/game-server/src/server';
import {lotsOf,growthIds} from '../packages/world-system/src/index';
import {credit,place,recyclePlots,testDb} from './support';

type Pool=Parameters<typeof buildTenderSweep>[0];
const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

async function person(server:ReturnType<typeof createServer>,name:string,bankMinor=0) {
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Contract-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}});
  await server.inject({method:'GET',url:'/api/life',headers});
  const id=created.json().character.id as string;
  if(bankMinor) {
    await credit(headers,bankMinor);
    for(let left=bankMinor;left>0;left-=1_000_000)
      await server.inject({method:'POST',url:'/api/life/action',headers,payload:{requestId:randomUUID(),kind:'deposit',amountMinor:Math.min(left,1_000_000)}});
  }
  const post=async(url:string,body:Record<string,unknown>)=>{const r=await server.inject({method:'POST',url,headers,payload:body});return {status:r.statusCode,body:r.json()};};
  const build=(body:Record<string,unknown>)=>post('/api/construction/action',body);
  const property=(body:Record<string,unknown>)=>post('/api/property/action',body);
  const look=async()=>(await server.inject({method:'GET',url:'/api/construction',headers})).json() as ConstructionState;
  const bank=async()=>Number((await testDb().query('SELECT bank_balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b);
  const wallet=async()=>Number((await testDb().query('SELECT balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b);
  return {id,headers,build,property,look,bank,wallet};
}
/** A construction company with money in it, written through the ledger so the books stay balanced. */
async function contractor(owner:string,fundMinor:number) {
  const account='fixture-company:'+randomUUID(), db=testDb();
  await db.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
  const {rows:[row]}=await db.query("INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor) VALUES ($1,$2,'sole','construction',$3,$4) RETURNING id",
    [owner,'Yapı '+randomUUID().slice(0,8),account,fundMinor]);
  await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',$2,'company_funding')",[account,fundMinor]);
  return String(row.id);
}
async function freePlot() {
  await recyclePlots();
  // Any free plot at random, so tests running side by side rarely pick the same one.
  for(const {hood,lot} of growthIds.flatMap(hood=>lotsOf(hood as never).map(lot=>({hood,lot}))).sort(()=>Math.random()-.5)) {
    const {rows}=await testDb().query('SELECT 1 FROM properties WHERE id=$1 AND (owner_id IS NOT NULL OR reserved OR type<>$2)',[lot.id,'land']);
    if(!rows.length) return {...lot,hood:hood as Zone};
  }
  throw new Error('no free plot left in the test database');
}
const readyNow=(character:string)=>testDb().query("UPDATE construction_work SET ready_at=clock_timestamp()-interval '1 second' WHERE character_id=$1 AND done_at IS NULL",[character]);

run('a plot owner contracts a construction company, which builds all fifteen stages on the plot',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const plot=await freePlot(), type='shop', price=150_000;
    const ada=await person(server,'Ada Arsa',400_000), can=await person(server,'Can Müteahhit'), ece=await person(server,'Ece Yabancı');
    const company=await contractor(can.id,2_000_000);
    expect((await ada.property({kind:'buy',id:plot.id})).status).toBe(200);
    expect((await ada.property({kind:'build',id:plot.id,type})).body.code).toBe('BUILD_VIA_CONTRACTOR');
    expect((await ece.build({kind:'offer',propertyId:plot.id,companyId:company,buildType:type,priceMinor:price})).body.code).toBe('PROPERTY_NOT_OWNER');
    expect((await ada.build({kind:'offer',propertyId:plot.id,companyId:company,buildType:'land',priceMinor:price})).body.code).toBe('BUILD_TYPE');
    const offered=await ada.build({kind:'offer',propertyId:plot.id,companyId:company,buildType:type,priceMinor:price});
    expect(offered.status).toBe(200);
    expect((await ada.build({kind:'offer',propertyId:plot.id,companyId:company,buildType:type,priceMinor:price})).body.code).toBe('PROJECT_OPEN');
    const projectId=(offered.body as ConstructionState).projects.find(item=>item.propertyId===plot.id)!.id;
    expect((await ada.build({kind:'accept',projectId})).body.code).toBe('PROJECT_FORBIDDEN');
    const before=await ada.bank();
    expect((await can.build({kind:'accept',projectId})).status).toBe(200);
    expect(await ada.bank()).toBe(before-price);
    // While it is being built the plot cannot be put on sale.
    expect((await ada.property({kind:'list_sale',id:plot.id,priceMinor:90_000})).body.code).toBe('PROPERTY_BUILDING');
    // The contractor's schedule: no schedule yet means no lateness; a fresh schedule is on time.
    expect((await can.look()).projects.find(item=>item.id===projectId)?.lateDays).toBeNull();
    const days=buildStages.map(()=>2);
    expect((await can.build({kind:'plan',projectId,days})).status).toBe(200);
    expect((await can.look()).projects.find(item=>item.id===projectId)).toMatchObject({planDays:days,lateDays:0});
    expect((await ada.build({kind:'plan',projectId,days})).body.code).toBe('PROJECT_FORBIDDEN');

    const size=buildRules.sizeOf(propertyTypes[type].valueMinor);
    for(let stage=2;stage<=buildStages.length;stage++) {
      const step=buildStages[stage-1];
      let state=await can.look();
      expect(state.projects.find(item=>item.id===projectId)).toMatchObject({stage,status:'active',role:'manager'});
      if(step.kind==='order') {
        expect((await can.build({kind:'advance',projectId})).body.code).toBe('MACHINE_MISSING');
        expect((await can.build({kind:'buy_machine',machine:'forklift'})).status).toBe(200);
        expect((await can.build({kind:'advance',projectId})).body.code).toBe('MATERIALS_MISSING');
        for(const [material,quantity] of Object.entries(projectMaterials(size))) expect((await can.build({kind:'order',projectId,material,quantity})).status).toBe(200);
      }
      if(step.kind==='work') {
        state=await can.look();
        if(!state.projects.find(item=>item.id===projectId)!.machineReady) {
          expect((await can.build({kind:'work_start',projectId})).body.code).toBe('MACHINE_MISSING');
          expect((await can.build({kind:'hire_machine',projectId,machine:step.machines![0]})).status).toBe(200);
        }
        expect((await can.build({kind:'advance',projectId})).body.code).toBe('SITE_WORK_MISSING');
        await place(can.headers,{zone:'district',x:0,z:0});
        expect((await can.build({kind:'work_start',projectId})).body.code).toBe('WRONG_PLACE');
        await place(can.headers,{zone:plot.hood,x:plot.x,z:plot.z});
        await place(ece.headers,{zone:plot.hood,x:plot.x,z:plot.z});
        expect((await ece.build({kind:'work_start',projectId})).body.code).toBe('PROJECT_FORBIDDEN');
        for(let unit=0;unit<stageWork(stage,size);unit++) {
          await testDb().query('UPDATE life_state SET fullness=100,hydration=100,energy=100 WHERE character_id=$1',[can.id]);
          expect((await can.build({kind:'work_start',projectId})).status).toBe(200);
          if(unit===0) expect((await can.build({kind:'work_finish',projectId})).body.code).toBe('WORK_NOT_READY');
          await readyNow(can.id);
          expect((await can.build({kind:'work_finish',projectId})).status).toBe(200);
        }
        expect((await can.build({kind:'work_start',projectId})).body.code).toBe('STAGE_WORK_DONE');
      }
      expect((await can.build({kind:'advance',projectId})).status).toBe(200);
    }
    const {rows:[built]}=await testDb().query('SELECT type,owner_id,build_type FROM properties WHERE id=$1',[plot.id]);
    expect(built).toEqual({type,owner_id:ada.id,build_type:null});
    const units=stageWorkTotal(size), pay=units*(buildRules.unitPayMinor-taxOf(buildRules.unitPayMinor,taxRules.income));
    expect(await can.wallet()).toBeGreaterThanOrEqual(pay);
    const {rows:[escrow]}=await testDb().query(
      "SELECT coalesce(sum(CASE WHEN debit_account='construction_escrow' THEN amount_minor ELSE -amount_minor END),0)::float8 AS net FROM ledger_transfers WHERE 'construction_escrow' IN (debit_account,credit_account)");
    expect(escrow.net).toBeGreaterThanOrEqual(0);
    const {rows:[{balance}]}=await testDb().query('SELECT balance_minor::float8 AS balance FROM companies WHERE id=$1',[company]);
    const machineCost=buildMachines.forklift.priceMinor;
    expect(balance).toBeLessThan(2_000_000+price-machineCost-materialCost(projectMaterials(size)));
    const plots=(await server.inject({method:'GET',url:'/api/construction/plots?hood='+plot.hood})).json() as PlotStage[];
    expect(plots.find(item=>item.id===plot.id)).toMatchObject({status:'built',buildType:type,development:0});
  } finally {await server.close();}
},180000);

const stageWorkTotal=(size:number)=>buildStages.reduce((sum,_,i)=>sum+stageWork(i+1,size),0);

run('a residence is divided into flats the plot owner can sell on their own',async()=>{
  const server=createServer(false,databaseUrl);
  try {
    const plot=await freePlot();
    const ada=await person(server,'Ada Blok',500_000), can=await person(server,'Can Blok');
    const company=await contractor(can.id,3_000_000);
    await ada.property({kind:'buy',id:plot.id});
    const offered=await ada.build({kind:'offer',propertyId:plot.id,companyId:company,buildType:'residence',priceMinor:200_000});
    const projectId=(offered.body as ConstructionState).projects[0].id;
    await can.build({kind:'accept',projectId});
    // Skip to handover; the stages are covered by the test above.
    await testDb().query('UPDATE construction_projects SET stage=$2 WHERE id=$1',[projectId,buildStages.length]);
    expect((await can.build({kind:'advance',projectId})).status).toBe(200);
    const {rows}=await testDb().query('SELECT id,owner_id AS owner,type FROM properties WHERE parent_id=$1 ORDER BY id',[plot.id]);
    expect(rows).toHaveLength(buildRules.unitsOf('residence',propertyTypes.residence.floors));
    expect(rows.every(row=>row.owner===ada.id&&row.type==='apartment')).toBe(true);
    expect((await ada.property({kind:'list_sale',id:rows[0].id,priceMinor:130_000})).status).toBe(200);
  } finally {await server.close();}
},60000);

run('the city puts a plot out to a build tender; the plot is reserved and the winner gets the project',async()=>{
  const server=createServer(false,databaseUrl);
  const db=testDb() as unknown as Pool;
  try {
    let now=Date.now()+gameDayMs*100*(1+Math.floor(Math.random()*1000));
    while(gameDayIndex(now)%buildRules.tender.everyDays!==0) now+=gameDayMs;
    const day=gameDayIndex(now);
    // A tender left from an earlier run on the same far day would hide this run's; it is cleared first.
    const {rows:old}=await testDb().query("SELECT id,property_id AS plot FROM tenders WHERE day=$1 AND kind='build'",[day]);
    for(const item of old) {
      await testDb().query("UPDATE construction_projects SET status='cancelled' WHERE tender_id=$1 AND status IN ('offered','active')",[item.id]);
      await testDb().query('UPDATE construction_projects SET tender_id=NULL WHERE tender_id=$1',[item.id]);
      await testDb().query('DELETE FROM tender_bids WHERE tender_id=$1',[item.id]);
      await testDb().query('DELETE FROM tenders WHERE id=$1',[item.id]);
      await testDb().query("UPDATE properties SET reserved=false,build_type=NULL WHERE id=$1 AND type='land'",[item.plot]);
    }
    await buildTenderSweep(db,now);
    const {rows:[tender]}=await testDb().query("SELECT id,property_id AS plot,build_type AS type,max_minor AS max FROM tenders WHERE day=$1 AND kind='build'",[day]);
    expect(tender).toBeTruthy();
    expect(buildRules.tender.types).toContain(tender.type);
    const {rows:[reserved]}=await testDb().query('SELECT reserved FROM properties WHERE id=$1',[tender.plot]);
    expect(reserved.reserved).toBe(true);
    const ada=await person(server,'Ada İhale',300_000), can=await person(server,'Can İhale');
    expect((await ada.property({kind:'buy',id:tender.plot})).body.code).toBe('PROPERTY_RESERVED');
    const company=await contractor(can.id,500_000);
    await testDb().query("INSERT INTO tender_bids(tender_id,company_id,amount_minor,bond_minor,status) VALUES ($1,$2,$3,1,'won')",[tender.id,company,tender.max]);
    await testDb().query("UPDATE tenders SET status='awarded' WHERE id=$1",[tender.id]);
    await buildTenderSweep(db,now);
    const state=await can.look();
    expect(state.projects.find(item=>item.propertyId===tender.plot)).toMatchObject({cityTender:true,status:'active',stage:2,role:'manager'});
    // A failed tender gives the plot back.
    await testDb().query("UPDATE tenders SET status='failed' WHERE id=$1",[tender.id]);
    await buildTenderSweep(db,now);
    const {rows:[freed]}=await testDb().query('SELECT reserved,build_type FROM properties WHERE id=$1',[tender.plot]);
    expect(freed).toEqual({reserved:false,build_type:null});
  } finally {await server.close();}
},60000);
