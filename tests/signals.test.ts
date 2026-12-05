import {describe,expect,it} from 'vitest';
import {hood,hoodIds,junctionsOf,roads,signalAt,signalPeriod,stopAhead,stopLine} from '../packages/world-system/src/index';

describe('traffic lights',()=>{
  it('never shows green both ways and gives each way green',()=>{
    let gx=0,gz=0;
    for(let t=0;t<signalPeriod;t+=.25) {
      const x=signalAt('x',t),z=signalAt('z',t);
      expect(x==='green'&&z==='green').toBe(false);
      expect(x!=='red'&&z!=='red').toBe(false);
      if(x==='green') gx++;if(z==='green') gz++;
    }
    expect(gx).toBe(gz);expect(gx).toBeGreaterThan(0);
  });
  it('finds the junctions of Çınar and of every lit neighbourhood',()=>{
    expect(junctionsOf(roads).length).toBeGreaterThanOrEqual(6);
    for(const id of hoodIds) if(id!=='district') {const h=hood(id);if(h.roads.some(r=>r.along==='x')&&h.roads.some(r=>r.along==='z')) expect(junctionsOf(h.roads).length).toBeGreaterThan(0);}
  });
  it('stops a car before a red light and lets it go on green',()=>{
    const js=junctionsOf(roads), j=js[0];
    const red=[...Array(signalPeriod*4).keys()].map(i=>i/4).find(t=>signalAt('x',t,j.offset)==='red')!;
    const green=[...Array(signalPeriod*4).keys()].map(i=>i/4).find(t=>signalAt('x',t,j.offset)==='green')!;
    const line=stopLine(j,'x',1), at=line-5;
    expect(stopAhead([j],'x',j.z,at,1,red)).toBeCloseTo(5);
    expect(stopAhead([j],'x',j.z,at,1,green)).toBe(Infinity);
    // Past the line it carries on, and lights on another street do not stop it.
    expect(stopAhead([j],'x',j.z,line+1,1,red)).toBe(Infinity);
    expect(stopAhead([j],'x',j.z+30,at,1,red)).toBe(Infinity);
  });
});
