import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {fiscalCharge,furniture,furnitureUnits,gameDayIndex,interiorSlots,propertyRules,propertyStock,propertyTypes,propertyValue} from '@life/game-config';
import type {PropertyCommand,PropertyState,PropertyView} from '@life/shared';
import {zoneIds} from '@life/world-system';
import {fiscalDistrict,propertyTaxBetween,rateOf} from './fiscal.ts';
import {grantLoan,Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {source} from './supply.ts';
import {transaction} from './transaction.ts';

/**
 * §17 real estate. The stock is the same in every neighbourhood and lives in config; a row is written the first time
 * a property is bought. The server is the only one that changes an owner, and every change happens under the row lock,
 * so one property can never be sold to two players at once.
 */
type Db=Pick<PoolClient,'query'>;
type Row={id:string;hood:string;type:string;owner:string|null;ownerName:string|null;development:number;use:string;sale:number|null;rent:number|null;
  tenant:string|null;tenantName:string|null;rentPaidDay:number|null;chargedDay:number;arrears:number;taxArrears:number;buildType:string|null;buildDoneDay:number|null;reserved:boolean};
const select=`SELECT p.id,p.hood,p.type,p.owner_id AS owner,o.name AS "ownerName",p.development,p.use,p.sale_minor::float8 AS sale,p.rent_minor::float8 AS rent,
  p.tenant_id AS tenant,t.name AS "tenantName",p.rent_paid_day AS "rentPaidDay",p.charged_day AS "chargedDay",p.arrears_minor::float8 AS arrears,p.tax_arrears_minor::float8 AS "taxArrears",
  p.build_type AS "buildType",p.build_done_day AS "buildDoneDay",p.reserved
  FROM properties p LEFT JOIN characters o ON o.id=p.owner_id LEFT JOIN characters t ON t.id=p.tenant_id`;
const id={type:'string',minLength:5,maxLength:60};
const money={type:'integer',minimum:1,maximum:100_000_000};
const only=(kind:string,extra:Record<string,unknown>,optional:string[]=[])=>({type:'object',additionalProperties:false,
  required:['kind',...Object.keys(extra).filter(key=>!optional.includes(key))],properties:{kind:{const:kind},...extra}});
const schema={oneOf:[
  only('buy',{id,mortgageDays:{type:'integer',minimum:1,maximum:60},downMinor:money},['mortgageDays','downMinor']),
  only('list_sale',{id,priceMinor:money}),
  only('cancel_sale',{id}),only('sell_city',{id}),only('stop_rent',{id}),only('rent',{id}),only('end_lease',{id}),only('develop',{id}),
  only('rent_out',{id,rentMinor:money}),
  only('change_use',{id,use:{type:'string',maxLength:20}}),
  only('build',{id,type:{type:'string',maxLength:30}}),
  only('furnish',{id,item:{type:'string',maxLength:30}}),
]};

/** Splits a stock id and checks it is one the city really has. */
function stockOf(propertyId:string) {
  const [hood,type,unit]=propertyId.split(':');
  if(!zoneIds.includes(hood as never)) return undefined;
  // Flats of a block built on a plot (§18); they exist only once the block is handed over.
  if(type==='unit'&&/^\d+-\d+$/.test(unit??'')) {const [n,k]=unit.split('-');return {id:propertyId,hood,type:'apartment',lot:`Arsa ${n}, daire ${k}`};}
  return propertyStock(hood).find(item=>item.id===propertyId&&item.type===type);
}

async function bankBalance(client:Db,character:string) {
  const {rows:[row]}=await client.query<{bank:number}>('SELECT bank_balance_minor AS bank FROM life_state WHERE character_id=$1',[character]);
  return row?.bank??0;
}
async function moveBank(client:Db,character:string,delta:number) {
  await client.query('INSERT INTO ledger_accounts(id) VALUES ($1) ON CONFLICT DO NOTHING',['bank:'+character]);
  await client.query('UPDATE life_state SET bank_balance_minor=bank_balance_minor+$2,revision=revision+1 WHERE character_id=$1',[character,delta]);
}
/** Pays from the player's bank account to a system account. Property is paid by bank, never in cash. */
async function payFromBank(client:Db,character:string,amount:number,to:string,reason:Parameters<typeof transfer>[4]) {
  if(amount>await bankBalance(client,character)) throw new Refused('INSUFFICIENT_FUNDS');
  await moveBank(client,character,-amount);
  await transfer(client as PoolClient,to,'bank:'+character,amount,reason);
}

async function lockRow(client:Db,propertyId:string,day:number,create=false) {
  const stock=stockOf(propertyId);
  if(!stock) throw new Refused('PROPERTY_UNKNOWN');
  if(create&&!stock.id.includes(':unit:')) await client.query('INSERT INTO properties(id,hood,type,use,charged_day) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
    [stock.id,stock.hood,stock.type,propertyTypes[stock.type].uses[0],day]);
  const {rows:[row]}=await client.query<Row>(`${select} WHERE p.id=$1 FOR UPDATE OF p`,[propertyId]);
  if(!row) return {stock,row:undefined};
  return {stock,row};
}
const mine=(row:Row|undefined,character:string)=>{
  if(!row||row.owner!==character) throw new Refused('PROPERTY_NOT_OWNER');
  return row;
};
async function mortgaged(client:Db,propertyId:string) {
  const {rows:[row]}=await client.query("SELECT 1 FROM bank_loans WHERE property_id=$1 AND closed_at IS NULL",[propertyId]);
  return Boolean(row);
}

/**
 * Brings one property up to today: finished building work, upkeep and tax for the owner, rent from the tenant.
 * A tenant who cannot pay loses the lease; an owner who cannot pay builds up arrears, which block selling and renting out.
 */
async function settle(client:PoolClient,row:Row,day:number) {
  if(row.buildType&&row.buildDoneDay!==null&&row.buildDoneDay<=day) {
    await client.query('UPDATE properties SET type=$2,use=$3,build_type=NULL,build_done_day=NULL WHERE id=$1',[row.id,row.buildType,propertyTypes[row.buildType].uses[0]]);
    row.type=row.buildType;row.use=propertyTypes[row.buildType].uses[0];row.buildType=null;row.buildDoneDay=null;
  }
  if(row.owner&&row.tenant&&row.rent&&row.rentPaidDay!==null) {
    await lockState(client,row.tenant);
    while(row.rentPaidDay<day) {
      if(await bankBalance(client,row.tenant)<row.rent) {
        await client.query('UPDATE properties SET tenant_id=NULL,rent_paid_day=NULL WHERE id=$1',[row.id]);
        row.tenant=null;row.rentPaidDay=null;break;
      }
      await moveBank(client,row.tenant,-row.rent);
      await moveBank(client,row.owner,row.rent);
      await transfer(client,'bank:'+row.owner,'bank:'+row.tenant,row.rent,'property_rent');
      row.rentPaidDay++;
      await client.query('UPDATE properties SET rent_paid_day=$2 WHERE id=$1',[row.id,row.rentPaidDay]);
    }
  }
  if(row.owner&&row.chargedDay<day) {
    await lockState(client,row.owner);
    const upkeepDue=row.arrears-row.taxArrears+propertyTypes[row.type].upkeepMinor*(day-row.chargedDay);
    const taxDue=row.taxArrears+await propertyTaxBetween(client,row.hood,propertyValue(row.type,row.development),row.chargedDay,day);
    const owed=upkeepDue+taxDue;
    const paid=Math.min(owed,Math.max(0,await bankBalance(client,row.owner)));
    const tax=Math.min(paid,taxDue), upkeep=paid-tax;
    if(paid) await moveBank(client,row.owner,-paid);
    if(upkeep) await transfer(client,'market','bank:'+row.owner,upkeep,'property_upkeep');
    if(tax) await transfer(client,'treasury','bank:'+row.owner,tax,'property_tax');
    row.arrears=owed-paid;row.taxArrears=taxDue-tax;row.chargedDay=day;
    await client.query('UPDATE properties SET charged_day=$2,arrears_minor=$3,tax_arrears_minor=$4 WHERE id=$1',[row.id,day,row.arrears,row.taxArrears]);
  }
}

async function act(client:PoolClient,character:string,body:PropertyCommand,day:number) {
  const {row}=await lockRow(client,body.id,day,body.kind==='buy');
  if(row) await settle(client,row,day);
  await lockState(client,character);
  switch(body.kind) {
  case 'buy': {
    if(!row) throw new Refused('PROPERTY_UNKNOWN');
    if(row.owner===character) throw new Refused('PROPERTY_OWN');
    if(row.reserved||(!row.owner&&row.buildType)) throw new Refused('PROPERTY_RESERVED');
    if(row.owner&&!row.sale) throw new Refused('PROPERTY_NOT_FOR_SALE');
    const price=row.owner?row.sale!:propertyValue(row.type,row.development);
    if(body.mortgageDays) {
      const down=body.downMinor??0;
      if(down<Math.ceil(price*propertyRules.mortgageDown)) throw new Refused('MORTGAGE_DOWN');
      if(down<price) await grantLoan(client,character,'mortgage',price-down,body.mortgageDays,day,row.id);
    }
    if(row.owner) {
      if(await mortgaged(client,row.id)) throw new Refused('PROPERTY_MORTGAGED');
      await lockState(client,row.owner);
      if(price>await bankBalance(client,character)) throw new Refused('INSUFFICIENT_FUNDS');
      await moveBank(client,character,-price);
      await moveBank(client,row.owner,price);
      await transfer(client,'bank:'+row.owner,'bank:'+character,price,'property_sale');
    } else await payFromBank(client,character,price,'market','property_purchase');
    await client.query('UPDATE properties SET owner_id=$2,sale_minor=NULL,charged_day=$3,arrears_minor=0,tax_arrears_minor=0,bought_at=clock_timestamp() WHERE id=$1',[row.id,character,day]);
    return;
  }
  case 'list_sale': {
    const own=mine(row,character);
    if(own.arrears) throw new Refused('PROPERTY_ARREARS');
    if(own.buildType) throw new Refused('PROPERTY_BUILDING');
    if(await mortgaged(client,own.id)) throw new Refused('PROPERTY_MORTGAGED');
    await client.query('UPDATE properties SET sale_minor=$2 WHERE id=$1',[own.id,body.priceMinor]);return;
  }
  case 'cancel_sale': await client.query('UPDATE properties SET sale_minor=NULL WHERE id=$1',[mine(row,character).id]);return;
  case 'sell_city': {
    const own=mine(row,character);
    if(own.tenant) throw new Refused('PROPERTY_RENTED');
    if(own.buildType) throw new Refused('PROPERTY_BUILDING');
    if(await mortgaged(client,own.id)) throw new Refused('PROPERTY_MORTGAGED');
    const price=Math.round(propertyValue(own.type,own.development)*propertyRules.cityBuyBack);
    await moveBank(client,character,price);
    await transfer(client,'bank:'+character,'market',price,'property_sale');
    // Unpaid upkeep and tax come out of the sale.
    if(own.taxArrears) await payFromBank(client,character,own.taxArrears,'treasury','property_tax');
    if(own.arrears>own.taxArrears) await payFromBank(client,character,own.arrears-own.taxArrears,'market','property_upkeep');
    await client.query('DELETE FROM property_furniture WHERE property_id=$1',[own.id]);
    await client.query('UPDATE properties SET owner_id=NULL,sale_minor=NULL,rent_minor=NULL,arrears_minor=0,tax_arrears_minor=0 WHERE id=$1',[own.id]);
    return;
  }
  case 'rent_out': {
    const own=mine(row,character);
    if(own.arrears) throw new Refused('PROPERTY_ARREARS');
    if(own.tenant) throw new Refused('PROPERTY_RENTED');
    if(body.rentMinor>propertyTypes[own.type].rentMinor*propertyRules.maxRentFactor) throw new Refused('RENT_TOO_HIGH');
    await client.query('UPDATE properties SET rent_minor=$2 WHERE id=$1',[own.id,body.rentMinor]);return;
  }
  case 'stop_rent': {
    const own=mine(row,character);
    if(own.tenant) throw new Refused('PROPERTY_RENTED');
    await client.query('UPDATE properties SET rent_minor=NULL WHERE id=$1',[own.id]);return;
  }
  case 'rent': {
    if(!row?.owner||!row.rent) throw new Refused('PROPERTY_NOT_FOR_RENT');
    if(row.owner===character) throw new Refused('PROPERTY_OWN');
    if(row.tenant) throw new Refused('PROPERTY_RENTED');
    await lockState(client,row.owner);
    if(row.rent>await bankBalance(client,character)) throw new Refused('INSUFFICIENT_FUNDS');
    await moveBank(client,character,-row.rent);
    await moveBank(client,row.owner,row.rent);
    await transfer(client,'bank:'+row.owner,'bank:'+character,row.rent,'property_rent');
    await client.query('UPDATE properties SET tenant_id=$2,rent_paid_day=$3 WHERE id=$1',[row.id,character,day]);
    return;
  }
  case 'end_lease':
    if(!row||(row.tenant!==character&&row.owner!==character)||!row.tenant) throw new Refused('LEASE_MISSING');
    await client.query('UPDATE properties SET tenant_id=NULL,rent_paid_day=NULL WHERE id=$1',[row.id]);return;
  case 'develop': {
    const own=mine(row,character);
    if(propertyTypes[own.type].interior==='none'||own.buildType) throw new Refused('PROPERTY_DEVELOP');
    if(own.development>=propertyRules.maxDevelopment) throw new Refused('PROPERTY_MAX_LEVEL');
    await payFromBank(client,character,Math.round(propertyTypes[own.type].valueMinor*propertyRules.developCost*(own.development+1)),'market','property_development');
    await client.query('UPDATE properties SET development=development+1 WHERE id=$1',[own.id]);return;
  }
  case 'change_use': {
    const own=mine(row,character);
    if(!propertyTypes[own.type].uses.includes(body.use)||own.use===body.use) throw new Refused('PROPERTY_USE');
    if(own.tenant) throw new Refused('PROPERTY_RENTED');
    await payFromBank(client,character,propertyRules.useChangeFeeMinor,'treasury','property_permit');
    await client.query('UPDATE properties SET use=$2 WHERE id=$1',[own.id,body.use]);return;
  }
  // §18: building is done by a construction company under a contract, never by the owner alone.
  case 'build': throw new Refused('BUILD_VIA_CONTRACTOR');
  case 'furnish': {
    if(!row||(row.owner!==character&&row.tenant!==character)) throw new Refused('PROPERTY_NOT_OWNER');
    const kind=propertyTypes[row.type].interior, item=furniture[body.item];
    if(kind==='none'||!item||!interiorSlots[kind].some(slot=>slot.id===item.slot)) throw new Refused('FURNITURE_SLOT');
    // §19: the piece comes from a furniture shop's stock if one has it, otherwise from the NPC makers.
    if(item.priceMinor>await bankBalance(client,character)) throw new Refused('INSUFFICIENT_FUNDS');
    const units=furnitureUnits(item.priceMinor);
    let left=item.priceMinor;
    await source(client as PoolClient,{good:'furniture',quantity:units,toHood:row.id.split(':')[0]??'district',buyer:{character},purpose:'furniture',
      unitMinor:Math.floor(item.priceMinor/units),
      pay:async(to,amount,reason)=>{if(amount<=0)return;await moveBank(client,character,-amount);await transfer(client as PoolClient,to,'bank:'+character,amount,reason);left-=amount;}});
    // Rounding: what the units did not cover goes to the shop counter (the NPC market).
    if(left>0) await payFromBank(client,character,left,'market','furniture_purchase');
    await client.query('INSERT INTO property_furniture(property_id,slot,item) VALUES ($1,$2,$3) ON CONFLICT (property_id,slot) DO UPDATE SET item=EXCLUDED.item',[row.id,item.slot,body.item]);
    return;
  }
  }
}

function view(row:Row|undefined,stock:{id:string;hood:string;type:string;lot:string},character:string,day:number,furnished:Record<string,string>,taxRate:number):PropertyView {
  const type=row?.type??stock.type, rule=propertyTypes[type], development=row?.development??0;
  return {id:stock.id,hood:stock.hood,lot:stock.lot,type,floors:rule.floors,area:rule.area,valueMinor:propertyValue(type,development),
    baseRentMinor:rule.rentMinor,upkeepMinor:rule.upkeepMinor,taxMinor:fiscalCharge(propertyValue(type,development),taxRate),development,
    use:row?.use??rule.uses[0],owner:row?.ownerName??null,mine:row?.owner===character,tenant:row?.tenantName??null,renting:row?.tenant===character,
    saleMinor:row?row.owner?row.sale:propertyValue(type,development):propertyValue(type,0),cityOwned:!row?.owner,rentMinor:row?.rent??null,
    arrearsMinor:row?.arrears??0,building:row?.buildType?{type:row.buildType,daysLeft:Math.max(0,(row.buildDoneDay??day)-day)}:null,furniture:furnished};
}

export async function propertyState(client:Db,character:string,hood:string|undefined,now=Date.now()):Promise<PropertyState> {
  const day=gameDayIndex(now);
  const {rows}=await client.query<Row>(`${select} WHERE p.owner_id=$1 OR p.tenant_id=$1 OR p.hood=$2`,[character,hood??'']);
  const ids=rows.map(row=>row.id);
  const {rows:items}=await client.query<{id:string;slot:string;item:string}>('SELECT property_id AS id,slot,item FROM property_furniture WHERE property_id=ANY($1)',[ids]);
  const furnishedOf=(propertyId:string)=>Object.fromEntries(items.filter(item=>item.id===propertyId).map(item=>[item.slot,item.item]));
  const byId=new Map(rows.map(row=>[row.id,row]));
  const locations=new Set([...rows.map(row=>row.hood),...(hood?[hood]:[])]);
  const rates=new Map(await Promise.all([...locations].map(async location=>
    [location,await rateOf(client,'property',day,fiscalDistrict(location))] as const)));
  const make=(row:Row)=>view(row,stockOf(row.id)!,character,day,furnishedOf(row.id),rates.get(row.hood)!);
  return {
    // Rows whose id the stock no longer knows (land that used to lie inside the neighbourhoods) are left out.
    owned:rows.filter(row=>row.owner===character&&stockOf(row.id)).map(make),
    rented:rows.filter(row=>row.tenant===character&&stockOf(row.id)).map(make),
    hood:hood?propertyStock(hood).map(stock=>view(byId.get(stock.id),stock,character,day,furnishedOf(stock.id),rates.get(stock.hood)!)):[],
  };
}

/** Background pass: rent, upkeep, tax and finished building work for every owned property. */
export async function propertySweep(db:Pool,now=Date.now(),only?:string[]) {
  const day=gameDayIndex(now);
  const {rows}=await db.query<{id:string}>(
    `SELECT id FROM properties WHERE owner_id IS NOT NULL AND (charged_day<$1 OR rent_paid_day<$1 OR build_done_day<=$1)
     AND ($2::text[] IS NULL OR id=ANY($2))`,[day,only??null]);
  for(const {id:propertyId} of rows) await transaction(db,async client=>{
    const {row}=await lockRow(client,propertyId,day);
    if(row) await settle(client,row,day);
  });
}

export function registerProperty(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return {status:404,code:'CHARACTER_REQUIRED',id:null};
    return {status:200,code:'',id:character.id};
  }
  async function mineIds(character:string,extra?:string) {
    const {rows}=await db.query<{id:string}>('SELECT id FROM properties WHERE owner_id=$1 OR tenant_id=$1',[character]);
    return [...rows.map(row=>row.id),...extra?[extra]:[]];
  }
  api.get<{Querystring:{hood?:string}}>('/property',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    const hood=request.query.hood;
    if(hood&&!zoneIds.includes(hood as never)) return reply.code(400).send({code:'HOOD_UNKNOWN'});
    await propertySweep(db,Date.now(),await mineIds(id));
    return transaction(db,client=>propertyState(client,id,hood));
  });
  api.post<{Body:PropertyCommand&{hood?:string}}>('/property/action',{schema:{body:schema}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    const now=Date.now(), day=gameDayIndex(now);
    try {
      await propertySweep(db,now,await mineIds(id,request.body.id));
      return await transaction(db,async client=>{
        await act(client,id,request.body,day);
        return propertyState(client,id,request.body.id.split(':')[0],now);
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      if((error as {constraint?:string}).constraint==='properties_one_tenancy') return reply.code(409).send({code:'TENANCY_OPEN'});
      throw error;
    }
  });
  const timer=setInterval(()=>{void propertySweep(db).catch(error=>api.log.error(error,'Property pass failed'));},60_000);
  timer.unref();
  api.addHook('onClose',async()=>{clearInterval(timer);});
}
