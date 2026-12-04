import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {transfer} from './ledger.ts';
import {transaction} from './transaction.ts';

/**
 * Premium currency (§15). It lives in its own ledger accounts (`premium:<character>`) and never mixes with game money.
 * The only way in is a purchase a store has confirmed; the store and the shop screen come with §36, so until then no
 * route credits it and every balance is zero.
 */
export const premiumAccount=(character:string)=>'premium:'+character;

export type VerifiedPurchase={provider:string;receipt:string;amount:number};

/** Credits a confirmed purchase once. The same receipt again credits nothing and returns the first credit. */
export async function creditPremium(client:PoolClient,character:string,purchase:VerifiedPurchase) {
  if(!Number.isInteger(purchase.amount)||purchase.amount<=0||purchase.amount>100_000) throw new Error('PREMIUM_AMOUNT');
  // The receipt row is locked first, so two deliveries of one receipt cannot both credit.
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[purchase.provider+':'+purchase.receipt]);
  const {rows:[seen]}=await client.query<{transfer:string;character:string}>(
    'SELECT transfer_id AS transfer,character_id AS character FROM premium_purchases WHERE provider=$1 AND receipt=$2',[purchase.provider,purchase.receipt]);
  if(seen) {
    if(seen.character!==character) throw new Error('PREMIUM_RECEIPT_USED');
    return {transferId:seen.transfer,credited:false};
  }
  await client.query('INSERT INTO ledger_accounts(id) VALUES ($1) ON CONFLICT DO NOTHING',[premiumAccount(character)]);
  const transferId=await transfer(client,premiumAccount(character),'premium_issuer',purchase.amount,'premium_purchase');
  await client.query('INSERT INTO premium_purchases(character_id,provider,receipt,amount,transfer_id) VALUES ($1,$2,$3,$4,$5)',
    [character,purchase.provider,purchase.receipt,purchase.amount,transferId]);
  return {transferId,credited:true};
}

export async function premiumBalance(client:Pick<PoolClient,'query'>,character:string) {
  const {rows:[row]}=await client.query<{v:string}>('SELECT coalesce(sum(delta_minor),0) AS v FROM ledger_entries WHERE account_id=$1',[premiumAccount(character)]);
  return Number(row.v);
}

export function registerPremium(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/premium',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    return transaction(db,async client=>{
      const {rows:[character]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
      if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
      return {balance:await premiumBalance(client,character.id),purchasesOpen:false};
    });
  });
}
