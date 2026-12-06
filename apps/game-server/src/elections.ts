import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {ageRequirements,districtOfRow,partyPolicies} from '@life/game-config';
import {isOutdoor,specOf} from '@life/world-system';
import type {MunicipalApplication,MunicipalBallot,MunicipalCampaignPublication,MunicipalCandidacy,MunicipalElectionCalendar,MunicipalElectionState} from '@life/shared';
import {ageOf} from './age.ts';
import {Refused} from './finance.ts';
import {transaction} from './transaction.ts';

import {latestMunicipalResults,municipalContests as contests,realDay,settleMunicipalElections,votingDuration} from './municipal-results.ts';
const announcementLead=7*realDay;
const campaignLead=3*realDay;

export function municipalElectionCalendar(firstVoteAt:number,cycleDays:number,now:number):MunicipalElectionCalendar {
  const cycle=cycleDays*realDay;
  const elapsed=Math.max(0,Math.floor((now-firstVoteAt)/cycle));
  const currentStart=firstVoteAt+elapsed*cycle;
  const index=now>=currentStart+votingDuration?elapsed+1:elapsed;
  const starts=firstVoteAt+index*cycle;
  const announcement=starts-announcementLead;

  return {
    cycleDays,round:index+1,contests,
    announcementAt:new Date(announcement).toISOString(),
    votingStartsAt:new Date(starts).toISOString(),
    votingEndsAt:new Date(starts+votingDuration).toISOString(),
    phase:now<announcement?'scheduled':now<starts-campaignLead?'announced':now<starts?'campaign':'voting_window',
  };
}

async function context(db:Pool|PoolClient,userId:string) {
  const {rows:[row]}=await db.query<{first_vote_at:Date;cycle_days:number;server_time:Date;character_id:string|null;home_hood:string|null;eligible:boolean}>(`
    SELECT first_vote_at,cycle_days,clock_timestamp() AS server_time,c.id AS character_id,c.home_hood,
           coalesce(${ageOf('c.')} >= $2,false) AS eligible
    FROM municipal_election_calendar LEFT JOIN characters c ON c.user_id=$1
    WHERE singleton FOR SHARE OF municipal_election_calendar`,[userId,ageRequirements.politicalParticipation]);
  const calendar=municipalElectionCalendar(row.first_vote_at.getTime(),row.cycle_days,row.server_time.getTime());
  const close=Date.parse(calendar.votingStartsAt)-campaignLead;
  const home=row.home_hood;
  const district=home&&isOutdoor(home)?districtOfRow(specOf[home].row):undefined;
  return {
    calendar,userId,votingOffice:row.eligible&&district?`mayor_${district.id}`:null,characterId:row.character_id,eligible:row.eligible,
    applicationsCloseAt:new Date(close).toISOString(),
    applicationsOpen:calendar.phase==='announced',
  };
}

async function nominations(db:Pool|PoolClient,characterId:string|null) {
  if(!characterId) return [];
  const {rows}=await db.query<{office_id:string;party_id:string}>(`
    SELECT n.office_id,n.party_id FROM party_nominees n
    JOIN party_members m ON m.character_id=n.character_id AND m.party_id=n.party_id
    JOIN parties p ON p.id=n.party_id AND p.status='active'
    WHERE n.character_id=$1 AND n.office_id=ANY($2) FOR SHARE OF n,m,p`,
  [characterId,contests.map(contest=>contest.officeId)]);
  return rows;
}

async function state(db:Pool|PoolClient,current:Awaited<ReturnType<typeof context>>):Promise<MunicipalElectionState> {
  const showCampaign=current.calendar.phase==='campaign'||current.calendar.phase==='voting_window';
  const {rows}=await db.query<Omit<MunicipalCandidacy,'campaign'|'candidateId'>&{
    character_id:string;topics:string[];promises:string[];may_publish:boolean;
  }>(`
    SELECT m.office_id AS "officeId",m.character_id,c.name,p.name AS "partyName",p.topics,p.promises,
           (p.status='active' AND EXISTS(SELECT 1 FROM party_members pm
            WHERE pm.character_id=m.character_id AND pm.party_id=m.party_id)) AS may_publish
    FROM municipal_candidacies m JOIN characters c ON c.id=m.character_id JOIN parties p ON p.id=m.party_id
    WHERE m.election_at=$1 ORDER BY m.office_id,p.name,c.name`,[current.calendar.votingStartsAt]);
  const {rows:events}=showCampaign?await db.query<{character_id:string;topic:string;published_at:Date}>(`
    SELECT character_id,topic,published_at FROM municipal_campaign_events
    WHERE election_at=$1 ORDER BY published_at,topic`,[current.calendar.votingStartsAt]):{rows:[]};
  const hasVoted=current.votingOffice!==null&&Boolean((await db.query(
    'SELECT 1 FROM municipal_vote_receipts WHERE election_at=$1 AND user_id=$2',
    [current.calendar.votingStartsAt,current.userId]
  )).rowCount);
  const mine=rows.find(row=>row.character_id===current.characterId);
  const own=current.eligible&&!mine?await nominations(db,current.characterId):[];
  const published=events.filter(event=>event.character_id===current.characterId).map(event=>event.topic);
  return {
    ...current.calendar,applicationsOpen:current.applicationsOpen,applicationsCloseAt:current.applicationsCloseAt,
    myCandidacy:mine?.officeId??null,myNominations:own.map(row=>row.office_id),
    myCampaignTopics:current.eligible&&mine?.may_publish&&current.calendar.phase==='campaign'
      ?mine.topics.filter(topic=>!published.includes(topic)):[],
    myVotingOffice:current.votingOffice,hasVoted,latestResults:await latestMunicipalResults(db),
    candidacies:rows.map(row=>({
      candidateId:row.character_id,
      officeId:row.officeId,name:row.name,partyName:row.partyName,
      campaign:showCampaign?{
        topics:row.topics,promises:row.promises,
        events:events.filter(event=>event.character_id===row.character_id).map(event=>({
          topic:event.topic,publishedAt:event.published_at.toISOString(),
        })),
      }:null,
    })),
  };
}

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

  api.post<{Body:MunicipalCampaignPublication}>('/elections/municipal/campaign',{schema:{body:campaignSchema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    try {
      return await transaction(db,async client=>{
        const current=await context(client,user.id);
        if(current.calendar.phase!=='campaign'||request.body.votingStartsAt!==current.calendar.votingStartsAt)
          throw new Refused('CAMPAIGN_CLOSED');
        if(!current.characterId||!current.eligible) throw new Refused('CAMPAIGN_NOT_CANDIDATE');
        const {rows:[candidate]}=await client.query<{topics:string[]}>(`
          SELECT p.topics FROM municipal_candidacies c JOIN parties p ON p.id=c.party_id AND p.status='active'
          JOIN party_members m ON m.character_id=c.character_id AND m.party_id=c.party_id
          WHERE c.election_at=$1 AND c.character_id=$2 FOR SHARE OF c,p,m`,
        [current.calendar.votingStartsAt,current.characterId]);
        if(!candidate) throw new Refused('CAMPAIGN_NOT_CANDIDATE');
        if(!candidate.topics.includes(request.body.topic)) throw new Refused('CAMPAIGN_UNKNOWN_TOPIC');
        const {rowCount}=await client.query(`
          INSERT INTO municipal_campaign_events(election_at,character_id,topic)
          SELECT $1::timestamptz,$2::uuid,$3 WHERE clock_timestamp() < $1::timestamptz ON CONFLICT DO NOTHING`,
        [current.calendar.votingStartsAt,current.characterId,request.body.topic]);
        if(!rowCount) {
          const {rows:[timing]}=await client.query<{closed:boolean}>('SELECT clock_timestamp() >= $1::timestamptz AS closed',[current.calendar.votingStartsAt]);
          throw new Refused(timing.closed?'CAMPAIGN_CLOSED':'CAMPAIGN_ALREADY_PUBLISHED');
        }
        return state(client,current);
      });
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });


  api.post<{Body:MunicipalBallot}>('/elections/municipal/vote',{schema:{body:ballotSchema}},async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
    try {
      await transaction(db,async client=>{
        const {calendar,votingOffice}=await context(client,user.id);
        if(calendar.phase!=='voting_window'||request.body.votingStartsAt!==calendar.votingStartsAt)
          throw new Refused('MUNICIPAL_VOTE_CLOSED');
        if(!votingOffice) throw new Refused('MUNICIPAL_VOTE_INELIGIBLE');
        const candidate=await client.query(`
          SELECT 1 FROM municipal_candidacies
          WHERE election_at=$1 AND character_id=$2 AND office_id=$3 FOR SHARE`,
        [calendar.votingStartsAt,request.body.candidateId,votingOffice]);
        if(!candidate.rowCount) throw new Refused('MUNICIPAL_VOTE_UNKNOWN_CANDIDATE');
        const receipt=await client.query(`
          INSERT INTO municipal_vote_receipts(election_at,user_id)
          SELECT $1::timestamptz,$2::uuid WHERE clock_timestamp() < $3::timestamptz
          ON CONFLICT DO NOTHING`,[calendar.votingStartsAt,user.id,calendar.votingEndsAt]);
        if(!receipt.rowCount) {
          const {rows:[timing]}=await client.query<{closed:boolean}>('SELECT clock_timestamp() >= $1::timestamptz AS closed',[calendar.votingEndsAt]);
          throw new Refused(timing.closed?'MUNICIPAL_VOTE_CLOSED':'MUNICIPAL_VOTE_DUPLICATE');
        }
        await client.query(`
          INSERT INTO municipal_vote_totals(election_at,candidate_id,votes) VALUES ($1,$2,1)
          ON CONFLICT(election_at,candidate_id) DO UPDATE SET votes=municipal_vote_totals.votes+1`,
        [calendar.votingStartsAt,request.body.candidateId]);
      });
      return {hasVoted:true};
    } catch(error) {
      if(error instanceof Refused) return reply.code(409).send({code:error.code});
      throw error;
    }
  });

}
