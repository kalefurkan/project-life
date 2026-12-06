import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {ageRequirements,districts} from '@life/game-config';
import type {MunicipalApplication,MunicipalCandidacy,MunicipalElectionCalendar,MunicipalElectionState} from '@life/shared';
import {ageOf} from './age.ts';
import {Refused} from './finance.ts';
import {transaction} from './transaction.ts';

const realDay=24*60*60*1000;
const announcementLead=7*realDay;
const campaignLead=3*realDay;
const votingDuration=2*realDay;
const contests=districts.map(district=>({officeId:`mayor_${district.id}`,municipality:district.municipality}));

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
    phase:now<announcement?'scheduled':now<starts?'announced':'voting_window',
  };
}

async function context(db:Pool|PoolClient,userId:string) {
  const {rows:[row]}=await db.query<{first_vote_at:Date;cycle_days:number;server_time:Date;character_id:string|null;eligible:boolean}>(`
    SELECT first_vote_at,cycle_days,clock_timestamp() AS server_time,c.id AS character_id,
           coalesce(${ageOf('c.')} >= $2,false) AS eligible
    FROM municipal_election_calendar LEFT JOIN characters c ON c.user_id=$1
    WHERE singleton FOR SHARE OF municipal_election_calendar`,[userId,ageRequirements.politicalParticipation]);
  const calendar=municipalElectionCalendar(row.first_vote_at.getTime(),row.cycle_days,row.server_time.getTime());
  const close=Date.parse(calendar.votingStartsAt)-campaignLead;
  return {
    calendar,characterId:row.character_id,eligible:row.eligible,
    applicationsCloseAt:new Date(close).toISOString(),
    applicationsOpen:calendar.phase==='announced'&&row.server_time.getTime()<close,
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
  const {rows}=await db.query<MunicipalCandidacy&{character_id:string}>(`
    SELECT m.office_id AS "officeId",m.character_id,c.name,p.name AS "partyName"
    FROM municipal_candidacies m JOIN characters c ON c.id=m.character_id JOIN parties p ON p.id=m.party_id
    WHERE m.election_at=$1 ORDER BY m.office_id,p.name,c.name`,[current.calendar.votingStartsAt]);
  const myCandidacy=rows.find(row=>row.character_id===current.characterId)?.officeId??null;
  const own=current.eligible&&!myCandidacy?await nominations(db,current.characterId):[];
  return {
    ...current.calendar,applicationsOpen:current.applicationsOpen,applicationsCloseAt:current.applicationsCloseAt,
    myCandidacy,myNominations:own.map(row=>row.office_id),
    candidacies:rows.map(({officeId,name,partyName})=>({officeId,name,partyName})),
  };
}

const applicationSchema={type:'object',additionalProperties:false,required:['officeId','votingStartsAt'],properties:{
  officeId:{enum:contests.map(contest=>contest.officeId)},votingStartsAt:{type:'string',format:'date-time'},
}};

export function registerElections(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  api.get('/elections/municipal',async(request,reply)=>{
    const user=await identity(request);
    if(!user) return reply.code(401).send({code:'SIGN_IN'});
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
}
