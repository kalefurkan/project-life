import {expect,test} from 'vitest';
import {municipalOutcome} from '../apps/game-server/src/municipal-results';
import {municipalElectionCalendar} from '../apps/game-server/src/elections';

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
