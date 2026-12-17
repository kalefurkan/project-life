import {incomeTax,reserveNationalTender} from './fiscal.ts';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {ownsItem} from './premium.ts';
import {buildingDesigns,materialGoods,buildMachines,buildMaterials,buildRules,buildStages,gameDayIndex,propertyTypes,stageMaterials,stageWork,
  type BuildMachine,type BuildMaterial} from '@life/game-config';
import type {ConstructionCommand,ConstructionProject,ConstructionState,PlotStage} from '@life/shared';
import {zoneIds,lotsOf} from '@life/world-system';
import type {HoodZone} from '@life/shared';
import {lockCompany,money,type Company} from './company.ts';
import {afterWage,Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {companyPayer,source} from './supply.ts';
import {seats} from './seats.ts';
import {transaction} from './transaction.ts';

/**
 * §18 building. A construction company builds on a plot: for the plot's owner under a contract, whose price waits in
 * escrow until handover, or for the city after winning a build tender. The fifteen stages run in order; work stages
 * are done by people standing on the plot, one timed unit at a time, and paid from the company account.
 */
type Db=Pick<PoolClient,'query'>;
type Project={id:string;propertyId:string;companyId:string;companyName:string;clientId:string|null;tenderId:string|null;buildType:string;size:number;
  price:number;status:ConstructionProject['status'];stage:number;progress:number;planDays:number[];startedDay:number|null};
const selectProject=`SELECT p.id,p.property_id AS "propertyId",p.company_id AS "companyId",c.name AS "companyName",p.client_id AS "clientId",p.tender_id AS "tenderId",
  p.build_type AS "buildType",p.size,p.price_minor::float8 AS price,p.status,p.stage,p.progress,p.plan_days AS "planDays",p.started_day::float8 AS "startedDay"
  FROM construction_projects p JOIN companies c ON c.id=p.company_id`;
const uuid={type:'string',pattern:'^[0-9a-f-]{36}$'};
const only=(kind:string|string[],extra:Record<string,unknown>={})=>({type:'object',additionalProperties:false,required:['kind',...Object.keys(extra)],
  properties:{kind:Array.isArray(kind)?{enum:kind}:{const:kind},...extra}});
const schema={oneOf:[
  {type:'object',additionalProperties:false,required:['kind','propertyId','companyId','buildType','priceMinor'],properties:{kind:{const:'offer'},propertyId:{type:'string',maxLength:60},
    companyId:uuid,buildType:{type:'string',maxLength:30},priceMinor:{type:'integer',minimum:1,maximum:100_000_000},design:{type:'integer',minimum:0,maximum:buildingDesigns.length-1}}},
  only(['accept','decline','cancel','advance','work_start','work_finish'],{projectId:uuid}),
  only('order',{projectId:uuid,material:{type:'string',maxLength:20},quantity:{type:'integer',minimum:1,maximum:2000}}),
  only('hire_machine',{projectId:uuid,machine:{type:'string',maxLength:20}}),
  only('buy_machine',{machine:{type:'string',maxLength:20}}),
  only('plan',{projectId:uuid,days:{type:'array',minItems:buildStages.length,maxItems:buildStages.length,items:{type:'integer',minimum:0,maximum:10}}}),
]};

const plotOf=(propertyId:string)=>{
  const [hood,kind,n]=propertyId.split(':');
  if(kind!=='land'||!zoneIds.includes(hood as never)) return undefined;
  return lotsOf(hood as HoodZone).find(lot=>lot.id===propertyId)&&{hood:hood as HoodZone,n:Number(n),lot:lotsOf(hood as HoodZone).find(lot=>lot.id===propertyId)!};
};
const buildable=(type:string)=>Boolean(propertyTypes[type]?.build);
const neededOf=(project:Pick<Project,'stage'|'size'>)=>stageWork(project.stage,project.size);

async function lockProject(client:Db,projectId:string) {
  const {rows:[row]}=await client.query<Project>(`${selectProject} WHERE p.id=$1 FOR UPDATE OF p`,[projectId]);
  if(!row) throw new Refused('PROJECT_MISSING');
  return row;
}
/** The company of the asking player when they own it; managing a project is the owner's job. */
async function managed(client:Db,character:string,project:Project) {
  const company=await lockCompany(client as PoolClient,'id',project.companyId);
  if(!company||company.ownerId!==character) throw new Refused('PROJECT_FORBIDDEN');
  return company;
}
async function spend(client:Db,company:Company,to:string,amount:number,reason:Parameters<typeof transfer>[4]) {
  const funds=await money(client as PoolClient,company);
  if(funds.withdrawableMinor<amount) throw new Refused('COMPANY_FUNDS_LOW');
  await transfer(client as PoolClient,to,company.accountId,amount,reason);
  await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,amount]);
  company.balanceMinor-=amount;
}
async function receive(client:Db,company:Company,from:string,amount:number,reason:Parameters<typeof transfer>[4]) {
  if(amount<=0) return;
  await transfer(client as PoolClient,company.accountId,from,amount,reason);
  await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[company.id,amount]);
  company.balanceMinor+=amount;
}
async function bankOf(client:Db,character:string) {
  const {rows:[row]}=await client.query<{bank:number}>('SELECT bank_balance_minor AS bank FROM life_state WHERE character_id=$1',[character]);
  return row?.bank??0;
}
async function stockOf(client:Db,projectId:string) {
  const {rows}=await client.query<{material:string;quantity:number}>('SELECT material,quantity FROM construction_stock WHERE project_id=$1',[projectId]);
  return Object.fromEntries(rows.map(row=>[row.material,row.quantity])) as Record<string,number>;
}
/** A stage that needs a machine can go on when the company owns one of the listed machines or hired one for this stage. */
async function machineReady(client:Db,project:Project) {
  const wanted=buildStages[project.stage-1]?.machines;
  if(!wanted?.length) return true;
  const {rows:[owned]}=await client.query('SELECT 1 FROM company_machines WHERE company_id=$1 AND model=ANY($2) LIMIT 1',[project.companyId,wanted]);
  if(owned) return true;
  const {rows:[hired]}=await client.query('SELECT 1 FROM construction_hires WHERE project_id=$1 AND stage=$2 AND machine=ANY($3)',[project.id,project.stage,wanted]);
  return Boolean(hired);
}
function enough(stock:Record<string,number>,need:Record<string,number|undefined>) {
  return Object.entries(need).every(([id,n])=>(stock[id]??0)>=(n??0));
}
/** Whether the asking player may work on this plot: the contractor's owner or one of its staff. */
async function crewOf(client:Db,character:string,project:Project) {
  const {rows:[row]}=await client.query(
    `SELECT 1 FROM companies WHERE id=$1 AND owner_id=$2 UNION SELECT 1 FROM company_staff WHERE company_id=$1 AND character_id=$2 AND ended_at IS NULL`,[project.companyId,character]);
  return Boolean(row);
}
async function onPlot(client:Db,character:string,propertyId:string) {
  const plot=plotOf(propertyId);
  if(!plot) return false;
  const live=seats.get(character);
  const {rows:[stored]}=live?{rows:[live]}:await client.query<{zone:string;x:number;z:number}>('SELECT zone,x,z FROM character_positions WHERE character_id=$1',[character]);
  if(!stored||stored.zone!==plot.hood) return false;
  const {lot}=plot, r=buildRules.reach;
  return Math.abs(stored.x-lot.x)<=lot.w/2+r&&Math.abs(stored.z-lot.z)<=lot.d/2+r;
}

/** Turns the plot into the finished building and settles the money: escrow to the contractor, or the tender's price from the city. */
async function handOver(client:Db,project:Project,company:Company) {
  const type=project.buildType, rule=propertyTypes[type];
  await client.query('UPDATE properties SET type=$2,use=$3,build_type=NULL,build_done_day=NULL,reserved=false,development=0 WHERE id=$1',[project.propertyId,type,rule.uses[0]]);
  if(project.tenderId) {
    const {rows:[bid]}=await client.query<{id:string;amount:number;bond:number}>(
      "SELECT id,amount_minor AS amount,bond_minor AS bond FROM tender_bids WHERE tender_id=$1 AND company_id=$2 AND status='won' FOR UPDATE",[project.tenderId,company.id]);
    if(bid) {
      await receive(client,company,'treasury',bid.amount,'tender_payment');
      await receive(client,company,'tender_bonds',bid.bond,'tender_refund');
      await client.query("UPDATE tender_bids SET status='delivered' WHERE id=$1",[bid.id]);
    }
    await client.query("UPDATE tenders SET status='delivered' WHERE id=$1",[project.tenderId]);
  } else await receive(client,company,'construction_escrow',project.price,'construction_payment');
  // A residence or apartment block is divided into flats, each a property of its own that the plot owner can sell.
  const units=buildRules.unitsOf(type,rule.floors), plot=plotOf(project.propertyId)!;
  for(let k=1;k<=units;k++) await client.query(
    `INSERT INTO properties(id,hood,type,use,charged_day,owner_id,parent_id) VALUES ($1,$2,'apartment','home',$3,$4,$5)
     ON CONFLICT (id) DO UPDATE SET type='apartment',use='home',owner_id=EXCLUDED.owner_id,parent_id=EXCLUDED.parent_id,tenant_id=NULL,sale_minor=NULL,rent_minor=NULL,development=0`,
    [`${plot.hood}:unit:${plot.n}-${k}`,plot.hood,gameDayIndex(Date.now()),project.clientId,project.propertyId]);
  await client.query("UPDATE construction_projects SET status='done',finished_at=clock_timestamp() WHERE id=$1",[project.id]);
}

async function act(client:PoolClient,character:string,body:ConstructionCommand,now:number) {
  const day=gameDayIndex(now);
  await lockState(client,character);
  switch(body.kind) {
  case 'offer': {
    const plot=plotOf(body.propertyId);
    if(!plot) throw new Refused('PROPERTY_UNKNOWN');
    if(!buildable(body.buildType)) throw new Refused('BUILD_TYPE');
    const {rows:[row]}=await client.query<{owner:string|null;type:string;tenant:string|null}>('SELECT owner_id AS owner,type,tenant_id AS tenant FROM properties WHERE id=$1 FOR UPDATE',[body.propertyId]);
    if(!row||row.owner!==character) throw new Refused('PROPERTY_NOT_OWNER');
    if(row.type!=='land') throw new Refused('BUILD_NOT_LAND');
    if(row.tenant) throw new Refused('PROPERTY_RENTED');
    const company=await lockCompany(client,'id',body.companyId);
    if(!company||company.sector!=='construction') throw new Refused('CONTRACTOR_REQUIRED');
    if(body.design&&!await ownsItem(client,character,'design_pack')) throw new Refused('PREMIUM_REQUIRED');
    await client.query(`INSERT INTO construction_projects(property_id,company_id,client_id,build_type,size,price_minor,design) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [body.propertyId,company.id,character,body.buildType,buildRules.sizeOf(propertyTypes[body.buildType].valueMinor),body.priceMinor,body.design??0]);
    return;
  }
  case 'decline': case 'cancel': {
    const project=await lockProject(client,body.projectId);
    if(project.status!=='offered') throw new Refused('PROJECT_STARTED');
    const company=await lockCompany(client,'id',project.companyId);
    if(project.clientId!==character&&company?.ownerId!==character) throw new Refused('PROJECT_FORBIDDEN');
    await client.query("UPDATE construction_projects SET status='cancelled' WHERE id=$1",[project.id]);
    return;
  }
  case 'accept': {
    const project=await lockProject(client,body.projectId);
    await managed(client,character,project);
    if(project.status!=='offered') throw new Refused('PROJECT_STARTED');
    const clientId=project.clientId!;
    const {rows:[row]}=await client.query<{owner:string|null;type:string;sale:number|null}>('SELECT owner_id AS owner,type,sale_minor AS sale FROM properties WHERE id=$1 FOR UPDATE',[project.propertyId]);
    if(!row||row.owner!==clientId||row.type!=='land') throw new Refused('PROPERTY_NOT_OWNER');
    await lockState(client,clientId);
    if(project.price>await bankOf(client,clientId)) throw new Refused('CLIENT_FUNDS_LOW');
    await client.query('UPDATE life_state SET bank_balance_minor=bank_balance_minor-$2,revision=revision+1 WHERE character_id=$1',[clientId,project.price]);
    await transfer(client,'construction_escrow','bank:'+clientId,project.price,'construction_contract');
    await client.query('UPDATE properties SET build_type=$2,sale_minor=NULL,rent_minor=NULL WHERE id=$1',[project.propertyId,project.buildType]);
    // Choosing the plot was the owner's offer; the contractor starts from the project drawings.
    await client.query("UPDATE construction_projects SET status='active',stage=2,started_day=$2,stage_day=$2 WHERE id=$1",[project.id,day]);
    return;
  }
  case 'plan': {
    const project=await lockProject(client,body.projectId);
    await managed(client,character,project);
    if(project.status!=='active') throw new Refused('PROJECT_NOT_ACTIVE');
    // Stages already behind keep the days they were given; only what is still ahead can be re-planned.
    if(project.planDays.length&&body.days.slice(0,project.stage-1).some((days,index)=>days!==project.planDays[index])) throw new Refused('PLAN_PAST');
    await client.query('UPDATE construction_projects SET plan_days=$2 WHERE id=$1',[project.id,body.days]);
    return;
  }
  case 'buy_machine': {
    const machine=buildMachines[body.machine as BuildMachine];
    const company=await lockCompany(client,'owner',character);
    if(!company||company.sector!=='construction') throw new Refused('CONTRACTOR_REQUIRED');
    if(!machine) throw new Refused('MACHINE_UNKNOWN');
    await spend(client,company,'market',machine.priceMinor,'machine_purchase');
    await client.query('INSERT INTO company_machines(company_id,model) VALUES ($1,$2)',[company.id,body.machine]);
    return;
  }
  case 'hire_machine': {
    const project=await lockProject(client,body.projectId), company=await managed(client,character,project);
    const machine=buildMachines[body.machine as BuildMachine];
    if(project.status!=='active') throw new Refused('PROJECT_NOT_ACTIVE');
    if(!machine||!buildStages[project.stage-1].machines?.includes(body.machine as BuildMachine)) throw new Refused('MACHINE_NOT_NEEDED');
    if(await machineReady(client,project)) throw new Refused('MACHINE_READY');
    await spend(client,company,'market',machine.hireMinor,'machine_hire');
    await client.query('INSERT INTO construction_hires(project_id,stage,machine) VALUES ($1,$2,$3)',[project.id,project.stage,body.machine]);
    return;
  }
  case 'order': {
    const project=await lockProject(client,body.projectId), company=await managed(client,character,project);
    const material=buildMaterials[body.material as BuildMaterial];
    if(project.status!=='active') throw new Refused('PROJECT_NOT_ACTIVE');
    if(!material) throw new Refused('MATERIAL_UNKNOWN');
    const chain=materialGoods[body.material];
    // §19: cement, brick, iron, steel and wood come down the construction chain to the plot; the rest from NPC suppliers.
    if(chain) await source(client,{good:chain,quantity:body.quantity,toHood:plotOf(project.propertyId)?.hood??'district',
      buyer:{company},purpose:'site',pay:companyPayer(client,company)});
    else await spend(client,company,'market',material.unitMinor*body.quantity,'construction_material');
    await client.query(`INSERT INTO construction_stock(project_id,material,quantity) VALUES ($1,$2,$3)
      ON CONFLICT (project_id,material) DO UPDATE SET quantity=construction_stock.quantity+EXCLUDED.quantity`,[project.id,body.material,body.quantity]);
    return;
  }
  case 'advance': {
    const project=await lockProject(client,body.projectId), company=await managed(client,character,project);
    if(project.status!=='active') throw new Refused('PROJECT_NOT_ACTIVE');
    const stage=buildStages[project.stage-1];
    if(stage.kind==='paper'||stage.kind==='check') await spend(client,company,'treasury',stage.feeMinor??0,'construction_fee');
    if(stage.kind==='order') {
      // The trucks have to bring the whole building's materials before digging starts.
      if(!await machineReady(client,project)) throw new Refused('MACHINE_MISSING');
      const stock=await stockOf(client,project.id), need:Record<string,number>={};
      for(let s=project.stage+1;s<=buildStages.length;s++) for(const [id,n] of Object.entries(stageMaterials(s,project.size))) need[id]=(need[id]??0)+(n??0);
      if(!enough(stock,need)) throw new Refused('MATERIALS_MISSING');
    }
    if(stage.kind==='work') {
      if(project.progress<neededOf(project)) throw new Refused('SITE_WORK_MISSING');
      const need=stageMaterials(project.stage,project.size);
      if(!enough(await stockOf(client,project.id),need)) throw new Refused('MATERIALS_MISSING');
      for(const [id,n] of Object.entries(need)) await client.query('UPDATE construction_stock SET quantity=quantity-$3 WHERE project_id=$1 AND material=$2',[project.id,id,n]);
    }
    if(stage.kind==='handover') return handOver(client,project,company);
    await client.query('UPDATE construction_projects SET stage=stage+1,progress=0,stage_day=$2 WHERE id=$1',[project.id,day]);
    return;
  }
  case 'work_start': {
    const project=await lockProject(client,body.projectId);
    if(project.status!=='active'||buildStages[project.stage-1].kind!=='work') throw new Refused('NO_SITE_WORK');
    if(!await crewOf(client,character,project)) throw new Refused('PROJECT_FORBIDDEN');
    if(project.progress>=neededOf(project)) throw new Refused('STAGE_WORK_DONE');
    if(!await machineReady(client,project)) throw new Refused('MACHINE_MISSING');
    if(!enough(await stockOf(client,project.id),stageMaterials(project.stage,project.size))) throw new Refused('MATERIALS_MISSING');
    if(!await onPlot(client,character,project.propertyId)) throw new Refused('WRONG_PLACE');
    const {rows:[state]}=await client.query<{fullness:number;hydration:number;energy:number}>('SELECT fullness,hydration,energy FROM life_state WHERE character_id=$1',[character]);
    const cost=buildRules.cost;
    if(state.fullness<cost.fullness||state.hydration<cost.hydration||state.energy<cost.energy) throw new Refused('NEEDS_LOW');
    await client.query(`INSERT INTO construction_work(project_id,character_id,stage,ready_at) VALUES ($1,$2,$3,to_timestamp($4/1000.0))`,
      [project.id,character,project.stage,now+buildRules.unitSeconds*1000]);
    return;
  }
  case 'work_finish': {
    const {rows:[work]}=await client.query<{id:string;projectId:string;stage:number;ready:boolean}>(
      `SELECT id,project_id AS "projectId",stage,ready_at<=to_timestamp($2/1000.0) AS ready FROM construction_work WHERE character_id=$1 AND done_at IS NULL FOR UPDATE`,[character,now]);
    if(!work||work.projectId!==body.projectId) throw new Refused('NO_SITE_WORK');
    if(!work.ready) throw new Refused('WORK_NOT_READY');
    const project=await lockProject(client,work.projectId);
    if(project.status!=='active'||project.stage!==work.stage) {
      await client.query('UPDATE construction_work SET done_at=clock_timestamp() WHERE id=$1',[work.id]);
      throw new Refused('STAGE_MOVED');
    }
    if(!await onPlot(client,character,project.propertyId)) throw new Refused('WRONG_PLACE');
    const company=await lockCompany(client,'id',project.companyId);
    if(!company) throw new Refused('PROJECT_FORBIDDEN');
    const pay=buildRules.unitPayMinor, cost=buildRules.cost;
    const funds=await money(client,company);
    if(funds.withdrawableMinor<pay) throw new Refused('COMPANY_FUNDS_LOW');
    const paid=await transfer(client,'wallet:'+character,company.accountId,pay,'construction_wage');
    await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[company.id,pay]);
    const tax=await incomeTax(client,character,pay,day);
    await client.query(`UPDATE life_state SET balance_minor=balance_minor+$2,fullness=greatest(0,fullness-$3),hydration=greatest(0,hydration-$4),
      energy=greatest(0,energy-$5),revision=revision+1 WHERE character_id=$1`,[character,pay-tax,cost.fullness,cost.hydration,cost.energy]);
    await afterWage(client,character,pay-tax);
    await client.query('UPDATE construction_work SET done_at=clock_timestamp(),transfer_id=$2 WHERE id=$1',[work.id,paid]);
    await client.query('UPDATE construction_projects SET progress=least(progress+1,$2) WHERE id=$1',[project.id,neededOf(project)]);
    return;
  }
  }
}

/** Days the project runs behind its own schedule: the current stage was due once the planned days of it and the earlier ones passed. */
function lateOf(project:Project,day:number) {
  if(project.status!=='active'||!project.planDays.length||project.startedDay===null) return null;
  const due=project.startedDay+project.planDays.slice(0,project.stage).reduce((sum,days)=>sum+days,0);
  return Math.max(0,day-due);
}
export async function constructionState(client:Db,character:string,now=Date.now()):Promise<ConstructionState> {
  const {rows} = await client.query<Project>(`${selectProject}
    WHERE p.status IN ('offered','active') OR (p.status='done' AND p.finished_at>clock_timestamp()-interval '1 day')
    ORDER BY p.created_at DESC`);
  const {rows:staff}=await client.query<{company:string;owner:boolean}>(
    `SELECT id AS company,true AS owner FROM companies WHERE owner_id=$1 AND closed_at IS NULL
     UNION SELECT company_id,false FROM company_staff WHERE character_id=$1 AND ended_at IS NULL`,[character]);
  const roleIn=(project:Project):ConstructionProject['role']|null=>{
    const post=staff.find(item=>item.company===project.companyId);
    return post?.owner?'manager':project.clientId===character?'client':post?'staff':null;
  };
  const projects:ConstructionProject[]=[];
  for(const project of rows) {
    const role=roleIn(project);
    if(!role) continue;
    const plot=plotOf(project.propertyId);
    const {rows:[client2]}=project.clientId?await client.query<{name:string}>('SELECT name FROM characters WHERE id=$1',[project.clientId]):{rows:[undefined]};
    const {rows:[hire]}=await client.query<{machine:string}>('SELECT machine FROM construction_hires WHERE project_id=$1 AND stage=$2',[project.id,project.stage]);
    projects.push({id:project.id,propertyId:project.propertyId,lot:plot?`Arsa ${plot.n}`:project.propertyId,hood:plot?.hood??'',buildType:project.buildType,size:project.size,
      priceMinor:project.price,status:project.status,stage:project.stage,progress:project.progress,needed:neededOf(project),planDays:project.planDays,lateDays:lateOf(project,gameDayIndex(now)),
      company:{id:project.companyId,name:project.companyName},client:client2?.name??null,cityTender:!project.clientId,role,
      stock:await stockOf(client,project.id),stageMaterials:stageMaterials(project.stage,project.size) as Record<string,number>,
      machineReady:await machineReady(client,project),hired:hire?.machine??null});
  }
  const {rows:contractors}=await client.query<{id:string;name:string}>("SELECT id,name FROM companies WHERE sector='construction' AND closed_at IS NULL ORDER BY name LIMIT 30");
  const own=staff.find(item=>item.owner);
  let company:ConstructionState['company']=null;
  if(own) {
    const {rows:[row]}=await client.query<{id:string;name:string;balance:number;sector:string}>('SELECT id,name,balance_minor::float8 AS balance,sector FROM companies WHERE id=$1',[own.company]);
    if(row?.sector==='construction') {
      const {rows:machines}=await client.query<{model:string}>('SELECT model FROM company_machines WHERE company_id=$1 ORDER BY created_at',[row.id]);
      company={id:row.id,name:row.name,balanceMinor:row.balance,machines:machines.map(item=>item.model)};
    }
  }
  const {rows:[work]}=await client.query<{projectId:string;ms:number}>(
    `SELECT project_id AS "projectId",extract(epoch FROM ready_at)*1000 AS ms FROM construction_work WHERE character_id=$1 AND done_at IS NULL`,[character]);
  return {projects,contractors,company,work:work?{projectId:work.projectId,secondsLeft:Math.max(0,Math.ceil((Number(work.ms)-now)/1000))}:null};
}

export async function plotStages(client:Db,hood:HoodZone):Promise<PlotStage[]> {
  const lots=lotsOf(hood);
  const {rows}=await client.query<{id:string;type:string;development:number;stage:number|null;status:string|null;buildType:string|null;design:number}>(
    `SELECT pr.id,pr.type,pr.development,p.stage,p.status,p.build_type AS "buildType",
     coalesce((SELECT d.design FROM construction_projects d WHERE d.property_id=pr.id AND d.status<>'cancelled' ORDER BY d.created_at DESC LIMIT 1),0) AS design FROM properties pr
     LEFT JOIN construction_projects p ON p.property_id=pr.id AND p.status IN ('offered','active') WHERE pr.id=ANY($1)`,[lots.map(lot=>lot.id)]);
  return lots.map(lot=>{
    const row=rows.find(item=>item.id===lot.id);
    if(row&&row.type!=='land') return {id:lot.id,n:lot.n,stage:buildStages.length,buildType:row.type,status:'built',design:row.design,development:row.development};
    if(row?.status==='active') return {id:lot.id,n:lot.n,stage:row.stage!,buildType:row.buildType,status:'active',design:row.design};
    return {id:lot.id,n:lot.n,stage:1,buildType:row?.buildType??null,status:row?.status==='offered'?'offered':'empty'};
  });
}

/**
 * Build tenders. Every few days the city puts one of its own plots out to tender; the lowest bid wins in the common tender
 * pass, and the winner gets the project. If the deadline passes before handover the bond is forfeited there, and the plot is
 * freed here.
 */
export async function buildTenderSweep(db:Pool,now=Date.now()) {
  const day=gameDayIndex(now), rule=buildRules.tender;
  if(day%rule.everyDays===0) await transaction(db,async client=>{
    const {rows:[exists]}=await client.query("SELECT 1 FROM tenders WHERE day=$1 AND kind='build'",[day]);
    if(exists) return;
    const plots=zoneIds.flatMap(hood=>lotsOf(hood as HoodZone).map(lot=>lot.id));
    const {rows:taken}=await client.query<{id:string}>(
      "SELECT id FROM properties WHERE id=ANY($1) AND (owner_id IS NOT NULL OR reserved OR type<>'land' OR build_type IS NOT NULL)",[plots]);
    const free=plots.filter(id=>!taken.some(row=>row.id===id));
    if(!free.length) return;
    const propertyId=free[day%free.length], type=rule.types[day%rule.types.length], plot=plotOf(propertyId)!;
    const max=Math.round(propertyTypes[type].build!.costMinor*rule.margin);
    if(!await reserveNationalTender(client,max,day)) return;
    if((await client.query("SELECT 1 FROM tenders WHERE day=$1 AND kind='build'",[day])).rowCount) return;
    await client.query('INSERT INTO properties(id,hood,type,use,charged_day) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[propertyId,plot.hood,'land','empty',day]);
    await client.query('UPDATE properties SET reserved=true WHERE id=$1',[propertyId]);
    await client.query(`INSERT INTO tenders(day,kind,title,quantity,max_minor,closes_day,due_day,property_id,build_type) VALUES ($1,'build',$2,1,$3,$4,$5,$6,$7)`,
      [day,`${propertyTypes[type].name} inşaatı`,max,day+rule.openDays,day+rule.openDays+rule.buildDays,propertyId,type]);
  });
  // Awarded build tenders become projects of the winner.
  const {rows:awarded}=await db.query<{id:string}>(
    "SELECT t.id FROM tenders t WHERE t.kind='build' AND t.status='awarded' AND NOT EXISTS (SELECT 1 FROM construction_projects p WHERE p.tender_id=t.id)");
  for(const {id} of awarded) await transaction(db,async client=>{
    const {rows:[row]}=await client.query<{propertyId:string;type:string;company:string;amount:number}>(
      `SELECT t.property_id AS "propertyId",t.build_type AS type,b.company_id AS company,b.amount_minor AS amount FROM tenders t
       JOIN tender_bids b ON b.tender_id=t.id AND b.status='won' WHERE t.id=$1 AND t.status='awarded' FOR UPDATE OF t`,[id]);
    if(!row||(await client.query('SELECT 1 FROM construction_projects WHERE tender_id=$1',[id])).rowCount) return;
    await client.query('UPDATE properties SET build_type=$2 WHERE id=$1',[row.propertyId,row.type]);
    await client.query(`INSERT INTO construction_projects(property_id,company_id,tender_id,build_type,size,price_minor,status,stage,started_day,stage_day)
      VALUES ($1,$2,$3,$4,$5,$6,'active',2,$7,$7)`,[row.propertyId,row.company,id,row.type,buildRules.sizeOf(propertyTypes[row.type].valueMinor),row.amount,day]);
  });
  // A failed or empty tender gives the plot back to the city.
  const {rows:ended}=await db.query<{id:string;propertyId:string}>(
    `SELECT t.id,t.property_id AS "propertyId" FROM tenders t JOIN properties pr ON pr.id=t.property_id
     WHERE t.kind='build' AND t.status IN ('failed','void') AND pr.reserved
       -- A later tender on the same plot keeps it held.
       AND NOT EXISTS (SELECT 1 FROM tenders o WHERE o.property_id=t.property_id AND o.kind='build' AND o.status IN ('open','awarded'))`);
  for(const tender of ended) await transaction(db,async client=>{
    await client.query("UPDATE construction_projects SET status='cancelled' WHERE tender_id=$1 AND status IN ('offered','active')",[tender.id]);
    await client.query("UPDATE properties SET reserved=false,build_type=NULL WHERE id=$1 AND type='land'",[tender.propertyId]);
  });
}

export function registerContracting(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return {status:404,code:'CHARACTER_REQUIRED',id:null};
    return {status:200,code:'',id:character.id};
  }
  api.get('/construction',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,client=>constructionState(client,id));
  });
  api.get<{Querystring:{hood?:string}}>('/construction/plots',async(request,reply)=>{
    const hood=request.query.hood;
    if(!hood||!zoneIds.includes(hood as never)) return reply.code(400).send({code:'HOOD_UNKNOWN'});
    return transaction(db,client=>plotStages(client,hood as HoodZone));
  });
  api.post<{Body:ConstructionCommand}>('/construction/action',{schema:{body:schema}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    const now=Date.now();
    try {
      return await transaction(db,async client=>{
        await act(client,id,request.body,now);
        return constructionState(client,id,now);
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      if((error as {constraint?:string}).constraint==='construction_projects_one_open') return reply.code(409).send({code:'PROJECT_OPEN'});
      if((error as {constraint?:string}).constraint==='construction_work_one_open') return reply.code(409).send({code:'WORK_OPEN'});
      throw error;
    }
  });
  const timer=setInterval(()=>{void buildTenderSweep(db).catch(error=>api.log.error(error,'Build tender pass failed'));},60_000);
  timer.unref();
  api.addHook('onClose',async()=>{clearInterval(timer);});
}
