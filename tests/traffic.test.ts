import {afterEach,expect,it,vi} from 'vitest';
import {traffic} from '../apps/game-client/src/art/traffic';

afterEach(()=>vi.useRealTimers());

it('§32: two screens that load at different moments put every car in the same place', ()=>{
  vi.useFakeTimers();
  const base=Date.UTC(2026,11,15,12,0,0);
  // Screen A has been open for a while and ticked along; screen B joins late and catches up in one go.
  vi.setSystemTime(base);
  const a=traffic();
  for(let i=0;i<120;i++) {vi.setSystemTime(base+i*100);a.tick(.1,[]);}
  vi.setSystemTime(base+12_000+50);
  const b=traffic();
  a.tick(.1,[]);b.tick(.1,[]);
  const pa=a.places(), pb=b.places();
  expect(pa.length).toBeGreaterThan(20);
  expect(pb.length).toBe(pa.length);
  pa.forEach((car,i)=>{expect(Math.abs(car.x-pb[i].x)).toBeLessThan(1e-6);expect(Math.abs(car.z-pb[i].z)).toBeLessThan(1e-6);});
  // The cars really are moving.
  const later=(()=>{vi.setSystemTime(base+60_000);a.tick(.1,[]);return a.places();})();
  expect(later.some((car,i)=>Math.hypot(car.x-pa[i].x,car.z-pa[i].z)>3)).toBe(true);
});
