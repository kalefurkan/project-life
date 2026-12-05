import {beforeAll,describe,expect,it} from 'vitest';
import {activitySpots,constructionPoints,courierDestinations,doorsOf,garages,lineClear,patrols,roads,solid,spawn,starterLodging,walkable,borderSolids,districtEdge,openingsOf} from '../packages/world-system/src/index';
import {besideVehicle,driveStep,findPath,initPhysics,vehicleFits,type Body,type Drive} from '../packages/game-engine/src/index';
import {driveModels} from '../packages/game-config/src/index';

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
      ...doorsOf('district').map(door=>door.at),...Object.values(activitySpots).filter(spot=>spot.zone==='district')];
    const missing=goals.filter(goal=>!findPath('district',spawn,goal).length);
    expect(missing).toEqual([]);
  });
});

const box=(r:(typeof roads)[number])=>({x:r.x,z:r.z,w:r.along==='x'?r.length:r.width,d:r.along==='x'?r.width:r.length});
const overlap=(a:{x:number;z:number;w:number;d:number},b:{x:number;z:number;w:number;d:number})=>Math.abs(a.x-b.x)<(a.w+b.w)/2-.01&&Math.abs(a.z-b.z)<(a.d+b.d)/2-.01;
describe('streets',()=>{
  it('keeps every solid thing and every door off the asphalt',()=>{
    expect(solid.district.filter(item=>roads.some(road=>overlap(item,box(road))))).toEqual([]);
    expect(doorsOf('district').filter(door=>roads.some(road=>overlap({...door.at,w:.1,d:.1},box(road)))).map(door=>door.room)).toEqual([]);
  });
  it('keeps buildings, trees, the fountain and parked cars out of each other',()=>{
    // The fences and hedges of the border may meet each other at the corners.
    const things=solid.district.slice(borderSolids(openingsOf('district'),districtEdge).length);
    expect(things.flatMap((a,i)=>things.slice(i+1).filter(b=>overlap(a,b)).map(b=>[a,b]))).toEqual([]);
  });
  it('has car parks where every vehicle fits and can be reached',()=>{
    for(const garage of garages) {
      expect(findPath('district',spawn,garage.stand).length,garage.id).toBeGreaterThan(0);
      for(const bay of garage.bays) for(const model of Object.values(driveModels)) expect(vehicleFits('district',{...bay,length:model.length,width:model.width}),`${garage.id} ${model.name}`).toBe(true);
    }
  });
});
describe('driving',()=>{
  const car=driveModels.car, drive=(d:Drive,gas:number,steer:number,ticks:number,others:Body[]=[])=>{for(let i=0;i<ticks;i++) d=driveStep('district',d,gas,steer,car,others,1/60);return d;};
  const start:Drive={x:-10,z:3,h:0,v:0};
  it('speeds up to its limit, brakes to a stop and only then reverses',()=>{
    const fast=drive(start,1,0,180);
    expect(fast.v).toBeGreaterThan(10);expect(fast.v).toBeLessThanOrEqual(car.max);expect(fast.z).toBeCloseTo(3);
    const stopped=drive(fast,-1,0,60);
    expect(stopped.x).toBeGreaterThan(fast.x);expect(stopped.v).toBeLessThanOrEqual(0);
    expect(drive(stopped,-1,0,120).x).toBeLessThan(stopped.x);
  });
  it('cannot turn on the spot and turns right when steered right',()=>{
    expect(drive(start,0,1,60)).toEqual(start);
    const right=drive({x:0,z:-21.5,h:0,v:6},1,1,12);
    expect(right.z).toBeGreaterThan(-21.5);expect(right.h).toBeLessThan(0);
  });
  it('is stopped by buildings, trees, other vehicles and the edge of the district',()=>{
    const wall=drive({x:-11,z:-4,h:Math.PI,v:0},1,0,240);
    expect(wall.x).toBeGreaterThan(-12.8+car.length/2-.05);expect(wall.v).toBe(0);
    const behind=drive(start,1,0,240,[{x:0,z:3,h:0,length:4.6,width:1.9}]);
    expect(behind.x).toBeLessThan(-2.3-car.length/2+.01);
    // z=3 now leads through a border crossing; the road at z=22.8 ends at the edge.
    expect(drive({x:0,z:22.8,h:0,v:0},1,0,900).x).toBeLessThanOrEqual(50-car.length/2);
  });
  it('lets the driver out beside the vehicle, on the free side',()=>{
    const body={x:0,z:3,h:0,length:car.length,width:car.width};
    expect(besideVehicle(body,()=>true)!.z).toBeLessThan(3);
    expect(besideVehicle(body,p=>p.z>3)!.z).toBeGreaterThan(3);
    expect(besideVehicle(body,()=>false)).toBeUndefined();
  });
});
