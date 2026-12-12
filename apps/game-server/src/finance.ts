import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {bankNumber,creditScore,financeRules,gameDayIndex,gameDayMs,instalmentOf,loanTotal,playerAccountNo,type DepositTerm,type LoanKind} from '@life/game-config';
import type {BankCommand,BankState} from '@life/shared';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {transaction} from './transaction.ts';

/**
 * §16 banking: transfers between players, a salary account, term deposits and loans.
 * Every amount is game money. A loan that is not paid is taken from later wages and lowers the credit score;
 * it never becomes a real debt, and nothing here converts game money to real money.
 */
export class Refused extends Error {
  code:string;
  constructor(code:string) {super(code);this.code=code;}
}
type Db=Pick<PoolClient,'query'>;
const WALLET_LIMIT=2_000_000_000;
const uuid={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
const money={type:'integer',minimum:1,maximum:100_000_000};
const only=(kind:string,extra:Record<string,unknown>)=>({type:'object',additionalProperties:false,required:['kind',...Object.keys(extra)],properties:{kind:{const:kind},...extra}});
const schema={oneOf:[
  only('transfer',{to:{type:'string',minLength:8,maxLength:30},amountMinor:money}),
  only('salary_account',{on:{type:'boolean'}}),
  only('open_deposit',{term:{enum:Object.keys(financeRules.deposit.terms)},amountMinor:money}),
  only('take_loan',{loan:{enum:Object.keys(financeRules.loans)},amountMinor:money,days:{type:'integer',minimum:1,maximum:60}}),
  only('repay',{id:uuid,amountMinor:money}),
]};
/** Incoming money that counts as income for a loan limit. */
const incomeReasons=['payroll','profession_work','market_work','courier_delivery','barber_service','construction_work','office_work','pension','paid_leave'];

const bankOf=(id:string)=>'bank:'+id;
async function openAccount(client:Db,id:string) {
  await client.query('INSERT INTO ledger_accounts(id) VALUES ($1) ON CONFLICT DO NOTHING',[bankOf(id)]);
}
async function moveBank(client:Db,id:string,delta:number) {
  await client.query('UPDATE life_state SET bank_balance_minor=bank_balance_minor+$2,revision=revision+1 WHERE character_id=$1',[id,delta]);
}

async function history(client:Db,id:string) {
  const {rows:[row]}=await client.query<{onTime:number;missed:number}>(
    'SELECT coalesce(sum(on_time),0)::int AS "onTime",coalesce(sum(missed),0)::int AS missed FROM bank_loans WHERE character_id=$1',[id]);
  return row;
}

async function incomeOf(client:Db,accounts:string[],reasons:string[]) {
  const {rows:[row]}=await client.query<{v:string}>(
    `SELECT coalesce(sum(e.delta_minor),0) AS v FROM ledger_entries e JOIN ledger_transfers t ON t.id=e.transfer_id
     WHERE e.account_id=ANY($1) AND e.delta_minor>0 AND t.reason=ANY($2) AND t.created_at>clock_timestamp()-$3*interval '1 millisecond'`,
    [accounts,reasons,financeRules.incomeDays*gameDayMs]);
  return Number(row.v);
}

async function ownCompany(client:Db,id:string) {
  const {rows:[row]}=await client.query<{id:string;accountId:string;balance:number;name:string;registry:number}>(
    `SELECT id,account_id AS "accountId",balance_minor AS balance,name,registry::int AS registry FROM companies
     WHERE owner_id=$1 AND closed_at IS NULL`,[id]);
  return row;
}

/** How much a player may borrow now, per loan kind. Zero while any loan is overdue or the score is too low. */
async function limits(client:Db,id:string,score:number) {
  const out:Record<LoanKind,number>={personal:0,vehicle:0,mortgage:0,commercial:0};
  const {rows:[late]}=await client.query<{n:number}>('SELECT count(*)::int AS n FROM bank_loans WHERE character_id=$1 AND closed_at IS NULL AND overdue_minor>0',[id]);
  if(late.n||score<financeRules.score.needed) return out;
  const income=await incomeOf(client,['wallet:'+id,bankOf(id)],incomeReasons);
  const scale=score/financeRules.score.start;
  for(const kind of Object.keys(out) as LoanKind[]) {
    const rule=financeRules.loans[kind];
    if(!rule.open) continue;
    if(kind==='commercial') {
      const company=await ownCompany(client,id);
      if(!company) continue;
      out[kind]=Math.floor(await incomeOf(client,[company.accountId],['company_sale','tender_payment','company_deal'])*rule.incomeFactor*scale);
    } else out[kind]=Math.floor(income*rule.incomeFactor*scale);
  }
  return out;
}

export async function loanLimit(client:Db,id:string,kind:LoanKind) {
  const past=await history(client,id);
  return (await limits(client,id,creditScore(past.onTime,past.missed)))[kind];
}

export async function bankState(client:Db,id:string,now=Date.now()):Promise<BankState> {
  const {rows:[life]}=await client.query<{salary:boolean}>('SELECT salary_to_bank AS salary FROM life_state WHERE character_id=$1',[id]);
  const past=await history(client,id), score=creditScore(past.onTime,past.missed);
  const {rows:deposits}=await client.query<BankState['deposits'][number]>(
    `SELECT id,term,amount_minor::float8 AS "amountMinor",interest_minor::float8 AS "interestMinor",matures_day-$2::int AS "daysLeft"
     FROM bank_term_deposits WHERE character_id=$1 AND closed_at IS NULL ORDER BY opened_at`,[id,gameDayIndex(now)]);
  const {rows:loans}=await client.query<BankState['loans'][number]>(
    `SELECT id,kind,principal_minor::float8 AS "principalMinor",total_minor::float8 AS "totalMinor",paid_minor::float8 AS "paidMinor",
       instalment_minor::float8 AS "instalmentMinor",overdue_minor::float8 AS "overdueMinor",on_time AS "onTime",missed
     FROM bank_loans WHERE character_id=$1 AND closed_at IS NULL ORDER BY opened_at`,[id]);
  const company=await ownCompany(client,id);
  const {rows:[sent]}=await client.query<{v:string}>(
    `SELECT coalesce(sum(e.delta_minor),0) AS v FROM ledger_entries e JOIN ledger_transfers t ON t.id=e.transfer_id
     WHERE e.account_id=$1 AND e.delta_minor<0 AND t.reason='bank_transfer' AND t.created_at>clock_timestamp()-$2*interval '1 millisecond'`,[bankOf(id),gameDayMs]);
  return {accountNo:playerAccountNo(id),salaryToBank:life?.salary??false,score,history:past,limits:await limits(client,id,score),
    sentTodayMinor:-Number(sent.v),deposits,loans,
    company:company?{name:company.name,accountNo:bankNumber(company.registry),balanceMinor:company.balance}:null};
}

async function recipientOf(client:Db,accountNo:string) {
  const key=accountNo.replace(/\s/g,'').toUpperCase();
  if(!/^PL[0-9A-F]{16}$/.test(key)) throw new Refused('BANK_ACCOUNT_UNKNOWN');
  const {rows}=await client.query<{id:string;name:string}>(
    "SELECT id,name FROM characters WHERE replace(id::text,'-','') LIKE $1 || '%'",[key.slice(2).toLowerCase()]);
  if(rows.length!==1) throw new Refused('BANK_ACCOUNT_UNKNOWN');
  return rows[0];
}

async function act(client:PoolClient,id:string,body:BankCommand,now:number):Promise<string|null> {
  const day=gameDayIndex(now);
  switch(body.kind) {
  case 'transfer': {
    const to=await recipientOf(client,body.to);
    if(to.id===id) throw new Refused('BANK_SELF');
    // Both states are locked in id order so two opposite transfers cannot deadlock.
    const [first,second]=[id,to.id].sort();
    const a=await lockState(client,first), b=await lockState(client,second);
    const me=first===id?a:b, them=first===id?b:a;
    if(body.amountMinor>me.bankBalanceMinor) throw new Refused('INSUFFICIENT_FUNDS');
    const state=await bankState(client,id,now);
    if(state.sentTodayMinor+body.amountMinor>financeRules.transferDailyMinor) throw new Refused('BANK_DAILY_LIMIT');
    if(them.balanceMinor+them.bankBalanceMinor+body.amountMinor>WALLET_LIMIT) throw new Refused('BANK_RECIPIENT_LIMIT');
    await openAccount(client,to.id);
    await transfer(client,bankOf(to.id),bankOf(id),body.amountMinor,'bank_transfer');
    await moveBank(client,id,-body.amountMinor);
    await moveBank(client,to.id,body.amountMinor);
    return to.name;
  }
  case 'salary_account':
    await lockState(client,id);
    await client.query('UPDATE life_state SET salary_to_bank=$2,revision=revision+1 WHERE character_id=$1',[id,body.on]);
    return null;
  case 'open_deposit': {
    const rule=financeRules.deposit, term=rule.terms[body.term as DepositTerm];
    const state=await lockState(client,id);
    if(body.amountMinor<rule.minMinor) throw new Refused('DEPOSIT_TOO_SMALL');
    if(body.amountMinor>state.bankBalanceMinor) throw new Refused('INSUFFICIENT_FUNDS');
    const {rows:[open]}=await client.query<{n:number}>('SELECT count(*)::int AS n FROM bank_term_deposits WHERE character_id=$1 AND closed_at IS NULL',[id]);
    if(open.n>=rule.maxOpen) throw new Refused('DEPOSIT_LIMIT');
    const interest=Math.floor(body.amountMinor*term.rate);
    if(state.balanceMinor+state.bankBalanceMinor+interest>WALLET_LIMIT) throw new Refused('WALLET_LIMIT');
    await client.query('INSERT INTO ledger_accounts(id) VALUES ($1) ON CONFLICT DO NOTHING',['term:'+id]);
    await transfer(client,'term:'+id,bankOf(id),body.amountMinor,'term_deposit');
    await moveBank(client,id,-body.amountMinor);
    await client.query('INSERT INTO bank_term_deposits(character_id,term,amount_minor,interest_minor,matures_day) VALUES ($1,$2,$3,$4,$5)',
      [id,body.term,body.amountMinor,interest,day+term.days]);
    return null;
  }
  case 'take_loan': {
    const kind=body.loan as LoanKind;
    // A mortgage is taken while buying a property, never as free cash.
    if(kind==='mortgage') throw new Refused('LOAN_VIA_PROPERTY');
    // A vehicle loan is taken while buying at the gallery.
    if(kind==='vehicle') throw new Refused('LOAN_VIA_GALLERY');
    await grantLoan(client,id,kind,body.amountMinor,body.days,day);
    return null;
  }
  case 'repay': {
    await lockState(client,id);
    const loan=await lockLoan(client,body.id,id);
    if(!loan) throw new Refused('LOAN_MISSING');
    const paid=await collect(client,loan,Math.min(body.amountMinor,loan.total-loan.paid),false);
    if(!paid) throw new Refused('INSUFFICIENT_FUNDS');
    return null;
  }
  }
}

/**
 * Opens a loan after the rule, term, open-loan, score and limit checks, and pays it out: commercial loans to the
 * company account, every other kind to the player's bank account. Returns the loan id. The caller is in a transaction.
 */
export async function grantLoan(client:PoolClient,id:string,kind:LoanKind,amount:number,days:number,day:number,property:string|null=null) {
  const rule=financeRules.loans[kind];
  if(!rule.open) throw new Refused('LOAN_CLOSED');
  if(!(rule.days as readonly number[]).includes(days)) throw new Refused('LOAN_TERM');
  if(amount<rule.minMinor) throw new Refused('LOAN_TOO_SMALL');
  const state=await lockState(client,id);
  const {rows:[taken]}=await client.query('SELECT 1 FROM bank_loans WHERE character_id=$1 AND kind=$2 AND closed_at IS NULL',[id,kind]);
  if(taken) throw new Refused('LOAN_OPEN');
  const past=await history(client,id), score=creditScore(past.onTime,past.missed);
  if(score<financeRules.score.needed) throw new Refused('LOAN_SCORE');
  if(amount>(await limits(client,id,score))[kind]) throw new Refused('LOAN_LIMIT');
  let company:string|null=null;
  if(kind==='commercial') {
    const own=await ownCompany(client,id);
    if(!own) throw new Refused('COMPANY_MISSING');
    const {rows:[locked]}=await client.query<{balance:number}>('SELECT balance_minor AS balance FROM companies WHERE id=$1 FOR UPDATE',[own.id]);
    if(locked.balance+amount>WALLET_LIMIT) throw new Refused('COMPANY_BALANCE_LIMIT');
    await transfer(client,own.accountId,'treasury',amount,'loan_disbursement');
    await client.query('UPDATE companies SET balance_minor=balance_minor+$2 WHERE id=$1',[own.id,amount]);
    company=own.id;
  } else {
    if(state.balanceMinor+state.bankBalanceMinor+amount>WALLET_LIMIT) throw new Refused('WALLET_LIMIT');
    await openAccount(client,id);
    await transfer(client,bankOf(id),'treasury',amount,'loan_disbursement');
    await moveBank(client,id,amount);
  }
  const {rows:[row]}=await client.query<{id:string}>(
    `INSERT INTO bank_loans(character_id,company_id,kind,principal_minor,total_minor,instalment_minor,next_day,property_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [id,company,kind,amount,loanTotal(amount,kind),instalmentOf(amount,kind,days),day+1,property]);
  return row.id;
}

type Loan={id:string;character:string;company:string|null;kind:LoanKind;total:number;paid:number;instalment:number;overdue:number;nextDay:number};
async function lockLoan(client:Db,loanId:string|null,character?:string) {
  const {rows:[row]}=await client.query<Loan>(
    `SELECT id,character_id AS character,company_id AS company,kind,total_minor::float8 AS total,paid_minor::float8 AS paid,
       instalment_minor::float8 AS instalment,overdue_minor::float8 AS overdue,next_day AS "nextDay"
     FROM bank_loans WHERE id=$1 AND ($2::uuid IS NULL OR character_id=$2) AND closed_at IS NULL FOR UPDATE`,[loanId,character??null]);
  return row;
}

/**
 * Takes up to `want` toward a loan: personal loans from the bank account first and then the wallet, commercial loans
 * from the company account. Returns what was taken. The caller holds the player's state lock.
 */
async function collect(client:PoolClient,loan:Loan,want:number,wallet=true) {
  if(want<=0) return 0;
  let taken=0;
  if(loan.company) {
    const {rows:[company]}=await client.query<{account:string;balance:number}>('SELECT account_id AS account,balance_minor AS balance FROM companies WHERE id=$1 FOR UPDATE',[loan.company]);
    taken=Math.min(want,Math.max(0,company?.balance??0));
    if(taken) {
      await transfer(client,'treasury',company.account,taken,'loan_repayment');
      await client.query('UPDATE companies SET balance_minor=balance_minor-$2 WHERE id=$1',[loan.company,taken]);
    }
  } else {
    const {rows:[state]}=await client.query<{bank:number;cash:number}>('SELECT bank_balance_minor AS bank,balance_minor AS cash FROM life_state WHERE character_id=$1',[loan.character]);
    const fromBank=Math.min(want,state.bank), fromCash=wallet?Math.min(want-fromBank,state.cash):0;
    if(fromBank) {await transfer(client,'treasury',bankOf(loan.character),fromBank,'loan_repayment');await moveBank(client,loan.character,-fromBank);}
    if(fromCash) {
      await transfer(client,'treasury','wallet:'+loan.character,fromCash,'loan_repayment');
      await client.query('UPDATE life_state SET balance_minor=balance_minor-$2,revision=revision+1 WHERE character_id=$1',[loan.character,fromCash]);
    }
    taken=fromBank+fromCash;
  }
  if(!taken) return 0;
  loan.paid+=taken;
  loan.overdue=Math.max(0,loan.overdue-taken);
  await client.query(
    'UPDATE bank_loans SET paid_minor=$2,overdue_minor=$3,closed_at=CASE WHEN $2>=total_minor THEN clock_timestamp() END WHERE id=$1',
    [loan.id,loan.paid,loan.overdue]);
  return taken;
}

/**
 * Called after a wage reaches a wallet, with the player's state still locked. Moves the net wage to the bank when the
 * salary account is on, then takes whatever personal loans have overdue.
 */
export async function afterWage(client:PoolClient,id:string,net:number) {
  const {rows:[row]}=await client.query<{salary:boolean;cash:number}>('SELECT salary_to_bank AS salary,balance_minor AS cash FROM life_state WHERE character_id=$1',[id]);
  if(row?.salary&&net>0) {
    const amount=Math.min(net,row.cash);
    await openAccount(client,id);
    await transfer(client,bankOf(id),'wallet:'+id,amount,'salary_account');
    await client.query('UPDATE life_state SET balance_minor=balance_minor-$2,bank_balance_minor=bank_balance_minor+$2 WHERE character_id=$1',[id,amount]);
  }
  const {rows:late}=await client.query<{id:string}>(
    "SELECT id FROM bank_loans WHERE character_id=$1 AND company_id IS NULL AND closed_at IS NULL AND overdue_minor>0 ORDER BY opened_at",[id]);
  for(const {id:loanId} of late) {
    const loan=await lockLoan(client,loanId);
    if(loan) await collect(client,loan,loan.overdue);
  }
}

/** Background pass: daily instalments and matured term deposits. */
export async function financeSweep(db:Pool,now=Date.now(),only?:string[]) {
  const day=gameDayIndex(now);
  const {rows:due}=await db.query<{id:string;character:string}>(
    'SELECT id,character_id AS character FROM bank_loans WHERE closed_at IS NULL AND next_day<=$1 AND ($2::uuid[] IS NULL OR character_id=ANY($2))',[day,only??null]);
  for(const item of due) await transaction(db,async client=>{
    await lockState(client,item.character);
    const loan=await lockLoan(client,item.id);
    if(!loan) return;
    let onTime=0, missed=0;
    for(;loan.nextDay<=day&&loan.paid<loan.total;loan.nextDay++) {
      const owed=Math.min(loan.instalment,loan.total-loan.paid-loan.overdue);
      if(owed<=0) break;
      loan.overdue+=owed;
      const taken=await collect(client,loan,loan.overdue);
      if(loan.overdue===0&&taken) onTime++; else missed++;
    }
    await client.query('UPDATE bank_loans SET next_day=$2,on_time=on_time+$3,missed=missed+$4,overdue_minor=$5 WHERE id=$1',
      [loan.id,loan.nextDay,onTime,missed,loan.overdue]);
  });
  const {rows:ripe}=await db.query<{id:string;character:string}>(
    'SELECT id,character_id AS character FROM bank_term_deposits WHERE closed_at IS NULL AND matures_day<=$1 AND ($2::uuid[] IS NULL OR character_id=ANY($2))',[day,only??null]);
  for(const item of ripe) await transaction(db,async client=>{
    await lockState(client,item.character);
    const {rows:[deposit]}=await client.query<{amount:number;interest:number}>(
      'SELECT amount_minor::float8 AS amount,interest_minor::float8 AS interest FROM bank_term_deposits WHERE id=$1 AND closed_at IS NULL FOR UPDATE',[item.id]);
    if(!deposit) return;
    await openAccount(client,item.character);
    await transfer(client,bankOf(item.character),'term:'+item.character,deposit.amount,'term_deposit_return');
    if(deposit.interest) await transfer(client,bankOf(item.character),'treasury',deposit.interest,'deposit_interest');
    await moveBank(client,item.character,deposit.amount+deposit.interest);
    await client.query('UPDATE bank_term_deposits SET closed_at=clock_timestamp() WHERE id=$1',[item.id]);
  });
}

export function registerFinance(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    if(!user) return {status:401,code:'SIGN_IN',id:null};
    const {rows:[character]}=await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
    if(!character) return {status:404,code:'CHARACTER_REQUIRED',id:null};
    return {status:200,code:'',id:character.id};
  }
  api.get('/bank',async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    await financeSweep(db,Date.now(),[id]);
    return transaction(db,client=>bankState(client,id));
  });
  api.post<{Body:BankCommand}>('/bank/action',{schema:{body:schema}},async(request,reply)=>{
    const {id,status,code}=await who(request);
    if(!id) return reply.code(status).send({code});
    try {
      const now=Date.now();
      await financeSweep(db,now,[id]);
      return await transaction(db,async client=>{
        const recipient=await act(client,id,request.body,now);
        return {state:await bankState(client,id,now),recipient};
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      if((error as {constraint?:string}).constraint==='bank_loans_one_open') return reply.code(409).send({code:'LOAN_OPEN'});
      throw error;
    }
  });
  const timer=setInterval(()=>{void financeSweep(db).catch(error=>api.log.error(error,'Finance pass failed'));},60_000);
  timer.unref();
  api.addHook('onClose',async()=>{clearInterval(timer);});
}
