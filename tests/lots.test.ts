import {expect,test} from 'vitest';
import {propertyRules,propertyStock} from '../packages/game-config/src/index';
import {gatesOf,growthIds,hoodIds,lotsOf,solid,specOf,walkRoute} from '../packages/world-system/src/index';

test('building plots lie only in the growth areas outside the city, clear of everything solid',()=>{
  for(const zone of hoodIds) {
    expect(lotsOf(zone),zone).toEqual([]);
    expect(propertyStock(zone).some(item=>item.type==='land'),zone).toBe(false);
  }
  expect(growthIds).toHaveLength(6);
  for(const zone of growthIds) {
    // North of the old city, on the green land.
    expect(specOf[zone].row).toBeLessThan(0);
    const lots=lotsOf(zone);
    expect(lots).toHaveLength(propertyRules.landPerGrowthArea);
    expect(lots.map(lot=>lot.id)).toEqual(propertyStock(zone).map(item=>item.id));
    for(const lot of lots) {
      expect(lot.w).toBeGreaterThanOrEqual(10);expect(lot.d).toBeGreaterThanOrEqual(7);
      expect(solid[zone].some(s=>Math.abs(s.x-lot.x)<(s.w+lot.w)/2&&Math.abs(s.z-lot.z)<(s.d+lot.d)/2),zone).toBe(false);
    }
    expect(gatesOf(zone).length).toBeGreaterThan(0);
    // Every growth area can be walked to from Çınar.
    expect(walkRoute('district',zone),zone).toBeTruthy();
  }
});

test('a building rising on a plot stops the character, an empty plot does not',async()=>{
  const {initPhysics,createPhysics}=await import('../packages/game-engine/src/index');
  const {plotSolids}=await import('../apps/game-client/src/art/city/plots');
  const {buildStages}=await import('../packages/game-config/src/index');
  await initPhysics();
  const zone=growthIds[0], lot=lotsOf(zone)[0], start={x:lot.x,z:lot.z+lot.d/2+1.5};
  const walk=(solids:ReturnType<typeof plotSolids>)=>{
    const body=createPhysics(zone,start,solids);let at=start;
    for(let i=0;i<Math.ceil((lot.d+2)/.1);i++) at=body.move({x:0,z:-.1});
    body.dispose();return at;
  };
  const frame=buildStages.findIndex(stage=>stage.name==='Taşıyıcı sistem')+1;
  expect(plotSolids([lot],[{id:lot.id,n:lot.n,stage:3,buildType:'office',status:'active'}])).toEqual([]);
  const rising=plotSolids([lot],[{id:lot.id,n:lot.n,stage:frame,buildType:'office',status:'active'}]);
  expect(rising).toHaveLength(1);
  // Free walk crosses the plot; the frame keeps the character outside its footprint.
  expect(walk([]).z).toBeLessThan(lot.z);
  expect(walk(rising).z).toBeGreaterThan(rising[0].z+rising[0].d/2);
});
