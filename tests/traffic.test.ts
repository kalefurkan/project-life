import {expect,test} from 'vitest';
import {hood,hoodIds,roads} from '../packages/world-system/src/index';
import {traffic} from '../apps/game-client/src/art/traffic';

// Every vehicle, every step, stays on the asphalt of some street (or past the map edge, where it leaves and comes back).
test('vehicles only drive on streets',()=>{
  for(const id of hoodIds) {
    const h=id==='district'?undefined:hood(id), list=h?h.roads:roads, t=traffic(h);
    for(let i=0;i<1500;i++) {
      t.tick(1/20,[]);
      for(const p of t.places()) {
        const on=list.some(r=>r.along==='x'?Math.abs(p.z-r.z)<=r.width/2+.1&&(Math.abs(p.x-r.x)<=r.length/2+.5||Math.abs(p.x)>40)
          :Math.abs(p.x-r.x)<=r.width/2+.1&&(Math.abs(p.z-r.z)<=r.length/2+.5||Math.abs(p.z)>34));
        if(!on) throw new Error(`${id}: araç yol dışında ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      }
    }
  }
  expect(true).toBe(true);
},120000);
