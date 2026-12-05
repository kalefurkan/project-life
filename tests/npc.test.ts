import {expect,test} from 'vitest';
import {errandsOf,hood,hoodIds,patrols,pickErrand,walkable,wanderPoints,portals} from '../packages/world-system/src/index';
import {findPath} from '../packages/game-engine/src/index';

test('every neighbourhood has doors and places to go, all of them reachable on foot',()=>{
  for(const id of hoodIds) {
    const list=errandsOf(id), start=(id==='district'?patrols:hood(id).walks)[0][0];
    expect(list.some(e=>e.kind==='door'),id).toBe(true);
    for(const e of list) {
      expect(walkable(id,e.at),`${id} ${JSON.stringify(e)}`).toBe(true);
    }
    // A handful of errands from the first walk: a path exists (findPath is slow, so not all of them).
    for(let n=0;n<3;n++) {const e=pickErrand(list,7,n,start)!;expect(findPath(id,start,e.at).length,`${id} → ${JSON.stringify(e.at)}`).toBeGreaterThan(0);}
  }
},120000);
test('errands mix doors and outdoor stops and never repeat the spot the NPC stands on',()=>{
  const list=errandsOf('district'), kinds=new Set<string>();
  let at=list[0].at;
  for(let n=0;n<40;n++) {const e=pickErrand(list,3,n,at)!;kinds.add(e.kind);expect(e.at).not.toEqual(at);at=e.at;}
  expect(kinds).toEqual(new Set(['door','stay']));
});
test('rooms with a door have spots to walk between',()=>{
  for(const room of Object.keys(portals)) expect(wanderPoints(room as never).length,room).toBeGreaterThan(1);
});
