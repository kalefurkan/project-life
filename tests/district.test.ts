import {beforeAll,describe,expect,it} from 'vitest';
import {activitySpots,constructionPoints,courierDestinations,lineClear,patrols,portals,spawn,starterLodging,walkable} from '../packages/world-system/src/index';
import {findPath,initPhysics} from '../packages/game-engine/src/index';

describe('larger district', () => {
  beforeAll(()=>initPhysics());
  it('keeps every NPC walk clear of walls', () => {
    const blocked:string[]=[];
    patrols.forEach((route,i)=>route.forEach((point,j)=>{
      if(!walkable('district',point)||!lineClear('district',point,route[(j+1)%route.length])) blocked.push(`${i} ${j}`);
    }));
    expect(blocked).toEqual([]);
  });
  it('lets a player walk from the start to every outdoor destination', () => {
    const goals=[starterLodging,constructionPoints.depot,constructionPoints.staging,...courierDestinations.map(place=>place.point),
      ...Object.values(portals).map(portal=>portal.outside),...Object.values(activitySpots).filter(spot=>spot.zone==='district')];
    const missing=goals.filter(goal=>!findPath('district',spawn,goal).length);
    expect(missing).toEqual([]);
  });
});
