import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {ageRequirements,country,districtOfRow,districts,municipalCouncilRules,offices,partyPolicies} from '@life/game-config';
import {isOutdoor,specOf} from '@life/world-system';
import type {ElectionSchedule,NationalElectionKind,ParliamentApplication,ParliamentElectionCalendar,ParliamentElectionState,MunicipalCouncilApplication,MunicipalCouncilElectionCalendar,MunicipalCouncilElectionState,MunicipalApplication,MunicipalBallot,MunicipalCampaignPublication,MunicipalCandidacy,MunicipalElectionCalendar,MunicipalElectionState} from '@life/shared';
import {ageOf} from './age.ts';
import {Refused} from './finance.ts';
import {transaction} from './transaction.ts';

import {latestCouncilResults,latestMunicipalResults,municipalContests as contests,realDay,settleMunicipalElections,votingDuration} from './municipal-results.ts';
import {latestNationalResults,nationalKinds,nationalSeats,settleNationalElection} from './national-results.ts';
const announcementLead=7*realDay;
const campaignLead=3*realDay;

function electionSchedule(firstVoteAt:number,cycleDays:number,now:number):ElectionSchedule {
  const cycle=cycleDays*realDay;
  const elapsed=Math.max(0,Math.floor((now-firstVoteAt)/cycle));
  const currentStart=firstVoteAt+elapsed*cycle;
  const index=now>=currentStart+votingDuration?elapsed+1:elapsed;
  const starts=firstVoteAt+index*cycle;
  const announcement=starts-announcementLead;

  return {
    cycleDays,round:index+1,
    announcementAt:new Date(announcement).toISOString(),
    votingStartsAt:new Date(starts).toISOString(),
    votingEndsAt:new Date(starts+votingDuration).toISOString(),
    phase:now<announcement?'scheduled':now<starts-campaignLead?'announced':now<starts?'campaign':'voting_window',
  };
}

export function municipalElectionCalendar(firstVoteAt:number,cycleDays:number,now:number):MunicipalElectionCalendar {
  return {...electionSchedule(firstVoteAt,cycleDays,now),contests};
}

const councils=districts.map(district=>({districtId:district.id,municipality:district.municipality}));

export function municipalCouncilElectionCalendar(firstVoteAt:number,cycleDays:number,now:number):MunicipalCouncilElectionCalendar {
  return {...electionSchedule(firstVoteAt,cycleDays,now),councils,seatsPerCouncil:municipalCouncilRules.seats};
}

const parliamentSeats=offices.filter(office=>office.id.startsWith('deputy_'))
  .map(office=>({officeId:office.id,title:office.title}));
const playedProvince=country.provinces.find(province=>province.played)!;

export function parliamentElectionCalendar(firstVoteAt:number,cycleDays:number,now:number):ParliamentElectionCalendar {
  return {...electionSchedule(firstVoteAt,cycleDays,now),province:playedProvince.name,seats:parliamentSeats};
}

async function context(db:Pool|PoolClient,userId:string,kind:'municipal'|NationalElectionKind='municipal') {
  const table=kind+'_election_calendar';
  const {rows:[row]}=await db.query<{first_vote_at:Date;cycle_days:number;server_time:Date;character_id:string|null;home_hood:string|null;eligible:boolean;account_created_at:Date}>(`
    SELECT first_vote_at,cycle_days,clock_timestamp() AS server_time,c.id AS character_id,c.home_hood,u.created_at AS account_created_at,
           coalesce(${ageOf('c.')} >= $2,false) AS eligible
    FROM ${table} JOIN users u ON u.id=$1 LEFT JOIN characters c ON c.user_id=u.id
    WHERE singleton FOR SHARE OF ${table}`,[userId,ageRequirements.politicalParticipation]);
  const calendar=municipalElectionCalendar(row.first_vote_at.getTime(),row.cycle_days,row.server_time.getTime());
  const close=Date.parse(calendar.votingStartsAt)-campaignLead;
  const home=row.home_hood;
  const district=home&&isOutdoor(home)?districtOfRow(specOf[home].row):undefined;
  const canVote=row.eligible&&row.account_created_at.getTime()<Date.parse(calendar.announcementAt);
  return {
    calendar,userId,canVote,homeDistrict:district?.id??null,votingOffice:canVote&&district?`mayor_${district.id}`:null,characterId:row.character_id,eligible:row.eligible,
    applicationsCloseAt:new Date(close).toISOString(),
    applicationsOpen:calendar.phase==='announced',
  };
}

async function nominations(db:Pool|PoolClient,characterId:string|null,officeIds=contests.map(contest=>contest.officeId)) {
  if(!characterId) return [];
  const {rows}=await db.query<{office_id:string;party_id:string}>(`
    SELECT n.office_id,n.party_id FROM party_nominees n
    JOIN party_members m ON m.character_id=n.character_id AND m.party_id=n.party_id
    JOIN parties p ON p.id=n.party_id AND p.status='active'
    WHERE n.character_id=$1 AND n.office_id=ANY($2) FOR SHARE OF n,m,p`,
  [characterId,officeIds]);
  return rows;
}

const campaignTypes=[
  {kind:'municipal',candidacies:'municipal_candidacies',events:'municipal_campaign_events'},
  {kind:'parliament',candidacies:'parliament_candidacies',events:'parliament_campaign_events'},
  {kind:'presidency',candidacies:'presidency_candidacies',events:'presidency_campaign_events'},
  {kind:'council',candidacies:'municipal_council_candidacies',events:'municipal_council_campaign_events'},
] as const;

async function candidateCampaigns(db:Pool|PoolClient,current:Awaited<ReturnType<typeof context>>,type:typeof campaignTypes[number]) {
  const areaColumn=type.kind==='council'?'district_id':'office_id';
  const showCampaign=current.calendar.phase==='campaign'||current.calendar.phase==='voting_window';
  const {rows}=await db.query<Omit<MunicipalCandidacy,'campaign'|'candidateId'>&{
    character_id:string;topics:string[];promises:string[];may_publish:boolean;
  }>(`
    SELECT m.${areaColumn} AS "officeId",m.character_id,c.name,p.name AS "partyName",p.topics,p.promises,
           (p.status='active' AND EXISTS(SELECT 1 FROM party_members pm
            WHERE pm.character_id=m.character_id AND pm.party_id=m.party_id)) AS may_publish
    FROM ${type.candidacies} m JOIN characters c ON c.id=m.character_id JOIN parties p ON p.id=m.party_id
    WHERE m.election_at=$1 ORDER BY m.${areaColumn},p.name,c.name`,[current.calendar.votingStartsAt]);
  const {rows:events}=showCampaign?await db.query<{character_id:string;topic:string;published_at:Date}>(`
    SELECT character_id,topic,published_at FROM ${type.events} WHERE election_at=$1 ORDER BY published_at,topic`,
    [current.calendar.votingStartsAt]):{rows:[]};
  const mine=rows.find(row=>row.character_id===current.characterId);
  const published=events.filter(event=>event.character_id===current.characterId).map(event=>event.topic);
  return {
    myCandidacy:mine?.officeId??null,
    myCampaignTopics:current.eligible&&mine?.may_publish&&current.calendar.phase==='campaign'
      ?mine.topics.filter(topic=>!published.includes(topic)):[],
    candidates:rows.map((row):MunicipalCandidacy=>({
      candidateId:row.character_id,officeId:row.officeId,name:row.name,partyName:row.partyName,
      campaign:showCampaign?{
        topics:row.topics,promises:row.promises,
        events:events.filter(event=>event.character_id===row.character_id).map(event=>({
          topic:event.topic,publishedAt:event.published_at.toISOString(),
        })),
      }:null,
    })),
  };
}

async function state(db:Pool|PoolClient,current:Awaited<ReturnType<typeof context>>):Promise<MunicipalElectionState> {
  const {candidates,myCandidacy,myCampaignTopics}=await candidateCampaigns(db,current,campaignTypes[0]);
  const hasVoted=current.votingOffice!==null&&Boolean((await db.query(
    'SELECT 1 FROM municipal_vote_receipts WHERE election_at=$1 AND user_id=$2',
    [current.calendar.votingStartsAt,current.userId]
  )).rowCount);
  const own=current.eligible&&!myCandidacy?await nominations(db,current.characterId):[];
  return {
    ...current.calendar,applicationsOpen:current.applicationsOpen,applicationsCloseAt:current.applicationsCloseAt,
    myCandidacy,myNominations:own.map(row=>row.office_id),myCampaignTopics,candidacies:candidates,
    myVotingOffice:current.votingOffice,hasVoted,latestResults:await latestMunicipalResults(db),
  };
}

const ballotTypes=[
  {path:'/elections/municipal/vote',candidacies:'municipal_candidacies',areaColumn:'office_id',
    receipts:'municipal_vote_receipts',totals:'municipal_vote_totals',council:false},
  {path:'/elections/municipal/council/vote',candidacies:'municipal_council_candidacies',areaColumn:'district_id',
    receipts:'municipal_council_vote_receipts',totals:'municipal_council_vote_totals',council:true},
  ...nationalKinds.map(kind=>({path:`/elections/${kind}/vote`,candidacies:`${kind}_candidacies`,
    areaColumn:null,receipts:`${kind}_vote_receipts`,totals:`${kind}_vote_totals`,council:false,national:kind})),
] as const;

async function councilNomination(db:Pool|PoolClient,characterId:string|null) {
  if(!characterId) return undefined;
  const {rows:[row]}=await db.query<{district_id:string;party_id:string}>(`
    SELECT n.district_id,m.party_id FROM municipal_council_nominations n
    JOIN party_members m ON m.character_id=n.character_id
    JOIN parties p ON p.id=m.party_id AND p.status='active'
    WHERE n.character_id=$1 FOR SHARE OF n,m,p`,[characterId]);
  return row;
}

async function councilState(db:Pool|PoolClient,current:Awaited<ReturnType<typeof context>>):Promise<MunicipalCouncilElectionState> {
  const {contests:_contests,...schedule}=current.calendar;
  const campaign=await candidateCampaigns(db,current,campaignTypes[3]);
  const myVotingDistrict=current.canVote?current.homeDistrict:null;
  const hasVoted=Boolean(myVotingDistrict&&(await db.query(
    'SELECT 1 FROM municipal_council_vote_receipts WHERE election_at=$1 AND user_id=$2',
    [schedule.votingStartsAt,current.userId]
  )).rowCount);
  const nominated=current.eligible&&!campaign.myCandidacy?await councilNomination(db,current.characterId):undefined;
  return {
    ...schedule,councils,seatsPerCouncil:municipalCouncilRules.seats,applicationsCloseAt:current.applicationsCloseAt,
    myVotingDistrict,hasVoted,latestResults:await latestCouncilResults(db),
    candidates:campaign.candidates.map(({officeId,...candidate})=>({...candidate,districtId:officeId})),
    myCampaignTopics:campaign.myCampaignTopics,
    myNomination:nominated?.district_id===current.homeDistrict?nominated.district_id:null,
    myCandidacy:campaign.myCandidacy,
  };
}

async function nationalState(db:Pool|PoolClient,current:Awaited<ReturnType<typeof context>>,kind:NationalElectionKind):Promise<ParliamentElectionState> {
  const {contests:_contests,...schedule}=current.calendar;
  const campaign=await candidateCampaigns(db,current,kind==='parliament'?campaignTypes[1]:campaignTypes[2]);
  const seats=nationalSeats[kind].map(seat=>({officeId:seat.id,title:seat.title}));
  const own=current.eligible&&!campaign.myCandidacy?await nominations(db,current.characterId,seats.map(seat=>seat.officeId)):[];
  const hasVoted=current.eligible&&Boolean((await db.query(
    `SELECT 1 FROM ${kind}_vote_receipts WHERE election_at=$1 AND user_id=$2`,[schedule.votingStartsAt,current.userId]
  )).rowCount);
  return {
    ...schedule,province:kind==='parliament'?playedProvince.name:country.name,seats,canVote:current.canVote,hasVoted,
    latestResults:await latestNationalResults(db,kind),applicationsCloseAt:current.applicationsCloseAt,
    applicationsOpen:current.applicationsOpen,...campaign,myNominations:own.map(item=>item.office_id),
  };
}

const nationalApplicationSchema=(kind:NationalElectionKind)=>({type:'object',additionalProperties:false,required:['officeId','votingStartsAt'],properties:{
  officeId:{enum:nationalSeats[kind].map(seat=>seat.id)},votingStartsAt:{type:'string',format:'date-time'},
}});

const councilApplicationSchema={type:'object',additionalProperties:false,required:['districtId','votingStartsAt'],properties:{
  districtId:{enum:councils.map(council=>council.districtId)},votingStartsAt:{type:'string',format:'date-time'},
}};

const applicationSchema={type:'object',additionalProperties:false,required:['officeId','votingStartsAt'],properties:{
  officeId:{enum:contests.map(contest=>contest.officeId)},votingStartsAt:{type:'string',format:'date-time'},
}};

const campaignSchema={type:'object',additionalProperties:false,required:['topic','votingStartsAt'],properties:{
  topic:{enum:Object.keys(partyPolicies)},votingStartsAt:{type:'string',format:'date-time'},
}};

const ballotSchema={type:'object',additionalProperties:false,required:['candidateId','votingStartsAt'],properties:{
  candidateId:{type:'string',format:'uuid'},votingStartsAt:{type:'string',format:'date-time'},
}};

export function registerElections(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  for(const kind of nationalKinds) {
  api.get(`/elections/${kind}`,async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    await settleNationalElection(db,kind);
    return nationalState(db,await context(db,user.id,kind),kind);
  });

  api.post<{Body:ParliamentApplication}>(`/elections/${kind}/apply`,{schema:{body:nationalApplicationSchema(kind)}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    try {
      return await transaction(db,async client=>{
        const current=await context(client,user.id,kind);
        if(!current.applicationsOpen||request.body.votingStartsAt!==current.calendar.votingStartsAt)
          throw new Refused('CANDIDACY_CLOSED');
        if(!current.characterId||!current.eligible) throw new Refused('CANDIDACY_INELIGIBLE');
        const nomination=(await nominations(client,current.characterId,nationalSeats[kind].map(seat=>seat.id)))
          .find(row=>row.office_id===request.body.officeId);
        if(!nomination) throw new Refused('CANDIDACY_NOT_NOMINATED');
        if(kind==='presidency') {   // V2 karar 28: at most 2 terms in a row
          const {rows:last}=await client.query<{winner_id:string|null}>('SELECT winner_id FROM presidency_election_results ORDER BY election_at DESC LIMIT 2');
          if(last.length===2&&last.every(row=>row.winner_id===current.characterId)) throw new Refused('CANDIDACY_TERM_LIMIT');
        }
        const added=await client.query(`
          INSERT INTO ${kind}_candidacies(election_at,office_id,character_id,party_id)
          SELECT $1::timestamptz,$2,$3::uuid,$4::uuid WHERE clock_timestamp() < $5::timestamptz ON CONFLICT DO NOTHING`,
        [current.calendar.votingStartsAt,request.body.officeId,current.characterId,nomination.party_id,current.applicationsCloseAt]);
        if(!added.rowCount) {
          const {rows:[timing]}=await client.query<{closed:boolean}>('SELECT clock_timestamp() >= $1::timestamptz AS closed',[current.applicationsCloseAt]);
          throw new Refused(timing.closed?'CANDIDACY_CLOSED':'CANDIDACY_EXISTS');
        }
        return nationalState(client,current,kind);
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });

  }

  api.get('/elections/municipal/council',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    await settleMunicipalElections(db);
    return councilState(db,await context(db,user.id));
  });

  api.post<{Body:MunicipalCouncilApplication}>('/elections/municipal/council/apply',{schema:{body:councilApplicationSchema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    try {
      return await transaction(db,async client=>{
        const current=await context(client,user.id);
        if(!current.applicationsOpen||request.body.votingStartsAt!==current.calendar.votingStartsAt)
          throw new Refused('CANDIDACY_CLOSED');
        if(!current.characterId||!current.eligible) throw new Refused('CANDIDACY_INELIGIBLE');
        if(current.homeDistrict!==request.body.districtId) throw new Refused('COUNCIL_WRONG_DISTRICT');
        const nomination=await councilNomination(client,current.characterId);
        if(nomination?.district_id!==request.body.districtId) throw new Refused('CANDIDACY_NOT_NOMINATED');
        const added=await client.query(`
          INSERT INTO municipal_council_candidacies(election_at,character_id,district_id,party_id)
          SELECT $1::timestamptz,$2::uuid,$3,$4::uuid WHERE clock_timestamp() < $5::timestamptz
          ON CONFLICT DO NOTHING`,
        [current.calendar.votingStartsAt,current.characterId,nomination.district_id,nomination.party_id,current.applicationsCloseAt]);
        if(!added.rowCount) {
          const {rows:[timing]}=await client.query<{closed:boolean}>('SELECT clock_timestamp() >= $1::timestamptz AS closed',[current.applicationsCloseAt]);
          throw new Refused(timing.closed?'CANDIDACY_CLOSED':'CANDIDACY_EXISTS');
        }
        return councilState(client,current);
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });

  api.get('/elections/municipal',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    await settleMunicipalElections(db);
    return state(db,await context(db,user.id));
  });

  api.post<{Body:MunicipalApplication}>('/elections/municipal/apply',{schema:{body:applicationSchema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    try {
      return await transaction(db,async client=>{
        const current=await context(client,user.id);
        if(!current.applicationsOpen||request.body.votingStartsAt!==current.calendar.votingStartsAt) throw new Refused('CANDIDACY_CLOSED');
        if(!current.characterId||!current.eligible) throw new Refused('CANDIDACY_INELIGIBLE');
        const nomination=(await nominations(client,current.characterId)).find(row=>row.office_id===request.body.officeId);
        if(!nomination) throw new Refused('CANDIDACY_NOT_NOMINATED');
        const added=await client.query(`
          INSERT INTO municipal_candidacies(election_at,office_id,character_id,party_id)
          SELECT $1::timestamptz,$2,$3::uuid,$4::uuid WHERE clock_timestamp() < $5::timestamptz ON CONFLICT DO NOTHING`,
        [current.calendar.votingStartsAt,request.body.officeId,current.characterId,nomination.party_id,current.applicationsCloseAt]);
        if(!added.rowCount) {
          const {rows:[timing]}=await client.query<{closed:boolean}>('SELECT clock_timestamp() >= $1::timestamptz AS closed',[current.applicationsCloseAt]);
          throw new Refused(timing.closed?'CANDIDACY_CLOSED':'CANDIDACY_EXISTS');
        }
        return state(client,current);
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });

  for(const type of campaignTypes) api.post<{Body:MunicipalCampaignPublication}>(`/elections/${type.kind==='council'?'municipal/council':type.kind}/campaign`,{schema:{body:campaignSchema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    try {
      return await transaction(db,async client=>{
        const current=await context(client,user.id,type.kind==='council'?'municipal':type.kind);
        if(current.calendar.phase!=='campaign'||request.body.votingStartsAt!==current.calendar.votingStartsAt)
          throw new Refused('CAMPAIGN_CLOSED');
        if(!current.characterId||!current.eligible) throw new Refused('CAMPAIGN_NOT_CANDIDATE');
        const {rows:[candidate]}=await client.query<{topics:string[]}>(`
          SELECT p.topics FROM ${type.candidacies} c JOIN parties p ON p.id=c.party_id AND p.status='active'
          JOIN party_members m ON m.character_id=c.character_id AND m.party_id=c.party_id
          WHERE c.election_at=$1 AND c.character_id=$2 FOR SHARE OF c,p,m`,
        [current.calendar.votingStartsAt,current.characterId]);
        if(!candidate) throw new Refused('CAMPAIGN_NOT_CANDIDATE');
        if(!candidate.topics.includes(request.body.topic)) throw new Refused('CAMPAIGN_UNKNOWN_TOPIC');
        const {rowCount}=await client.query(`
          INSERT INTO ${type.events}(election_at,character_id,topic)
          SELECT $1::timestamptz,$2::uuid,$3 WHERE clock_timestamp() < $1::timestamptz ON CONFLICT DO NOTHING`,
        [current.calendar.votingStartsAt,current.characterId,request.body.topic]);
        if(!rowCount) {
          const {rows:[timing]}=await client.query<{closed:boolean}>('SELECT clock_timestamp() >= $1::timestamptz AS closed',[current.calendar.votingStartsAt]);
          throw new Refused(timing.closed?'CAMPAIGN_CLOSED':'CAMPAIGN_ALREADY_PUBLISHED');
        }
        return type.kind==='municipal'?state(client,current):type.kind==='council'?councilState(client,current):nationalState(client,current,type.kind);
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });


  let voteMinute=-1;
  const voteAttempts=new Map<string,number>();
  for(const type of ballotTypes) api.post<{Body:MunicipalBallot}>(type.path,{schema:{body:ballotSchema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    const minute=Math.floor(Date.now()/60_000);
    if(minute!==voteMinute) {
      voteAttempts.clear();
      voteMinute=minute;
    }
    const limitKey=type.path+user.id;
    const attempts=voteAttempts.get(limitKey)??0;
    if(attempts>=12) return reply.code(429).send({code:'ELECTION_RATE_LIMIT'});
    voteAttempts.set(limitKey,attempts+1);
    try {
      await transaction(db,async client=>{
        const national='national' in type?type.national:undefined;
        const {calendar,votingOffice,homeDistrict,canVote}=await context(client,user.id,national);
        const area=type.council?(canVote?homeDistrict:null):votingOffice;
        if(calendar.phase!=='voting_window'||request.body.votingStartsAt!==calendar.votingStartsAt)
          throw new Refused('MUNICIPAL_VOTE_CLOSED');
        if(!canVote||!national&&!area) throw new Refused('MUNICIPAL_VOTE_INELIGIBLE');
        const candidate=await client.query(`
          SELECT 1 FROM ${type.candidacies}
          WHERE election_at=$1 AND character_id=$2 ${type.areaColumn?`AND ${type.areaColumn}=$3`: ''} FOR SHARE`,
        type.areaColumn?[calendar.votingStartsAt,request.body.candidateId,area]:[calendar.votingStartsAt,request.body.candidateId]);
        if(!candidate.rowCount) throw new Refused('MUNICIPAL_VOTE_UNKNOWN_CANDIDATE');
        const receipt=await client.query(`
          INSERT INTO ${type.receipts}(election_at,user_id)
          SELECT $1::timestamptz,$2::uuid WHERE clock_timestamp() < $3::timestamptz
          ON CONFLICT DO NOTHING`,[calendar.votingStartsAt,user.id,calendar.votingEndsAt]);
        if(!receipt.rowCount) {
          const {rows:[timing]}=await client.query<{closed:boolean}>('SELECT clock_timestamp() >= $1::timestamptz AS closed',[calendar.votingEndsAt]);
          throw new Refused(timing.closed?'MUNICIPAL_VOTE_CLOSED':'MUNICIPAL_VOTE_DUPLICATE');
        }
        await client.query(`
          INSERT INTO ${type.totals}(election_at,candidate_id,votes) VALUES ($1,$2,1)
          ON CONFLICT(election_at,candidate_id) DO UPDATE SET votes=${type.totals}.votes+1`,
        [calendar.votingStartsAt,request.body.candidateId]);
      });
      return {hasVoted:true};
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });

}
