import {rateOf} from './fiscal.ts';
import {fiscalCharge} from '@life/game-config';
import {detainedUntil} from './police.ts';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {premiumItems,driveModels,driveRules,fuelTanks,gameDayIndex,refuelCost,serviceDue,serviceRules,ownershipRules,rentalModels,vehiclePrices,type DriveModelId,type OwnableModel} from '@life/game-config';
import type {GarageCommand} from '@life/shared';
import {distance,garagesOf,isOutdoor} from '@life/world-system';
import {grantLoan,loanLimit,Refused} from './finance.ts';
import {presenceBus,streets} from './presence-bus.ts';
import {seats} from './seats.ts';
import type {GarageState,Zone} from '@life/shared';
import {documentsOf} from './documents.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {transaction} from './transaction.ts';

/** Vehicles of the companies the character owns or works at. */
async function companyVehiclesOf(client:Pick<PoolClient,'query'>,id:string) {
  return (await client.query<GarageState['company'][number]>(
    `SELECT v.id,v.model,c.id AS "companyId",c.name AS company FROM company_vehicles v JOIN companies c ON c.id=v.company_id
     WHERE c.closed_at IS NULL AND (c.owner_id=$1 OR EXISTS(SELECT 1 FROM company_staff s WHERE s.company_id=c.id AND s.character_id=$1 AND s.ended_at IS NULL))
     ORDER BY v.created_at`,[id])).rows;
}
export async function mayDrive(db:Pick<PoolClient,'query'>,id:string,model:DriveModelId) {
  const {document}=driveModels[model];
  return !document||(await documentsOf(db,id)).includes(document);
}
async function ownedBy(client:Pick<PoolClient,'query'>,id:string) {
  const {rows}=await client.query<GarageState['owned'][number]>(
    `SELECT v.id,v.model,v.plate,v.fuel_m AS "fuelM",v.service_m AS "serviceM",EXISTS(SELECT 1 FROM bank_loans l WHERE l.vehicle_id=v.id AND l.closed_at IS NULL) AS financed
     FROM owned_vehicles v WHERE v.character_id=$1 AND v.sold_at IS NULL ORDER BY v.bought_at`,[id]);
  // A vehicle in the streets is ahead of the database.
  return rows.map(row=>({...row,fuelM:Math.round(streets.get(row.id)?.fuel??row.fuelM??fuelTanks[row.model as OwnableModel].range),
    serviceM:Math.round(streets.get(row.id)?.service??row.serviceM??serviceRules[row.model as OwnableModel].interval)}));
}
/** Buying and selling happen at a car park. */
async function atGarage(client:Pick<PoolClient,'query'>,id:string) {
  const {rows:[stored]}=await client.query<{zone:Zone;x:number;z:number}>('SELECT zone,x,z FROM character_positions WHERE character_id=$1',[id]);
  const here=seats.get(id)??stored;
  if(!here||!isOutdoor(here.zone)||!garagesOf(here.zone).some(garage=>distance(here,garage.stand)<=driveRules.garageReach+3)) throw new Refused('WRONG_PLACE');
}
async function trade(client:PoolClient,id:string,body:GarageCommand) {
  if(await detainedUntil(client,id)) throw new Refused('DETAINED');
  const state=await lockState(client,id);
  await atGarage(client,id);
  if(body.kind==='refuel'||body.kind==='service') {
    const own=(await ownedBy(client,id)).find(item=>item.id===body.id);
    if(!own) throw new Refused('VEHICLE_FOREIGN');
    // Pump and workshop work on what stands at them (or what is still in the garage), not a vehicle left somewhere else.
    const out=streets.get(own.id);
    if(out&&!(isOutdoor(out.zone as Zone)&&garagesOf(out.zone as Parameters<typeof garagesOf>[0]).some(garage=>distance(out,garage.stand)<=9))) throw new Refused('VEHICLE_AWAY');
    const model=own.model as OwnableModel, service=body.kind==='service';
    if(service&&!serviceDue(model,own.serviceM)) throw new Refused('SERVICE_EARLY');
    const cost=service?serviceRules[model].priceMinor:refuelCost(model,own.fuelM);
    if(!cost) throw new Refused('TANK_FULL');
    const tax=fiscalCharge(cost,await rateOf(client,'vehicle'));
    if(state.balanceMinor<cost+tax) throw new Refused('INSUFFICIENT_FUNDS');
    await transfer(client,'treasury','wallet:'+id,cost,service?'vehicle_service':'vehicle_fuel');
    if(tax) await transfer(client,'treasury','wallet:'+id,tax,'vehicle_tax');
    await client.query('UPDATE life_state SET balance_minor=balance_minor-$2,revision=revision+1 WHERE character_id=$1',[id,cost+tax]);
    await client.query(`UPDATE owned_vehicles SET ${service?'service_m':'fuel_m'}=NULL WHERE id=$1`,[own.id]);
    return own.id;
  }
  if(body.kind==='sell') {
    const own=(await ownedBy(client,id)).find(item=>item.id===body.id);
    if(!own) throw new Refused('VEHICLE_FOREIGN');
    if(own.financed) throw new Refused('VEHICLE_FINANCED');
    if(premiumItems.some(item=>item.id===own.model)) throw new Refused('PREMIUM_NOT_RESALABLE');
    const value=Math.round(vehiclePrices[own.model as OwnableModel]*ownershipRules.resale);
    await transfer(client,'wallet:'+id,'treasury',value,'vehicle_resale');
    await client.query('UPDATE life_state SET balance_minor=balance_minor+$2,revision=revision+1 WHERE character_id=$1',[id,value]);
    await client.query('UPDATE owned_vehicles SET sold_at=clock_timestamp(),park_zone=NULL WHERE id=$1',[own.id]);
    return own.id;
  }
  const model=body.model as OwnableModel, price=vehiclePrices[model];
  if(premiumItems.some(item=>item.id===model)) throw new Refused('PREMIUM_REQUIRED');
  if(!await mayDrive(client,id,model)) throw new Refused('LICENCE_REQUIRED');
  if((await ownedBy(client,id)).length>=ownershipRules.maxOwned) throw new Refused('VEHICLE_LIMIT');
  const total=price+fiscalCharge(price,await rateOf(client,'vehicle'));
  // With a loan the wallet pays the down payment and the bank account the borrowed rest.
  const down=body.loanDays?Math.ceil(total*ownershipRules.downShare):total;
  if(state.balanceMinor<down) throw new Refused('INSUFFICIENT_FUNDS');
  const loan=body.loanDays?await grantLoan(client,id,'vehicle',total-down,body.loanDays,gameDayIndex(Date.now())):null;
  await transfer(client,'treasury','wallet:'+id,down,'vehicle_purchase');
  if(total>down) await transfer(client,'treasury','bank:'+id,total-down,'vehicle_purchase');
  await client.query('UPDATE life_state SET balance_minor=balance_minor-$2,bank_balance_minor=bank_balance_minor-$3,revision=revision+1 WHERE character_id=$1',[id,down,total-down]);
  const {rows:[row]}=await client.query<{id:string}>(
    "INSERT INTO owned_vehicles(character_id,model,plate,price_minor) VALUES ($1,$2,'PL '||lpad(nextval('vehicle_plates')::text,4,'0'),$3) RETURNING id",[id,model,price]);
  if(loan) await client.query('UPDATE bank_loans SET vehicle_id=$2 WHERE id=$1',[loan,row.id]);
  return row.id;
}
export type Taken={model:DriveModelId;owner:string;label:string;fuel?:number;service?:number};
/** Takes a rental (and pays for it) or a company vehicle out of the garage; a refusal comes back as a code. */
export async function takeVehicle(db:Pool,id:string,wanted:{model?:DriveModelId;vehicleId?:string}):Promise<Taken|string> {
  return transaction(db,async client=>{
    if(await detainedUntil(client,id)) return 'DETAINED';
    if(wanted.vehicleId) {
      const own=(await ownedBy(client,id)).find(item=>item.id===wanted.vehicleId);
      if(own) return await mayDrive(client,id,own.model as DriveModelId)?{model:own.model as DriveModelId,owner:id,label:own.plate,fuel:own.fuelM,service:own.serviceM}:'LICENCE_REQUIRED';
      const car=(await companyVehiclesOf(client,id)).find(item=>item.id===wanted.vehicleId);
      if(!car) return 'VEHICLE_FOREIGN';
      if(!await mayDrive(client,id,car.model)) return 'LICENCE_REQUIRED';
      return {model:car.model,owner:car.companyId,label:car.company};
    }
    const model=wanted.model;
    if(!model||!(rentalModels as readonly string[]).includes(model)) return 'VEHICLE_FOREIGN';
    if(!await mayDrive(client,id,model)) return 'LICENCE_REQUIRED';
    const fee=driveModels[model].feeMinor!;
    if(fee) {
      const state=await lockState(client,id);
      const tax=fiscalCharge(fee,await rateOf(client,'vehicle'));
      if(state.balanceMinor<fee+tax) return 'INSUFFICIENT_FUNDS';
      await transfer(client,'treasury','wallet:'+id,fee,'vehicle_rental');
      if(tax) await transfer(client,'treasury','wallet:'+id,tax,'vehicle_tax');
      await client.query('UPDATE life_state SET balance_minor=balance_minor-$2,revision=revision+1 WHERE character_id=$1',[id,fee+tax]);
    }
    return {model,owner:id,label:''};
  });
}
/** Company vehicles are shared by everyone who works there. */
export async function mayUse(db:Pick<PoolClient,'query'>,id:string,vehicle:{id:string;owner:string;model:DriveModelId}) {
  if((await db.query('SELECT 1 FROM owned_vehicles WHERE id=$1 AND sold_at IS NOT NULL',[vehicle.id])).rows.length) return 'VEHICLE_FOREIGN';
  if(vehicle.owner!==id&&!(await companyVehiclesOf(db,id)).some(item=>item.id===vehicle.id)) return 'VEHICLE_FOREIGN';
  return await mayDrive(db,id,vehicle.model)?'':'LICENCE_REQUIRED';
}

export function registerVehicles(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/garage',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    const state:GarageState={vehicleTaxBps:await rateOf(db,'vehicle'),company:await companyVehiclesOf(db,character.id),owned:await ownedBy(db,character.id),loanLimitMinor:await loanLimit(db,character.id,'vehicle'),documents:(await documentsOf(db,character.id)).filter(id=>id.startsWith('driving_'))};
    return state;
  });
  const uuid={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
  api.post<{Body:GarageCommand}>('/garage/action',{schema:{body:{oneOf:[
    {type:'object',additionalProperties:false,required:['kind','model'],properties:{kind:{const:'buy'},model:{enum:Object.keys(vehiclePrices)},loanDays:{type:'integer',minimum:1,maximum:60}}},
    {type:'object',additionalProperties:false,required:['kind','id'],properties:{kind:{const:'sell'},id:uuid}},
    {type:'object',additionalProperties:false,required:['kind','id'],properties:{kind:{const:'refuel'},id:uuid}},
    {type:'object',additionalProperties:false,required:['kind','id'],properties:{kind:{const:'service'},id:uuid}}]}}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    try {
      const vehicle=await transaction(db,client=>trade(client,character.id,request.body));
      if(request.body.kind==='sell') presenceBus.emit('vehicleSold',vehicle);
      const kind=request.body.kind, out=kind==='refuel'||kind==='service'?streets.get(vehicle):undefined;
      if(out) {
        const {model}=(await db.query<{model:OwnableModel}>('SELECT model FROM owned_vehicles WHERE id=$1',[vehicle])).rows[0];
        if(kind==='refuel') out.fuel=fuelTanks[model].range; else out.service=serviceRules[model].interval;
      }
      presenceBus.emit('life',character.id);
      return {ok:true};
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });
}
