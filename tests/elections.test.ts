import {expect,test} from 'vitest';
import {municipalCouncilOutcome,municipalOutcome} from '../apps/game-server/src/municipal-results';
import {municipalCouncilElectionCalendar,municipalElectionCalendar,parliamentElectionCalendar} from '../apps/game-server/src/elections';

const day=86_400_000;
const first=Date.UTC(2026,0,31);
const calendar=(now:number,cycleDays=30)=>municipalElectionCalendar(first,cycleDays,now);

test('publishes the municipal announcement and voting dates at exact real-time boundaries',()=>{
  expect(calendar(first-7*day-1).phase).toBe('scheduled');
  expect(calendar(first-7*day).phase).toBe('announced');
  expect(calendar(first-3*day-1).phase).toBe('announced');
  expect(calendar(first-3*day).phase).toBe('campaign');
  expect(calendar(first-1).phase).toBe('campaign');
  const voting=calendar(first);
  expect(voting.phase).toBe('voting_window');
  expect(voting.contests.map(item=>item.officeId)).toEqual(['mayor_yayla','mayor_tepeli','mayor_merkez','mayor_kiyi']);
  expect(Date.parse(voting.votingEndsAt)-Date.parse(voting.votingStartsAt)).toBe(2*day);
});

test('advances at the close and preserves the configured cadence across missed rounds',()=>{
  expect(calendar(first+2*day-1).round).toBe(1);
  expect(calendar(first+2*day).round).toBe(2);
  expect(calendar(first+90*day).round).toBe(4);
  const custom=calendar(first+2*day,21);
  expect(Date.parse(custom.votingStartsAt)).toBe(first+21*day);
});


test('requires a unique winner with at least one vote',()=>{
  expect(municipalOutcome([])).toEqual({status:'no_votes',winnerIndex:-1});
  expect(municipalOutcome([0,0])).toEqual({status:'no_votes',winnerIndex:-1});
  expect(municipalOutcome([2,2,1])).toEqual({status:'tie',winnerIndex:-1});
  expect(municipalOutcome([1,3,2])).toEqual({status:'elected',winnerIndex:1});
});


test('each district holds a distinct council contest on the configured municipal calendar',()=>{
  const council=municipalCouncilElectionCalendar(first,21,first+2*day);
  expect(council.councils.map(item=>item.districtId)).toEqual(['yayla','tepeli','merkez','kiyi']);
  expect(council.votingStartsAt).toBe(calendar(first+2*day,21).votingStartsAt);
  expect(council).toMatchObject({cycleDays:21,round:2,phase:'scheduled'});
});


test('council fills at most five seats and leaves cutoff ties and zero votes vacant',()=>{
  expect(municipalCouncilOutcome([7,6,5,4,3,2,0],5).map(row=>row.winner)).toEqual([true,true,true,true,true,false,false]);
  expect(municipalCouncilOutcome([9,8,7,6,4,4,0],5).map(row=>[row.winner,row.cutoffTie]))
    .toEqual([[true,false],[true,false],[true,false],[true,false],[false,true],[false,true],[false,false]]);
  expect(municipalCouncilOutcome([1,0,0],5).map(row=>row.winner)).toEqual([true,false,false]);
});


test('parliament has a separate 60-day cadence and the seven existing deputy seats',()=>{
  const parliament=parliamentElectionCalendar(first,60,first+2*day);
  expect(parliament).toMatchObject({province:'Çınar İli',cycleDays:60,round:2});
  expect(Date.parse(parliament.votingStartsAt)).toBe(first+60*day);
  expect(parliament.seats.map(seat=>seat.officeId)).toEqual(Array.from({length:7},(_,index)=>`deputy_${index+1}`));
});
