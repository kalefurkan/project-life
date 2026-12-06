import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {districts,offices,partyRules,partyNames,partyColors,partyLogos,partyPolicies,partyEvents,skillLevelXp} from '@life/game-config';
import type {PartyCommand,PartyEvent,PartyMember,PartyState,PartySummary} from '@life/shared';
import {ageOf} from './age.ts';
import {Refused} from './finance.ts';
import {transfer} from './ledger.ts';
import {transaction} from './transaction.ts';

const nominationOffices=offices.filter(o=>o.id==='president'||o.id.startsWith('mayor_')||o.id.startsWith('deputy_')).map(o=>o.id);
const parliament=offices.filter(o=>o.institution==='parliament');
const account=(id:string)=>'party:'+id;
type Db=PoolClient;
type Own={id:string;status:PartySummary['status'];role:PartyMember['role']};
const refused=(code:string):never=>{throw new Refused(code);};

async function eligibility(db:Db,id:string) {
  const {rows:[row]}=await db.query<{adult:boolean;qualified:boolean}>(`SELECT ${ageOf('c.')} >= $2 AS adult,
    coalesce(s.xp,0) >= $3 AS qualified FROM characters c LEFT JOIN character_skills s ON s.character_id=c.id AND s.skill='politics' WHERE c.id=$1`,
  [id,partyRules.minAge,skillLevelXp(partyRules.politicsLevel)]);
  return row;
}
async function openPartyBallot(db:Db,partyId:string) {
  const {rows:[ballot]}=await db.query<{id:string}>(
    'INSERT INTO party_ballots(party_id,ends_day) VALUES($1,game_days_now()+$2) RETURNING id',[partyId,partyRules.electionDays]);
  await db.query('INSERT INTO party_electors(ballot_id,character_id) SELECT $1,character_id FROM party_members WHERE party_id=$2',[ballot.id,partyId]);
  await db.query('UPDATE parties SET next_ballot_day=game_days_now()+$2 WHERE id=$1',[partyId,partyRules.termDays]);
}

async function advancePartyElections(client:Db) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('life:parties'))");
  await settle(client);
  const {rows}=await client.query<{id:string}>(`
    SELECT p.id FROM parties p WHERE p.status='active' AND p.next_ballot_day<=game_days_now()
      AND NOT EXISTS(SELECT 1 FROM party_ballots b WHERE b.party_id=p.id AND NOT b.settled)
    ORDER BY p.id`);
  for(const row of rows) await openPartyBallot(client,row.id);
}

export async function settlePartyElections(db:Pool) {
  await transaction(db,advancePartyElections);
}

async function membership(db:Db,id:string) {
  return (await db.query<Own>('SELECT p.id,p.status,m.role FROM party_members m JOIN parties p ON p.id=m.party_id WHERE m.character_id=$1',[id])).rows[0];
}
async function budget(db:Db,id:string) {
  return Number((await db.query<{amount:string}>('SELECT coalesce(sum(delta_minor),0) AS amount FROM ledger_entries WHERE account_id=$1',[account(id)])).rows[0].amount);
}

async function audit(db:Db,partyId:string,actorId:string,action:string) {
  await db.query('INSERT INTO party_audit(party_id,actor_id,action) VALUES($1,$2,$3)',[partyId,actorId,action]);
}

async function pay(db:Db,id:string,to:string,amount:number,reason:'party_fee'|'party_donation') {
  const changed=await db.query('UPDATE life_state SET balance_minor=balance_minor-$2,revision=revision+1 WHERE character_id=$1 AND balance_minor >= $2',[id,amount]);
  if(!changed.rowCount) refused('INSUFFICIENT_FUNDS');
  await transfer(db,to,'wallet:'+id,amount,reason);
}

/** Electors are frozen when voting opens. An incumbent keeps the chair on a tie. */
async function settle(db:Db) {
  const {rows}=await db.query<{id:string;party_id:string}>('SELECT id,party_id FROM party_ballots WHERE NOT settled AND ends_day<=game_days_now()');
  for(const ballot of rows) {
    const {rows:[winner]}=await db.query<{id:string}>(`SELECT v.candidate_id AS id FROM party_vote_totals v
      JOIN party_members m ON m.character_id=v.candidate_id AND m.party_id=$2
      WHERE v.ballot_id=$1 AND (m.role='chair' OR v.votes>(SELECT coalesce(max(other.votes),0)
        FROM party_vote_totals other WHERE other.ballot_id=v.ballot_id AND other.candidate_id<>v.candidate_id))
      ORDER BY v.votes DESC LIMIT 1`,[ballot.id,ballot.party_id]);
    if(winner) {
      const {rowCount}=await db.query("UPDATE party_members SET role='board' WHERE party_id=$1 AND role='chair' AND character_id<>$2",[ballot.party_id,winner.id]);
      if(rowCount) {
        await db.query("UPDATE party_members SET role='chair' WHERE party_id=$1 AND character_id=$2",[ballot.party_id,winner.id]);
        await audit(db,ballot.party_id,winner.id,'elected_chair');
      }
    }
    await db.query('UPDATE party_ballots SET settled=true,winner_id=$2 WHERE id=$1',[ballot.id,winner?.id??null]);
  }
}

async function members(db:Db,id:string) {
  return (await db.query<PartyMember>(`SELECT c.id,c.name,m.role,m.confirmed,
    (${ageOf('c.')} >= $2 AND coalesce(s.xp,0) >= $3 AND m.joined_day+$4<=game_days_now()) AS ready
    FROM party_members m JOIN characters c ON c.id=m.character_id
    LEFT JOIN character_skills s ON s.character_id=c.id AND s.skill='politics'
    WHERE m.party_id=$1 ORDER BY CASE m.role WHEN 'chair' THEN 0 WHEN 'board' THEN 1 ELSE 2 END,c.name,c.id`,
  [id,partyRules.minAge,skillLevelXp(partyRules.politicsLevel),partyRules.foundingDays])).rows;
}

async function act(db:Db,who:string,body:PartyCommand) {
  const own=await membership(db,who);
  const {adult,qualified}=await eligibility(db,who);
  if(!adult) refused('TOO_YOUNG');
  if(body.kind==='create') {
    if(own||!qualified) refused('PARTY_INELIGIBLE');
    const {rows:[row]}=await db.query<{id:string}>('INSERT INTO parties(name,color,logo) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[body.name,body.color,body.logo]);
    if(!row) return refused('PARTY_NAME_TAKEN');
    await db.query("INSERT INTO party_members(character_id,party_id,role) VALUES($1,$2,'chair')",[who,row.id]);
    await db.query('DELETE FROM party_applications WHERE character_id=$1',[who]);
    return;
  }
  if(body.kind==='apply') {
    if(own) refused('PARTY_INELIGIBLE');
    const {rows:[target]}=await db.query<{status:string}>('SELECT status FROM parties WHERE id=$1',[body.partyId]);
    if(!target||target.status==='draft'&&!qualified) refused('PARTY_INELIGIBLE');
    await db.query('INSERT INTO party_applications(party_id,character_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[body.partyId,who]);
    return;
  }

  if(!own) return refused('PARTY_REQUIRED');
  const id=own.id, chair=own.role==='chair', officer=chair||own.role==='board';
  const active=()=>{if(own.status!=='active') refused('PARTY_DRAFT');};
  const mandate=()=>{if(!chair) refused('PARTY_PERMISSION');};
  const noBallot=async()=>{const {rowCount}=await db.query('SELECT 1 FROM party_ballots WHERE party_id=$1 AND NOT settled',[id]);if(rowCount) refused('PARTY_BALLOT_OPEN');};

  switch(body.kind) {
    case 'decide': {
      if(!officer) refused('PARTY_PERMISSION');
      const {rowCount}=await db.query('DELETE FROM party_applications WHERE party_id=$1 AND character_id=$2',[id,body.characterId]);
      if(!rowCount) refused('PARTY_APPLICATION_MISSING');
      if(body.accept) {
        const candidate=await eligibility(db,body.characterId);
        if(!candidate.adult||own.status==='draft'&&!candidate.qualified||await membership(db,body.characterId)) refused('PARTY_INELIGIBLE');
        await db.query("INSERT INTO party_members(character_id,party_id,role) VALUES($1,$2,'member')",[body.characterId,id]);
        await db.query('DELETE FROM party_applications WHERE character_id=$1',[body.characterId]);
      }
      return;
    }
    case 'leave': {
      if(chair) {
        if(own.status==='active') refused('PARTY_CHAIR_LEAVE');
        await db.query('DELETE FROM parties WHERE id=$1',[id]);
        return;
      }
      await noBallot();
      await db.query('DELETE FROM party_members WHERE character_id=$1',[who]);
      return;
    }
    case 'confirm': {
      if(own.status!=='draft'||!(await members(db,id)).find(m=>m.id===who)?.ready) refused('PARTY_FOUNDING_WAIT');
      await db.query('UPDATE party_members SET confirmed=true WHERE character_id=$1',[who]);
      return;
    }
    case 'found': {
      mandate();
      if(own.status!=='draft') refused('PARTY_ALREADY_FOUNDED');
      const roster=await members(db,id);
      if(roster.length<partyRules.founders||roster.some(m=>!m.ready||!m.confirmed)) refused('PARTY_FOUNDING_WAIT');
      await pay(db,who,'treasury',partyRules.feeMinor,'party_fee');
      await db.query('INSERT INTO ledger_accounts(id) VALUES($1)',[account(id)]);
      await db.query("UPDATE parties SET status='active',founded_at=clock_timestamp(),next_ballot_day=game_days_now()+$2 WHERE id=$1",[id,partyRules.termDays]);
      return;
    }
    case 'board': {
      active();mandate();
      const write=await db.query("UPDATE party_members SET role=$3 WHERE party_id=$1 AND character_id=$2 AND role<>'chair'",[id,body.characterId,body.appoint?'board':'member']);
      if(!write.rowCount) refused('PARTY_MEMBER_MISSING');
      return;
    }
    case 'program': {
      active();mandate();
      if(body.promises.some(p=>!body.topics.includes(p))) refused('PARTY_PROMISE_TOPIC');
      await db.query('UPDATE parties SET topics=$2,promises=$3 WHERE id=$1',[id,body.topics,body.promises]);
      return;
    }
    case 'nominate': {
      active();mandate();
      if((await membership(db,body.characterId))?.id!==id) refused('PARTY_MEMBER_MISSING');
      await db.query(`INSERT INTO party_nominees(party_id,office_id,character_id) VALUES($1,$2,$3)
        ON CONFLICT(party_id,office_id) DO UPDATE SET character_id=excluded.character_id`,[id,body.officeId,body.characterId]);
      return;
    }
    case 'nominate_council': {
      active();mandate();
      if((await membership(db,body.characterId))?.id!==id) refused('PARTY_MEMBER_MISSING');
      await db.query(`
        INSERT INTO municipal_council_nominations(character_id,district_id) VALUES($1,$2)
        ON CONFLICT(character_id) DO UPDATE SET district_id=excluded.district_id`,[body.characterId,body.districtId]);
      return;
    }
    case 'event': {
      active();mandate();
      const {rows:[row]}=await db.query<{valid:boolean}>('SELECT $2=ANY(topics) AS valid FROM parties WHERE id=$1',[id,body.topic]);
      if(!row.valid) refused('PARTY_PROMISE_TOPIC');
      const {rowCount}=await db.query('SELECT 1 FROM party_events WHERE party_id=$1 AND kind=$2 AND floor(game_day)=floor(game_days_now())',[id,body.event]);
      if(rowCount) refused('PARTY_EVENT_LIMIT');
      if(body.event==='campaign') {
        if(await budget(db,id)<partyRules.campaignFeeMinor) refused('PARTY_FUNDS_LOW');
        await transfer(db,'treasury',account(id),partyRules.campaignFeeMinor,'party_campaign');
      }
      await db.query('INSERT INTO party_events(party_id,organizer_id,kind,topic,game_day) VALUES($1,$2,$3,$4,game_days_now())',[id,who,body.event,body.topic]);
      return;
    }
    case 'donate': {
      active();
      if(await budget(db,id)+body.amountMinor>partyRules.maxBudgetMinor) refused('PARTY_FUNDS_LIMIT');
      await pay(db,who,account(id),body.amountMinor,'party_donation');
      return;
    }
    case 'open_ballot': {
      active();mandate();await noBallot();
      await openPartyBallot(db,id);
      return;
    }
    case 'vote': {
      active();
      const {rows:[receipt]}=await db.query<{ballot_id:string}>(`INSERT INTO party_vote_receipts(ballot_id,voter_id) SELECT b.id,$2
        FROM party_ballots b JOIN party_electors voter ON voter.ballot_id=b.id AND voter.character_id=$2
        JOIN party_electors candidate ON candidate.ballot_id=b.id AND candidate.character_id=$3
        WHERE b.party_id=$1 AND NOT b.settled AND b.ends_day>game_days_now() ON CONFLICT DO NOTHING RETURNING ballot_id`,[id,who,body.characterId]);
      if(!receipt) return refused('PARTY_VOTE_CLOSED');
      await db.query(`INSERT INTO party_vote_totals(ballot_id,candidate_id,votes) VALUES($1,$2,1)
        ON CONFLICT(ballot_id,candidate_id) DO UPDATE SET votes=party_vote_totals.votes+1`,[receipt.ballot_id,body.characterId]);
      return;
    }
  }
}

async function events(db:Db,id:string,publicOnly:boolean) {
  return (await db.query<PartyEvent>(`
    SELECT e.id,e.kind AS event,e.topic,e.game_day AS day,c.name AS organizer
    FROM party_events e JOIN characters c ON c.id=e.organizer_id
    WHERE e.party_id=$1 AND (NOT $2 OR e.kind='campaign') ORDER BY e.game_day DESC,e.id LIMIT 12`,[id,publicOnly])).rows;
}

async function state(db:Db,who:string):Promise<PartyState> {
  const {rows:[clock]}=await db.query<{day:number}>('SELECT game_days_now() AS day');
  const {rows:list}=await db.query<Omit<PartySummary,'representation'|'campaigns'>>(`
    SELECT p.id,p.name,p.color,p.logo,p.status,p.topics,p.promises,c.name AS chair,
      (SELECT count(*)::int FROM party_members WHERE party_id=p.id) AS members,
      EXISTS(SELECT 1 FROM party_applications WHERE party_id=p.id AND character_id=$1) AS "hasApplied"
    FROM parties p JOIN party_members m ON m.party_id=p.id AND m.role='chair'
    JOIN characters c ON c.id=m.character_id ORDER BY p.status,p.name`,[who]);
  const parties:PartySummary[]=[];
  for(const party of list) {
    const {rows:representation}=await db.query<PartySummary['representation'][number]>(`
      SELECT g.office_id AS office,c.name FROM government_offices g JOIN characters c ON c.id=g.character_id
      JOIN party_members m ON m.character_id=c.id WHERE m.party_id=$1 AND g.office_id=ANY($2)
      ORDER BY g.office_id`,[party.id,parliament.map(office=>office.id)]);
    parties.push({...party,representation:party.status==='active'?representation:[],campaigns:await events(db,party.id,true)});
  }
  const {adult,qualified}=await eligibility(db,who);
  const result:PartyState={eligible:adult&&qualified,adult,day:clock.day,parties,own:null};
  const own=await membership(db,who);
  if(!own) return result;
  const requests=own.role==='member'?[]:(await db.query<{id:string;name:string}>(`
    SELECT c.id,c.name FROM party_applications a JOIN characters c ON c.id=a.character_id
    WHERE a.party_id=$1 ORDER BY c.name,c.id`,[own.id])).rows;
  const {rows:nominees}=await db.query<{officeId:string;name:string}>(`
    SELECT n.office_id AS "officeId",c.name FROM party_nominees n JOIN characters c ON c.id=n.character_id
    WHERE n.party_id=$1 ORDER BY n.office_id`,[own.id]);
  const {rows:entries}=await db.query<{reason:string;amount:string;date:Date}>(`
    SELECT t.reason,e.delta_minor AS amount,t.created_at AS date FROM ledger_entries e
    JOIN ledger_transfers t ON t.id=e.transfer_id WHERE e.account_id=$1 ORDER BY t.created_at DESC,t.id LIMIT 30`,[account(own.id)]);
  const {rows:[ballot]}=await db.query<{id:string;end:number;eligible:boolean;voted:boolean}>(`
    SELECT b.id,b.ends_day AS "end",
      EXISTS(SELECT 1 FROM party_electors WHERE ballot_id=b.id AND character_id=$2) AS eligible,
      EXISTS(SELECT 1 FROM party_vote_receipts WHERE ballot_id=b.id AND voter_id=$2) AS voted
    FROM party_ballots b WHERE b.party_id=$1 AND NOT b.settled`,[own.id,who]);
  const candidates=ballot?(await db.query<{id:string;name:string}>(`
    SELECT c.id,c.name FROM party_electors e JOIN characters c ON c.id=e.character_id WHERE e.ballot_id=$1 ORDER BY c.name,c.id`,[ballot.id])).rows:[];
  const {rows:councilNominees}=await db.query<{characterId:string;districtId:string;name:string}>(`
    SELECT c.id AS "characterId",n.district_id AS "districtId",c.name
    FROM municipal_council_nominations n JOIN party_members m ON m.character_id=n.character_id
    JOIN characters c ON c.id=m.character_id WHERE m.party_id=$1 ORDER BY n.district_id,c.name`,[own.id]);
  const {rows:[latest]}=await db.query<{id:string;winner:string|null}>(`
    SELECT b.id,c.name AS winner FROM party_ballots b LEFT JOIN characters c ON c.id=b.winner_id
    WHERE b.party_id=$1 AND b.settled ORDER BY b.ends_day DESC LIMIT 1`,[own.id]);
  const latestBallot=latest?{winner:latest.winner,totals:(await db.query<{name:string;votes:number}>(`
    SELECT c.name,t.votes FROM party_vote_totals t JOIN characters c ON c.id=t.candidate_id
    WHERE t.ballot_id=$1 ORDER BY t.votes DESC,c.name`,[latest.id])).rows}:null;
  const {rows:[schedule]}=await db.query<{next:number|null}>('SELECT next_ballot_day AS next FROM parties WHERE id=$1',[own.id]);
  result.own={nextBallotDay:schedule.next,id:own.id,role:own.role,members:await members(db,own.id),requests,nominees,councilNominees,latestBallot,budget:await budget(db,own.id),
    ledger:entries.map(entry=>({reason:entry.reason,amount:Number(entry.amount),date:entry.date.toISOString()})),
    events:await events(db,own.id,false),ballot:ballot?{end:ballot.end,eligible:ballot.eligible,voted:ballot.voted,candidates}:null};
  return result;
}

const uuid={type:'string',format:'uuid'};
const flag={type:'boolean'};
const policies={type:'array',maxItems:Object.keys(partyPolicies).length,uniqueItems:true,items:{enum:Object.keys(partyPolicies)}};
const command=(kind:PartyCommand['kind'],fields:Record<string,object>={})=>({
  type:'object',additionalProperties:false,required:['kind',...Object.keys(fields)],properties:{kind:{const:kind},...fields}
});
const schema={oneOf:[
  command('create',{name:{enum:partyNames},color:{enum:partyColors},logo:{enum:partyLogos}}),
  command('apply',{partyId:uuid}),command('decide',{characterId:uuid,accept:flag}),
  command('board',{characterId:uuid,appoint:flag}),command('leave'),command('confirm'),command('found'),
  command('open_ballot'),command('program',{topics:policies,promises:policies}),
  command('nominate',{characterId:uuid,officeId:{enum:nominationOffices}}),
  command('nominate_council',{characterId:uuid,districtId:{enum:districts.map(district=>district.id)}}),
  command('event',{event:{enum:Object.keys(partyEvents)},topic:{enum:Object.keys(partyPolicies)}}),
  command('donate',{amountMinor:{type:'integer',minimum:1,maximum:partyRules.maxBudgetMinor}}),command('vote',{characterId:uuid})
]};

export function registerParties(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  async function who(request:FastifyRequest) {
    const user=await identity(request);
    return user?(await db.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id])).rows[0]?.id:null;
  }

  async function update(id:string,body?:PartyCommand) {
    return transaction(db,async client=>{
      await advancePartyElections(client);
      if(body) {
        const previous=body.kind==='leave'?await membership(client,id):undefined;
        await act(client,id,body);
        const partyId=body.kind==='apply'?body.partyId:previous?.id??(await membership(client,id))?.id;
        if(partyId) await audit(client,partyId,id,body.kind);
      }
      return state(client,id);
    });
  }

  api.get('/parties',async(request,reply)=>{
    const id=await who(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    return update(id);
  });
  api.post<{Body:PartyCommand}>('/parties/action',{schema:{body:schema}},async(request,reply)=>{
    const id=await who(request);
    if(!id) return reply.code(401).send({code:'SIGN_IN'});
    try {return await update(id,request.body);}
    catch(error) {if(error instanceof Refused) return reply.code(409).send({code:error.code});throw error;}
  });
}
