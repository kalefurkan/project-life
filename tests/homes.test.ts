import {expect,test} from 'vitest';
import {doorsOf,seatNear,seatsOf,homeDoorOf,homeLayout,homePieces,homePlans,homeZones,lotsOf,passage,pieceProblem,pieceRect,portals,walkable,zoneIds} from '../packages/world-system/src/index';
import {findPath} from '../packages/game-engine/src/index';
import type {HoodZone} from '../packages/shared/src/index';

// §31: homes open from the housing door of every neighbourhood and lead back out of the same door.
test('every neighbourhood lets a home in through its housing door and out again',()=>{
  for(const id of zoneIds as HoodZone[]) {
    // Old city: the housing door. Growth areas: the front of the plot a block of flats stands on.
    const places=id.startsWith('g_')?lotsOf(id).map(lot=>`${id}:unit:${lot.n}-1`):homeZones.map(room=>`${id}:${room}:1`);
    expect(places.length,id).toBeGreaterThan(0);
    for(const place of places) for(const room of homeZones) {
      const door=homeDoorOf(id,place);
      expect(door,`${id} ${place}`).toBeTruthy();
      expect(walkable(id,door!),`${id} ${place}`).toBe(true);
      expect(passage({zone:id,origin:id,...door!},{kind:'enter',room})).toEqual({reason:'ZONE'});   // which home: the server decides
      expect(passage({zone:id,origin:id,...door!},{kind:'enter',room,place})).toMatchObject({zone:room,origin:id});
      const out=passage({zone:room,origin:id,place,...portals[room].inside},{kind:'exit',room});
      expect(out).toMatchObject({zone:id,origin:id,x:door!.x,z:door!.z});
    }
    if(!id.startsWith('g_')) expect(homeDoorOf(id,`${id}:house:1`)).toEqual(doorsOf(id).find(d=>d.room==='lodging')!.at);
    expect(doorsOf(id).some(d=>(homeZones as readonly string[]).includes(d.room))).toBe(false);
  }
});

test('every room of a home plan can be walked to from the door',()=>{
  for(const room of homeZones) {
    const plan=homePlans[room], spawn=portals[room].spawn;
    expect(walkable(room,spawn),room).toBe(true);
    for(const part of plan.rooms) {
      expect(walkable(room,part),`${room} ${part.name}`).toBe(true);
      expect(findPath(room,spawn,part).length,`${room} ${part.name}`).toBeGreaterThan(0);
    }
  }
});

test('a full set of furniture finds a place in every home, clear of walls, doors and each other',()=>{
  for(const room of homeZones) {
    const pieces=homeLayout(room,Object.keys(homePieces).map(item=>({slot:item,item,x:null,z:null,rot:null})));
    expect(pieces.length,room).toBe(Object.keys(homePieces).length);
    for(const piece of pieces) expect(pieceProblem(room,piece,pieces.filter(other=>other!==piece)),`${room} ${piece.item}`).toBeUndefined();
    // The door can still be reached from every room with all of it in place.
    const blocked=pieces.map(pieceRect);
    for(const part of homePlans[room].rooms) if(!blocked.some(r=>Math.abs(r.x-part.x)<r.w/2&&Math.abs(r.z-part.z)<r.d/2))
      expect(findPath(room,portals[room].spawn,part).length,`${room} ${part.name}`).toBeGreaterThan(0);
  }
});

test('a piece cannot be pushed through a wall, into the doorway or onto another piece',()=>{
  const sofa={item:'sofa',x:0,z:0,rot:0};
  expect(pieceProblem('apartment',{...sofa,x:4.4},[])).toBe('OUTSIDE');
  expect(pieceProblem('apartment',{...sofa,z:portals.apartment.inside.z-.3,rot:1},[])).toBe('DOORWAY');
  expect(pieceProblem('apartment',{...sofa,x:2},[])).toBe('BLOCKED');                       // the bathroom wall
  expect(pieceProblem('apartment',sofa,[{item:'dining',x:.5,z:0,rot:0}])).toBe('BLOCKED');
  expect(pieceProblem('house',{item:'wardrobe',x:1.95,z:-.95,rot:0},[])).not.toBeUndefined();  // the bedroom doorway
  expect(pieceProblem('apartment',sofa,[])).toBeUndefined();
});

test('there are seats in the office, the lodging, cafés, restaurants and on a home sofa and table, and all can be reached',()=>{
  for(const zone of ['office','lodging','w_cafe','w_restaurant'] as const) {
    const list=seatsOf(zone);
    expect(list.length,zone).toBeGreaterThan(0);
    for(const seat of list) {
      expect(findPath(zone,portals[zone].spawn,seat.stand).length,`${zone} ${seat.id}`).toBeGreaterThan(0);
      expect(seatNear(zone,seat.stand)?.id).toBe(seat.id);
    }
    expect(seatNear(zone,portals[zone].spawn),zone).toBeUndefined();
  }
  for(const room of homeZones) {
    const pieces=homeLayout(room,['sofa','dining'].map(item=>({slot:item,item,x:null,z:null,rot:null})));
    const list=seatsOf(room,pieces);
    expect(list.some(seat=>seat.id.startsWith('sofa')),room).toBe(true);
    expect(list.some(seat=>seat.id.startsWith('dining')),room).toBe(true);
    // A sofa seat faces away from the sofa's back: the body sits on it, the feet in front.
    const sofa=pieces.find(piece=>piece.item==='sofa')!, seat=list.find(item=>item.id.startsWith('sofa'))!;
    expect(Math.hypot(seat.at.x-sofa.x,seat.at.z-sofa.z)).toBeLessThan(Math.hypot(seat.stand.x-sofa.x,seat.stand.z-sofa.z));
    expect(seatsOf(room,[])).toEqual([]);
  }
});
