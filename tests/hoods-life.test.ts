import {expect,test} from 'vitest';
import {hood,hoodIds,specs,bordersOf} from '../packages/world-system/src/hoods';

test('every workplace and service has a building of its own',()=>{
  for(const id of hoodIds) if(id!=='district') {
    const h=hood(id), housed=h.items.filter(i=>i.room);
    expect(housed.filter(i=>i.name?.includes(' · ')),id).toEqual([]);
    expect(new Set(housed.map(i=>i.room)).size,id).toBe(housed.length);
    expect(h.doors.length,id).toBe(new Set(h.doors.map(d=>d.room)).size);
    // Houses never overlap one another.
    const solid=h.items.filter(i=>!i.flat&&i.h>0);
    for(let a=0;a<solid.length;a++) for(let b=a+1;b<solid.length;b++) {
      const p=solid[a],q=solid[b];
      if(p.room||q.room) expect(Math.abs(p.x-q.x)>=p.w/2+q.w/2-.05||Math.abs(p.z-q.z)>=p.d/2+q.d/2-.05,`${id} ${p.kind}/${q.kind}`).toBe(true);
    }
  }
});
test('every crossing joins two streets that line up exactly',()=>{
  for(const s of specs) for(const o of bordersOf(s).openings) expect(o.to-o.from,`${s.id} side ${o.side}`).toBeCloseTo(5.4,5);
});
