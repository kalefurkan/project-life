import {expect,test} from 'vitest';
import {gatesOf,linksPerBorder,openingsOf,passage,zoneIds} from '../packages/world-system/src/index';

test('every border has one or two straight crossings, matched pair for pair from both sides; most have two',()=>{
  let twos=0,borders=0;
  for(const zone of zoneIds) {
    const by=new Map<string,number>();
    for(const gate of gatesOf(zone)) {
      by.set(gate.to,(by.get(gate.to)??0)+1);
      const other=gatesOf(gate.to).filter(g=>g.to===zone&&g.pair===gate.pair);
      expect(other,`${zone}→${gate.to} #${gate.pair}`).toHaveLength(1);
    }
    for(const [to,n] of by) {expect(n,`${zone}→${to}`).toBeGreaterThanOrEqual(1);expect(n).toBeLessThanOrEqual(linksPerBorder);if(n===linksPerBorder) twos++;borders++;}
    // Two crossings to one neighbour are two separate places on the border.
    const spots=gatesOf(zone).map(g=>`${g.side}:${Math.round(g.side%2?g.at.z:g.at.x)}`);
    expect(new Set(spots).size).toBe(spots.length);
  }
  // Only plots with a single street on a side (forests, hills, the airport) keep one crossing there.
  expect(twos/borders).toBeGreaterThan(.8);
});

test('crossings are plain roads, tunnels, bridges or viaducts, and both plots agree on each one',()=>{
  const kinds=new Set<string>();
  for(const zone of zoneIds) for(const o of openingsOf(zone)) {
    kinds.add(o.kind);
    const gate=gatesOf(zone).find(g=>g.side===o.side&&Math.abs((g.side%2?g.at.z:g.at.x)-o.gate)<.01)!;
    const back=gatesOf(gate.to).find(g=>g.to===zone&&g.pair===gate.pair)!;
    const theirs=openingsOf(gate.to).find(p=>p.side===back.side&&Math.abs((back.side%2?back.at.z:back.at.x)-p.gate)<.01)!;
    expect(theirs.kind,`${zone}→${gate.to} #${gate.pair}`).toBe(o.kind);
  }
  expect([...kinds].sort()).toEqual(['bridge','road','tunnel','viaduct']);
});

test('walking over a border uses the crossing nearest the walker and comes out at its twin',()=>{
  const [a,b]=gatesOf('n_yesilvadi').filter(g=>g.to==='ihlamur');
  for(const gate of [a,b]) {
    const passed=passage({zone:'n_yesilvadi',origin:'n_yesilvadi',...gate.at},{kind:'gate',to:'ihlamur'});
    expect('zone' in passed&&passed.zone).toBe('ihlamur');
    const twin=gatesOf('ihlamur').find(g=>g.to==='n_yesilvadi'&&g.pair===gate.pair)!;
    if('x' in passed) expect(Math.abs(passed.z-twin.spawn.z)<3&&Math.abs(passed.x-twin.spawn.x)<3).toBe(true);
  }
});
