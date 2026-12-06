import type {Pool,PoolClient} from 'pg';
import {districts} from '@life/game-config';
import type {MunicipalElectionResults} from '@life/shared';
import {transaction} from './transaction.ts';

export const realDay=24*60*60*1000;
export const votingDuration=2*realDay;
export const municipalContests=districts.map(district=>({officeId:`mayor_${district.id}`,municipality:district.municipality}));
const officeIds=municipalContests.map(contest=>contest.officeId);
type ContestResult=MunicipalElectionResults['contests'][number];
type Count={office_id:string;id:string;name:string;partyName:string;votes:number};

export function municipalOutcome(votes:number[]) {
  const max=Math.max(0,...votes);
  if(max===0) return {status:'no_votes',winnerIndex:-1} as const;
  const first=votes.indexOf(max);
  if(first!==votes.lastIndexOf(max)) return {status:'tie',winnerIndex:-1} as const;
  return {status:'elected',winnerIndex:first} as const;
}

async function publishRound(client:PoolClient,starts:Date,ends:Date,termEnds:Date) {
  const {rows}=await client.query<Count>(`
    SELECT a.office_id,a.character_id AS id,c.name,p.name AS "partyName",coalesce(t.votes,0) AS votes
    FROM municipal_candidacies a JOIN characters c ON c.id=a.character_id JOIN parties p ON p.id=a.party_id
    LEFT JOIN municipal_vote_totals t ON t.election_at=a.election_at AND t.candidate_id=a.character_id
    WHERE a.election_at=$1 ORDER BY a.office_id,votes DESC,c.name,p.name`,[starts]);
  const {rows:[receipt]}=await client.query<{total:string}>(
    'SELECT count(*) AS total FROM municipal_vote_receipts WHERE election_at=$1',[starts]);
  if(rows.reduce((total,row)=>total+row.votes,0)!==Number(receipt.total)) throw new Error('Municipal election tally mismatch');

  const winners:{office:string;id:string}[]=[];
  for(const office of officeIds) {
    const ranking=rows.filter(row=>row.office_id===office);
    const {status,winnerIndex}=municipalOutcome(ranking.map(row=>row.votes));
    const winner=ranking[winnerIndex];
    if(winner) winners.push({office,id:winner.id});
    const candidates=ranking.map((row,index)=>({
      name:row.name,partyName:row.partyName,votes:row.votes,winner:index===winnerIndex,
    }));
    await client.query(`
      INSERT INTO municipal_election_results(election_at,office_id,term_ends_at,status,winner_id,candidates)
      VALUES($1,$2,$3,$4,$5,$6)`,[starts,office,termEnds,status,winner?.id??null,JSON.stringify(candidates)]);
  }

  // A winner leaves any other office. Unfilled seats use the existing NPC fallback.
  await client.query('DELETE FROM government_offices WHERE office_id=ANY($1) OR character_id=ANY($2::uuid[])',
    [officeIds,winners.map(winner=>winner.id)]);
  for(const winner of winners) {
    await client.query('INSERT INTO government_offices(office_id,character_id,appointed_at) VALUES ($1,$2,$3)',
      [winner.office,winner.id,ends]);
  }
}

export async function settleMunicipalElections(db:Pool) {
  await transaction(db,async client=>{
    // Vote transactions hold a shared lock on this row until vote and receipt commit.
    const {rows:[clock]}=await client.query<{first_vote_at:Date;cycle_days:number;now:Date}>(`
      SELECT first_vote_at,cycle_days,clock_timestamp() AS now
      FROM municipal_election_calendar WHERE singleton FOR UPDATE`);
    const first=clock.first_vote_at.getTime();
    const cycle=clock.cycle_days*realDay;
    const latestClosed=Math.floor((clock.now.getTime()-first-votingDuration)/cycle);
    if(latestClosed<0) return;
    const {rows:[last]}=await client.query<{election_at:Date|null}>(
      'SELECT max(election_at) AS election_at FROM municipal_election_results');
    const next=last.election_at?Math.max(0,Math.floor((last.election_at.getTime()-first)/cycle)+1):0;
    if(next>latestClosed) return;

    await client.query('LOCK TABLE government_offices IN SHARE ROW EXCLUSIVE MODE');
    for(let index=next;index<=latestClosed;index++) {
      const starts=first+index*cycle;
      await publishRound(client,new Date(starts),new Date(starts+votingDuration),new Date(starts+votingDuration+cycle));
    }
  });
}

export async function latestMunicipalResults(db:Pool|PoolClient):Promise<MunicipalElectionResults|null> {
  const {rows}=await db.query<ContestResult&{election_at:Date;term_ends_at:Date;published_at:Date}>(`
    SELECT office_id AS "officeId",status,candidates,election_at,term_ends_at,published_at
    FROM municipal_election_results WHERE election_at=(SELECT max(election_at) FROM municipal_election_results)
    ORDER BY office_id`);
  const first=rows[0];
  return first?{
    votingStartsAt:first.election_at.toISOString(),termEndsAt:first.term_ends_at.toISOString(),
    publishedAt:first.published_at.toISOString(),
    contests:rows.map(({officeId,status,candidates})=>({officeId,status,candidates})),
  }:null;
}
