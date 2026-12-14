import {gainExperience,learnFromWork,lifeSkills,performance,type Performance} from './skills.ts';
import {motivatedXp,unfitForWork,workEffects} from './needs.ts';
import {boostedXp} from './premium.ts';
import {hasOpenDuty} from './professions.ts';
import {workPermit} from './permit.ts';
import {constructionAction,constructionStatus,hasOpenConstruction} from './construction.ts';
import {hasOpenOffice,officeAction,officeStatus} from './office.ts';
import {barberAction,barberStatus,hasOpenHaircut} from './barber.ts';
import {courierDestinations} from '@life/world-system';
import {courierAction, courierStatus, type DeliveryAction} from './courier.ts';
import {transfer} from './ledger.ts';
import {source} from './supply.ts';
import {locationGuard} from './location.ts';
import {presenceBus} from './presence-bus.ts';
import {randomInt} from 'node:crypto';
import {fiscalCharge} from '@life/game-config';
import {rateOf} from './fiscal.ts';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {bankRules,barberStyles,barberTools,constructionMaterials,marketProducts,marketShelves,marketTasks,officeDocuments,taskSkill,officeTasks,rules,shelfGoods,startNeeds} from '@life/game-config';
import type {LifeAction,LifeState,MarketShift,MarketShiftHistory,MarketTask,OfficeTask} from '@life/shared';
import {transaction} from './transaction.ts';

type StateRow = Omit<LifeState,'ranks'|'taskLevels'|'activity'|'inventory'|'marketShift'|'marketHistory'|'courierDelivery'|'courierReceipt'|'barberService'|'barberReceipt'|'constructionJob'|'constructionReceipt'|'officeShift'|'officeReceipt'>;
type WorkAction = Extract<LifeAction,{kind:'start_work'|'place_stock'|'check_price'|'finish_work'}>;
type OfficeCommand = Extract<LifeAction,{kind:'start_office'|'process_document'|'finish_office'}>;
type ActionResult = {transferId:string|null} | {code:string};
const columns=`balance_minor AS "balanceMinor", bank_balance_minor AS "bankBalanceMinor",
  construction_xp AS "constructionXp", barber_xp AS "barberXp", courier_xp AS "courierXp", office_xp AS "officeXp", market_xp AS "marketXp", fullness, hydration, energy, health, hygiene, happiness, social, stress, motivation, revision`;
const requestId={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'};
const actionSchema={oneOf:[
  {type:'object',additionalProperties:false,required:['requestId','kind','sku'],properties:{
    requestId,kind:{enum:['buy','consume']},sku:{enum:marketProducts.map(product=>product.sku)},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','amountMinor'],properties:{
    requestId,kind:{enum:['deposit','withdraw']},amountMinor:{type:'integer',minimum:1,maximum:bankRules.maxTransferMinor},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind'],properties:{
    requestId,kind:{const:'start_work'},task:{enum:Object.keys(marketTasks)},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','shiftId','sku','shelf'],properties:{
    requestId,kind:{const:'place_stock'},shiftId:requestId,
    sku:{enum:marketShelves.map(shelf=>shelf.sku)},shelf:{enum:marketShelves.map(shelf=>shelf.id)},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','shiftId','sku','priceMinor'],properties:{
    requestId,kind:{const:'check_price'},shiftId:requestId,
    sku:{enum:marketProducts.map(product=>product.sku)},priceMinor:{type:'integer',minimum:1,maximum:10_000_000},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','shiftId'],properties:{
    requestId,kind:{const:'finish_work'},shiftId:requestId,
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind'],properties:{
    requestId,kind:{const:'accept_delivery'},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','deliveryId','destinationId'],properties:{
    requestId,kind:{const:'finish_delivery'},deliveryId:requestId,
    destinationId:{enum:courierDestinations.map(destination=>destination.id)},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind'],properties:{
    requestId,kind:{const:'accept_haircut'},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','serviceId','choice'],properties:{
    requestId,kind:{const:'choose_haircut'},serviceId:requestId,choice:{enum:barberStyles.map(style=>style.id)},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','serviceId','choice'],properties:{
    requestId,kind:{const:'cut_hair'},serviceId:requestId,choice:{enum:barberTools.map(tool=>tool.id)},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','serviceId'],properties:{
    requestId,kind:{const:'finish_haircut'},serviceId:requestId,
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind'],properties:{
    requestId,kind:{const:'start_construction'},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','jobId','material'],properties:{
    requestId,kind:{enum:['pick_material','place_material']},jobId:requestId,
    material:{enum:constructionMaterials.map(material=>material.id)},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind'],properties:{requestId,kind:{const:'start_office'},task:{enum:Object.keys(officeTasks)}}},
  {type:'object',additionalProperties:false,required:['requestId','kind','shiftId','document','folder'],properties:{
    requestId,kind:{const:'process_document'},shiftId:requestId,document:{enum:officeDocuments.map(document=>document.id)},folder:{enum:['finance','human-resources','administration','timekeeping','personnel']},
  }},
  {type:'object',additionalProperties:false,required:['requestId','kind','shiftId'],properties:{requestId,kind:{const:'finish_office'},shiftId:requestId}},
]};

async function getCharacter(client:PoolClient,userId:string) {
  const {rows}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[userId]);
  return rows[0]?.id;
}

export async function lockState(client:PoolClient,id:string) {
  const wallet='wallet:'+id;
  const {rowCount}=await client.query(
    `INSERT INTO life_state(character_id,balance_minor,fullness,hydration,energy)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
    [id,rules.startCash*100,startNeeds.fullness,startNeeds.hydration,startNeeds.energy]
  );
  if(rowCount) {
    await client.query('INSERT INTO ledger_accounts(id,character_id) VALUES ($1,$2)',[wallet,id]);
    await transfer(client,wallet,'treasury',rules.startCash*100,'starting_grant');
  }
  const {rows}=await client.query<StateRow>(
    `SELECT ${columns} FROM life_state WHERE character_id=$1 FOR UPDATE`,[id]
  );
  return rows[0];
}

export async function snapshot(client:PoolClient,id:string):Promise<LifeState> {
  const {rows:[state]}=await client.query<StateRow>(`SELECT ${columns} FROM life_state WHERE character_id=$1`,[id]);
  const {rows:inventory}=await client.query<LifeState['inventory'][number]>(
    'SELECT sku,quantity FROM inventory_items WHERE character_id=$1 ORDER BY sku',[id]
  );
  const {rows:[activity]}=await client.query<NonNullable<LifeState['activity']>>(
    'SELECT id,kind,ready_at AS "readyAt" FROM need_activities WHERE character_id=$1 AND ended_at IS NULL',[id]);
  const marketShift=await activeShift(client,id);
  const {rows:marketHistory}=await client.query<MarketShiftHistory>(
    `SELECT s.id,s.completed_at AS "completedAt",s.task,s.xp_awarded AS xp,t.amount_minor AS "payMinor"
     FROM market_shifts s JOIN ledger_transfers t ON t.id=s.transfer_id
     WHERE s.character_id=$1 ORDER BY s.completed_at DESC,s.id DESC LIMIT 5`,[id]
  );
  const courier=await courierStatus(client,id);
  const barber=await barberStatus(client,id);
  const construction=await constructionStatus(client,id);
  const office=await officeStatus(client,id);
  const learned=await lifeSkills(client,id);
  return {...state,...learned,...courier,...barber,...construction,...office,inventory,activity:activity??null,marketShift:marketShift ? {
    id:marketShift.id,task:marketShift.task,readyAt:marketShift.readyAt,stock:marketShift.stock,placed:marketShift.placed,
    priceChoices:priceChoices(marketShift),
    priceCatalog:marketShift.referencePrices?.map((priceMinor,index)=>({sku:marketShift.stock[index],priceMinor})) ?? [],
  } : null,marketHistory};
}

async function marketAction(client:PoolClient,id:string,state:StateRow,kind:'buy'|'consume',sku:string):Promise<ActionResult> {
  const product=marketProducts.find(item=>item.sku===sku)!;
  if(kind==='buy') {
    if(state.balanceMinor<product.priceMinor) return {code:'INSUFFICIENT_FUNDS'};
    let transferId:string|null=null;
    const chain=shelfGoods[sku];
    if(chain) {
      // §19: the item comes off a retail company's shelf if one stocks it, otherwise from the NPC producers.
      await source(client,{good:chain.good,quantity:chain.units,toHood:'district',buyer:{character:id},purpose:'shelf',
        unitMinor:Math.round(product.priceMinor/chain.units),
        pay:async(to,amount,reason)=>{if(amount>0){const t=await transfer(client,to,'wallet:'+id,amount,reason);transferId??=t;}}});
    } else {
      transferId=await transfer(client,'market','wallet:'+id,product.priceMinor,'market_buy');
      const tax=fiscalCharge(product.priceMinor,await rateOf(client,'sales'));
      if(tax) await transfer(client,'treasury','market',tax,'vat');
    }
    await client.query('UPDATE life_state SET balance_minor=balance_minor-$2 WHERE character_id=$1',[id,product.priceMinor]);
    await client.query(
      `INSERT INTO inventory_items(character_id,sku,quantity) VALUES ($1,$2,1)
       ON CONFLICT (character_id,sku) DO UPDATE SET quantity=inventory_items.quantity+1`,[id,sku]
    );
    return {transferId};
  }

  const {rows:[stack]}=await client.query<{quantity:number}>(
    'SELECT quantity FROM inventory_items WHERE character_id=$1 AND sku=$2',[id,sku]
  );
  if(!stack) return {code:'ITEM_MISSING'};
  const {effect}=product;
  if((!effect.fullness || state.fullness===100) && (!effect.hydration || state.hydration===100)
    && (!effect.energy || state.energy===100)) return {code:'NEEDS_FULL'};
  if(stack.quantity===1) await client.query('DELETE FROM inventory_items WHERE character_id=$1 AND sku=$2',[id,sku]);
  else await client.query('UPDATE inventory_items SET quantity=quantity-1 WHERE character_id=$1 AND sku=$2',[id,sku]);
  await client.query(
    `UPDATE life_state SET fullness=least(100,fullness+$2),hydration=least(100,hydration+$3),
     energy=least(100,energy+$4) WHERE character_id=$1`,[id,effect.fullness,effect.hydration,effect.energy]
  );
  return {transferId:null};
}

async function bankAction(client:PoolClient,id:string,state:StateRow,kind:'deposit'|'withdraw',amount:number):Promise<ActionResult> {
  const deposit=kind==='deposit';
  if(amount>(deposit?state.balanceMinor:state.bankBalanceMinor)) return {code:'INSUFFICIENT_FUNDS'};
  const bank='bank:'+id, wallet='wallet:'+id;
  await client.query('INSERT INTO ledger_accounts(id) VALUES ($1) ON CONFLICT DO NOTHING',[bank]);
  const transferId=await transfer(client,deposit?bank:wallet,deposit?wallet:bank,amount,deposit?'bank_deposit':'bank_withdraw');
  await client.query(
    'UPDATE life_state SET balance_minor=balance_minor-$2, bank_balance_minor=bank_balance_minor+$2 WHERE character_id=$1',
    [id,deposit?amount:-amount]
  );
  return {transferId};
}

type ActiveShift = Omit<MarketShift,'priceChoices'|'priceCatalog'> & {ready:boolean;referencePrices:number[]|null};

function priceChoices(shift:ActiveShift) {
  const price = shift.referencePrices?.[shift.placed];
  if(price===undefined) return [];
  const variant=(parseInt(shift.id.slice(0,2),16)+shift.placed)%3;
  const spread=Math.max(1,Math.floor(price/4));
  const low=Math.max(1,price-spread);
  const high=price+spread;
  if(variant===0 && low<price) return [Math.max(1,low-spread),low,price].filter((value,index,all)=>all.indexOf(value)===index);
  if(variant===1 && low<price) return [low,price,high];
  return [price,high,high+spread];
}

async function activeShift(client:PoolClient,id:string) {
  const {rows}=await client.query<ActiveShift>(
    `SELECT id,task,reference_prices AS "referencePrices",ready_at AS "readyAt",stock,placed,ready_at<=clock_timestamp() AS ready
     FROM market_shifts WHERE character_id=$1 AND completed_at IS NULL`,[id]
  );
  return rows[0];
}

function shuffleStock() {
  const stock=marketShelves.map(shelf=>shelf.sku);
  for(let index=stock.length-1;index>0;index--) {
    const other=randomInt(index+1);
    [stock[index],stock[other]]=[stock[other],stock[index]];
  }
  return stock;
}

async function workAction(client:PoolClient,id:string,state:StateRow,action:WorkAction,skill:Performance):Promise<ActionResult> {
  const shift=await activeShift(client,id);
  if(action.kind==='start_work') {
    if(shift) return {code:'WORK_ACTIVE'};
    if(await hasOpenConstruction(client,id)) return {code:'CONSTRUCTION_ACTIVE'};
    if(await hasOpenHaircut(client,id)) return {code:'BARBER_ACTIVE'};
    if(await hasOpenOffice(client,id)) return {code:'OFFICE_ACTIVE'};
    const openDelivery=await client.query('SELECT 1 FROM courier_deliveries WHERE character_id=$1 AND delivered_at IS NULL',[id]);
    if(openDelivery.rowCount) return {code:'DELIVERY_ACTIVE'};
    const task=action.task ?? 'shelf_stock';
    const {seconds,cost,minXp}=marketTasks[task];
    if(state.marketXp<minXp) return {code:'WORK_RANK_REQUIRED'};
    if(task==='price_check'&&skill.level(taskSkill.price_check.skill)<taskSkill.price_check.level) return {code:'SKILL_REQUIRED'};
    if(state.fullness<cost.fullness || state.hydration<cost.hydration || state.energy<cost.energy) return {code:'NEEDS_LOW'};
    const stock=shuffleStock();
    const referencePrices=task==='price_check'
      ? stock.map(sku=>marketProducts.find(product=>product.sku===sku)!.priceMinor)
      : null;
    await client.query(
      `INSERT INTO market_shifts(character_id,started_at,ready_at,stock,task,reference_prices)
       SELECT $1,t,t+$2 * interval '1 second',$3,$4,$5 FROM (SELECT clock_timestamp() AS t) now`,
      [id,skill.seconds(seconds),stock,task,referencePrices]
    );
    return {transferId:null};
  }

  if(!shift || shift.id!==action.shiftId) return {code:'WORK_MISSING'};
  if(action.kind==='place_stock'||action.kind==='check_price') {
    const expectedTask=action.kind==='place_stock'?'shelf_stock':'price_check';
    if(shift.task!==expectedTask) return {code:'WORK_TASK_MISMATCH'};
    if(shift.stock[shift.placed]!==action.sku) return {code:'STOCK_CHANGED'};
    if(action.kind==='place_stock') {
      const shelf=marketShelves.find(shelf=>shelf.sku===action.sku);
      if(shelf?.id!==action.shelf) return {code:'WRONG_SHELF'};
    } else if(shift.referencePrices?.[shift.placed]!==action.priceMinor) {
      return {code:'WRONG_PRICE'};
    }
    await client.query('UPDATE market_shifts SET placed=placed+1 WHERE id=$1',[shift.id]);
    return {transferId:null};
  }

  const {cost}=marketTasks[shift.task], payMinor=skill.pay(marketTasks[shift.task].payMinor), xp=await boostedXp(client,id,motivatedXp(marketTasks[shift.task].xp,state.motivation));
  if(shift.placed!==shift.stock.length) return {code:'STOCK_INCOMPLETE'};
  if(!shift.ready) return {code:'WORK_EARLY'};
  if(state.balanceMinor+state.bankBalanceMinor+payMinor>2_000_000_000) return {code:'WALLET_LIMIT'};
  const transferId=await transfer(client,'wallet:'+id,'treasury',payMinor,'market_work');
  await client.query(
    `UPDATE life_state SET balance_minor=balance_minor+$2,
     fullness=greatest(0,fullness-$3),hydration=greatest(0,hydration-$4),energy=greatest(0,energy-$5),market_xp=market_xp+$6 WHERE character_id=$1`,
    [id,payMinor,cost.fullness,cost.hydration,cost.energy,xp]
  );
  await client.query(
    'UPDATE market_shifts SET completed_at=clock_timestamp(),xp_awarded=$2,transfer_id=$3 WHERE id=$1',
    [shift.id,xp,transferId]
  );
  return {transferId};
}

export function registerLife(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/life',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const state=await transaction(db,async client=>{
      const id=await getCharacter(client,user.id);
      if(!id) return undefined;
      await lockState(client,id);
      return snapshot(client,id);
    });
    if(!state) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    return state;
  });

  api.post<{Body:LifeAction}>('/life/action',{schema:{body:actionSchema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const action=request.body;
    const {requestId,kind}=action;
    const sku='sku' in action?action.sku:null;
    const amountMinor='amountMinor' in action?action.amountMinor:null;
    const shiftId=action.kind==='place_stock'||action.kind==='check_price'||action.kind==='finish_work'?action.shiftId:null;
    const shelf='shelf' in action?action.shelf:null;
    const task:MarketTask|null=action.kind==='start_work'?(action.task??'shelf_stock'):null;
    const priceMinor='priceMinor' in action?action.priceMinor:null;
    const deliveryId='deliveryId' in action?action.deliveryId:null;
    const destinationId='destinationId' in action?action.destinationId:null;
    const barberServiceId='serviceId' in action?action.serviceId:null;
    const barberChoice='choice' in action?action.choice:null;
    const constructionId='jobId' in action?action.jobId:null;
    const constructionMaterial='material' in action?action.material:null;
    const officeShiftId='shiftId' in action&&(action.kind==='process_document'||action.kind==='finish_office')?action.shiftId:null;
    const officeDocument=action.kind==='process_document'?action.document:null;
    const officeFolder=action.kind==='process_document'?action.folder:null;
    const officeTask:OfficeTask|null=action.kind==='start_office'?(action.task??'sort_mail'):null;
    let actor:string|undefined;
    const result=await transaction(db,async client=>{
      const id=await getCharacter(client,user.id);
      if(!id) return {status:404,code:'CHARACTER_REQUIRED'};
      actor=id;
      const state=await lockState(client,id);
      const {rows:[previous]}=await client.query<{kind:string;sku:string|null;amountMinor:number|null;shiftId:string|null;shelf:string|null;task:MarketTask|null;officeTask:OfficeTask|null;priceMinor:number|null;deliveryId:string|null;destinationId:string|null;barberServiceId:string|null;barberChoice:string|null;constructionId:string|null;constructionMaterial:string|null;officeShiftId:string|null;officeDocument:string|null;officeFolder:string|null}>(
        'SELECT kind,sku,amount_minor AS "amountMinor",shift_id AS "shiftId",shelf,task,office_task AS "officeTask",price_minor AS "priceMinor",delivery_id AS "deliveryId",destination_id AS "destinationId",barber_service_id AS "barberServiceId",barber_choice AS "barberChoice",construction_id AS "constructionId",construction_material AS "constructionMaterial",office_shift_id AS "officeShiftId",office_document AS "officeDocument",office_folder AS "officeFolder" FROM life_actions WHERE character_id=$1 AND request_id=$2',[id,requestId]
      );
      if(previous) {
        if(previous.kind!==kind || previous.sku!==sku || previous.amountMinor!==amountMinor || previous.shiftId!==shiftId || previous.shelf!==shelf
          || previous.task!==task || previous.priceMinor!==priceMinor
          || previous.deliveryId!==deliveryId || previous.destinationId!==destinationId
          || previous.barberServiceId!==barberServiceId || previous.barberChoice!==barberChoice
          || previous.constructionId!==constructionId || previous.constructionMaterial!==constructionMaterial
          || previous.officeShiftId!==officeShiftId || previous.officeDocument!==officeDocument || previous.officeFolder!==officeFolder || previous.officeTask!==officeTask) {
          return {status:409,code:'ACTION_CONFLICT'};
        }
        return snapshot(client,id);
      }

      const trade=({start_work:'market',accept_delivery:'courier',accept_haircut:'barber',start_construction:'construction',start_office:'office'} as const)[kind as 'start_work'];
      const refused=trade?await workPermit(client,id,trade):null;
      if(refused) return {status:403,code:refused};

      if(trade&&await hasOpenDuty(client,id)) return {status:409,code:'DUTY_ACTIVE'};
      const unfit=trade?unfitForWork(state):null;
      if(unfit) return {status:409,code:unfit};
      const misplaced=await locationGuard(client,id,action);
      if(misplaced) return {status:409,code:misplaced.code};
      // Which job this action belongs to, if any.
      const job=action.kind==='place_stock'||action.kind==='check_price'||action.kind==='start_work'||action.kind==='finish_work'?'market'
        :action.kind==='accept_delivery'||action.kind==='finish_delivery'?'courier'
        :action.kind==='accept_haircut'||'serviceId' in action?'barber'
        :action.kind==='start_construction'||'jobId' in action?'construction'
        :action.kind==='start_office'||action.kind==='process_document'||action.kind==='finish_office'?'office':null;
      const skill=job?await performance(client,id,job):null;
      const change='sku' in action&&action.kind!=='place_stock'&&action.kind!=='check_price'
        ? await marketAction(client,id,state,action.kind,action.sku)
        : 'amountMinor' in action
          ? await bankAction(client,id,state,action.kind,action.amountMinor)
          : action.kind==='accept_delivery'||action.kind==='finish_delivery'
            ? await courierAction(client,id,state,action satisfies DeliveryAction,skill!)
            : action.kind==='accept_haircut'||'serviceId' in action
              ? await barberAction(client,id,state,action,skill!)
              : action.kind==='start_construction'||'jobId' in action
                ? await constructionAction(client,id,state,action,skill!)
                : action.kind==='start_office'||action.kind==='process_document'||action.kind==='finish_office'
                  ? await officeAction(client,id,state,action satisfies OfficeCommand,skill!)
                  : await workAction(client,id,state,action,skill!);
      if('code' in change) return {status:409,code:change.code};
      if(change.transferId&&['finish_work','finish_delivery','finish_haircut','finish_office','place_material'].includes(kind)) {
        await workEffects(client,id);
        await learnFromWork(client,id,job!,state.motivation);
      }
      if(kind==='deposit') await gainExperience(client,id,'deposit');
      await client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[id]);
      await client.query(
        'INSERT INTO life_actions(character_id,request_id,kind,sku,amount_minor,transfer_id,shift_id,shelf,task,price_minor,delivery_id,destination_id,barber_service_id,barber_choice,construction_id,construction_material,office_shift_id,office_document,office_folder,office_task) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)',
        [id,requestId,kind,sku,amountMinor,change.transferId,shiftId,shelf,task,priceMinor,deliveryId,destinationId,barberServiceId,barberChoice,constructionId,constructionMaterial,officeShiftId,officeDocument,officeFolder,officeTask]
      );
      return snapshot(client,id);
    });
    if('status' in result) return reply.code(result.status).send({code:result.code});
    if(actor) presenceBus.emit('life',actor);
    return result;
  });
}
