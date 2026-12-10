import {rateOf} from './fiscal.ts';
import {fiscalCharge} from '@life/game-config';
import {detainedUntil} from './police.ts';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {driveModels,rentalModels,type DriveModelId} from '@life/game-config';
import type {GarageState} from '@life/shared';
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
export type Taken={model:DriveModelId;owner:string;label:string};
/** Takes a rental (and pays for it) or a company vehicle out of the garage; a refusal comes back as a code. */
export async function takeVehicle(db:Pool,id:string,wanted:{model?:DriveModelId;vehicleId?:string}):Promise<Taken|string> {
  return transaction(db,async client=>{
    if(await detainedUntil(client,id)) return 'DETAINED';
    if(wanted.vehicleId) {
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
  if(vehicle.owner!==id&&!(await companyVehiclesOf(db,id)).some(item=>item.id===vehicle.id)) return 'VEHICLE_FOREIGN';
  return await mayDrive(db,id,vehicle.model)?'':'LICENCE_REQUIRED';
}

export function registerVehicles(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/garage',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
    const state:GarageState={vehicleTaxBps:await rateOf(db,'vehicle'),company:await companyVehiclesOf(db,character.id),documents:(await documentsOf(db,character.id)).filter(id=>id.startsWith('driving_'))};
    return state;
  });
}
