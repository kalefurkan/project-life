import type {Pool,PoolClient} from 'pg';
import {offices} from '@life/game-config';
import type {MunicipalElectionResults,NationalElectionKind} from '@life/shared';
import {municipalOutcome,realDay,votingDuration} from './municipal-results.ts';
import {assignElectedSeats} from './elected-offices.ts';
import {transaction} from './transaction.ts';

export const nationalKinds=['parliament','presidency'] as const;
export const nationalSeats={
  parliament:offices.filter(office=>office.id.startsWith('deputy_')),
  presidency:offices.filter(office=>office.id==='president'),
};

export async function settleNationalElection(db:Pool,kind:NationalElectionKind) {
  await transaction(db,async client=>{
    const {rows:[clock]}=await client.query<{first:Date;days:number;now:Date}>(`
      SELECT first_vote_at AS first,cycle_days AS days,clock_timestamp() AS now
      FROM ${kind}_election_calendar WHERE singleton FOR UPDATE`);
    const first=clock.first.getTime(), cycle=clock.days*realDay;
    const closed=Math.floor((clock.now.getTime()-first-votingDuration)/cycle);
    if(closed<0) return;
    const {rows:[previous]}=await client.query<{last:Date|null}>(`SELECT max(election_at) AS last FROM ${kind}_election_results`);
    const next=previous.last?Math.max(0,Math.floor((previous.last.getTime()-first)/cycle)+1):0;
    if(next>closed) return;
    await client.query('LOCK TABLE government_offices IN SHARE ROW EXCLUSIVE MODE');
    const seats=nationalSeats[kind];
    for(let index=next;index<=closed;index++) {
      const start=new Date(first+index*cycle);
      const end=new Date(start.getTime()+votingDuration);
      const termEnd=new Date(end.getTime()+cycle);
      const {rows}=await client.query<{id:string;office:string;name:string;partyName:string;votes:number}>(`
        SELECT a.character_id AS id,a.office_id AS office,c.name,p.name AS "partyName",coalesce(t.votes,0) AS votes
        FROM ${kind}_candidacies a JOIN characters c ON c.id=a.character_id JOIN parties p ON p.id=a.party_id
        LEFT JOIN ${kind}_vote_totals t ON t.election_at=a.election_at AND t.candidate_id=a.character_id
        WHERE a.election_at=$1 ORDER BY a.office_id,votes DESC,c.name,c.id`,[start]);
      const {rows:[receipt]}=await client.query<{n:string}>(`SELECT count(*) AS n FROM ${kind}_vote_receipts WHERE election_at=$1`,[start]);
      if(rows.reduce((total,row)=>total+row.votes,0)!==Number(receipt.n)) throw new Error('National election tally mismatch');

      const winners:{id:string;office:string}[]=[];
      for(const seat of seats) {
        const candidates=rows.filter(row=>row.office===seat.id);
        const {status,winnerIndex}=municipalOutcome(candidates.map(row=>row.votes));
        if(winnerIndex>=0) winners.push(candidates[winnerIndex]);
        await client.query(`INSERT INTO ${kind}_election_results(election_at,office_id,term_ends_at,status,candidates${kind==='presidency'?',winner_id':''})
          VALUES($1,$2,$3,$4,$5${kind==='presidency'?',$6':''})`,[start,seat.id,termEnd,status,
          JSON.stringify(candidates.map(({name,partyName,votes},i)=>({name,partyName,votes,winner:i===winnerIndex}))),
          ...(kind==='presidency'?[winnerIndex>=0?candidates[winnerIndex].id:null]:[])]);
      }
      await assignElectedSeats(client,seats.map(seat=>seat.id),winners,end);
    }
  });
}

export async function latestNationalResults(db:Pool|PoolClient,kind:NationalElectionKind):Promise<MunicipalElectionResults|null> {
  const {rows}=await db.query<MunicipalElectionResults['contests'][number]&{starts:Date;ends:Date;published:Date}>(`
    SELECT office_id AS "officeId",status,candidates,election_at AS starts,term_ends_at AS ends,published_at AS published
    FROM ${kind}_election_results WHERE election_at=(SELECT max(election_at) FROM ${kind}_election_results) ORDER BY office_id`);
  const first=rows[0];
  return first?{votingStartsAt:first.starts.toISOString(),termEndsAt:first.ends.toISOString(),publishedAt:first.published.toISOString(),
    contests:rows.map(({officeId,status,candidates})=>({officeId,status,candidates}))}:null;
}
