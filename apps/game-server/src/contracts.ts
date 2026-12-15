import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {contractRules} from '@life/game-config';
import {Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {transaction} from './transaction.ts';

/**
 * V2 karar 33: a general contract between two players. The payer's money goes into escrow when the other side accepts,
 * and is released to the worker when the payer confirms the work, or by itself some days after delivery. Until then
 * neither side can take it back alone, except that the worker may always give it back and the payer may claim it back once
 * the deadline has passed without delivery. A contract the two cannot agree on stays "disputed" until one side gives way.
 */
type Db=PoolClient;
type Row={id:string;proposer:string;other:string;payer:string;title:string;terms:string;amount:number;status:string;due:Date;delivered:Date|null;proposerName:string;otherName:string};
const select=`SELECT c.id,c.proposer_id AS proposer,c.other_id AS other,c.payer_id AS payer,c.title,c.terms,c.amount_minor::float8 AS amount,c.status,c.due_at AS due,
  c.delivered_at AS delivered,p.name AS "proposerName",o.name AS "otherName"
  FROM player_contracts c JOIN characters p ON p.id=c.proposer_id JOIN characters o ON o.id=c.other_id`;
const uuid={type:'string',pattern:'^[0-9a-f-]{36}$'};
const idOnly=(kind:string[])=>({type:'object',additionalProperties:false,required:['kind','id'],properties:{kind:{enum:kind},id:uuid}});
export type ContractCommand=
  |{kind:'propose';otherId:string;payer:'me'|'other';title:string;terms:string;amountMinor:number;dueHours:number}
  |{kind:'accept'|'decline'|'cancel'|'deliver'|'confirm'|'dispute'|'release'|'refund'|'claim_refund';id:string};
const schema={oneOf:[
  {type:'object',additionalProperties:false,required:['kind','otherId','payer','title','terms','amountMinor','dueHours'],properties:{kind:{const:'propose'},otherId:uuid,
    payer:{enum:['me','other']},title:{type:'string',minLength:3,maxLength:80},terms:{type:'string',minLength:3,maxLength:500},
    amountMinor:{type:'integer',minimum:1,maximum:contractRules.maxMinor},dueHours:{type:'integer',minimum:contractRules.minDueHours,maximum:contractRules.maxDueDays*24}}},
  idOnly(['accept','decline','cancel','deliver','confirm','dispute','release','refund','claim_refund']),
]};

const worker=(row:Row)=>row.payer===row.proposer?row.other:row.proposer;
async function bank(client:Db,id:string) {
  const {rows:[row]}=await client.query<{bank:number}>('SELECT bank_balance_minor::float8 AS bank FROM life_state WHERE character_id=$1',[id]);
  return row?.bank??0;
}
async function move(client:Db,id:string,delta:number) {
  await client.query('INSERT INTO ledger_accounts(id) VALUES ($1) ON CONFLICT DO NOTHING',['bank:'+id]);
  await client.query('UPDATE life_state SET bank_balance_minor=bank_balance_minor+$2,revision=revision+1 WHERE character_id=$1',[id,delta]);
}
async function pay(client:Db,row:Row,to:string,reason:'player_contract_payment'|'player_contract_refund',status:string) {
  await lockState(client,to);
  await move(client,to,row.amount);
  await transfer(client,'bank:'+to,'player_contract_escrow',row.amount,reason);
  await client.query('UPDATE player_contracts SET status=$2,closed_at=clock_timestamp() WHERE id=$1',[row.id,status]);
}
async function lock(client:Db,id:string) {
  const {rows:[row]}=await client.query<Row>(`${select} WHERE c.id=$1 FOR UPDATE OF c`,[id]);
  if(!row) throw new Refused('CONTRACT_UNKNOWN');
  return row;
}
/** The payer was silent after delivery for long enough: the work is paid. */
async function autoRelease(client:Db,character:string,now:number) {
  const {rows}=await client.query<Row>(`${select} WHERE c.status='delivered' AND (c.proposer_id=$1 OR c.other_id=$1)
    AND c.delivered_at<=$2::timestamptz-($3||' hours')::interval FOR UPDATE OF c`,[character,new Date(now),String(contractRules.autoReleaseHours)]);
  for(const row of rows) await pay(client,row,worker(row),'player_contract_payment','completed');
}

export async function contractAct(client:Db,character:string,body:ContractCommand,now=Date.now()) {
  if(body.kind==='propose') {
    if(body.otherId===character) throw new Refused('CONTRACT_SELF');
    const {rows:[other]}=await client.query('SELECT 1 FROM characters WHERE id=$1',[body.otherId]);
    if(!other) throw new Refused('CONTRACT_UNKNOWN');
    const {rows:[open]}=await client.query<{n:number}>("SELECT count(*)::int AS n FROM player_contracts WHERE status IN ('proposed','active','delivered','disputed') AND (proposer_id=$1 OR other_id=$1)",[character]);
    if(open.n>=contractRules.maxOpen) throw new Refused('CONTRACT_LIMIT');
    const due=new Date(now+body.dueHours*3_600_000);
    await client.query(`INSERT INTO player_contracts(proposer_id,other_id,payer_id,title,terms,amount_minor,due_at) VALUES($1,$2,$3,$4,$5,$6,$7)`,
      [character,body.otherId,body.payer==='me'?character:body.otherId,body.title.trim(),body.terms.trim(),body.amountMinor,due]);
    return;
  }
  const row=await lock(client,body.id);
  if(row.proposer!==character&&row.other!==character) throw new Refused('CONTRACT_FORBIDDEN');
  const payer=row.payer===character, doer=worker(row)===character;
  switch(body.kind) {
  case 'accept': {
    if(row.other!==character||row.status!=='proposed') throw new Refused('CONTRACT_STATE');
    if(row.due.getTime()<=now) throw new Refused('CONTRACT_EXPIRED');
    for(const id of [row.payer].sort()) await lockState(client,id);
    if(await bank(client,row.payer)<row.amount) throw new Refused(payer?'INSUFFICIENT_FUNDS':'CONTRACT_PAYER_FUNDS_LOW');
    await move(client,row.payer,-row.amount);
    await transfer(client,'player_contract_escrow','bank:'+row.payer,row.amount,'player_contract_escrow');
    await client.query("UPDATE player_contracts SET status='active',accepted_at=clock_timestamp() WHERE id=$1",[row.id]);
    return;
  }
  case 'decline':
    if(row.other!==character||row.status!=='proposed') throw new Refused('CONTRACT_STATE');
    await client.query("UPDATE player_contracts SET status='declined',closed_at=clock_timestamp() WHERE id=$1",[row.id]);return;
  case 'cancel':
    if(row.proposer!==character||row.status!=='proposed') throw new Refused('CONTRACT_STATE');
    await client.query("UPDATE player_contracts SET status='cancelled',closed_at=clock_timestamp() WHERE id=$1",[row.id]);return;
  case 'deliver':
    if(!doer||row.status!=='active') throw new Refused('CONTRACT_STATE');
    await client.query("UPDATE player_contracts SET status='delivered',delivered_at=clock_timestamp() WHERE id=$1",[row.id]);return;
  case 'confirm':
    if(!payer||row.status!=='delivered') throw new Refused('CONTRACT_STATE');
    await pay(client,row,worker(row),'player_contract_payment','completed');return;
  case 'dispute':
    if(!payer||row.status!=='delivered') throw new Refused('CONTRACT_STATE');
    await client.query("UPDATE player_contracts SET status='disputed' WHERE id=$1",[row.id]);return;
  case 'release':   // the payer gives way in a dispute
    if(!payer||row.status!=='disputed') throw new Refused('CONTRACT_STATE');
    await pay(client,row,worker(row),'player_contract_payment','completed');return;
  case 'refund':    // the worker gives the money back, whatever the state of the work
    if(!doer||!['active','delivered','disputed'].includes(row.status)) throw new Refused('CONTRACT_STATE');
    await pay(client,row,row.payer,'player_contract_refund','refunded');return;
  case 'claim_refund':
    if(!payer||row.status!=='active'||row.due.getTime()>now) throw new Refused('CONTRACT_STATE');
    await pay(client,row,row.payer,'player_contract_refund','refunded');return;
  }
}

export async function contractState(client:Db,character:string,now=Date.now()) {
  await autoRelease(client,character,now);
  const {rows}=await client.query<Row>(`${select} WHERE c.proposer_id=$1 OR c.other_id=$1 ORDER BY c.created_at DESC LIMIT 60`,[character]);
  return {contracts:rows.map(row=>({id:row.id,title:row.title,terms:row.terms,amountMinor:row.amount,status:row.status,dueAt:row.due.toISOString(),
    deliveredAt:row.delivered?.toISOString()??null,mine:row.proposer===character?'proposer':'other',iPay:row.payer===character,
    partner:{id:row.proposer===character?row.other:row.proposer,name:row.proposer===character?row.otherName:row.proposerName}}))};
}

export function registerContracts(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return {status:404,code:'CHARACTER_REQUIRED',id:null};
    return {status:200,code:'',id:character.id};
  }
  api.get('/contracts',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    return transaction(db,client=>contractState(client,id));
  });
  api.post<{Body:ContractCommand}>('/contracts/action',{schema:{body:schema}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    try {
      return await transaction(db,async client=>{
        await contractAct(client,id,request.body);
        return contractState(client,id);
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });
}
