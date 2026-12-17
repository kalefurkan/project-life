import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {companySites,siteProperty,npcEconomy,switchedOff,fiscalCharge,furniture,furnitureUnits,gameDayIndex,interiorSlots,propertyRules,propertyStock,propertyTypes,propertyValue} from '@life/game-config';
import type {HomeInside,HomeKey,HomeZone,PropertyCommand,PropertyState,PropertyView} from '@life/shared';
import {homeFinishes,homeLayout,homePieces,isHome,pieceProblem,zoneIds} from '@life/world-system';
import {ownsItem} from './premium.ts';
import {fiscalDistrict,propertyTaxBetween,rateOf} from './fiscal.ts';
import {grantLoan,Refused} from './finance.ts';
import {marketProducts} from '@life/game-config';
import {lotsOf} from '@life/world-system';
import type {HoodZone} from '@life/shared';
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
  tenant:string|null;tenantName:string|null;rentPaidDay:number|null;chargedDay:number;arrears:number;taxArrears:number;buildType:string|null;buildDoneDay:number|null;reserved:boolean;company:string|null;companyName:string|null;upTarget:number|null;upRequired:number|null;upFunded:number|null;upContributors:number|null};
const select=`SELECT p.id,p.hood,p.type,p.owner_id AS owner,o.name AS "ownerName",p.development,p.use,p.sale_minor::float8 AS sale,p.rent_minor::float8 AS rent,
  p.tenant_id AS tenant,t.name AS "tenantName",p.rent_paid_day AS "rentPaidDay",p.charged_day AS "chargedDay",p.arrears_minor::float8 AS arrears,p.tax_arrears_minor::float8 AS "taxArrears",
  p.build_type AS "buildType",p.build_done_day AS "buildDoneDay",p.reserved,p.company_id AS company,cm.name AS "companyName",
  (SELECT u.target_level FROM property_upgrades u WHERE u.property_id=p.id AND u.status='open') AS "upTarget",
  (SELECT u.required_minor::float8 FROM property_upgrades u WHERE u.property_id=p.id AND u.status='open') AS "upRequired",
  (SELECT u.funded_minor::float8 FROM property_upgrades u WHERE u.property_id=p.id AND u.status='open') AS "upFunded",
  (SELECT count(DISTINCT f.character_id)::int FROM property_upgrade_funds f JOIN property_upgrades u ON u.id=f.upgrade_id WHERE u.property_id=p.id AND u.status='open') AS "upContributors"
  FROM properties p LEFT JOIN characters o ON o.id=p.owner_id LEFT JOIN characters t ON t.id=p.tenant_id LEFT JOIN companies cm ON cm.id=p.company_id`;
const id={type:'string',minLength:5,maxLength:60};
const money={type:'integer',minimum:1,maximum:100_000_000};
const only=(kind:string,extra:Record<string,unknown>,optional:string[]=[])=>({type:'object',additionalProperties:false,
  required:['kind',...Object.keys(extra).filter(key=>!optional.includes(key))],properties:{kind:{const:kind},...extra}});
const schema={oneOf:[
  only('buy',{id,mortgageDays:{type:'integer',minimum:1,maximum:60},downMinor:money},['mortgageDays','downMinor']),
  only('list_sale',{id,priceMinor:money}),
  only('cancel_sale',{id}),only('sell_city',{id}),only('stop_rent',{id}),only('rent',{id}),only('end_lease',{id}),only('develop',{id}),only('start_upgrade',{id}),only('fund_upgrade',{id,amountMinor:money}),
  only('rent_out',{id,rentMinor:money}),
  only('change_use',{id,use:{type:'string',maxLength:20}}),
  only('build',{id,type:{type:'string',maxLength:30}}),
  only('furnish',{id,item:{type:'string',maxLength:30}}),
  only('remove_piece',{id,slot:{type:'string',maxLength:40}}),
  only('arrange',{id,slot:{type:'string',maxLength:20},x:{type:'number',minimum:-10,maximum:10},z:{type:'number',minimum:-10,maximum:10},rot:{type:'integer',minimum:0,maximum:3}}),
  only('finish',{id,wall:{type:'integer',minimum:0,maximum:20},floor:{type:'integer',minimum:0,maximum:20}}),
  only('fridge_put',{id,sku:{type:'string',maxLength:20}}),only('fridge_eat',{id,sku:{type:'string',maxLength:20}}),
  only('invite',{id,name:{type:'string',minLength:2,maxLength:60}}),only('uninvite',{id,name:{type:'string',minLength:2,maxLength:60}}),
]};

/** Splits a stock id and checks it is one the city really has. */
/** The neighbourhood's stock, with the plots added by the map editor (§41). */
const stockList=(hood:string)=>{
  const list=propertyStock(hood), known=new Set(list.map(item=>item.id));
  return [...list,...lotsOf(hood as HoodZone).filter(lot=>!known.has(lot.id)&&hood.startsWith('g_')).map(lot=>({id:lot.id,hood,type:'land',lot:`Arsa ${lot.n}`}))];
};
function stockOf(propertyId:string) {
  const [hood,type,unit]=propertyId.split(':');
  if(!zoneIds.includes(hood as never)) return undefined;
  // Flats of a block built on a plot (§18); they exist only once the block is handed over.
  // Premises a company bought (§17): the id carries the site and the company.
  if(type==='company') {const site=(unit??'').split('-')[0], kind=siteProperty[site];if(kind) return {id:propertyId,hood,type:kind,lot:companySites[site].name};}
  if(type==='unit'&&/^\d+-\d+$/.test(unit??'')) {const [n,k]=unit.split('-');return {id:propertyId,hood,type:'apartment',lot:`Arsa ${n}, daire ${k}`};}
  return stockList(hood).find(item=>item.id===propertyId&&item.type===type);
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
/** §37: the NPC estate agent lists city-owned premises for rent; land and sites still being built are not let. */
const cityRent=(row:Row|undefined,stock:{type:string})=>!row?.owner&&!row?.company&&!row?.buildType&&!row?.reserved&&stock.type!=='land'
  ?Math.max(1,Math.round(propertyTypes[stock.type].rentMinor*npcEconomy.realtor.rentFactor)):null;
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
  const rented=cityRent(row,row);
  if(!row.owner&&row.tenant&&rented&&row.rentPaidDay!==null) {
    await lockState(client,row.tenant);
    while(row.rentPaidDay<day) {
      if(await bankBalance(client,row.tenant)<rented) {
        await client.query('UPDATE properties SET tenant_id=NULL,rent_paid_day=NULL WHERE id=$1',[row.id]);
        row.tenant=null;row.rentPaidDay=null;break;
      }
      await moveBank(client,row.tenant,-rented);
      await transfer(client,'market','bank:'+row.tenant,rented,'property_rent');
      row.rentPaidDay++;
      await client.query('UPDATE properties SET rent_paid_day=$2 WHERE id=$1',[row.id,row.rentPaidDay]);
    }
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
  const {row}=await lockRow(client,body.id,day,body.kind==='buy'||body.kind==='rent');
  if(row) await settle(client,row,day);
  await lockState(client,character);
  switch(body.kind) {
  case 'buy': {
    if(!row) throw new Refused('PROPERTY_UNKNOWN');
    if(switchedOff(`property:${row.type}`)) throw new Refused('SWITCHED_OFF');
    if(row.company) throw new Refused('PROPERTY_NOT_FOR_SALE');
    if(row.owner===character) throw new Refused('PROPERTY_OWN');
    if(row.reserved||(!row.owner&&row.buildType)) throw new Refused('PROPERTY_RESERVED');
    if(!row.owner&&row.tenant) throw new Refused('PROPERTY_RENTED');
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
    const asked=cityRent(row,stockOf(body.id)!);
    if(row&&!row.owner&&asked) {
      if(switchedOff(`property:${row.type}`)) throw new Refused('SWITCHED_OFF');
      if(row.tenant) throw new Refused('PROPERTY_RENTED');
      if(asked>await bankBalance(client,character)) throw new Refused('INSUFFICIENT_FUNDS');
      await moveBank(client,character,-asked);
      await transfer(client,'market','bank:'+character,asked,'property_rent');
      await client.query('UPDATE properties SET tenant_id=$2,rent_paid_day=$3 WHERE id=$1',[row.id,character,day]);
      return;
    }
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
  case 'start_upgrade': {
    // Levels 1 to 3 are small works the owner pays at once ('develop'); levels 4 and 5 are projects anybody can pay into.
    const own=mine(row,character);
    if(propertyTypes[own.type].interior==='none'||own.buildType) throw new Refused('PROPERTY_DEVELOP');
    if(own.development<propertyRules.maxDevelopment) throw new Refused('PROPERTY_SMALL_WORKS');
    if(own.development>=propertyRules.maxLevel) throw new Refused('PROPERTY_MAX_LEVEL');
    if(own.upTarget) throw new Refused('UPGRADE_OPEN');
    const target=own.development+1;
    await client.query('INSERT INTO property_upgrades(property_id,target_level,required_minor,started_by) VALUES ($1,$2,$3,$4)',
      [own.id,target,Math.round(propertyTypes[own.type].valueMinor*propertyRules.projectCost*target),character]);return;
  }
  case 'fund_upgrade': {
    if(!row?.upTarget) throw new Refused('UPGRADE_MISSING');
    const {rows:[open]}=await client.query<{id:string;required:number;funded:number}>(
      "SELECT id,required_minor::float8 AS required,funded_minor::float8 AS funded FROM property_upgrades WHERE property_id=$1 AND status='open' FOR UPDATE",[row.id]);
    if(!open) throw new Refused('UPGRADE_MISSING');
    if(body.amountMinor>open.required-open.funded) throw new Refused('UPGRADE_OVER');
    await payFromBank(client,character,body.amountMinor,'market','property_development');
    await client.query('INSERT INTO property_upgrade_funds(upgrade_id,character_id,amount_minor) VALUES ($1,$2,$3)',[open.id,character,body.amountMinor]);
    const done=open.funded+body.amountMinor>=open.required;
    await client.query("UPDATE property_upgrades SET funded_minor=funded_minor+$2,status=CASE WHEN $3 THEN 'done' ELSE status END,done_at=CASE WHEN $3 THEN clock_timestamp() ELSE done_at END WHERE id=$1",[open.id,body.amountMinor,done]);
    if(done) await client.query('UPDATE properties SET development=development+1 WHERE id=$1',[row.id]);
    return;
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
    if(item.premium&&!await ownsItem(client,character,body.item)) throw new Refused('PREMIUM_REQUIRED');
    // §19: the piece comes from a furniture shop's stock if one has it, otherwise from the NPC makers.
    if(item.priceMinor>await bankBalance(client,character)) throw new Refused('INSUFFICIENT_FUNDS');
    const units=item.premium?0:furnitureUnits(item.priceMinor);
    let left=item.priceMinor;
    if(units) await source(client as PoolClient,{good:'furniture',quantity:units,toHood:row.id.split(':')[0]??'district',buyer:{character},purpose:'furniture',
      unitMinor:Math.floor(item.priceMinor/units),
      pay:async(to,amount,reason)=>{if(amount<=0)return;await moveBank(client,character,-amount);await transfer(client as PoolClient,to,'bank:'+character,amount,reason);left-=amount;}});
    // Rounding: what the units did not cover goes to the shop counter (the NPC market).
    if(left>0) await payFromBank(client,character,left,'market','furniture_purchase');
    // A new piece has no place yet: the layout finds it one, and the owner may move it after.
    // A home holds up to `pieceCopies` of each piece (the first copy is named after the piece, the others `piece#2`...); a workplace one piece per area.
    let slot=item.slot;
    if(isHome(row.type)) {
      const held=new Set((await piecesOf(client,row.id)).map(piece=>piece.slot));
      const free=Array.from({length:propertyRules.pieceCopies},(_,i)=>i?`${body.item}#${i+1}`:body.item).find(name=>!held.has(name));
      if(!free) throw new Refused('PIECE_LIMIT');
      slot=free;
    }
    await client.query('INSERT INTO property_furniture(property_id,slot,item) VALUES ($1,$2,$3) ON CONFLICT (property_id,slot) DO UPDATE SET item=EXCLUDED.item,x=NULL,z=NULL,rot=NULL',[row.id,slot,body.item]);
    return;
  }
  // §31: a piece is taken out of the home; part of the price comes back (none for premium pieces).
  case 'remove_piece': {
    if(!row||!isHome(row.type)) throw new Refused('PROPERTY_NOT_HOME');
    if((row.tenant??row.owner)!==character) throw new Refused('PROPERTY_NOT_OWNER');
    const {rows:[gone]}=await client.query<{item:string}>('DELETE FROM property_furniture WHERE property_id=$1 AND slot=$2 RETURNING item',[row.id,body.slot]);
    if(!gone) throw new Refused('FURNITURE_UNKNOWN');
    const piece=furniture[gone.item], back=piece&&!piece.premium?Math.round(piece.priceMinor*propertyRules.pieceRefund):0;
    if(back>0) {await moveBank(client,character,back);await transfer(client,'bank:'+character,'market',back,'furniture_purchase');}
    return;
  }
  // §31: the owner (or the tenant living there) moves the furniture and picks the wall and floor. Moving is free.
  case 'arrange': case 'finish': {
    if(!row||!isHome(row.type)) throw new Refused('PROPERTY_NOT_HOME');
    if((row.tenant??row.owner)!==character) throw new Refused('PROPERTY_NOT_OWNER');
    if(body.kind==='finish') {
      if(body.wall>=homeFinishes.walls.length||body.floor>=homeFinishes.floors.length) throw new Refused('FINISH_UNKNOWN');
      const {rows:[now]}=await client.query<{wall:number;floor:number}>('SELECT wall_finish AS wall,floor_finish AS floor FROM properties WHERE id=$1',[row.id]);
      const paid=(body.wall!==now!.wall&&body.wall>=homeFinishes.premiumWall)||(body.floor!==now!.floor&&body.floor>=homeFinishes.premiumFloor);
      if(paid&&!await ownsItem(client,character,'decor_pack')) throw new Refused('PREMIUM_REQUIRED');
      await client.query('UPDATE properties SET wall_finish=$2,floor_finish=$3 WHERE id=$1',[row.id,body.wall,body.floor]);return;
    }
    const pieces=homeLayout(row.type,await piecesOf(client,row.id)), mine=pieces.find(piece=>piece.slot===body.slot);
    if(!mine) throw new Refused('FURNITURE_UNKNOWN');
    const snap=(value:number)=>Math.round(value/.25)*.25, next={...mine,x:snap(body.x),z:snap(body.z),rot:body.rot};
    const problem=pieceProblem(row.type,next,pieces.filter(piece=>piece.slot!==body.slot));
    if(problem) throw new Refused('PIECE_'+problem);
    // Placing one piece fixes the others where they are now, so nothing jumps around after the move.
    for(const piece of pieces) await client.query('UPDATE property_furniture SET x=$3,z=$4,rot=$5 WHERE property_id=$1 AND slot=$2',
      [row.id,piece.slot,...(piece.slot===body.slot?[next.x,next.z,next.rot]:[piece.x,piece.z,piece.rot])]);
    return;
  }
  // §31: the home's fridge. Food goes in from the bag (keeper only) and anybody who may enter eats from it.
  case 'fridge_put': case 'fridge_eat': {
    if(!row||!isHome(row.type)) throw new Refused('PROPERTY_NOT_HOME');
    const product=marketProducts.find(item=>item.sku===body.sku);
    if(!product) throw new Refused('ITEM_MISSING');
    const kitchen=(await piecesOf(client,row.id)).some(piece=>piece.item==='kitchen_set');
    if(!kitchen) throw new Refused('FRIDGE_MISSING');
    if(body.kind==='fridge_put') {
      if((row.tenant??row.owner)!==character) throw new Refused('PROPERTY_NOT_OWNER');
      const {rows:[have]}=await client.query<{quantity:number}>('SELECT quantity FROM inventory_items WHERE character_id=$1 AND sku=$2 FOR UPDATE',[character,body.sku]);
      if(!have) throw new Refused('ITEM_MISSING');
      const {rows:[stored]}=await client.query<{quantity:number}>('SELECT quantity FROM property_fridge WHERE property_id=$1 AND sku=$2',[row.id,body.sku]);
      if((stored?.quantity??0)>=propertyRules.fridgeLimit) throw new Refused('FRIDGE_FULL');
      if(have.quantity===1) await client.query('DELETE FROM inventory_items WHERE character_id=$1 AND sku=$2',[character,body.sku]);
      else await client.query('UPDATE inventory_items SET quantity=quantity-1 WHERE character_id=$1 AND sku=$2',[character,body.sku]);
      await client.query('INSERT INTO property_fridge(property_id,sku,quantity) VALUES ($1,$2,1) ON CONFLICT (property_id,sku) DO UPDATE SET quantity=property_fridge.quantity+1',[row.id,body.sku]);
      return;
    }
    // Eating needs somebody who is allowed in the home.
    if(!await homeAccess(client,character,row.hood,row.id)) throw new Refused('HOME_CLOSED');
    const {rows:[stored]}=await client.query<{quantity:number}>('SELECT quantity FROM property_fridge WHERE property_id=$1 AND sku=$2 FOR UPDATE',[row.id,body.sku]);
    if(!stored) throw new Refused('ITEM_MISSING');
    const {rows:[state]}=await client.query<{fullness:number;hydration:number;energy:number}>('SELECT fullness,hydration,energy FROM life_state WHERE character_id=$1',[character]);
    const {effect}=product;
    if((!effect.fullness||state.fullness===100)&&(!effect.hydration||state.hydration===100)&&(!effect.energy||state.energy===100)) throw new Refused('NEEDS_FULL');
    if(stored.quantity===1) await client.query('DELETE FROM property_fridge WHERE property_id=$1 AND sku=$2',[row.id,body.sku]);
    else await client.query('UPDATE property_fridge SET quantity=quantity-1 WHERE property_id=$1 AND sku=$2',[row.id,body.sku]);
    await client.query('UPDATE life_state SET fullness=least(100,fullness+$2),hydration=least(100,hydration+$3),energy=least(100,energy+$4),revision=revision+1 WHERE character_id=$1',
      [character,effect.fullness,effect.hydration,effect.energy]);
    return;
  }
  // §31: the owner and the tenant decide who else comes in. A rented-out home is the tenant's to share.
  case 'invite': case 'uninvite': {
    if(!row||!isHome(row.type)) throw new Refused('PROPERTY_NOT_HOME');
    const keeper=row.tenant??row.owner;
    if(keeper!==character&&row.owner!==character) throw new Refused('PROPERTY_NOT_OWNER');
    const {rows:[guest]}=await client.query<{id:string}>('SELECT id FROM characters WHERE lower(name)=lower($1)',[body.name.trim()]);
    if(!guest) throw new Refused('CHARACTER_UNKNOWN');
    if(body.kind==='uninvite') {await client.query('DELETE FROM property_guests WHERE property_id=$1 AND guest_id=$2',[row.id,guest.id]);return;}
    if(guest.id===row.owner||guest.id===row.tenant) throw new Refused('GUEST_LIVES_HERE');
    const {rows:[{count}]}=await client.query<{count:number}>('SELECT count(*)::int AS count FROM property_guests WHERE property_id=$1',[row.id]);
    if(count>=propertyRules.guestLimit) throw new Refused('GUEST_LIMIT');
    await client.query('INSERT INTO property_guests(property_id,guest_id,invited_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[row.id,guest.id,character]);
    return;
  }
  }
}

/**
 * §31: the home, if any, this character may walk into. `hood` is the neighbourhood whose housing door it stands at:
 * a home is entered only in its own neighbourhood. Owner, tenant and invited guests may; nobody else.
 */
export async function homeAccess(client:Db,character:string,hood:string,place:string):Promise<HomeZone|undefined> {
  const {rows:[row]}=await client.query<{type:string;hood:string}>(
    `SELECT p.type,p.hood FROM properties p WHERE p.id=$1 AND (p.owner_id=$2 OR p.tenant_id=$2
       OR EXISTS (SELECT 1 FROM property_guests g WHERE g.property_id=p.id AND g.guest_id=$2))`,[place,character]);
  return row&&row.hood===hood&&isHome(row.type)&&stockOf(place)?row.type:undefined;
}
export async function piecesOf(client:Db,propertyId:string) {
  const {rows}=await client.query<{slot:string;item:string;x:number|null;z:number|null;rot:number|null}>(
    'SELECT slot,item,x,z,rot FROM property_furniture WHERE property_id=$1 ORDER BY slot',[propertyId]);
  return rows.filter(row=>homePieces[row.item]);
}
/** §31: the inside of a home for someone who may enter it; undefined for anybody else. */
export async function homeInside(client:Db,character:string,propertyId:string):Promise<HomeInside|undefined> {
  const {rows:[row]}=await client.query<{type:string;owner:string|null;tenant:string|null;wall:number;floor:number}>(
    `SELECT p.type,p.owner_id AS owner,p.tenant_id AS tenant,p.wall_finish AS wall,p.floor_finish AS floor FROM properties p WHERE p.id=$1 AND (p.owner_id=$2 OR p.tenant_id=$2
       OR EXISTS (SELECT 1 FROM property_guests g WHERE g.property_id=p.id AND g.guest_id=$2))`,[propertyId,character]);
  if(!row||!isHome(row.type)) return undefined;
  const {rows:fridge}=await client.query<{sku:string;quantity:number}>('SELECT sku,quantity FROM property_fridge WHERE property_id=$1 ORDER BY sku',[propertyId]);
  return {id:propertyId,type:row.type,canEdit:(row.tenant??row.owner)===character,fridge,wall:row.wall,floor:row.floor,pieces:homeLayout(row.type,await piecesOf(client,propertyId))};
}
/** Every home the character may enter, its own first. */
export async function homesOf(client:Db,character:string):Promise<HomeKey[]> {
  const {rows}=await client.query<{id:string;hood:string;type:string;owner:string|null;tenant:string|null;host:string|null}>(
    `SELECT p.id,p.hood,p.type,p.owner_id AS owner,p.tenant_id AS tenant,coalesce(t.name,o.name) AS host
     FROM properties p LEFT JOIN characters o ON o.id=p.owner_id LEFT JOIN characters t ON t.id=p.tenant_id
     WHERE p.owner_id=$1 OR p.tenant_id=$1 OR EXISTS (SELECT 1 FROM property_guests g WHERE g.property_id=p.id AND g.guest_id=$1)
     ORDER BY p.id`,[character]);
  const role=(row:typeof rows[number]):HomeKey['role']=>row.tenant===character?'tenant':row.owner===character?'owner':'guest';
  return rows.filter(row=>isHome(row.type)&&stockOf(row.id)).map(row=>({id:row.id,hood:row.hood,lot:stockOf(row.id)!.lot,type:row.type as HomeZone,role:role(row),
    host:role(row)==='guest'?row.host:null})).sort((a,b)=>Number(a.role==='guest')-Number(b.role==='guest'));
}

function view(row:Row|undefined,stock:{id:string;hood:string;type:string;lot:string},character:string,day:number,furnished:Record<string,string>,taxRate:number,guests:string[]=[]):PropertyView {
  const type=row?.type??stock.type, rule=propertyTypes[type], development=row?.development??0;
  return {id:stock.id,hood:stock.hood,lot:stock.lot,type,floors:rule.floors,area:rule.area,valueMinor:propertyValue(type,development),
    baseRentMinor:rule.rentMinor,upkeepMinor:rule.upkeepMinor,taxMinor:fiscalCharge(propertyValue(type,development),taxRate),development,
    use:row?.use??rule.uses[0],owner:row?.ownerName??row?.companyName??null,mine:row?.owner===character,tenant:row?.tenantName??null,renting:row?.tenant===character,
    saleMinor:row?row.company?null:row.owner?row.sale:propertyValue(type,development):propertyValue(type,0),cityOwned:!row?.owner&&!row?.company,rentMinor:row?.owner?row.rent:cityRent(row,stock),
    upgrade:row?.upTarget?{targetLevel:row.upTarget,requiredMinor:row.upRequired!,fundedMinor:row.upFunded!,contributors:row.upContributors??0}:null,
    arrearsMinor:row?.arrears??0,building:row?.buildType?{type:row.buildType,daysLeft:Math.max(0,(row.buildDoneDay??day)-day)}:null,furniture:furnished,
    guests:row&&(row.owner===character||row.tenant===character)?guests:[]};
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
  const {rows:guests}=await client.query<{id:string;name:string}>('SELECT g.property_id AS id,c.name FROM property_guests g JOIN characters c ON c.id=g.guest_id WHERE g.property_id=ANY($1) ORDER BY c.name',[ids]);
  const guestsOf=(propertyId:string)=>guests.filter(guest=>guest.id===propertyId).map(guest=>guest.name);
  const make=(row:Row)=>view(row,stockOf(row.id)!,character,day,furnishedOf(row.id),rates.get(row.hood)!,guestsOf(row.id));
  return {
    // Rows whose id the stock no longer knows (land that used to lie inside the neighbourhoods) are left out.
    owned:rows.filter(row=>row.owner===character&&stockOf(row.id)).map(make),
    rented:rows.filter(row=>row.tenant===character&&stockOf(row.id)).map(make),
    hood:hood?[...stockList(hood).map(stock=>view(byId.get(stock.id),stock,character,day,furnishedOf(stock.id),rates.get(stock.hood)!,guestsOf(stock.id))),
      // Premises of companies, as entries of their own.
      ...rows.filter(row=>row.company&&row.hood===hood&&stockOf(row.id)).map(make)]:[],
    homes:await homesOf(client,character),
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
  // §17: listing counts per neighbourhood for the city plan.
  api.get('/property/marks',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    const {rows}=await db.query<{hood:string;sale:number;rent:number;mine:number}>(
      `SELECT hood,count(*) FILTER (WHERE owner_id IS NOT NULL AND sale_minor IS NOT NULL AND owner_id<>$1)::int AS sale,
         count(*) FILTER (WHERE owner_id IS NOT NULL AND rent_minor IS NOT NULL AND tenant_id IS NULL AND owner_id<>$1)::int AS rent,
         count(*) FILTER (WHERE owner_id=$1 OR tenant_id=$1)::int AS mine
       FROM properties GROUP BY hood`,[id]);
    return Object.fromEntries(rows.map(row=>[row.hood,{sale:row.sale,rent:row.rent,mine:row.mine}]));
  });
  // §31: the homes this character may walk into, for the housing door's menu.
  api.get('/property/homes',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return {homes:await homesOf(db,id)};
  });
  api.get<{Querystring:{id?:string}}>('/property/home',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    const inside=request.query.id?await homeInside(db,id,request.query.id):undefined;
    return inside??reply.code(404).send({code:'HOME_CLOSED'});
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
