import {beforeAll,expect,test} from 'vitest';
import {findPath,walkable,createPhysics,initPhysics} from '../packages/game-engine/src/index';
import {constructionPoints,courierDestinations,doors,marketSpawn,portals,spawn} from '../packages/world-system/src/index';

beforeAll(initPhysics);

test('a route goes around the fountain and ends on the other side',()=>{
  const goal={x:5,z:-2.2};
  const route=findPath('district',{x:-2,z:-2.2},goal);
  expect(route.length).toBeGreaterThan(2);
  expect(route.at(-1)).toEqual(goal);
  expect(route.every(point=>walkable('district',point))).toBe(true);
});
test('unwalkable destinations are rejected',()=>{
  expect(findPath('district',spawn,{x:-11,z:-11})).toEqual([]);
  expect(findPath('market',marketSpawn,{x:0,z:40})).toEqual([]);
  expect(findPath('market',marketSpawn,{x:Number.NaN,z:0})).toEqual([]);
});
test('the market can be reached from the city spawn',()=>{
  expect(findPath('district',spawn,doors.district).at(-1)).toEqual(doors.district);
});
test('Rapier blocks a player crossing the market facade',()=>{
  const physics=createPhysics('district',doors.district);
  try {
    let position=doors.district;
    for(let i=0;i<90;i++) position=physics.move({x:0,z:-.1});
    expect(position.z).toBeGreaterThan(-7.2);
    expect(position.z).toBeLessThan(-7);
  } finally {physics.dispose();}
});


test('every courier address is reachable from the market and after reloading at spawn',()=>{
  for(const {point} of courierDestinations) {
    expect(findPath('district',doors.district,point).at(-1)).toEqual(point);
    expect(findPath('district',spawn,point).at(-1)).toEqual(point);
  }
});


test('the barber entrance and exit are accessible with the existing routing model',()=>{
  expect(findPath('district',spawn,portals.barber.outside).at(-1)).toEqual(portals.barber.outside);
  expect(findPath('barber',portals.barber.spawn,portals.barber.inside).at(-1)).toEqual(portals.barber.inside);
  expect(walkable('barber',{x:-2.35,z:-1.25})).toBe(false);
});


test('construction loading and placement points are reachable in both directions',()=>{
  const {depot,staging}=constructionPoints;
  expect(findPath('district',spawn,depot).at(-1)).toEqual(depot);
  expect(findPath('district',depot,staging).at(-1)).toEqual(staging);
  expect(findPath('district',staging,depot).at(-1)).toEqual(depot);
});

test('the office entrance and document desks are reachable',()=>{
  expect(findPath('district',spawn,portals.office.outside).at(-1)).toEqual(portals.office.outside);
  expect(findPath('office',portals.office.spawn,{x:0,z:4.8}).at(-1)).toEqual({x:0,z:4.8});
  expect(walkable('office',{x:-3,z:-1.4})).toBe(false);
});

test('every need activity can be reached from its entrance, and the shower blocks walking',async()=>{
  const {activitySpots,portals,shower,spawn}=await import('../packages/world-system/src/index');
  for(const spot of Object.values(activitySpots)) {
    expect(walkable(spot.zone,spot)).toBe(true);
    expect(findPath(spot.zone,spot.zone==='lodging'?portals.lodging.spawn:spawn,spot).length).toBeGreaterThan(0);
  }
  expect(walkable('lodging',shower)).toBe(false);
});
