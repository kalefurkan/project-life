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
