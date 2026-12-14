import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {switchedOff,ownershipRules,premiumItems,premiumRules,storeProducts,vehiclePrices,type PremiumItemId,type StoreProductId} from '@life/game-config';
import {transfer} from './ledger.ts';
import {transaction} from './transaction.ts';

/**
 * Premium currency (§15, §36). It lives in its own ledger accounts (`premium:<character>`) and never mixes with game
 * money. The only way in is a purchase a store has confirmed.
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

type Db=Pick<PoolClient,'query'>;
export async function memberUntil(client:Db,character:string) {
  const {rows:[row]}=await client.query<{until:Date}>('SELECT until_at AS until FROM premium_members WHERE character_id=$1 AND until_at>clock_timestamp()',[character]);
  return row?new Date(row.until).toISOString():null;
}
export const isMember=async(client:Db,character:string)=>Boolean(await memberUntil(client,character));

export async function ownsItem(client:Db,character:string,item:string) {
  return Boolean((await client.query('SELECT 1 FROM premium_items WHERE character_id=$1 AND item_id=$2',[character,item])).rowCount);
}
/** Stars for one thing, once. The character row lock makes repeats and races see the finished result. */
export async function buyItem(client:PoolClient,character:string,id:PremiumItemId):Promise<'STARS_SHORT'|'VEHICLE_LIMIT'|undefined> {
  const item=premiumItems.find(entry=>entry.id===id)!;
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR NO KEY UPDATE',[character]);
  if(await ownsItem(client,character,id)) return;
  if(await premiumBalance(client,character)<item.stars) return 'STARS_SHORT';
  if(item.kind==='vehicle') {
    const {rows:[garage]}=await client.query<{count:number}>('SELECT count(*)::int AS count FROM owned_vehicles WHERE character_id=$1 AND sold_at IS NULL',[character]);
    if(garage!.count>=ownershipRules.maxOwned) return 'VEHICLE_LIMIT';
    await client.query("INSERT INTO owned_vehicles(character_id,model,plate,price_minor) VALUES ($1,$2,'PL '||lpad(nextval('vehicle_plates')::text,4,'0'),$3)",
      [character,id,vehiclePrices[id as 'cabrio']]);
  }
  if(item.kind==='clothing') await client.query('INSERT INTO character_wardrobe(character_id,item_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[character,id]);
  await client.query('INSERT INTO premium_items(character_id,item_id) VALUES ($1,$2)',[character,id]);
  await transfer(client,'premium_store',premiumAccount(character),item.stars,'premium_spend');
}

/** Job experience with the member's share. Police and army work never passes through here: rank is not for sale. */
export async function boostedXp(client:Db,character:string,xp:number) {
  return await isMember(client,character)?Math.round(xp*(1+premiumRules.bonus.experience)):xp;
}

/** Confirms a receipt with the store that issued it. Apple and Google verifiers join here when the apps are published. */
type Provider={id:string;verify:(receipt:string)=>Promise<boolean>};
/** The test store takes no money. It exists only where LIFE_TEST_STORE is on, never by default. */
const testStore=():Provider|undefined=>process.env.LIFE_TEST_STORE==='on'
  ?{id:'test',verify:async receipt=>/^test-[0-9a-f-]{36}$/.test(receipt)}:undefined;

export async function extendMembership(client:PoolClient,character:string,purchase:{provider:string;receipt:string}) {
  const added=await client.query('INSERT INTO membership_purchases(character_id,provider,receipt) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
    [character,purchase.provider,purchase.receipt]);
  if(!added.rowCount) {
    const {rows:[seen]}=await client.query<{character:string}>('SELECT character_id AS character FROM membership_purchases WHERE provider=$1 AND receipt=$2',[purchase.provider,purchase.receipt]);
    if(seen!.character!==character) throw new Error('PREMIUM_RECEIPT_USED');
    return false;
  }
  await client.query(`INSERT INTO premium_members(character_id,until_at) VALUES ($1,clock_timestamp()+$2*interval '1 day')
    ON CONFLICT (character_id) DO UPDATE SET until_at=greatest(premium_members.until_at,clock_timestamp())+$2*interval '1 day'`,[character,premiumRules.membershipDays]);
  return true;
}

export function registerPremium(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const mine=async(client:PoolClient,user:string)=>(await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user])).rows[0]?.id;
  const state=async(client:PoolClient,character:string)=>({balance:await premiumBalance(client,character),memberUntil:await memberUntil(client,character),
    items:(await client.query<{item:string}>('SELECT item_id AS item FROM premium_items WHERE character_id=$1 ORDER BY item_id',[character])).rows.map(row=>row.item),purchasesOpen:Boolean(testStore())});

  api.get('/premium',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    return transaction(db,async client=>{
      const character=await mine(client,user.id);
      if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
      return state(client,character);
    });
  });

  api.post<{Body:{product:StoreProductId;receipt:string}}>('/premium/purchase',{schema:{body:{type:'object',additionalProperties:false,required:['product','receipt'],
    properties:{product:{enum:storeProducts.map(item=>item.id)},receipt:{type:'string',minLength:4,maxLength:200}}}}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const store=testStore();
    if(!store) return reply.code(403).send({code:'STORE_CLOSED'});
    // Verified before anything is written; the client's word alone credits nothing.
    if(!await store.verify(request.body.receipt)) return reply.code(400).send({code:'RECEIPT_REFUSED'});
    const product=storeProducts.find(item=>item.id===request.body.product)!;
    try {
      return await transaction(db,async client=>{
        const character=await mine(client,user.id);
        if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
        const purchase={provider:store.id,receipt:request.body.receipt};
        if(product.kind==='membership') await extendMembership(client,character,purchase);
        else await creditPremium(client,character,{...purchase,amount:product.stars});
        return state(client,character);
      });
    } catch(error) {
      if(error instanceof Error&&error.message==='PREMIUM_RECEIPT_USED') return reply.code(409).send({code:'RECEIPT_REFUSED'});
      throw error;
    }
  });

  api.post<{Body:{item:PremiumItemId}}>('/premium/buy',{schema:{body:{type:'object',additionalProperties:false,required:['item'],
    properties:{item:{enum:premiumItems.map(item=>item.id)}}}}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    return transaction(db,async client=>{
      const character=await mine(client,user.id);
      if(!character) return reply.code(404).send({code:'CHARACTER_REQUIRED'});
      if(switchedOff(`premium:${request.body.item}`)) return reply.code(409).send({code:'SWITCHED_OFF'});
      const refused=await buyItem(client,character,request.body.item);
      return refused?reply.code(409).send({code:refused}):state(client,character);
    });
  });
}
