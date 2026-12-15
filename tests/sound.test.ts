import {expect,test} from 'vitest';
import {soundCategories,weather} from '../apps/game-client/src/sound';

test('every sound category has its own default level',()=>{
  expect(soundCategories.map(item=>item.id)).toEqual(['music','city','nature','steps','construction','market','notify','interface']);
  expect(soundCategories.every(item=>item.level>0&&item.level<=1)).toBe(true);
});

test('the invisible weather follows the clock, fades in and out, and is dry most of the time',()=>{
  const slot=1_200_000;
  const wet=Array.from({length:5000},(_,n)=>n).filter(n=>weather(n*slot+600_000)>0);
  // About one stretch in five, with the same answer for the same moment.
  expect(wet.length/5000).toBeGreaterThan(.15);expect(wet.length/5000).toBeLessThan(.25);
  const n=wet[0]!;
  expect(weather(n*slot+600_000)).toBe(1);
  expect(weather(n*slot+60_000)).toBeCloseTo(.5);
  expect(weather(n*slot+1_190_000)).toBeLessThan(.1);
  expect(weather(n*slot+600_000)).toBe(weather(n*slot+600_000));
});
